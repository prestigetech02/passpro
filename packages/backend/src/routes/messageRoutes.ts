import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { getMessages, createMessage, getChatRoomByEventId } from '../controllers/messageController';

const router = Router();

router.use(authenticate); // All message routes require authentication

router.get('/event/:eventId/chat-room', getChatRoomByEventId);
router.get('/:chatRoomId', getMessages);
router.post('/:chatRoomId', createMessage);

export default router;

