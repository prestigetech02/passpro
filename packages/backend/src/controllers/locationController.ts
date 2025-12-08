import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { UserModel } from '../models/User';

/**
 * Update user location
 * @route   POST /api/v1/profile/location
 * @access  Private
 */
export const updateLocation = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { latitude, longitude, locationSharingEnabled } = req.body;

    // Validate coordinates
    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required',
      });
    }

    // Validate coordinate ranges
    if (latitude < -90 || latitude > 90) {
      return res.status(400).json({
        success: false,
        message: 'Invalid latitude. Must be between -90 and 90',
      });
    }

    if (longitude < -180 || longitude > 180) {
      return res.status(400).json({
        success: false,
        message: 'Invalid longitude. Must be between -180 and 180',
      });
    }

    // Update user location
    const updateData: any = {
      location_latitude: latitude,
      location_longitude: longitude,
    };

    if (locationSharingEnabled !== undefined) {
      updateData.location_sharing_enabled = locationSharingEnabled;
    }

    await UserModel.update(req.user.id, updateData);

    const updatedUser = await UserModel.findById(req.user.id);

    res.json({
      success: true,
      message: 'Location updated successfully',
      data: {
        location_latitude: updatedUser?.location_latitude,
        location_longitude: updatedUser?.location_longitude,
        location_updated_at: updatedUser?.location_updated_at,
        location_sharing_enabled: updatedUser?.location_sharing_enabled,
      },
    });
  } catch (error: any) {
    console.error('Update location error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update location',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get user location (own location only)
 * @route   GET /api/v1/profile/location
 * @access  Private
 */
export const getLocation = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const user = await UserModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      data: {
        location_latitude: user.location_latitude,
        location_longitude: user.location_longitude,
        location_updated_at: user.location_updated_at,
        location_sharing_enabled: user.location_sharing_enabled,
      },
    });
  } catch (error: any) {
    console.error('Get location error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get location',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Toggle location sharing
 * @route   PUT /api/v1/profile/location/sharing
 * @access  Private
 */
export const toggleLocationSharing = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'enabled must be a boolean',
      });
    }

    await UserModel.update(req.user.id, {
      location_sharing_enabled: enabled,
    });

    res.json({
      success: true,
      message: `Location sharing ${enabled ? 'enabled' : 'disabled'}`,
      data: {
        location_sharing_enabled: enabled,
      },
    });
  } catch (error: any) {
    console.error('Toggle location sharing error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to toggle location sharing',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

