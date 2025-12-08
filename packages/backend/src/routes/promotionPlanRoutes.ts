import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  getPromotionPlans,
  getPromotionPlanById,
  createPromotionPlan,
  updatePromotionPlan,
  deletePromotionPlan,
  activatePromotionPlan,
} from '../controllers/promotionPlanController';

const router = Router();

// Public routes
router.get('/', getPromotionPlans);
router.get('/:id', getPromotionPlanById);

// Organizer routes (require authentication)
router.post('/activate', authenticate, activatePromotionPlan);

// Admin routes (require authentication)
router.post('/', authenticate, createPromotionPlan);
router.put('/:id', authenticate, updatePromotionPlan);
router.delete('/:id', authenticate, deletePromotionPlan);

export default router;

