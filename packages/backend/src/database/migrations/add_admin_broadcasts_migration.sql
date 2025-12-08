-- Admin Broadcasts Table
-- Tracks admin-initiated broadcast notifications for management and history

CREATE TABLE IF NOT EXISTS admin_broadcasts (
    id VARCHAR(36) PRIMARY KEY,
    admin_id VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    broadcast_type ENUM('all_users', 'organizers', 'event_attendees', 'all_event_attendees', 'custom') NOT NULL,
    target_event_id VARCHAR(36) NULL, -- For event_attendees type
    target_user_ids JSON NULL, -- For custom type or specific users
    notification_type VARCHAR(100) DEFAULT 'admin_broadcast',
    data JSON NULL, -- Additional notification data
    status ENUM('pending', 'sending', 'completed', 'failed') DEFAULT 'pending',
    total_recipients INT DEFAULT 0,
    success_count INT DEFAULT 0,
    failure_count INT DEFAULT 0,
    scheduled_at DATETIME NULL, -- For scheduled broadcasts (future feature)
    sent_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (target_event_id) REFERENCES events(id) ON DELETE SET NULL,
    INDEX idx_admin_id (admin_id),
    INDEX idx_broadcast_type (broadcast_type),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at),
    INDEX idx_target_event_id (target_event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

