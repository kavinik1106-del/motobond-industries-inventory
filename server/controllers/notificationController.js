const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, paginatedResponse } = require('../utils/pagination');

exports.getNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.unreadOnly === 'true') filter.isRead = false;
  const [notifications, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter)
  ]);
  res.json(paginatedResponse(notifications.map((item) => ({
    ...item,
    id: String(item._id),
    read: item.isRead
  })), page, limit, total));
});

exports.getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({ isRead: false });
  res.json({ success: true, data: { count } });
});

exports.markNotificationRead = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid notification ID' });
  }
  const notification = await Notification.findByIdAndUpdate(
    req.params.id,
    { $set: { isRead: true } },
    { new: true, runValidators: true }
  );
  if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });
  const io = req.app.get('io');
  if (io) io.emit('notification:updated', { id: String(notification._id), read: true });
  res.json({
    success: true,
    data: { id: String(notification._id), read: notification.isRead }
  });
});

exports.markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany({ isRead: false }, { $set: { isRead: true } });
  const io = req.app.get('io');
  if (io) io.emit('notification:allRead');
  res.json({ success: true, data: { updatedCount: result.modifiedCount } });
});
