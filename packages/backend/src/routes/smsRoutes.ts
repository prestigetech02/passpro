import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  validatePhone,
  sendSingleSMS,
  getSMSDeliveryStatus,
  createSmsCampaign,
  getCampaigns,
  getCampaignDetails,
  sendSmsCampaign,
  cancelSmsCampaign,
  optOut,
  getAllMessages,
} from '../controllers/smsController';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Phone validation
router.post('/validate-phone', validatePhone);

// Send single SMS
router.post('/send', sendSingleSMS);

// Delivery status
router.get('/delivery-status/:messageId', getSMSDeliveryStatus);

// Campaigns
router.post('/campaigns', createSmsCampaign);
router.get('/campaigns', getCampaigns);
router.get('/campaigns/:id', getCampaignDetails);
router.post('/campaigns/:id/send', sendSmsCampaign);
router.delete('/campaigns/:id', cancelSmsCampaign);

// Admin: Get all SMS messages
router.get('/messages', getAllMessages);

// Opt-out
router.post('/opt-out', optOut);

export default router;


