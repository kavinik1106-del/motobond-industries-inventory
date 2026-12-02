const router = require('express').Router();
const { body } = require('express-validator');
const controller = require('../controllers/vendorController');
const validate = require('../middleware/validateMiddleware');
const { vendorFields } = require('../validators/vendorValidators');

router.get('/', controller.getVendors);
router.get('/:id', controller.getVendor);
router.post('/', vendorFields, validate, controller.createVendor);
router.put('/:id', vendorFields, validate, controller.updateVendor);
router.patch('/:id/status', [body('isActive').isBoolean()], validate, controller.updateVendorStatus);
router.get('/:id/purchases', controller.getVendorPurchases);

module.exports = router;
