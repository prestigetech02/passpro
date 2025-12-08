import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  syncContacts,
  getMatchedContacts,
  getContacts,
  deleteContacts,
  toggleContactsSync,
} from '../controllers/contactController';

const router = Router();

// All contact routes require authentication
router.use(authenticate);

/**
 * @route   POST /api/v1/contacts/sync
 * @desc    Sync contacts (upload and match)
 * @access  Private
 */
router.post('/sync', syncContacts);

/**
 * @route   GET /api/v1/contacts/matches
 * @desc    Get matched contacts (contacts that are registered users)
 * @access  Private
 */
router.get('/matches', getMatchedContacts);

/**
 * @route   GET /api/v1/contacts
 * @desc    Get all synced contacts
 * @access  Private
 */
router.get('/', getContacts);

/**
 * @route   DELETE /api/v1/contacts
 * @desc    Delete all contacts for user
 * @access  Private
 */
router.delete('/', deleteContacts);

/**
 * @route   PUT /api/v1/contacts/sync/toggle
 * @desc    Toggle contacts sync
 * @access  Private
 */
router.put('/sync/toggle', toggleContactsSync);

export default router;

