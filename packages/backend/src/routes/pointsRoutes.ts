import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  getPointsBalance,
  getPointsHistory,
  getExpiringPoints,
  spendPoints,
  awardBookingSuccessPoints,
} from '../controllers/pointsController';
import {
  calculateDiscount,
  getAvailableDiscounts,
  checkExclusiveAccess,
} from '../controllers/pointsRedemptionController';

const router = Router();

// All points routes require authentication
router.use(authenticate);

/**
 * @route   GET /api/v1/points
 * @desc    Get user points balance
 * @access  Private
 */
router.get('/', getPointsBalance);

/**
 * @route   GET /api/v1/points/history
 * @desc    Get points transaction history
 * @access  Private
 */
router.get('/history', getPointsHistory);

/**
 * @route   GET /api/v1/points/expiring
 * @desc    Get expiring points
 * @access  Private
 */
router.get('/expiring', getExpiringPoints);

/**
 * @route   POST /api/v1/points/spend
 * @desc    Spend points
 * @access  Private
 */
router.post('/spend', spendPoints);

/**
 * @route   POST /api/v1/points/calculate-discount
 * @desc    Calculate discount for points
 * @access  Private
 */
router.post('/calculate-discount', calculateDiscount);

/**
 * @route   GET /api/v1/points/discounts
 * @desc    Get available discount options
 * @access  Private
 */
router.get('/discounts', getAvailableDiscounts);

/**
 * @route   GET /api/v1/points/exclusive-access/:eventId
 * @desc    Check exclusive event access
 * @access  Private
 */
router.get('/exclusive-access/:eventId', checkExclusiveAccess);

/**
 * @route   POST /api/v1/points/award-booking-success
 * @desc    Award 50 points for viewing booking success screen
 * @access  Private
 */
router.post('/award-booking-success', awardBookingSuccessPoints);

export default router;

