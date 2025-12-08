-- Migration: Add Phase 1 Settings (Advertisements, Maintenance Mode, Feature Flags)
-- Description: Adds settings for app advertisements, maintenance mode, and feature flags
-- Date: 2024

-- App Advertisements Settings
INSERT IGNORE INTO settings (id, `key`, value, description, type, category) VALUES
(UUID(), 'home_banner_enabled', 'false', 'Enable/disable home screen banner', 'boolean', 'advertisements'),
(UUID(), 'home_banner_image_url', '', 'Home screen banner image URL', 'string', 'advertisements'),
(UUID(), 'home_banner_link_url', '', 'Home screen banner link URL (event ID or external URL)', 'string', 'advertisements'),
(UUID(), 'home_banner_start_date', '', 'Home banner start date (ISO format)', 'string', 'advertisements'),
(UUID(), 'home_banner_end_date', '', 'Home banner end date (ISO format)', 'string', 'advertisements'),
(UUID(), 'home_banner_position', 'top', 'Home banner position (top, middle, bottom)', 'string', 'advertisements'),
(UUID(), 'middle_banner_enabled', 'false', 'Enable/disable middle banner (after featured events)', 'boolean', 'advertisements'),
(UUID(), 'middle_banner_image_url', '', 'Middle banner image URL', 'string', 'advertisements'),
(UUID(), 'middle_banner_link_url', '', 'Middle banner link URL (event ID or external URL)', 'string', 'advertisements'),
(UUID(), 'middle_banner_start_date', '', 'Middle banner start date (ISO format)', 'string', 'advertisements'),
(UUID(), 'middle_banner_end_date', '', 'Middle banner end date (ISO format)', 'string', 'advertisements'),
(UUID(), 'middle_banner_position', 'middle', 'Middle banner position (top, middle, bottom)', 'string', 'advertisements'),
(UUID(), 'event_detail_banner_enabled', 'false', 'Enable/disable event detail page banner', 'boolean', 'advertisements'),
(UUID(), 'event_detail_banner_image_url', '', 'Event detail page banner image URL', 'string', 'advertisements'),
(UUID(), 'event_detail_banner_link_url', '', 'Event detail page banner link URL', 'string', 'advertisements');

-- Platform Configuration Settings
INSERT IGNORE INTO settings (id, `key`, value, description, type, category) VALUES
(UUID(), 'maintenance_mode_enabled', 'false', 'Enable/disable maintenance mode', 'boolean', 'platform'),
(UUID(), 'maintenance_message', 'We are currently performing maintenance. Please check back soon.', 'Maintenance mode message', 'string', 'platform'),
(UUID(), 'min_app_version', '1.0.0', 'Minimum required app version', 'string', 'platform'),
(UUID(), 'force_update_enabled', 'false', 'Force app update for users below minimum version', 'boolean', 'platform'),
(UUID(), 'force_update_message', 'Please update the app to continue using Passpro.', 'Force update message', 'string', 'platform'),
(UUID(), 'force_update_url', '', 'App update URL (App Store/Play Store)', 'string', 'platform'),
(UUID(), 'commission_rate', '5', 'Platform commission rate percentage', 'number', 'platform');

-- Feature Flags
INSERT IGNORE INTO settings (id, `key`, value, description, type, category) VALUES
(UUID(), 'feature_wallet_enabled', 'true', 'Enable/disable wallet feature', 'boolean', 'features'),
(UUID(), 'feature_points_enabled', 'true', 'Enable/disable points/rewards feature', 'boolean', 'features'),
(UUID(), 'feature_communities_enabled', 'true', 'Enable/disable communities feature', 'boolean', 'features'),
(UUID(), 'feature_messaging_enabled', 'true', 'Enable/disable messaging feature', 'boolean', 'features'),
(UUID(), 'feature_follow_enabled', 'true', 'Enable/disable follow system', 'boolean', 'features'),
(UUID(), 'feature_airtime_data_enabled', 'true', 'Enable/disable airtime & data feature', 'boolean', 'features');

