const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    contactPerson: { type: String, trim: true, maxlength: 100, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 160, default: '' },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    address: { type: String, trim: true, maxlength: 300, default: '' },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

vendorSchema.index({ name: 1 });
vendorSchema.index({ isActive: 1, name: 1 });

module.exports = mongoose.model('Vendor', vendorSchema);
