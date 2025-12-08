-- Points Transactions Table
-- Tracks all points movements (earned, spent, expired, refunded)
CREATE TABLE IF NOT EXISTS points_transactions (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    points INTEGER NOT NULL, -- Can be positive (earned) or negative (spent)
    transaction_type VARCHAR(50) NOT NULL, -- 'earned', 'spent', 'expired', 'refunded'
    source_type VARCHAR(50) NOT NULL, -- 'ticket_purchase', 'event_attendance', 'referral', etc.
    source_id VARCHAR(36) NULL, -- Reference to the source (event_id, ticket_purchase_id, etc.)
    description TEXT NULL,
    expires_at TIMESTAMP NULL, -- For points that expire
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_transaction_type (transaction_type),
    INDEX idx_source_type (source_type),
    INDEX idx_created_at (created_at),
    INDEX idx_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Update user_points table with additional fields
ALTER TABLE user_points 
ADD COLUMN IF NOT EXISTS lifetime_points INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS points_expiring_soon INTEGER DEFAULT 0;

