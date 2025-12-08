import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import {
  getAllSupportTickets,
  getSupportTicket,
  updateSupportTicket,
  addSupportTicketReply,
  deleteSupportTicket,
  createSupportTicket,
  getUserSupportTickets,
  getUserSupportTicket,
  addUserSupportTicketReply,
} from '../controllers/supportTicketController';

const router = Router();

/**
 * @route   POST /api/v1/support-tickets
 * @desc    Create support ticket (User)
 * @access  Private
 */
router.post('/', authenticate, createSupportTicket);

/**
 * @route   GET /api/v1/support-tickets/my
 * @desc    Get user's support tickets
 * @access  Private
 */
router.get('/my', authenticate, getUserSupportTickets);

/**
 * @route   GET /api/v1/support-tickets
 * @desc    Get all support tickets (Admin only)
 * @access  Private (Admin)
 */
router.get('/', authenticate, authorize('admin'), getAllSupportTickets);

/**
 * @route   GET /api/v1/support-tickets/:id
 * @desc    Get support ticket by ID (User or Admin)
 * @access  Private
 */
router.get('/:id', authenticate, getUserSupportTicket);

/**
 * @route   PUT /api/v1/support-tickets/:id
 * @desc    Update support ticket (Admin only)
 * @access  Private (Admin)
 */
router.put('/:id', authenticate, authorize('admin'), updateSupportTicket);

/**
 * @route   POST /api/v1/support-tickets/:id/replies
 * @desc    Add reply to support ticket (User or Admin)
 * @access  Private
 */
router.post('/:id/replies', authenticate, addUserSupportTicketReply);

/**
 * @route   DELETE /api/v1/support-tickets/:id
 * @desc    Delete support ticket (Admin only)
 * @access  Private (Admin)
 */
router.delete('/:id', authenticate, authorize('admin'), deleteSupportTicket);

export default router;

