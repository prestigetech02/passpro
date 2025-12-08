import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { upload } from '../middleware/upload';
import {
  getAllSettings,
  getSettingByKey,
  updateSetting,
  upsertSetting,
  uploadImage,
} from '../controllers/adminSettingsController';

const router = Router();

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('admin'));

/**
 * @route   GET /api/v1/admin/settings
 * @desc    Get all settings (optionally filtered by category)
 * @access  Private (Admin only)
 */
router.get('/', getAllSettings);

/**
 * @route   POST /api/v1/admin/settings/upload-image
 * @desc    Upload image for banners/advertisements
 * @access  Private (Admin only)
 * @note    Must be before /:key route to avoid route conflicts
 */
router.post(
  '/upload-image',
  upload.single('image'),
  (req, res, next) => {
    // Handle multer errors
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file provided',
      });
    }
    next();
  },
  uploadImage
);

/**
 * @route   POST /api/v1/admin/settings
 * @desc    Create or update setting (upsert)
 * @access  Private (Admin only)
 */
router.post('/', upsertSetting);

/**
 * @route   GET /api/v1/admin/settings/:key
 * @desc    Get setting by key
 * @access  Private (Admin only)
 */
router.get('/:key', getSettingByKey);

/**
 * @route   PUT /api/v1/admin/settings/:key
 * @desc    Update setting by key
 * @access  Private (Admin only)
 */
router.put('/:key', updateSetting);

export default router;

