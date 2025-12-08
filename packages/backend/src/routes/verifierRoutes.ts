import { Router } from 'express';
import { verifierLogin, getVerifierDashboard } from '../controllers/verifierController';
import { authenticate } from '../middleware/auth';
import { loginValidator } from '../validators/authValidator';

const router = Router();

/**
 * @route   POST /api/v1/verifier/login
 * @desc    Login for verifier app (organizers only)
 * @access  Public
 */
router.post('/login', loginValidator, verifierLogin);

/**
 * @route   GET /api/v1/verifier/dashboard
 * @desc    Get verifier dashboard stats
 * @access  Private (Organizer only)
 */
router.get('/dashboard', authenticate, getVerifierDashboard);

export default router;


