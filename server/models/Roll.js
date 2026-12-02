const mongoose = require('mongoose');

const rollSchema = new mongoose.Schema(
  {
    rollId: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 50 },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase', required: true, index: true },
    originalLength: { type: Number, required: true, min: 0 },
    remainingLength: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['AVAILABLE', 'EMPTY', 'DAMAGED'], default: 'AVAILABLE', index: true },
    purchaseDate: { type: Date, required: true },
    purchasePricePerMetre: { type: Number, required: true, min: 0 }
  },
  { timestamps: true }
);

rollSchema.index({ product: 1, status: 1, remainingLength: -1 });
rollSchema.index({ vendor: 1, purchaseDate: -1 });

module.exports = mongoose.model('Roll', rollSchema);
