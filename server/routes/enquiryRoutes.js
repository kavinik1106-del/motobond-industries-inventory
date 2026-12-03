const router = require('express').Router();
const controller = require('../controllers/enquiryController');
const validate = require('../middleware/validateMiddleware');
const requireAdmin = require('../middleware/requireAdmin');

const {
  createEnquiryValidators,
  listEnquiryValidators,
  detailEnquiryValidators,
  updateEnquiryStatusValidators,
  updateEnquiryNotesValidators,
  updateEnquiryFollowUpValidators
} = require('../validators/enquiryValidators');

router.post('/', createEnquiryValidators, validate, controller.createEnquiry);
router.get('/stats', requireAdmin, controller.getEnquiryStats);
router.get('/export', requireAdmin, listEnquiryValidators, validate, controller.exportEnquiries);
router.get('/', requireAdmin, listEnquiryValidators, validate, controller.getEnquiries);
router.get('/:id', requireAdmin, detailEnquiryValidators, validate, controller.getEnquiry);
router.patch('/:id/status', requireAdmin, updateEnquiryStatusValidators, validate, controller.updateEnquiryStatus);
router.patch('/:id/notes', requireAdmin, updateEnquiryNotesValidators, validate, controller.updateEnquiryNotes);
router.patch('/:id/follow-up', requireAdmin, updateEnquiryFollowUpValidators, validate, controller.updateEnquiryFollowUp);

module.exports = router;