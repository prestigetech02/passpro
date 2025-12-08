import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import {
  broadcastToAllUsers,
  broadcastToOrganizers,
  broadcastToEventAttendees,
  broadcastToAllEventAttendees,
  broadcastToCustomUsers,
  getAllBroadcasts,
  getAllNotifications,
  getNotificationStats,
} from '../controllers/adminNotificationController';

const router = Router();

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('admin'));

// Broadcast endpoints
router.post('/broadcast/all-users', broadcastToAllUsers);
router.post('/broadcast/organizers', broadcastToOrganizers);
router.post('/broadcast/event-attendees', broadcastToEventAttendees);
router.post('/broadcast/all-event-attendees', broadcastToAllEventAttendees);
router.post('/broadcast/custom', broadcastToCustomUsers);

// History and management endpoints
router.get('/broadcasts', getAllBroadcasts);
router.get('/all', getAllNotifications);
router.get('/stats', getNotificationStats);

export default router;

