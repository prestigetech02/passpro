import { Router } from 'express';
import { getPublicSettings } from '../controllers/settingsController';

const router = Router();

/**
 * @route   GET /api/v1/settings
 * @desc    Get public settings for mobile app
 * @access  Public
 */
router.get('/', getPublicSettings);

export default router;

