import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import bookingIcon from "../assets/Ratings/bookings.png";
import messageIcon from "../assets/Ratings/messeges.png";
import reminderIcon from "../assets/Ratings/reminder.png";
import offerIcon from "../assets/Ratings/offer.png";
import updateIcon from "../assets/Ratings/update.png";
import welcomeIcon from "../assets/Ratings/reminder.png"; // Using reminder icon for welcome
import Navbar from "./Navbar";
import Footer from "./Footer";
import {
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  deleteAllReadNotifications,
} from "../Features/notificationSlice";

const Notifications = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  
  const { notifications, loading, pagination, unreadCount } = useSelector(
    (state) => state.notifications
  );
  const { accessToken } = useSelector((state) => state.auth);

  useEffect(() => {
    if (accessToken) {
      dispatch(fetchNotifications({ page: currentPage, limit: 20 }));
    }
  }, [dispatch, accessToken, currentPage]);

  const handleNotificationClick = async (notification) => {
    // Mark as read if not already read
    if (!notification.isRead) {
      await dispatch(markNotificationAsRead(notification._id));
    }

    // Navigate based on action URL
    if (notification.actionUrl) {
      navigate(notification.actionUrl);
    }
  };

  const handleMarkAllRead = async () => {
    await dispatch(markAllNotificationsAsRead());
  };

  const handleDeleteNotification = async (notificationId) => {
    await dispatch(deleteNotification(notificationId));
  };

  const handleDeleteAllRead = async () => {
    await dispatch(deleteAllReadNotifications());
  };

  const getIconForType = (type) => {
    switch (type) {
      case "welcome":
        return welcomeIcon;
      case "booking_confirmed":
        return bookingIcon;
      case "new_message":
        return messageIcon;
      case "payment_success":
        return bookingIcon;
      default:
        return updateIcon;
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }) + ' - ' + date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  if (!accessToken) {
    return (
      <>
        <Navbar />
        <div className="flex flex-col items-center min-h-screen bg-gray-100 p-4 sm:p-6">
          <div className="w-full max-w-5xl bg-white shadow-lg rounded-lg p-8 text-center">
            <h2 className="text-xl font-semibold text-blue-700 mb-4">Notifications</h2>
            <p className="text-gray-600">Please sign in to view your notifications.</p>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="flex flex-col items-center min-h-screen bg-gray-100 p-4 sm:p-6">
        <div className="w-full max-w-5xl mb-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold text-blue-700">Notifications</h2>
            <div className="flex gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="bg-blue-500 text-white px-3 py-1 rounded-md text-sm hover:bg-blue-600"
                >
                  Mark All Read
                </button>
              )}
            </div>
          </div>
        </div>
        
        <div className="w-full max-w-5xl bg-white shadow-lg rounded-lg p-4">
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
              <p className="mt-2 text-gray-600">Loading notifications...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-600">No notifications yet.</p>
            </div>
          ) : (
            <>
              {notifications.map((notif) => (
                <NotificationCard
                  key={notif._id}
                  notification={notif}
                  onNotificationClick={handleNotificationClick}
                  onDelete={handleDeleteNotification}
                  getIconForType={getIconForType}
                  formatDate={formatDate}
                />
              ))}
              
              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="flex justify-center items-center gap-2 mt-6 pt-4 border-t">
                  <button
                    onClick={() => setCurrentPage(currentPage - 1)}
                    disabled={!pagination.hasPrevPage}
                    className="px-3 py-1 border rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                  >
                    Previous
                  </button>
                  <span className="px-3 py-1">
                    Page {pagination.currentPage} of {pagination.totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(currentPage + 1)}
                    disabled={!pagination.hasNextPage}
                    className="px-3 py-1 border rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
};

const NotificationCard = ({ 
  notification, 
  onNotificationClick, 
  onDelete, 
  getIconForType, 
  formatDate 
}) => {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async (e) => {
    e.stopPropagation();
    setIsDeleting(true);
    await onDelete(notification._id);
    setIsDeleting(false);
  };

  return (
    <div 
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border-b last:border-none cursor-pointer hover:bg-gray-50 transition-colors ${
        !notification.isRead ? 'bg-blue-50' : ''
      }`}
      onClick={() => onNotificationClick(notification)}
    >
      <div className="flex items-start gap-3">
        <div className="border-2 border-gray-200 rounded-full p-1 sm:p-1.5">
          <img 
            src={getIconForType(notification.type)} 
            alt={notification.title} 
            className="w-8 h-8 sm:w-5 sm:h-5 object-contain" 
          />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <p className="font-bold text-blue-700">{notification.title}</p>
            {!notification.isRead && (
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
            )}
          </div>
          <p className="text-gray-600 text-sm sm:text-base">{notification.message}</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 ml-8 sm:ml-0">
        {notification.actionLabel && (
          <button 
            className="border border-blue-500 text-blue-500 px-4 py-1 rounded-md hover:bg-blue-100 text-sm sm:text-base"
            onClick={(e) => {
              e.stopPropagation();
              onNotificationClick(notification);
            }}
          >
            {notification.actionLabel}
          </button>
        )}
        <div className="flex items-center gap-2">
          <p className="text-black font-medium text-xs sm:text-sm">
            {formatDate(notification.createdAt)}
          </p>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className="text-red-500 hover:text-red-700 text-sm disabled:opacity-50"
          >
            {isDeleting ? '...' : '×'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Notifications;
