const { Notification } = require("../models/notification.model");
const { ApiError } = require("../utils/ApiError");
const { ApiResponse } = require("../utils/ApiResponse");
const { asyncHandler } = require("../utils/asyncHandler");

// Create a new notification
const createNotification = async (userId, notificationData, req) => {
  try {
    const notification = new Notification({
      userId,
      ...notificationData,
    });
    await notification.save();

    // Emit real-time notification if request object is available
    if (req && req.app) {
      const io = req.app.get('io');
      if (io) {
        io.to(`user_${userId}`).emit('newNotification', {
          notification: notification.toObject(),
          type: 'new_notification'
        });
      }
    }

    return notification;
  } catch (error) {
    console.error("Error creating notification:", error);
    throw error;
  }
};

// Get all notifications for a user
const getUserNotifications = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const userId = req.user.id;

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
  };

  const notifications = await Notification.find({ userId })
    .sort({ createdAt: -1 })
    .skip((options.page - 1) * options.limit)
    .limit(options.limit);

  const total = await Notification.countDocuments({ userId });

  return res.status(200).json(
    new ApiResponse(200, {
      notifications,
      pagination: {
        currentPage: options.page,
        totalPages: Math.ceil(total / options.limit),
        totalNotifications: total,
        hasNextPage: options.page * options.limit < total,
        hasPrevPage: options.page > 1,
      },
    }, "Notifications retrieved successfully")
  );
});

// Mark notification as read
const markNotificationAsRead = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const userId = req.user.id;

  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { isRead: true },
    { new: true }
  );

  if (!notification) {
    throw new ApiError(404, "Notification not found");
  }

  // Emit real-time update
  const io = req.app.get('io');
  if (io) {
    io.to(`user_${userId}`).emit('notificationUpdated', {
      notificationId: notification._id,
      isRead: true,
      type: 'notification_read'
    });
  }

  return res.status(200).json(
    new ApiResponse(200, notification, "Notification marked as read")
  );
});

// Mark all notifications as read
const markAllNotificationsAsRead = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  await Notification.updateMany(
    { userId, isRead: false },
    { isRead: true }
  );

  // Emit real-time update
  const io = req.app.get('io');
  if (io) {
    io.to(`user_${userId}`).emit('allNotificationsRead', {
      type: 'all_notifications_read'
    });
  }

  return res.status(200).json(
    new ApiResponse(200, {}, "All notifications marked as read")
  );
});

// Get unread notification count
const getUnreadCount = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const count = await Notification.countDocuments({
    userId,
    isRead: false,
  });

  return res.status(200).json(
    new ApiResponse(200, { unreadCount: count }, "Unread count retrieved")
  );
});

// Delete a notification
const deleteNotification = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const userId = req.user.id;

  const notification = await Notification.findOneAndDelete({
    _id: notificationId,
    userId,
  });

  if (!notification) {
    throw new ApiError(404, "Notification not found");
  }

  // Emit real-time update
  const io = req.app.get('io');
  if (io) {
    io.to(`user_${userId}`).emit('notificationDeleted', {
      notificationId: notification._id,
      type: 'notification_deleted'
    });
  }

  return res.status(200).json(
    new ApiResponse(200, {}, "Notification deleted successfully")
  );
});

// Delete all read notifications
const deleteAllReadNotifications = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const result = await Notification.deleteMany({
    userId,
    isRead: true,
  });

  // Emit real-time update
  const io = req.app.get('io');
  if (io) {
    io.to(`user_${userId}`).emit('readNotificationsDeleted', {
      deletedCount: result.deletedCount,
      type: 'read_notifications_deleted'
    });
  }

  return res.status(200).json(
    new ApiResponse(200, { deletedCount: result.deletedCount }, "Read notifications deleted successfully")
  );
});

module.exports = {
  createNotification,
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  getUnreadCount,
  deleteNotification,
  deleteAllReadNotifications,
}; 