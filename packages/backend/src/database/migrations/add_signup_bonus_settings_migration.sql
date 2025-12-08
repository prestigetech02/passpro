-- Migration: Add Signup Bonus Settings
-- Description: Adds default settings for signup bonus feature
-- Date: 2024

-- Insert signup bonus settings (if they don't already exist)
INSERT IGNORE INTO settings (id, `key`, value, description, type, category) VALUES
(UUID(), 'signup_bonus_enabled', 'false', 'Enable/disable signup bonus for new users', 'boolean', 'points'),
(UUID(), 'signup_bonus_amount', '100', 'Number of points to award for signup bonus', 'number', 'points');

