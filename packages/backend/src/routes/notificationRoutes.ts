import { Router } from 'express';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  getUnreadCount,
} from '../controllers/notificationController';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * @route   GET /api/v1/notifications
 * @desc    Get all notifications for authenticated user
 * @access  Private (Authenticated User)
 */
router.get('/', authenticate, getNotifications);

/**
 * @route   GET /api/v1/notifications/unread-count
 * @desc    Get unread notification count
 * @access  Private (Authenticated User)
 */
router.get('/unread-count', authenticate, getUnreadCount);

/**
 * @route   PUT /api/v1/notifications/:id/read
 * @desc    Mark a notification as read
 * @access  Private (Authenticated User)
 */
router.put('/:id/read', authenticate, markNotificationAsRead);

/**
 * @route   PUT /api/v1/notifications/read-all
 * @desc    Mark all notifications as read
 * @access  Private (Authenticated User)
 */
router.put('/read-all', authenticate, markAllNotificationsAsRead);

/**
 * @route   DELETE /api/v1/notifications/:id
 * @desc    Delete a notification
 * @access  Private (Authenticated User)
 */
router.delete('/:id', authenticate, deleteNotification);

export default router;

