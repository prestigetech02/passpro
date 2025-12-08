import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { joinCommunity, checkMembership, getMemberCount, leaveCommunity, getUserCommunities, getAllCommunities, getChatRoomMembers } from '../controllers/communityController';

const router = Router();

// Get user's communities (events they have tickets for)
router.get('/my-communities', authenticate, getUserCommunities);

// Get chat room members (must come before /:eventId routes)
router.get('/chat-room/:chatRoomId/members', authenticate, getChatRoomMembers);

// Admin route - get all communities (must come before /:eventId routes)
router.get('/', authenticate, authorize('admin'), getAllCommunities);

// Public route - get member count (no auth required)
router.get('/:eventId/member-count', getMemberCount);

// Authenticated routes
router.use(authenticate);

router.post('/:eventId/join', joinCommunity);
router.get('/:eventId/membership', checkMembership);
router.delete('/:eventId/leave', leaveCommunity);

export default router;

