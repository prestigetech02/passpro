import { Router } from 'express';
import {
  getProfile,
  updateProfile,
  updateAvatar,
  changePassword,
  getTransactions,
  getTickets,
  getEventHistory,
} from '../controllers/profileController';
import {
  updateLocation,
  getLocation,
  toggleLocationSharing,
} from '../controllers/locationController';
import { updateProfileValidator, changePasswordValidator } from '../validators/profileValidator';
import { authenticate } from '../middleware/auth';
import { upload } from '../middleware/upload';

const router = Router();

/**
 * @route   GET /api/v1/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/', authenticate, getProfile);

/**
 * @route   PUT /api/v1/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/', authenticate, updateProfileValidator, updateProfile);

/**
 * @route   PUT /api/v1/profile/avatar
 * @desc    Update user avatar
 * @access  Private
 */
router.put('/avatar', authenticate, upload.single('avatar'), updateAvatar);

/**
 * @route   PUT /api/v1/profile/change-password
 * @desc    Change password
 * @access  Private
 */
router.put('/change-password', authenticate, changePasswordValidator, changePassword);

/**
 * @route   GET /api/v1/profile/transactions
 * @desc    Get user's transaction history
 * @access  Private
 */
router.get('/transactions', authenticate, getTransactions);

/**
 * @route   GET /api/v1/profile/tickets
 * @desc    Get user's purchased tickets
 * @access  Private
 */
router.get('/tickets', authenticate, getTickets);

/**
 * @route   GET /api/v1/profile/events
 * @desc    Get user's event history (attended events)
 * @access  Private
 */
router.get('/events', authenticate, getEventHistory);

/**
 * @route   POST /api/v1/profile/location
 * @desc    Update user location
 * @access  Private
 */
router.post('/location', authenticate, updateLocation);

/**
 * @route   GET /api/v1/profile/location
 * @desc    Get user location
 * @access  Private
 */
router.get('/location', authenticate, getLocation);

/**
 * @route   PUT /api/v1/profile/location/sharing
 * @desc    Toggle location sharing
 * @access  Private
 */
router.put('/location/sharing', authenticate, toggleLocationSharing);

export default router;

