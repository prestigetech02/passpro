import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { followOrganizer, unfollowOrganizer, toggleFollow, checkFollowStatus } from '../controllers/followController';

const router = Router();

router.use(authenticate); // All follow routes require authentication

router.post('/:organizerId', followOrganizer);
router.delete('/:organizerId', unfollowOrganizer);
router.put('/:organizerId/toggle', toggleFollow);
router.get('/:organizerId/status', checkFollowStatus);

export default router;

