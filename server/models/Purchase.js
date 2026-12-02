const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    lengthPerRoll: { type: Number, required: true, min: 0.1 },
    purchaseDate: { type: Date, required: true },
    invoiceNumber: { type: String, required: true, trim: true, maxlength: 100 },
    purchasePrice: { type: Number, required: true, min: 0 },
    purchasePricePerMetre: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, maxlength: 500, default: '' }
  },
  { timestamps: true }
);

purchaseSchema.index({ purchaseDate: -1 });
purchaseSchema.index({ vendor: 1, purchaseDate: -1 });
purchaseSchema.index({ product: 1, purchaseDate: -1 });

module.exports = mongoose.model('Purchase', purchaseSchema);
