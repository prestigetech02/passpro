import { Router } from 'express';
import {
  addBookmark,
  removeBookmark,
  toggleBookmark,
  getBookmarkedEvents,
  checkBookmarkStatus,
} from '../controllers/bookmarkController';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * @route   POST /api/v1/bookmarks/:eventId
 * @desc    Add event to favorites
 * @access  Private
 */
router.post('/:eventId', authenticate, addBookmark);

/**
 * @route   DELETE /api/v1/bookmarks/:eventId
 * @desc    Remove event from favorites
 * @access  Private
 */
router.delete('/:eventId', authenticate, removeBookmark);

/**
 * @route   PUT /api/v1/bookmarks/:eventId/toggle
 * @desc    Toggle bookmark (add if not exists, remove if exists)
 * @access  Private
 */
router.put('/:eventId/toggle', authenticate, toggleBookmark);

/**
 * @route   GET /api/v1/bookmarks
 * @desc    Get all bookmarked events for authenticated user
 * @access  Private
 */
router.get('/', authenticate, getBookmarkedEvents);

/**
 * @route   GET /api/v1/bookmarks/:eventId/status
 * @desc    Check if event is bookmarked by authenticated user
 * @access  Private
 */
router.get('/:eventId/status', authenticate, checkBookmarkStatus);

export default router;

