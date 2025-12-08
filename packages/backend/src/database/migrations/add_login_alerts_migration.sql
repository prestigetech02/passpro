-- Add login_alerts_enabled field to users table
ALTER TABLE users
ADD COLUMN login_alerts_enabled BOOLEAN DEFAULT TRUE;

-- Create user_devices table to track devices and FCM tokens
CREATE TABLE IF NOT EXISTS user_devices (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    device_id VARCHAR(255) NOT NULL, -- Unique device identifier
    device_name VARCHAR(255) NULL, -- Device name (e.g., "iPhone 14 Pro", "Samsung Galaxy S21")
    device_type VARCHAR(50) NULL, -- 'ios', 'android', 'web'
    fcm_token VARCHAR(500) NULL,
    last_login_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_device (user_id, device_id),
    INDEX idx_user_id (user_id),
    INDEX idx_device_id (device_id),
    INDEX idx_fcm_token (fcm_token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

