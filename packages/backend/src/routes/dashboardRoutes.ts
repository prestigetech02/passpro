import express from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { getDashboardStats, subscribeToRealtimeUpdates } from '../controllers/dashboardController';

const router = express.Router();

/**
 * @route   GET /api/v1/dashboard/stats
 * @desc    Get dashboard statistics (Admin only)
 * @access  Private (Admin only)
 */
router.get('/stats', authenticate, authorize('admin'), getDashboardStats);

/**
 * @route   GET /api/v1/dashboard/realtime
 * @desc    Subscribe to real-time dashboard updates
 * @access  Private (Admin only)
 */
router.get('/realtime', authenticate, authorize('admin'), subscribeToRealtimeUpdates);

export default router;

