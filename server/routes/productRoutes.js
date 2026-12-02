const router = require('express').Router();
const controller = require('../controllers/productController');
const validate = require('../middleware/validateMiddleware');
const { productFields } = require('../validators/productValidators');

router.get('/', controller.getProducts);
router.get('/categories', controller.getProductCategories);
router.get('/:id', controller.getProduct);
router.post('/', productFields, validate, controller.createProduct);
router.put('/:id', productFields, validate, controller.updateProduct);
router.patch('/:id/status', [
  require('express-validator').body('isActive').isBoolean()
], validate, controller.updateProductStatus);

module.exports = router;
