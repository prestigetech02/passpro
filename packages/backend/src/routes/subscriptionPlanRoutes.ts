import { Router } from 'express';
import {
  getSubscriptionPlans,
  getSubscriptionPlanById,
  getDefaultSubscriptionPlan,
  createSubscriptionPlan,
  updateSubscriptionPlan,
  deleteSubscriptionPlan,
} from '../controllers/subscriptionPlanController';
import { authenticate } from '../middleware/auth';

const router = Router();

// Public routes
router.get('/', getSubscriptionPlans);
router.get('/default', getDefaultSubscriptionPlan);
router.get('/:id', getSubscriptionPlanById);

// Admin routes - require authentication
router.post('/', authenticate, createSubscriptionPlan);
router.put('/:id', authenticate, updateSubscriptionPlan);
router.delete('/:id', authenticate, deleteSubscriptionPlan);

export default router;

