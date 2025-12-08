-- Migration: Add multiple banner settings (5 banners)
-- Each banner has: enabled, image_url, link_url, start_date, end_date

INSERT IGNORE INTO settings (id, `key`, value, description, type, category) VALUES
-- Banner 1
(UUID(), 'banner_1_enabled', 'false', 'Enable/disable banner 1', 'boolean', 'advertisements'),
(UUID(), 'banner_1_image_url', '', 'Banner 1 image URL', 'string', 'advertisements'),
(UUID(), 'banner_1_link_url', '', 'Banner 1 link URL (event ID or external URL)', 'string', 'advertisements'),
(UUID(), 'banner_1_start_date', '', 'Banner 1 start date (ISO format)', 'string', 'advertisements'),
(UUID(), 'banner_1_end_date', '', 'Banner 1 end date (ISO format)', 'string', 'advertisements'),

-- Banner 2
(UUID(), 'banner_2_enabled', 'false', 'Enable/disable banner 2', 'boolean', 'advertisements'),
(UUID(), 'banner_2_image_url', '', 'Banner 2 image URL', 'string', 'advertisements'),
(UUID(), 'banner_2_link_url', '', 'Banner 2 link URL (event ID or external URL)', 'string', 'advertisements'),
(UUID(), 'banner_2_start_date', '', 'Banner 2 start date (ISO format)', 'string', 'advertisements'),
(UUID(), 'banner_2_end_date', '', 'Banner 2 end date (ISO format)', 'string', 'advertisements'),

-- Banner 3
(UUID(), 'banner_3_enabled', 'false', 'Enable/disable banner 3', 'boolean', 'advertisements'),
(UUID(), 'banner_3_image_url', '', 'Banner 3 image URL', 'string', 'advertisements'),
(UUID(), 'banner_3_link_url', '', 'Banner 3 link URL (event ID or external URL)', 'string', 'advertisements'),
(UUID(), 'banner_3_start_date', '', 'Banner 3 start date (ISO format)', 'string', 'advertisements'),
(UUID(), 'banner_3_end_date', '', 'Banner 3 end date (ISO format)', 'string', 'advertisements'),

-- Banner 4
(UUID(), 'banner_4_enabled', 'false', 'Enable/disable banner 4', 'boolean', 'advertisements'),
(UUID(), 'banner_4_image_url', '', 'Banner 4 image URL', 'string', 'advertisements'),
(UUID(), 'banner_4_link_url', '', 'Banner 4 link URL (event ID or external URL)', 'string', 'advertisements'),
(UUID(), 'banner_4_start_date', '', 'Banner 4 start date (ISO format)', 'string', 'advertisements'),
(UUID(), 'banner_4_end_date', '', 'Banner 4 end date (ISO format)', 'string', 'advertisements'),

-- Banner 5
(UUID(), 'banner_5_enabled', 'false', 'Enable/disable banner 5', 'boolean', 'advertisements'),
(UUID(), 'banner_5_image_url', '', 'Banner 5 image URL', 'string', 'advertisements'),
(UUID(), 'banner_5_link_url', '', 'Banner 5 link URL (event ID or external URL)', 'string', 'advertisements'),
(UUID(), 'banner_5_start_date', '', 'Banner 5 start date (ISO format)', 'string', 'advertisements'),
(UUID(), 'banner_5_end_date', '', 'Banner 5 end date (ISO format)', 'string', 'advertisements');

