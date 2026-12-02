const { body } = require('express-validator');

const vendorFields = [
  body('name').trim().notEmpty().isLength({ max: 160 }),
  body('contactPerson').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('email').optional({ checkFalsy: true }).isEmail().normalizeEmail(),
  body('phone').optional({ checkFalsy: true }).trim().isLength({ max: 30 }),
  body('address').optional({ checkFalsy: true }).trim().isLength({ max: 300 })
];

module.exports = { vendorFields };
