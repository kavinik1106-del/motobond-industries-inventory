const router = require('express').Router();
const controller = require('../controllers/transactionController');

router.get('/', controller.getTransactions);
router.get('/:id', controller.getTransaction);

module.exports = router;
