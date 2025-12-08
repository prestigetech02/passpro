import { Request, Response } from 'express';
import { SettingsModel } from '../models/Settings';

/**
 * Get public settings for mobile app
 * @route   GET /api/v1/settings
 * @access  Public
 */
export const getPublicSettings = async (req: Request, res: Response) => {
  try {
    // Get all relevant settings for mobile app
    const settings = await SettingsModel.findAll();

    // Filter and format settings for mobile app
    const publicSettings: Record<string, any> = {};

    settings.forEach((setting) => {
      // Only include settings relevant to mobile app
      const mobileAppSettings = [
        // Banners (multiple banners 1-5)
        'banner_1_enabled',
        'banner_1_image_url',
        'banner_1_link_url',
        'banner_1_start_date',
        'banner_1_end_date',
        'banner_2_enabled',
        'banner_2_image_url',
        'banner_2_link_url',
        'banner_2_start_date',
        'banner_2_end_date',
        'banner_3_enabled',
        'banner_3_image_url',
        'banner_3_link_url',
        'banner_3_start_date',
        'banner_3_end_date',
        'banner_4_enabled',
        'banner_4_image_url',
        'banner_4_link_url',
        'banner_4_start_date',
        'banner_4_end_date',
        'banner_5_enabled',
        'banner_5_image_url',
        'banner_5_link_url',
        'banner_5_start_date',
        'banner_5_end_date',
        // Legacy banners (keep for backward compatibility)
        'home_banner_enabled',
        'home_banner_image_url',
        'home_banner_link_url',
        'home_banner_start_date',
        'home_banner_end_date',
        'home_banner_position',
        'middle_banner_enabled',
        'middle_banner_image_url',
        'middle_banner_link_url',
        'middle_banner_start_date',
        'middle_banner_end_date',
        'middle_banner_position',
        'event_detail_banner_enabled',
        'event_detail_banner_image_url',
        'event_detail_banner_link_url',
        // App Version
        'min_app_version',
        'force_update_enabled',
        'force_update_message',
        'force_update_url',
        // Maintenance Mode
        'maintenance_mode_enabled',
        'maintenance_message',
        // Feature Flags
        'feature_wallet_enabled',
        'feature_points_enabled',
        'feature_communities_enabled',
        'feature_messaging_enabled',
        'feature_follow_enabled',
        'feature_airtime_data_enabled',
      ];

      if (mobileAppSettings.includes(setting.key)) {
        // Convert value based on type
        let value: any = setting.value;
        if (setting.type === 'boolean') {
          value = setting.value === 'true' || setting.value === '1';
        } else if (setting.type === 'number') {
          value = parseFloat(setting.value) || 0;
        } else if (setting.type === 'json') {
          try {
            value = JSON.parse(setting.value);
          } catch {
            value = setting.value;
          }
        }

        publicSettings[setting.key] = value;
      }
    });

    // Check if home banner should be displayed (based on dates)
    if (publicSettings['home_banner_enabled'] && publicSettings['home_banner_image_url']) {
      const now = new Date();
      const startDate = publicSettings['home_banner_start_date']
        ? new Date(publicSettings['home_banner_start_date'])
        : null;
      const endDate = publicSettings['home_banner_end_date']
        ? new Date(publicSettings['home_banner_end_date'])
        : null;

      // Only include banner if current date is within range
      if (
        (startDate && now < startDate) ||
        (endDate && now > endDate)
      ) {
        publicSettings['home_banner_enabled'] = false;
      }
    }

    // Check if middle banner should be displayed (based on dates)
    if (publicSettings['middle_banner_enabled'] && publicSettings['middle_banner_image_url']) {
      const now = new Date();
      const startDate = publicSettings['middle_banner_start_date']
        ? new Date(publicSettings['middle_banner_start_date'])
        : null;
      const endDate = publicSettings['middle_banner_end_date']
        ? new Date(publicSettings['middle_banner_end_date'])
        : null;

      // Only include banner if current date is within range
      if (
        (startDate && now < startDate) ||
        (endDate && now > endDate)
      ) {
        publicSettings['middle_banner_enabled'] = false;
      }
    }

    // Check if event detail banner should be displayed
    if (publicSettings['event_detail_banner_enabled'] && publicSettings['event_detail_banner_image_url']) {
      // Event detail banner doesn't have date restrictions in the current implementation
      // You can add date checks here if needed
    }

    // Process multiple banners (1-5) and return as array
    const banners: Array<{
      imageUrl: string;
      linkUrl: string;
    }> = [];

    for (let i = 1; i <= 5; i++) {
      const enabled = publicSettings[`banner_${i}_enabled`];
      const imageUrl = publicSettings[`banner_${i}_image_url`];
      const linkUrl = publicSettings[`banner_${i}_link_url`] || '';
      const startDate = publicSettings[`banner_${i}_start_date`]
        ? new Date(publicSettings[`banner_${i}_start_date`])
        : null;
      const endDate = publicSettings[`banner_${i}_end_date`]
        ? new Date(publicSettings[`banner_${i}_end_date`])
        : null;

      if (enabled && imageUrl) {
        const now = new Date();
        // Check if banner is within date range
        const isWithinDateRange =
          (!startDate || now >= startDate) && (!endDate || now <= endDate);

        if (isWithinDateRange) {
          banners.push({
            imageUrl: imageUrl as string,
            linkUrl: linkUrl as string,
          });
        }
      }
    }

    // Add banners array to response
    publicSettings['banners'] = banners;

    res.json({
      success: true,
      data: publicSettings,
    });
  } catch (error: any) {
    console.error('Get public settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get settings',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

