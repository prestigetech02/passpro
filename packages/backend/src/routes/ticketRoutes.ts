import { Router } from 'express';
import {
  createTicket,
  getTicket,
  getEventTickets,
  updateTicket,
  deleteTicket,
  getAllTickets,
} from '../controllers/ticketController';
import { verifyTicket } from '../controllers/ticketVerificationController';
import { createTicketValidator, updateTicketValidator } from '../validators/ticketValidator';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

/**
 * @route   GET /api/v1/tickets
 * @desc    Get all tickets (admin only)
 * @access  Private (Admin)
 */
router.get('/', authenticate, authorize('admin'), getAllTickets);

/**
 * @route   GET /api/v1/tickets/event/:eventId
 * @desc    Get all tickets for an event
 * @access  Public
 */
router.get('/event/:eventId', getEventTickets);

/**
 * @route   GET /api/v1/tickets/:id
 * @desc    Get ticket by ID
 * @access  Public
 */
router.get('/:id', getTicket);

/**
 * @route   POST /api/v1/tickets
 * @desc    Create new ticket
 * @access  Private (Organizer/Admin)
 */
router.post('/', authenticate, authorize('organizer', 'admin'), createTicketValidator, createTicket);

/**
 * @route   PUT /api/v1/tickets/:id
 * @desc    Update ticket
 * @access  Private (Organizer/Admin - own events only)
 */
router.put('/:id', authenticate, authorize('organizer', 'admin'), updateTicketValidator, updateTicket);

/**
 * @route   DELETE /api/v1/tickets/:id
 * @desc    Delete ticket
 * @access  Private (Organizer/Admin - own events only)
 */
router.delete('/:id', authenticate, authorize('organizer', 'admin'), deleteTicket);

/**
 * @route   POST /api/v1/tickets/verify
 * @desc    Verify ticket QR code (for event check-in)
 * @access  Private (Organizer/Admin)
 */
router.post('/verify', authenticate, authorize('organizer', 'admin'), verifyTicket);

export default router;

