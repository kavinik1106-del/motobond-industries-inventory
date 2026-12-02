const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['RECEIPT', 'CUT', 'ADJUSTMENT', 'DAMAGE'], required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    roll: { type: mongoose.Schema.Types.ObjectId, ref: 'Roll', required: true, index: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', default: null, index: true },
    lengthChanged: { type: Number, required: true },
    remainingAfter: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    invoiceNumber: { type: String, trim: true, maxlength: 100, default: '' },
    purchaseDate: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now, immutable: true, index: true }
  },
  { timestamps: false, strict: true }
);

transactionSchema.index({ type: 1, createdAt: -1 });
transactionSchema.index({ product: 1, createdAt: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
