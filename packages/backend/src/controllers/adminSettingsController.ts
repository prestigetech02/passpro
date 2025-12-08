import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { SettingsModel } from '../models/Settings';
import { uploadFile } from '../services/cloudinaryService';

/**
 * Get all settings
 * @route   GET /api/v1/admin/settings
 * @access  Private (Admin only)
 */
export const getAllSettings = async (req: AuthRequest, res: Response) => {
  try {
    const { category } = req.query;
    const settings = await SettingsModel.findAll(
      category as string | undefined
    );

    res.json({
      success: true,
      data: settings,
    });
  } catch (error: any) {
    console.error('Get all settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get settings',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get setting by key
 * @route   GET /api/v1/admin/settings/:key
 * @access  Private (Admin only)
 */
export const getSettingByKey = async (req: AuthRequest, res: Response) => {
  try {
    const { key } = req.params;
    const setting = await SettingsModel.findByKey(key);

    if (!setting) {
      return res.status(404).json({
        success: false,
        message: 'Setting not found',
      });
    }

    res.json({
      success: true,
      data: setting,
    });
  } catch (error: any) {
    console.error('Get setting by key error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get setting',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Update setting by key (creates if doesn't exist)
 * @route   PUT /api/v1/admin/settings/:key
 * @access  Private (Admin only)
 */
export const updateSetting = async (req: AuthRequest, res: Response) => {
  try {
    const { key } = req.params;
    const { value, description } = req.body;

    if (value === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Value is required',
      });
    }

    // Check if setting exists
    const existing = await SettingsModel.findByKey(key);
    
    let updated;
    if (!existing) {
      // Create the setting if it doesn't exist (upsert behavior)
      // Determine type from value
      let type: 'string' | 'number' | 'boolean' | 'json' = 'string';
      if (typeof value === 'boolean') {
        type = 'boolean';
      } else if (typeof value === 'number') {
        type = 'number';
      } else if (typeof value === 'object') {
        type = 'json';
      }

      // Determine category from key prefix
      let category: string | undefined;
      if (key.startsWith('home_banner') || key.startsWith('event_detail_banner') || key.startsWith('banner_') || key.startsWith('middle_banner')) {
        category = 'advertisements';
      } else if (key.startsWith('maintenance_') || key.startsWith('min_app_version') || key.startsWith('force_update') || key.startsWith('commission_rate')) {
        category = 'platform';
      } else if (key.startsWith('signup_bonus')) {
        category = 'points';
      } else if (key.startsWith('feature_')) {
        category = 'features';
      } else if (key.startsWith('min_withdrawal') || key.startsWith('withdrawal_fee') || key === 'currency') {
        category = 'wallet';
      }

      updated = await SettingsModel.setValue(key, value, {
        description,
        type,
        category,
      });
    } else {
      // Update existing setting
      updated = await SettingsModel.updateByKey(key, {
        value: String(value),
        description,
      });
    }

    if (!updated) {
      return res.status(500).json({
        success: false,
        message: 'Failed to update setting',
      });
    }

    res.json({
      success: true,
      message: 'Setting updated successfully',
      data: updated,
    });
  } catch (error: any) {
    console.error('Update setting error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update setting',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Create or update setting (upsert)
 * @route   POST /api/v1/admin/settings
 * @access  Private (Admin only)
 */
export const upsertSetting = async (req: AuthRequest, res: Response) => {
  try {
    const { key, value, description, type, category } = req.body;

    if (!key || value === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Key and value are required',
      });
    }

    const setting = await SettingsModel.setValue(key, value, {
      description,
      type: type || 'string',
      category,
    });

    res.json({
      success: true,
      message: 'Setting saved successfully',
      data: setting,
    });
  } catch (error: any) {
    console.error('Upsert setting error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save setting',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Upload image for banner/advertisement
 * @route   POST /api/v1/admin/settings/upload-image
 * @access  Private (Admin only)
 */
export const uploadImage = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file provided',
      });
    }

    // Upload to Cloudinary in banners folder
    const uploadResult = await uploadFile(req.file, 'passpro/banners', 5);

    res.json({
      success: true,
      message: 'Image uploaded successfully',
      data: {
        url: uploadResult.secure_url,
        public_id: uploadResult.public_id,
      },
    });
  } catch (error: any) {
    console.error('Image upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload image',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

