import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import {
  getAllPointsTransactions,
  getPointsStats,
  awardPoints,
  deductPoints,
  getUserPointsDetails,
} from '../controllers/adminPointsController';

const router = Router();

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('admin'));

/**
 * @route   GET /api/v1/admin/points/transactions
 * @desc    Get all points transactions with filters
 * @access  Private (Admin)
 */
router.get('/transactions', getAllPointsTransactions);

/**
 * @route   GET /api/v1/admin/points/stats
 * @desc    Get points statistics
 * @access  Private (Admin)
 */
router.get('/stats', getPointsStats);

/**
 * @route   POST /api/v1/admin/points/award
 * @desc    Manually award points to a user
 * @access  Private (Admin)
 */
router.post('/award', awardPoints);

/**
 * @route   POST /api/v1/admin/points/deduct
 * @desc    Manually deduct points from a user
 * @access  Private (Admin)
 */
router.post('/deduct', deductPoints);

/**
 * @route   GET /api/v1/admin/points/users/:userId
 * @desc    Get user points details
 * @access  Private (Admin)
 */
router.get('/users/:userId', getUserPointsDetails);

export default router;


