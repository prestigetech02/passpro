-- Add Two-Factor Authentication fields to users table
ALTER TABLE users 
ADD COLUMN two_factor_enabled BOOLEAN DEFAULT FALSE,
ADD COLUMN two_factor_secret VARCHAR(255) NULL,
ADD INDEX idx_two_factor_enabled (two_factor_enabled);

