const router = require('express').Router();
const controller = require('../controllers/notificationController');

router.get('/', controller.getNotifications);
router.get('/unread-count', controller.getUnreadCount);
router.patch('/read-all', controller.markAllRead);
router.patch('/:id/read', controller.markNotificationRead);

module.exports = router;
