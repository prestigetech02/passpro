-- Add location fields to users table for proximity features
-- Note: This migration should be run manually or via a migration runner
-- If columns already exist, you may need to comment out the ALTER TABLE statements

-- Add location_latitude column
ALTER TABLE users 
ADD COLUMN location_latitude DECIMAL(10, 8) NULL;

-- Add location_longitude column
ALTER TABLE users 
ADD COLUMN location_longitude DECIMAL(11, 8) NULL;

-- Add location_updated_at column
ALTER TABLE users 
ADD COLUMN location_updated_at TIMESTAMP NULL;

-- Add location_sharing_enabled column
ALTER TABLE users 
ADD COLUMN location_sharing_enabled BOOLEAN DEFAULT FALSE;

-- Add indexes
CREATE INDEX idx_location ON users(location_latitude, location_longitude);
CREATE INDEX idx_location_sharing ON users(location_sharing_enabled);

