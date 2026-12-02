const { body } = require('express-validator');

const receiptValidators = [
  body('product').isMongoId().withMessage('Valid product ID is required'),
  body('vendor').isMongoId().withMessage('Valid vendor ID is required'),
  body('numberOfRolls').isInt({ min: 1, max: 1000 }).withMessage('Number of rolls must be between 1 and 1000'),
  body('lengthPerRoll').isFloat({ min: 0.1 }).withMessage('Length per roll must be greater than zero'),
  body('purchaseDate').isISO8601().toDate(),
  body('invoiceNumber').trim().notEmpty().isLength({ max: 100 }),
  body('purchasePrice').isFloat({ min: 0 }).withMessage('Purchase price must be zero or greater'),
  body('notes').optional().trim().isLength({ max: 500 })
];

const cutValidators = [
  body('roll').isMongoId().withMessage('Valid roll ID is required'),
  body('cutLength').isFloat({ min: 0.0001 }).withMessage('Cut length must be greater than zero'),
  body('notes').optional().trim().isLength({ max: 500 })
];

const damageValidators = [
  body('roll').isMongoId().withMessage('Valid roll ID is required'),
  body('damagedLength').isFloat({ min: 0.0001 }).withMessage('Damaged length must be greater than zero'),
  body('notes').optional().trim().isLength({ max: 500 })
];

const adjustmentValidators = [
  body('roll').isMongoId().withMessage('Valid roll ID is required'),
  body('newRemainingLength').isFloat({ min: 0 }).withMessage('New remaining length must be zero or greater'),
  body('reason').trim().notEmpty().isLength({ min: 2, max: 500 }).withMessage('Adjustment reason is required')
];

module.exports = { receiptValidators, cutValidators, damageValidators, adjustmentValidators };
