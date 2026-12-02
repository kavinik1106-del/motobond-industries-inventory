const { body, param, query } = require('express-validator');

const createEnquiryValidators = [
  body('customerName').trim().notEmpty().withMessage('Customer name is required').isLength({ max: 100 }),
  body('companyName').trim().notEmpty().withMessage('Company name is required').isLength({ max: 160 }),
  body('email').trim().normalizeEmail().isEmail().withMessage('Enter a valid email address').isLength({ max: 160 }),
  body('phone')
    .trim()
    .notEmpty().withMessage('Phone number is required')
    .isLength({ min: 7, max: 30 })
    .matches(/^[+()\d.\-\s]+$/).withMessage('Enter a valid phone number')
    .bail()
    .custom((value) => {
      const digits = value.replace(/\D/g, '').length;
      return digits >= 7 && digits <= 15;
    }).withMessage('Phone number must contain between 7 and 15 digits'),
  body('product').isMongoId().withMessage('Select an active product'),
  body('requiredQuantity')
    .optional({ values: 'undefined' })
    .isFloat({ gt: 0 }).withMessage('Required quantity must be greater than zero')
    .toFloat(),
  body('message').trim().notEmpty().withMessage('Message is required').isLength({ max: 2000 })
];

const listEnquiryValidators = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100').toInt(),
  query('search').optional().trim().isLength({ max: 120 }).withMessage('Search must be 120 characters or fewer'),
  query('status').optional().isIn(['NEW', 'UNDER_REVIEW', 'RESPONDED', 'CLOSED']).withMessage('Invalid enquiry status'),
  query('sort').optional().isIn(['newest', 'oldest']).withMessage('Sort must be newest or oldest'),
  query('from').optional().isISO8601().withMessage('Start date must be a valid date'),
  query('to').optional().isISO8601().withMessage('End date must be a valid date'),
  query('to').custom((to, { req }) => {
    if (to && req.query.from && to < req.query.from) throw new Error('End date must not be before start date');
    return true;
  })
];

const detailEnquiryValidators = [
  param('id').isMongoId().withMessage('Enquiry ID is invalid')
];

const updateEnquiryStatusValidators = [
  ...detailEnquiryValidators,
  body('status').isIn(['NEW', 'UNDER_REVIEW', 'RESPONDED', 'CLOSED']).withMessage('Invalid enquiry status')
];

const updateEnquiryNotesValidators = [
  ...detailEnquiryValidators,
  body('adminNotes').isString().withMessage('Admin notes must be text').trim().isLength({ max: 5000 }).withMessage('Admin notes must be 5,000 characters or fewer')
];

const updateEnquiryFollowUpValidators = [
  ...detailEnquiryValidators,
  body('followUpAt')
    .exists().withMessage('Follow-up date or null is required')
    .bail()
    .optional({ nullable: true })
    .isISO8601().withMessage('Follow-up date must be a valid date')
];

module.exports = {
  createEnquiryValidators,
  listEnquiryValidators,
  detailEnquiryValidators,
  updateEnquiryStatusValidators,
  updateEnquiryNotesValidators,
  updateEnquiryFollowUpValidators
};
