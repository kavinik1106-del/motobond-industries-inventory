const router = require('express').Router();
const controller = require('../controllers/dashboardController');

router.get('/summary', controller.getSummary);
router.get('/low-stock', controller.getLowStock);
router.get('/stock-by-category', controller.getStockByCategory);
router.get('/vendor-summary', controller.getVendorSummary);
router.get('/movements', controller.getMovements);

module.exports = router;
