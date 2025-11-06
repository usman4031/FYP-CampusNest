const { Hostel } = require("../models/hostel.model");
const { uploadOnCloudinary } = require("../utils/cloudinary");

const registerHostel = async (req, res) => {
  try {
    const { name, location, contactNumber, pricePerMonth, amenities, description } = req.body;

    // Validate required fields
    if (!name || !location || !contactNumber || !pricePerMonth || !amenities) {
      return res.status(400).json({ error: "All required fields must be provided" });
    }

    let parsedLocation;
    try {
      parsedLocation = JSON.parse(location);
    } catch (err) {
      return res.status(400).json({ error: "Invalid JSON format for location" });
    }

    let parsedAmenities;
    try {
      parsedAmenities = JSON.parse(amenities);
    } catch (err) {
      return res.status(400).json({ error: "Invalid JSON format for amenities" });
    }

    // Validate coordinates
    if (!parsedLocation.latitude || !parsedLocation.longitude) {
      return res.status(400).json({ error: "Latitude and longitude are required" });
    }

    // Validate location fields
    if (!parsedLocation.address || !parsedLocation.city || !parsedLocation.country) {
      return res.status(400).json({ error: "Address, city, and country are required in location" });
    }

    // Handle uploads
    let virtualTourUrl = null;
    let panoramicViewUrls = [];
    let panoramicStitchedUrl = null;

    // Multer .fields() puts files in req.files
    if (req.files && req.files.virtualTour && req.files.virtualTour.length > 0) {
      // Only allow if panoramicView is not present
      if (req.files.panoramicView && req.files.panoramicView.length > 0) {
        return res.status(400).json({ error: 'Please upload either Panoramic View or Virtual Tour, not both.' });
      }
      // Upload virtualTour video
      const { uploadOnCloudinary } = require("../utils/cloudinary");
      virtualTourUrl = await uploadOnCloudinary(req.files.virtualTour[0].path);
      if (!virtualTourUrl) {
        return res.status(500).json({ error: "Video upload failed" });
      }
    } else if (req.files && req.files.panoramicView && req.files.panoramicView.length > 0) {
      const axios = require('axios');
      const fs = require('fs');
      const FormData = require('form-data');
      const { uploadOnCloudinary } = require("../utils/cloudinary");
      // Check if single file and it's a video
      const isSingleVideo = req.files.panoramicView.length === 1 &&
        [".mp4", ".mov", ".avi"].includes(require('path').extname(req.files.panoramicView[0].originalname).toLowerCase());
      if (isSingleVideo) {
        // Process as video
        const form = new FormData();
        form.append('video', fs.createReadStream(req.files.panoramicView[0].path));
        try {
          const response = await axios.post('http://localhost:5000/api/process-video', form, {
            headers: form.getHeaders(),
            responseType: 'arraybuffer',
          });
          const tmpPath = './public/temp/panorama-' + Date.now() + '.jpg';
          console.log('[Panorama] Received stitched image from Python, writing to:', tmpPath);
          fs.writeFileSync(tmpPath, response.data);
          console.log('[Panorama] Uploading to Cloudinary:', tmpPath);
          panoramicStitchedUrl = await uploadOnCloudinary(tmpPath);
          console.log('[Panorama] Cloudinary URL:', panoramicStitchedUrl);
          if (!panoramicStitchedUrl) {
            console.error('[Panorama] Cloudinary upload failed for', tmpPath);
          }
          if (fs.existsSync(tmpPath)) {
            fs.unlinkSync(tmpPath);
          }
        } catch (err) {
          console.error('[Panorama] Error during video processing:', err);
          return res.status(500).json({ error: "Panoramic video stitching failed: " + (err.response?.data?.error || err.message) });
        }
      } else {
        // Process as images (at least 2)
        const form = new FormData();
        req.files.panoramicView.forEach(file => {
          form.append('images', fs.createReadStream(file.path));
        });
        try {
          const response = await axios.post('http://localhost:5000/api/stitch', form, {
            headers: form.getHeaders(),
            responseType: 'arraybuffer',
          });
          const tmpPath = './public/temp/panorama-' + Date.now() + '.jpg';
          console.log('[Panorama] Received stitched image from Python, writing to:', tmpPath);
          fs.writeFileSync(tmpPath, response.data);
          console.log('[Panorama] Uploading to Cloudinary:', tmpPath);
          panoramicStitchedUrl = await uploadOnCloudinary(tmpPath);
          console.log('[Panorama] Cloudinary URL:', panoramicStitchedUrl);
          if (!panoramicStitchedUrl) {
            console.error('[Panorama] Cloudinary upload failed for', tmpPath);
          }
          if (fs.existsSync(tmpPath)) {
            fs.unlinkSync(tmpPath);
          }
        } catch (err) {
          console.error('[Panorama] Error during image processing:', err);
          return res.status(500).json({ error: "Panoramic stitching failed: " + (err.response?.data?.error || err.message) });
        }
      }
    }

    console.log('[Panorama] Saving hostel with panoramicView:', panoramicStitchedUrl);
    const newHostel = new Hostel({
      ownerId: req.user.id,
      name,
      location: {
        type: "Point",
        coordinates: [parsedLocation.longitude, parsedLocation.latitude], // MongoDB expects [longitude, latitude]
        address: parsedLocation.address,
        city: parsedLocation.city,
        state: parsedLocation.state || "",
        country: parsedLocation.country,
      },
      contactNumber,
      pricePerMonth,
      amenities: parsedAmenities,
      virtualTour: virtualTourUrl,
      panoramicView: panoramicStitchedUrl ? [panoramicStitchedUrl] : [],
      description,
    });

    await newHostel.save();
    res.status(201).json({ message: "Hostel registered successfully", hostel: newHostel });
  } catch (err) {
    console.error("Hostel registration error:", err.message);
    res.status(500).json({ error: "Failed to register hostel: " + err.message });
  }
};

module.exports = {
  registerHostel,
};