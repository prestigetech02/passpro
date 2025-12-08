-- Migration: Add Middle Banner Settings
-- Description: Adds settings for middle banner (after featured events section)
-- Date: 2024

-- Middle Banner Settings
INSERT IGNORE INTO settings (id, `key`, value, description, type, category) VALUES
(UUID(), 'middle_banner_enabled', 'false', 'Enable/disable middle banner (after featured events)', 'boolean', 'advertisements'),
(UUID(), 'middle_banner_image_url', '', 'Middle banner image URL', 'string', 'advertisements'),
(UUID(), 'middle_banner_link_url', '', 'Middle banner link URL (event ID or external URL)', 'string', 'advertisements'),
(UUID(), 'middle_banner_start_date', '', 'Middle banner start date (ISO format)', 'string', 'advertisements'),
(UUID(), 'middle_banner_end_date', '', 'Middle banner end date (ISO format)', 'string', 'advertisements'),
(UUID(), 'middle_banner_position', 'middle', 'Middle banner position (top, middle, bottom)', 'string', 'advertisements');

