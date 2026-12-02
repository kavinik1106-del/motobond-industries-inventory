const mongoose = require('mongoose');

const enquirySchema = new mongoose.Schema(
  {
    enquiryNumber: {
      type: String,
      trim: true,
      maxlength: 30,
      validate: {
        validator: (value) => !value || /^MB-ENQ-\d{4}-\d{4,}$/.test(value),
        message: 'Enquiry reference must use the MB-ENQ-YYYY-NNNN format'
      }
    },
    customerName: {
      type: String,
      trim: true,
      maxlength: 100,
      required: function requireNewEnquiryName() { return this.isNew; }
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 160,
      required: function requireNewEnquiryCompany() { return this.isNew; }
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 160,
      validate: {
        validator: function validateEnquiryEmail(value) {
          return !this.isNew || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        },
        message: 'Enter a valid email address'
      },
      required: function requireNewEnquiryEmail() { return this.isNew; }
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      validate: {
        validator: function validateEnquiryPhone(value) {
          if (!this.isNew) return true;
          const digits = String(value || '').replace(/\D/g, '').length;
          return /^[+()\d.\-\s]+$/.test(value) && digits >= 7 && digits <= 15;
        },
        message: 'Phone number must contain between 7 and 15 digits'
      },
      required: function requireNewEnquiryPhone() { return this.isNew; }
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: function requireNewEnquiryProduct() { return this.isNew; }
    },
    requiredQuantity: { type: Number, min: 0.01 },
    message: {
      type: String,
      trim: true,
      maxlength: 2000,
      required: function requireNewEnquiryMessage() { return this.isNew; }
    },
    status: {
      type: String,
      enum: ['NEW', 'UNDER_REVIEW', 'RESPONDED', 'CLOSED'],
      default: 'NEW',
      index: true
    },
    adminNotes: { type: String, trim: true, maxlength: 5000, default: '' },
    followUpAt: { type: Date, default: null },
    name: { type: String, trim: true, maxlength: 100 },
    company: { type: String, trim: true, maxlength: 160 }
  },
  { timestamps: true }
);

enquirySchema.index(
  { enquiryNumber: 1 },
  { unique: true, partialFilterExpression: { enquiryNumber: { $type: 'string' } } }
);
enquirySchema.index({ createdAt: -1 });
enquirySchema.index({ email: 1 });
enquirySchema.index({ status: 1, createdAt: -1 });
enquirySchema.index({ product: 1 });

module.exports = mongoose.model('Enquiry', enquirySchema);
