const router = require('express').Router();
const controller = require('../controllers/inventoryController');
const validate = require('../middleware/validateMiddleware');
const {
  receiptValidators,
  cutValidators,
  damageValidators,
  adjustmentValidators
} = require('../validators/inventoryValidators');

router.get('/', controller.getInventory);
router.get('/product/:id', controller.getProductInventory);
router.post('/receipt', receiptValidators, validate, controller.receiveStock);
router.post('/cut', cutValidators, validate, controller.cutRoll);
router.post('/damage', damageValidators, validate, controller.damageRoll);
router.post('/adjustment', adjustmentValidators, validate, controller.adjustRoll);

module.exports = router;
