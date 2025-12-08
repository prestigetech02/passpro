-- Airtime and Data Transactions Table
-- Tracks airtime recharge and internet data purchases

CREATE TABLE IF NOT EXISTS airtime_data_transactions (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    type ENUM('airtime', 'data') NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    network ENUM('MTN', 'AIRTEL', 'GLO', 'ETISALAT') NOT NULL,
    data_plan VARCHAR(100) NULL, -- For data purchases (e.g., "1GB", "2GB")
    transaction_id VARCHAR(255) NULL, -- Provider's transaction ID
    status ENUM('pending', 'success', 'failed', 'processing') DEFAULT 'pending',
    provider_response JSON NULL, -- Full provider response
    error_message TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_type (type),
    INDEX idx_status (status),
    INDEX idx_transaction_id (transaction_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;



