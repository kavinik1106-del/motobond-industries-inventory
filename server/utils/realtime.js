const { randomUUID } = require('crypto');
const Notification = require('../models/Notification');
const Product = require('../models/Product');
const Roll = require('../models/Roll');

const emitLowStockWarning = async (io, productId, sourceClientId) => {
  const product = await Product.findById(productId).select('name minStockLevel isActive').lean();
  if (!product || !product.isActive) return;

  const [stock] = await Roll.aggregate([
    { $match: { product: product._id, status: 'AVAILABLE', remainingLength: { $gt: 0 } } },
    { $group: { _id: null, metres: { $sum: '$remainingLength' } } }
  ]);
  const availableMetres = stock?.metres || 0;
  if (availableMetres >= product.minStockLevel) return;

  const notification = {
    eventId: randomUUID(),
    dedupeKey: `low-stock:${product._id}`,
    type: 'warning',
    title: 'Low-stock warning',
    message: `${product.name} has ${availableMetres} m available against a ${product.minStockLevel} m minimum.`,
    productId: String(product._id),
    rollId: '',
    sourceClientId
  };
  try {
    const saved = await Notification.create(notification);
    io.emit('notification:new', {
      id: String(saved._id),
      type: saved.type,
      title: saved.title,
      message: saved.message,
      productId: saved.productId,
      rollId: saved.rollId,
      sourceClientId: saved.sourceClientId,
      createdAt: saved.createdAt,
      read: saved.isRead
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
};

const publishChange = async (req, eventNames, payload, notification) => {
  const io = req.app.get('io');
  if (!io) return;

  const eventPayload = {
    ...payload,
    sourceClientId: req.get?.('x-client-id') || req.headers?.['x-client-id'] || '',
    occurredAt: new Date().toISOString()
  };
  eventNames.forEach((eventName) => io.emit(eventName, eventPayload));

  if (notification) {
    const eventId = randomUUID();
    try {
      const saved = await Notification.create({
        ...notification,
        productId: payload.productId || '',
        rollId: payload.rollCode || '',
        sourceClientId: eventPayload.sourceClientId,
        eventId
      });
      io.emit('notification:new', {
        id: String(saved._id),
        type: saved.type,
        title: saved.title,
        message: saved.message,
        productId: saved.productId,
        rollId: saved.rollId,
        sourceClientId: saved.sourceClientId,
        createdAt: saved.createdAt,
        read: saved.isRead
      });
    } catch (error) {
      console.error('Unable to persist real-time notification:', error);
    }
  }

  if (payload.productId && eventNames.includes('lowstock:updated')) {
    try {
      await emitLowStockWarning(io, payload.productId, eventPayload.sourceClientId);
    } catch (error) {
      console.error('Unable to evaluate low-stock notification:', error);
    }
  }
};

module.exports = publishChange;
