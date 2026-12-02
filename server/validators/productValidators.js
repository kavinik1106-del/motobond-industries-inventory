const { body } = require('express-validator');

const productFields = [
  body('name').trim().notEmpty().isLength({ max: 160 }),
  body('sku').trim().notEmpty().isLength({ max: 50 }),
  body('category').trim().notEmpty().isLength({ max: 100 }),
  body('width').isFloat({ min: 0.1 }),
  body('thickness').isFloat({ min: 0.1 }),
  body('brand').trim().notEmpty().isLength({ max: 100 }),
  body('standardRollLength').isFloat({ min: 0.1 }),
  body('purchasePrice').isFloat({ min: 0 }),
  body('sellingPrice').isFloat({ min: 0 }),
  body('minStockLevel').optional().isFloat({ min: 0 })
];

module.exports = { productFields };
