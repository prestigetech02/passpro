import { Router } from 'express';
import {
  bookTickets,
  confirmBooking,
  getMyBookings,
  getBooking,
  downloadTicketPDF,
  shareTicket,
} from '../controllers/bookingController';
import { bookTicketsValidator, confirmBookingValidator } from '../validators/bookingValidator';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * @route   POST /api/v1/bookings
 * @desc    Book tickets for an event
 * @access  Private (Authenticated users)
 */
router.post('/', authenticate, bookTicketsValidator, bookTickets);

/**
 * @route   POST /api/v1/bookings/confirm
 * @desc    Confirm booking after payment (webhook/callback)
 * @access  Public (Called by payment provider)
 */
router.post('/confirm', confirmBookingValidator, confirmBooking);

/**
 * @route   GET /api/v1/bookings
 * @desc    Get user's bookings
 * @access  Private (Authenticated users)
 */
router.get('/', authenticate, getMyBookings);

/**
 * @route   POST /api/v1/bookings/:id/share
 * @desc    Share ticket via email (generates PDF with recipient details)
 * @access  Public (No authentication required)
 */
router.post('/:id/share', shareTicket);

/**
 * @route   GET /api/v1/bookings/:id/download
 * @desc    Download ticket as PDF
 * @access  Public (No authentication required)
 */
router.get('/:id/download', downloadTicketPDF);

/**
 * @route   GET /api/v1/bookings/:id
 * @desc    Get booking by ID
 * @access  Private (Authenticated users - own bookings only)
 */
router.get('/:id', authenticate, getBooking);

export default router;

