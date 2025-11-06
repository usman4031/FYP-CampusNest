const Booking = require('../models/booking.model');
const { Hostel } = require('../models/hostel.model');
const Payment = require('../models/payment.model');
const User = require('../models/user.model');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const sendMail = require('../utils/mailer');
const { asyncHandler } = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { createNotification } = require('./notification.controller');

const createBooking = asyncHandler(async (req, res) => {
  const { hostelId, firstName, lastName, email, phone, moveInDate, message } = req.body;

  console.log('Create Booking Request:', { hostelId, firstName, lastName, email, phone, moveInDate }); // Debug log

  if (!hostelId || !firstName || !lastName || !email || !phone || !moveInDate) {
    throw new ApiError(400, 'All required fields must be provided');
  }

  const hostel = await Hostel.findById(hostelId);
  if (!hostel) {
    throw new ApiError(404, 'Hostel not found');
  }

  console.log('Hostel Found:', { id: hostel._id, pricePerMonth: hostel.pricePerMonth }); // Debug log

  const booking = new Booking({
    userId: req.user._id,
    hostelId,
    firstName,
    lastName,
    email,
    phone,
    moveInDate,
    message,
    status: 'pending',
  });

  await booking.save();
  res.status(201).json({
    success: true,
    message: 'Booking saved successfully',
    booking,
  });
});

const processPayment = asyncHandler(async (req, res) => {
  const { bookingId, paymentMethodId } = req.body;

  console.log('Process Payment Request:', { bookingId, paymentMethodId }); // Debug log

  if (!bookingId || !paymentMethodId) {
    throw new ApiError(400, 'Booking ID and payment method ID are required');
  }

  const booking = await Booking.findById(bookingId)
    .populate('hostelId')
    .populate('userId');
  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }

  if (booking.userId._id.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Unauthorized access to this booking');
  }

  const hostel = booking.hostelId;
  if (!hostel) {
    throw new ApiError(404, 'Hostel not found');
  }

  if (!hostel.pricePerMonth || isNaN(hostel.pricePerMonth)) {
    console.error('Invalid pricePerMonth for hostel:', hostel);
    throw new ApiError(500, 'Invalid hostel price');
  }

  console.log('Hostel pricePerMonth:', hostel.pricePerMonth); // Debug log

  const amount = hostel.pricePerMonth * 100; // Convert to paisa for Stripe

  try {
    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount,
        currency: 'pkr',
        payment_method: paymentMethodId,
        confirm: true,
        automatic_payment_methods: {
          enabled: true,
          allow_redirects: 'never',
        },
      },
      {
        idempotencyKey: `${bookingId}-${Date.now()}`,
      }
    );

    if (
      paymentIntent.status === 'requires_action' &&
      paymentIntent.next_action?.type === 'redirect_to_url'
    ) {
      return res.status(200).json({
        success: false,
        requiresAction: true,
        paymentIntentId: paymentIntent.id,
        redirectUrl: paymentIntent.next_action.redirect_to_url.url,
      });
    }

    if (paymentIntent.status !== 'succeeded') {
      throw new ApiError(400, 'Payment failed');
    }

    const payment = new Payment({
      userId: req.user._id,
      hostelId: booking.hostelId._id,
      bookingId: booking._id,
      amount: hostel.pricePerMonth,
      paymentMethod: 'Stripe',
      status: 'success',
      transactionId: paymentIntent.id,
    });
    await payment.save();

    booking.isPaid = true;
    booking.paidAt = new Date();
    booking.status = 'confirmed';
    await booking.save();

    const hostelOwner = await User.findById(hostel.ownerId);
    if (!hostelOwner) {
      console.error('Hostel owner not found for ID:', hostel.ownerId);
      throw new ApiError(404, 'Hostel owner not found');
    }

    console.log('Sending user email with amount:', hostel.pricePerMonth); // Debug log
    console.log('Sending owner email with amount:', hostel.pricePerMonth); // Debug log

    await sendMail(
      booking.email,
      'Booking and Payment Confirmation - CampusNest',
      `Hi ${booking.firstName},\n\nYour booking for ${hostel.name} has been confirmed!\n\nDetails:\n- Hostel: ${hostel.name}\n- Move-in Date: ${booking.moveInDate.toDateString()}\n- Amount Paid: Rs. ${hostel.pricePerMonth.toLocaleString()}\n- Transaction ID: ${paymentIntent.id}\n\nThank you for choosing CampusNest!`
    );

    await sendMail(
      hostelOwner.email,
      'New Booking and Payment Received - CampusNest',
      `Hello ${hostelOwner.firstName},\n\nYou have a new booking for ${hostel.name}.\n\nGuest Details:\n- Name: ${booking.firstName} ${booking.lastName}\n- Email: ${booking.email}\n- Phone: ${booking.phone}\n- Move-in Date: ${booking.moveInDate.toDateString()}\n- Amount Paid: Rs. ${hostel.pricePerMonth.toLocaleString()}\n- Transaction ID: ${paymentIntent.id}\n\nPlease prepare for their arrival!`
    );

    // Create booking confirmation notification for the user
    try {
      await createNotification(req.user._id, {
        type: "booking_confirmed",
        title: "Booking Confirmed!",
        message: `Your booking for ${hostel.name} has been confirmed.`,
        icon: "booking",
        actionUrl: `/details/${hostel._id}`,
        actionLabel: "View Details",
        relatedId: booking._id,
        relatedModel: "Booking",
      }, req);
    } catch (notificationError) {
      console.error("Error creating booking confirmation notification:", notificationError);
      // Don't fail the payment if notification creation fails
    }

    res.status(200).json({
      success: true,
      message: 'Payment successful',
      paymentId: payment._id,
      amount: hostel.pricePerMonth,
    });
  } catch (err) {
    console.error('Payment processing error:', err.message); // Debug log

    // Delete the booking on payment failure
    await Booking.findByIdAndDelete(bookingId);
    console.log('Booking deleted due to payment failure:', bookingId); // Debug log

    await new Payment({
      userId: req.user._id,
      hostelId: booking.hostelId._id,
      bookingId: booking._id,
      amount: hostel.pricePerMonth,
      paymentMethod: 'Stripe',
      status: 'failed',
      transactionId: err.payment_intent?.id || 'N/A',
    }).save();

    throw new ApiError(500, err.message || 'Payment processing failed');
  }
});

module.exports = {
  createBooking,
  processPayment,
};