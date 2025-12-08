-- Promotion Plans Migration
-- Creates the promotion_plans table for managing event promotion plans

CREATE TABLE IF NOT EXISTS promotion_plans (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    duration_days INT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    description TEXT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_is_active (is_active),
    INDEX idx_display_order (display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert default promotion plans (only if they don't exist)
INSERT IGNORE INTO promotion_plans (id, name, duration_days, amount, description, display_order) VALUES
(UUID(), 'Daily', 1, 2000.00, 'Feature your event for 1 day', 1),
(UUID(), 'Weekly', 7, 5000.00, 'Feature your event for 7 days', 2),
(UUID(), 'Monthly', 30, 15000.00, 'Feature your event for 30 days', 3),
(UUID(), 'Biannually', 180, 80000.00, 'Feature your event for 6 months', 4);

