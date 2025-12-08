-- Add is_active column to users table
-- This column tracks whether a user account is active or disabled
-- Default value is TRUE (1) for existing users, NULL is treated as active for backward compatibility
ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT TRUE AFTER contacts_sync_enabled;

-- Update existing users to be active by default
UPDATE users SET is_active = TRUE WHERE is_active IS NULL;



