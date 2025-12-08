import { Router } from 'express';
import {
  initializePaymentHandler,
  verifyPaymentHandler,
  paystackWebhookHandler,
  getTransactionStatusHandler,
} from '../controllers/paymentController';
import {
  initializePaymentValidator,
  verifyPaymentValidator,
} from '../validators/paymentValidator';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * @route   POST /api/v1/payments/initialize
 * @desc    Initialize payment (Paystack or Flutterwave)
 * @access  Public (can be made private with authenticate middleware)
 */
router.post('/initialize', initializePaymentValidator, initializePaymentHandler);

/**
 * @route   GET /api/v1/payments/transaction/:reference
 * @desc    Get transaction status from database (checks if webhook processed it)
 * @access  Public
 */
router.get('/transaction/:reference', getTransactionStatusHandler);

/**
 * @route   GET /api/v1/payments/verify/:reference
 * @desc    Verify payment status with payment provider
 * @access  Public
 */
router.get('/verify/:reference', verifyPaymentValidator, verifyPaymentHandler);

/**
 * @route   POST /api/v1/payments/webhook/paystack
 * @desc    Paystack webhook endpoint
 * @access  Public (webhook from Paystack)
 */
router.post('/webhook/paystack', paystackWebhookHandler);

/**
 * @route   GET /api/v1/payments/webhook/paystack
 * @desc    Test endpoint to verify webhook route is accessible
 * @access  Public (for testing)
 */
router.get('/webhook/paystack', (req, res) => {
  res.json({ 
    message: 'Webhook endpoint is accessible',
    method: 'GET (test)',
    note: 'Paystack will send POST requests to this endpoint',
    timestamp: new Date().toISOString()
  });
});

export default router;

