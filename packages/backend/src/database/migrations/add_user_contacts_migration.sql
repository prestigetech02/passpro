-- User Contacts Table
-- Stores synced contacts (hashed phone numbers) for matching with registered users
CREATE TABLE IF NOT EXISTS user_contacts (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    hashed_phone_number VARCHAR(255) NOT NULL,
    contact_name VARCHAR(255) NULL,
    is_matched BOOLEAN DEFAULT FALSE,
    matched_user_id VARCHAR(36) NULL,
    synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_matched_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (matched_user_id) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE KEY unique_user_contact (user_id, hashed_phone_number),
    INDEX idx_user_id (user_id),
    INDEX idx_hashed_phone (hashed_phone_number),
    INDEX idx_matched_user (matched_user_id),
    INDEX idx_is_matched (is_matched)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add contacts_sync_enabled field to users table
ALTER TABLE users 
ADD COLUMN contacts_sync_enabled BOOLEAN DEFAULT FALSE;

-- Add index for contacts_sync_enabled
CREATE INDEX idx_contacts_sync_enabled ON users(contacts_sync_enabled);

