import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  createBooking,
  processPayment,
  clearBookingState,
} from "../Features/BookingSlice";
import InputField from "../components/Inputfield";
import crossIcon from "../assets/Listing/cross.png";
import { CardElement, useStripe, useElements } from "@stripe/react-stripe-js";

function Booking({ isOpen, onClose, hostelId: propHostelId }) {
  const dispatch = useDispatch();
  const stripe = useStripe();
  const elements = useElements();

  const selectedHostel = useSelector((state) => state.hostel.selectedHostel);
  const { bookingResult, loading, error } = useSelector((state) => state.booking);
  const user = useSelector((state) => state.auth.user);

  const hostelId = selectedHostel?._id || propHostelId;
  const hostelPrice = selectedHostel?.pricePerMonth;

  useEffect(() => {
    console.log('Selected Hostel:', selectedHostel); // Debug log
    console.log('Hostel Price:', hostelPrice); // Debug log
    if (!hostelPrice || isNaN(hostelPrice)) {
      console.error('Invalid hostel price:', hostelPrice);
    }
  }, [selectedHostel, hostelPrice]);

  const [formData, setFormData] = useState({
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    email: user?.email || "",
    phone: user?.mobileNo || "",
    moveInDate: "",
    message: "",
  });

  const [errors, setErrors] = useState({});
  const [cardError, setCardError] = useState(null);
  const [isPaymentStep, setIsPaymentStep] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        email: user.email || "",
        phone: user.mobileNo || "",
      }));
    }
  }, [user]);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.firstName.trim()) newErrors.firstName = "Required";
    if (!formData.email.trim()) newErrors.email = "Required";
    if (!formData.phone.trim()) newErrors.phone = "Required";
    if (!formData.moveInDate) newErrors.moveInDate = "Required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleCardChange = (e) => {
    setCardError(e.error ? e.error.message : null);
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm() || !hostelId) {
      alert("Please fill all required fields and ensure a hostel is selected.");
      return;
    }
    if (!hostelPrice || isNaN(hostelPrice)) {
      alert("Invalid hostel price. Please select a valid hostel.");
      return;
    }

    const payload = {
      hostelId,
      firstName: formData.firstName,
      lastName: formData.lastName,
      email: formData.email,
      phone: formData.phone,
      moveInDate: formData.moveInDate,
      message: formData.message,
    };

    try {
      const result = await dispatch(createBooking(payload));
      if (createBooking.fulfilled.match(result)) {
        console.log("Booking successful:", result.payload); // Debug log
        setIsPaymentStep(true);
      } else {
        console.error("Booking failed:", result.payload);
        alert(result.payload?.message || "Booking failed. Please try again.");
      }
    } catch (err) {
      console.error("Unexpected error during booking:", err);
      alert("Something went wrong. Please try again later.");
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) {
      alert("Stripe is not loaded. Please try again.");
      return;
    }
    if (cardError) {
      alert("Please fix the card error before submitting.");
      return;
    }
    if (!hostelPrice || isNaN(hostelPrice)) {
      alert("Invalid hostel price. Please try again.");
      return;
    }

    const cardElement = elements.getElement(CardElement);
    const { error, paymentMethod } = await stripe.createPaymentMethod({
      type: "card",
      card: cardElement,
      billing_details: {
        name: `${formData.firstName} ${formData.lastName}`,
        email: formData.email,
        phone: formData.phone,
      },
    });

    if (error) {
      console.error('Stripe createPaymentMethod error:', error); // Debug log
      setCardError(error.message);
      return;
    }

    const bookingId = bookingResult?.booking?._id;
    console.log('Booking ID:', bookingId); // Debug log
    console.log('Payment Method ID:', paymentMethod?.id); // Debug log

    if (!bookingId || !paymentMethod?.id) {
      alert("Missing booking ID or payment method ID. Please try again.");
      return;
    }

    const paymentData = {
      bookingId,
      paymentMethodId: paymentMethod.id,
    };

    try {
      const result = await dispatch(processPayment(paymentData));
      if (processPayment.fulfilled.match(result)) {
        console.log('Payment successful:', result.payload); // Debug log
        alert(`Payment of Rs. ${hostelPrice.toLocaleString()} successful!`);
        dispatch(clearBookingState());
        onClose();
      } else {
        console.error('Payment failed:', result.payload); // Debug log
        alert(result.payload || "Payment failed. Please try again.");
      }
    } catch (err) {
      console.error("Payment error:", err); // Debug log
      alert("Payment failed due to an unexpected error. Please try again.");
    }
  };

  const handleClose = () => {
    dispatch(clearBookingState());
    onClose();
    setIsPaymentStep(false);
    setErrors({});
    setCardError(null);
  };

  const handleReset = () => {
    setFormData({
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
      phone: user?.mobileNo || "",
      moveInDate: "",
      message: "",
    });
    setErrors({});
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex justify-center items-center z-50 px-4">
      <div className="absolute inset-0 bg-black opacity-50" />
      <div className="bg-white p-6 rounded-lg w-full max-w-3xl relative shadow-lg">
        <img
          src={crossIcon}
          alt="Close"
          className="absolute top-3 right-3 w-4 h-4 cursor-pointer"
          onClick={handleClose}
        />

        {!isPaymentStep ? (
          <>
            <h2 className="text-xl font-semibold text-center mb-1">Booking Form</h2>
            <div className="h-0.5 w-full bg-black mb-4"></div>
            <p className="text-sm text-center text-gray-500 mb-6">
              Please fill out the form below, all fields are mandatory!
            </p>

            <form
              onSubmit={handleBookingSubmit}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <InputField
                label="First Name *"
                name="firstName"
                value={formData.firstName}
                onChange={handleInputChange}
                error={errors.firstName}
              />
              <InputField
                label="Last Name *"
                name="lastName"
                value={formData.lastName}
                onChange={handleInputChange}
                error={errors.lastName}
              />
              <InputField
                label="Email *"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                error={errors.email}
              />
              <InputField
                label="Mobile No. *"
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
                error={errors.phone}
              />
              <InputField
                label="Preferred Move-In Date *"
                name="moveInDate"
                type="date"
                value={formData.moveInDate}
                onChange={handleInputChange}
                error={errors.moveInDate}
                className="md:col-span-2"
              />
              <InputField
                label="Message (optional)"
                name="message"
                value={formData.message}
                onChange={handleInputChange}
                textarea
                className="md:col-span-2 h-40"
              />

              <div className="md:col-span-2 flex justify-end gap-3 mt-4">
                <button
                  type="button"
                  onClick={handleReset}
                  className="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded hover:bg-gray-100 text-sm"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  className="bg-blue-900 text-white px-4 py-2 rounded hover:bg-blue-800 text-sm"
                  disabled={loading}
                >
                  {loading ? "Saving..." : "Save & Next"}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-semibold mb-4">Payment</h2>
            <form onSubmit={handlePaymentSubmit}>
              <div className="mb-4 p-3 border rounded">
                <CardElement
                  options={{
                    style: {
                      base: {
                        fontSize: "16px",
                        color: "#32325d",
                        "::placeholder": { color: "#aab7c4" },
                      },
                      invalid: { color: "#fa755a" },
                    },
                  }}
                  onChange={handleCardChange}
                />
                {cardError && <p className="text-red-600 mt-2">{cardError}</p>}
              </div>
              <p className="mb-4">
                Amount to pay: <strong>Rs. {hostelPrice ? hostelPrice.toLocaleString() : 'N/A'}</strong>
              </p>
              <button
                type="submit"
                className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
                disabled={loading || !stripe || !elements || !hostelPrice}
              >
                {loading ? "Processing..." : "Pay Now"}
              </button>
              {error && <p className="text-red-600 mt-2">{error}</p>}
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default Booking;