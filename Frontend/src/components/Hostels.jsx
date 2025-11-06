import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { searchHostels } from "../Features/hostelSlice";
import { Link } from "react-router-dom";
import Pagination from "./Pagination";
import Comparison from "./Comparison";
import PanoramaViewer from "./PanoramaViewer";

function Hostels({
  selectedHostels = [],
  setSelectedHostels = () => {},
  isCompareOpen = false,
  setIsCompareOpen = () => {},
  filters = {},
}) {
  const dispatch = useDispatch();
  const { hostels = [], loading, error } = useSelector((state) => state.hostel);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    console.log("Hostels.jsx: Dispatching search with filters:", filters);
    dispatch(searchHostels(filters));
  }, [dispatch, filters]);

  const hostelsPerPage = 5;

  const indexOfLast = currentPage * hostelsPerPage;
  const indexOfFirst = indexOfLast - hostelsPerPage;
  const currentHostels = hostels?.slice(indexOfFirst, indexOfLast) || [];

  const handleCheckboxChange = (hostel) => {
    setSelectedHostels((prev) => {
      const isSelected = prev.some((h) => h._id === hostel._id);
      if (isSelected) return prev.filter((h) => h._id !== hostel._id);
      if (prev.length < 2) return [...prev, hostel];
      return prev;
    });
  };

  if (loading && hostels.length === 0) return <p className="text-center mt-10">Loading hostels...</p>;
  if (error) return <p className="text-center text-red-600 mt-10">Error: {error.message || error}</p>;
  if (!loading && hostels.length === 0)
    return <p className="text-center mt-10">No hostels found.</p>;

  return (
    <div className="flex-1 max-w-full px-4 md:max-w-[70vw] p-4 rounded-lg shadow-lg">
      <h2 className="text-lg text-blue-600 font-semibold mb-3 text-center md:text-left">
        {hostels.length} Hostels Found
      </h2>

      <div className="space-y-4">
        {currentHostels.map((hostel) => (
          <div
            key={hostel._id}
            className="flex flex-col md:flex-row gap-4 p-4 rounded-lg bg-white shadow"
          >
            <div className="w-full md:w-40 h-40 bg-gray-200 flex items-center justify-center rounded-lg overflow-hidden">
  {hostel.panoramicView && hostel.panoramicView.length > 0 ? (
    <PanoramaViewer imageUrl={hostel.panoramicView[0]} style={{ width: '100%', height: '160px', borderRadius: '8px', overflow: 'hidden' }} />
  ) : hostel.virtualTour ? (
    <video
      src={hostel.virtualTour}
      controls
      className="w-full h-full object-cover"
    />
  ) : hostel.imageUrl ? (
    <img
      src={hostel.imageUrl}
      alt={hostel.name}
      className="w-full h-full object-cover"
    />
  ) : (
    <span className="text-gray-500">No Image</span>
  )}
</div>


            <div className="flex-1">
              <div className="flex gap-2 items-center">
                <input
                  type="checkbox"
                  aria-label={`Select ${hostel.name}`}
                  checked={selectedHostels.some((h) => h._id === hostel._id)}
                  onChange={() => handleCheckboxChange(hostel)}
                  disabled={
                    !selectedHostels.some((h) => h._id === hostel._id) &&
                    selectedHostels.length >= 2
                  }
                />
                <h1 className="font-semibold text-blue-600 text-lg">
                  {hostel.name}
                </h1>
              </div>

              <p className="text-gray-500 text-sm mt-3 mb-3">
                {hostel.description || "No description available."}
              </p>

              <p className="text-gray-600 text-sm mb-1">
                Location:{" "}
                <strong>{hostel.location?.address || "N/A"}</strong> | Price:{" "}
                <strong>
                  {hostel.pricePerMonth ? `${hostel.pricePerMonth} PKR` : "N/A"}
                </strong>
              </p>

              <p className="text-gray-600 text-sm mb-2">
                <strong>Ratings:</strong>{" "}
                {hostel.averageRating || "No ratings"}
              </p>

              <p className="text-blue-600 text-sm flex flex-wrap gap-2">
                <Link
                  to={`/Details/${hostel._id}`}
                  className="hover:underline"
                >
                  More Details
                </Link>
                |
                <Link
                  to={`/Inbox/${hostel._id}`}
                  state={{
                    role: "tenant",
                    hostelName: hostel.name,
                    tenantName: hostel.tenantName || "Tenant",
                    ownerName: hostel.ownerName || "Owner",
                    hostelId: hostel._id,
                    ownerId: hostel.ownerId,
                  }}
                  className="hover:underline"
                >
                  Chat with Owner
                </Link>
                {hostel.ownerContact && (
                  <>
                    <span>|</span>
                    <a href={`tel:${hostel.ownerContact}`} className="hover:underline">
                      Call Owner
                    </a>
                  </>
                )}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Pagination
        hostels={hostels}
        totalPages={Math.ceil(hostels.length / hostelsPerPage)}
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        selectedHostels={selectedHostels}
        setSelectedHostels={setSelectedHostels}
        setIsCompareOpen={setIsCompareOpen}
      />

      {isCompareOpen && (
        <Comparison
          selectedHostels={selectedHostels}
          onClose={() => setIsCompareOpen(false)}
        />
      )}
    </div>
  );
}

export default Hostels;
