import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { getAdminAnalytics } from '../controllers/adminAnalyticsController';

const router = Router();

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('admin'));

// Analytics endpoints
router.get('/', getAdminAnalytics);

export default router;

