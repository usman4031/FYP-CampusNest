import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { registerHostel, resetHostelState } from "../Features/registerhostelslice";
import axios from "axios";

const NewHostel = ({ onClose }) => {
  const dispatch = useDispatch();
  const { loading, error, success } = useSelector((state) => state.registerHostel);
  const accessToken = useSelector((state) => state.auth.accessToken);

  const [formData, setFormData] = useState({
    hostelName: "",
    location: "",
    contact: "",
    price: "",
    amenities: "",
    description: "",
    virtualTour: null,
    panoramicView: [],
  });

  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);
  const [showSampleVideo, setShowSampleVideo] = useState(false);

  useEffect(() => {
    if (success) {
      alert("Hostel is Submitted"); // Show alert on success
      dispatch(resetHostelState()); // Reset the state
      onClose(); // Close the modal
    }
  }, [success, dispatch, onClose]);

  const validate = () => {
    const newErrors = {};
    if (!formData.hostelName.trim()) newErrors.hostelName = "Hostel name is required";
    if (!formData.location.trim()) newErrors.location = "Location is required";
    if (!formData.contact.trim()) newErrors.contact = "Contact number is required";
    if (!formData.price.trim()) newErrors.price = "Price per month is required";
    if (!formData.amenities.trim()) newErrors.amenities = "Amenities are required";
    if (!formData.description.trim()) newErrors.description = "Description is required";
    if (!formData.virtualTour && (!formData.panoramicView || formData.panoramicView.length === 0)) {
      newErrors.virtualTour = "Either Virtual Tour or Panoramic View is required";
      newErrors.panoramicView = "Either Virtual Tour or Panoramic View is required";
    }
    if (formData.virtualTour && formData.panoramicView && formData.panoramicView.length > 0) {
      newErrors.virtualTour = "Cannot use both Virtual Tour and Panoramic View";
      newErrors.panoramicView = "Cannot use both Virtual Tour and Panoramic View";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    if (name === "panoramicView") {
      setFormData({ ...formData, panoramicView: files ? Array.from(files) : [] });
      setErrors((prev) => ({ ...prev, panoramicView: null }));
    } else if (name === "virtualTour") {
      setFormData({ ...formData, virtualTour: files ? files[0] : null });
      setErrors((prev) => ({ ...prev, virtualTour: null }));
    } else {
      setFormData({ ...formData, [name]: value });
    setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    if (formData.panoramicView && formData.panoramicView.length > 0) {
      setProcessing(true);
    }
    try {
      // Make geocode request with proper error handling
      const geocodeRes = await axios.get("http://localhost:8000/api/geocode", {
        params: { address: formData.location },
        headers: {
          Authorization: accessToken ? `Bearer ${accessToken}` : undefined,
        },
      });

      console.log("GOOGLE GEOCODE RESPONSE:", geocodeRes.data);

      const { latitude, longitude, address, city, state, country } = geocodeRes.data;

      // Validate geocode response
      if (!latitude || !longitude || !address || !city || !country) {
        throw new Error("Incomplete geocoding data received");
      }

      const data = new FormData();
      data.append("name", formData.hostelName);
      data.append(
        "location",
        JSON.stringify({
          latitude,
          longitude,
          address,
          city,
          state: state || "",
          country,
        })
      );
      data.append("contactNumber", formData.contact);
      data.append("pricePerMonth", formData.price);
      data.append(
        "amenities",
        JSON.stringify(formData.amenities.split(",").map((item) => item.trim()))
      );
      data.append("description", formData.description);
      if (formData.virtualTour && (!formData.panoramicView || formData.panoramicView.length === 0)) {
        data.append("virtualTour", formData.virtualTour);
      }
      if (formData.panoramicView && formData.panoramicView.length > 0 && !formData.virtualTour) {
        formData.panoramicView.forEach((file) => {
          data.append("panoramicView", file);
        });
      }

      await dispatch(registerHostel({ formData: data, token: accessToken }));
      setProcessing(false);
    } catch (err) {
      setProcessing(false);
      console.error("Geocode error:", err.message);
      setErrors({
        location: err.response?.data?.error || err.message || "Failed to fetch location coordinates",
      });
    }
  };

  const handleReset = () => {
    setFormData({
      hostelName: "",
      location: "",
      contact: "",
      price: "",
      amenities: "",
      description: "",
      virtualTour: null,
      panoramicView: [],
    });
    setErrors({});
  };

  const handleOpenSampleVideo = () => {
    setShowSampleVideo(true);
  };

  const handleCloseSampleVideo = () => {
    setShowSampleVideo(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div className="bg-white w-full max-w-3xl rounded-lg shadow-lg overflow-y-auto p-6">
        <div className="flex justify-between items-center border-b pb-2 mb-4">
          <h2 className="text-lg font-semibold text-blue-600">Add New Hostel</h2>
          <button
            onClick={onClose}
            className="text-3xl text-gray-600 hover:text-red-500"
          >
            ×
          </button>
        </div>

        <p className="text-sm text-center text-gray-500 mb-4">
          Please fill out the form below.
        </p>

        {error && <p className="text-red-600 text-sm mb-2">{error}</p>}
        {loading && <p className="text-blue-600 text-sm mb-2">Submitting...</p>}
        {processing && (
          <p className="text-blue-700 text-sm mb-2 font-semibold text-center">Processing in progress…</p>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm">Hostel Name</label>
            <input
              type="text"
              name="hostelName"
              value={formData.hostelName}
              onChange={handleChange}
              className="bg-gray-100 rounded-md p-2 text-sm w-full"
              placeholder="e.g., Test Hostel"
            />
            {errors.hostelName && (
              <p className="text-red-600 text-xs">{errors.hostelName}</p>
            )}
          </div>

          <div>
            <label className="block text-sm">Location</label>
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              className="bg-gray-100 rounded-md p-2 text-sm w-full"
              placeholder="e.g., 123 Main St, Lahore, Pakistan"
            />
            {errors.location && (
              <p className="text-red-600 text-xs">{errors.location}</p>
            )}
          </div>

          <div>
            <label className="block text-sm">Contact</label>
            <input
              type="text"
              name="contact"
              value={formData.contact}
              onChange={handleChange}
              className="bg-gray-100 rounded-md p-2 text-sm w-full"
              placeholder="e.g., +923004214771"
            />
            {errors.contact && (
              <p className="text-red-600 text-xs">{errors.contact}</p>
            )}
          </div>

          <div>
            <label className="block text-sm">Price / Month</label>
            <input
              type="number"
              name="price"
              value={formData.price}
              onChange={handleChange}
              className="bg-gray-100 rounded-md p-2 text-sm w-full"
              placeholder="e.g., 15000"
            />
            {errors.price && <p className="text-red-600 text-xs">{errors.price}</p>}
          </div>

          <div>
            <label className="block text-sm">Amenities (comma separated)</label>
            <input
              type="text"
              name="amenities"
              value={formData.amenities}
              onChange={handleChange}
              className="bg-gray-100 rounded-md p-2 text-sm w-full"
              placeholder="e.g., WiFi, AC, Parking, Mess, Laundry"
            />
            {errors.amenities && (
              <p className="text-red-600 text-xs">{errors.amenities}</p>
            )}
          </div>

          <div>
            <label className="block text-sm">Upload a Video</label>
            <input
              type="file"
              name="virtualTour"
              onChange={handleChange}
              className="bg-gray-100 rounded-md p-2 text-sm w-full"
              accept="video/*"
              disabled={formData.panoramicView && formData.panoramicView.length > 0}
            />
            {errors.virtualTour && (
              <p className="text-red-600 text-xs">{errors.virtualTour}</p>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1">
              <label className="block text-sm">Upload a Video (360 View)</label>
              <div className="flex items-center gap-1">
                <div className="relative group">
                  <svg 
                    className="w-4 h-4 text-blue-500 cursor-help" 
                    fill="currentColor" 
                    viewBox="0 0 20 20"
                  >
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none w-64 z-10">
                    <p className="text-center">
                      Upload a stable video of at least 40 seconds duration. Record from the center of the room, slowly panning to cover all four sides for a complete 360-degree view experience.
                    </p>
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-800"></div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleOpenSampleVideo}
                  className="relative group"
                  title="View Sample Video"
                >
                  <svg 
                    className="w-4 h-4 text-green-600 cursor-pointer hover:text-green-700 transition-colors" 
                    fill="currentColor" 
                    viewBox="0 0 20 20"
                  >
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                  </svg>
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                    Watch Sample Video
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-800"></div>
                  </div>
                </button>
              </div>
            </div>
            <input
              type="file"
              name="panoramicView"
              onChange={handleChange}
              className="bg-gray-100 rounded-md p-2 text-sm w-full"
              accept="image/*,video/*"
              multiple
              disabled={!!formData.virtualTour}
            />
            {errors.panoramicView && (
              <p className="text-red-600 text-xs">{errors.panoramicView}</p>
            )}
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm">Description</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              className="bg-gray-100 rounded-md p-2 text-sm w-full h-24 resize-none"
              placeholder="Describe your hostel..."
            />
            {errors.description && (
              <p className="text-red-600 text-xs">{errors.description}</p>
            )}
          </div>

          <div className="col-span-1 md:col-span-2 flex justify-end gap-4 mt-4">
            <button
              type="button"
              onClick={handleReset}
              className="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-md text-sm hover:bg-gray-100"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700"
            >
              {loading ? "Submitting..." : "Submit"}
            </button>
          </div>
        </form>
      </div>

      {/* Sample Video Modal */}
      {showSampleVideo && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-4 border-b">
              <h3 className="text-lg font-semibold text-gray-800">Sample 360° Video Recording</h3>
              <button
                onClick={handleCloseSampleVideo}
                className="text-2xl text-gray-600 hover:text-red-500 transition-colors"
              >
                ×
              </button>
            </div>
            <div className="p-4">
              <div className="aspect-video bg-gray-100 rounded-lg flex items-center justify-center mb-4">
                <video
                  controls
                  className="w-full h-full rounded-lg"
                  poster="/sample-video-thumbnail.jpg"
                >
                  <source src="/sample-360-video.mp4" type="video/mp4" />
                  <p className="text-gray-600">Your browser does not support the video tag.</p>
                </video>
              </div>
              <div className="text-sm text-gray-600 space-y-2">
                <h4 className="font-semibold text-gray-800">Recording Tips:</h4>
                <ul className="list-disc list-inside space-y-1">
                  <li>Stand in the center of the room</li>
                  <li>Hold your phone/camera steady</li>
                  <li>Rotate slowly (360° in 40+ seconds)</li>
                  <li>Maintain consistent height and angle</li>
                  <li>Ensure good lighting throughout the room</li>
                  <li>Keep the camera horizontal</li>
                </ul>
                <p className="mt-3 text-xs text-gray-500">
                  <strong>Pro Tip:</strong> Follow these guidelines to create professional 360° videos that will attract more tenants to your hostel.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewHostel;