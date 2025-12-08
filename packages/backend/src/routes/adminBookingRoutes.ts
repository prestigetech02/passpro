import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import {
  getAllBookings,
  getBookingStats,
  getBookingById,
  resendTicket,
} from '../controllers/adminBookingController';

const router = Router();

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('admin'));

/**
 * @route   GET /api/v1/admin/bookings
 * @desc    Get all bookings with filters
 * @access  Private (Admin)
 */
router.get('/', getAllBookings);

/**
 * @route   GET /api/v1/admin/bookings/stats
 * @desc    Get booking statistics
 * @access  Private (Admin)
 */
router.get('/stats', getBookingStats);

/**
 * @route   GET /api/v1/admin/bookings/:id
 * @desc    Get booking by ID
 * @access  Private (Admin)
 */
router.get('/:id', getBookingById);

/**
 * @route   POST /api/v1/admin/bookings/:id/resend
 * @desc    Resend ticket to user (with optional recipient details)
 * @access  Private (Admin)
 */
router.post('/:id/resend', resendTicket);

export default router;


