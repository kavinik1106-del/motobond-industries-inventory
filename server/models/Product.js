const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    sku: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 50 },
    category: { type: String, required: true, trim: true, maxlength: 100 },
    width: { type: Number, required: true, min: 0.1 },
    thickness: { type: Number, required: true, min: 0.1 },
    brand: { type: String, required: true, trim: true, maxlength: 100 },
    standardRollLength: { type: Number, required: true, min: 0.1 },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    minStockLevel: { type: Number, required: true, min: 0, default: 100 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.index({ name: 'text', sku: 'text', category: 'text', brand: 'text' });
productSchema.index({ isActive: 1, category: 1 });

module.exports = mongoose.model('Product', productSchema);
