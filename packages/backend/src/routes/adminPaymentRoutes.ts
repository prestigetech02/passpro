import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import {
  getPaymentStats,
  getRevenueTransactions,
} from '../controllers/adminPaymentController';

const router = Router();

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('admin'));

// Payment analytics endpoints
router.get('/stats', getPaymentStats);
router.get('/transactions', getRevenueTransactions);

export default router;

