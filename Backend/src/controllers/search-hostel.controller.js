const { Hostel } = require('../models/hostel.model'); // Ensure correct path to your model

const searchHostels = async (req, res) => {
  try {
    const {
      location: locationString, // Renamed to avoid conflict
      latitude,
      longitude,
      radius,
      priceMin,
      priceMax,
      amenities,
      sortBy,
      sortOrder,
      price, // from frontend range slider
      location, // from frontend dropdown
    } = req.query;

    console.log('--- New Search Request ---');
    console.log('Received query params:', req.query);
    console.log(`Received Coordinates and Radius: latitude=${latitude} (type: ${typeof latitude}), longitude=${longitude} (type: ${typeof longitude}), radius=${radius} (type: ${typeof radius})`);

    // Build the base query
    const query = {};

    // Handle geospatial search first, as it's more specific
    if (latitude && longitude && radius) {
      console.log('✅ Building geospatial query...');
      query.location = {
        $nearSphere: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(longitude), parseFloat(latitude)],
          },
          $maxDistance: parseFloat(radius) * 1000, // Convert km to meters
        },
      };
    } else if (locationString) {
      console.log('➡️ Building text-based search for locationString...');
      // Fallback to text-based search if no coordinates are provided
      query['location.address'] = { $regex: locationString, $options: 'i' };
    } else if (location) {
      console.log('➡️ Building text-based search for location...');
      query['location.address'] = { $regex: location, $options: 'i' };
    } else {
      console.log('⚠️ No location or coordinate search criteria provided.');
    }

    // Add price range filter if provided
    if (priceMin || priceMax) {
      query.pricePerMonth = {};
      if (priceMin) query.pricePerMonth.$gte = Number(priceMin);
      if (priceMax) query.pricePerMonth.$lte = Number(priceMax);
    }

    if (price) {
      query.pricePerMonth = { $lte: Number(price) };
    }

    // Add amenities filter if provided
    let parsedAmenities = [];
    if (amenities) {
      try {
        parsedAmenities = Array.isArray(amenities)
          ? amenities
          : JSON.parse(amenities);

        if (parsedAmenities.length > 0) {
          query.amenities = { $all: parsedAmenities };
        }
      } catch (err) {
        return res.status(400).json({ error: 'Invalid amenities format. Should be an array or JSON string.' });
      }
    }

    // Prepare sorting options
    const sortOptions = {};
    if (sortBy) {
      const validSortFields = ['pricePerMonth', 'averageRating'];
      if (!validSortFields.includes(sortBy)) {
        return res.status(400).json({ error: "Invalid sort field. Use 'pricePerMonth' or 'averageRating'." });
      }
      const order = sortOrder === 'desc' ? -1 : 1;
      sortOptions[sortBy] = order;
    }

    console.log('MongoDB Query:', JSON.stringify(query)); // Debug the MongoDB query

    // Perform the search with sorting
    const hostels = await Hostel.find(query).sort(sortOptions).lean();

    res.status(200).json({
      success: true,
      data: hostels,
    });
  } catch (error) {
    console.error('Error searching hostels:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message,
    });
  }
};

module.exports = {
  searchHostels,
};
