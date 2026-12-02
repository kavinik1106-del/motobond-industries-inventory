const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  dedupeKey: { type: String, default: undefined, unique: true, sparse: true },
  sourceClientId: { type: String, default: '', maxlength: 64 },
  type: {
    type: String,
    enum: ['success', 'info', 'warning', 'error'],
    required: true
  },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  productId: { type: String, default: '' },
  rollId: { type: String, default: '' },
  isRead: { type: Boolean, default: false, index: true }
}, { timestamps: true });

notificationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
