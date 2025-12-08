-- Event Analytics Migration
-- This migration adds tables and columns for event analytics tracking

-- Add analytics columns to events table
ALTER TABLE events 
ADD COLUMN IF NOT EXISTS total_views INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_ticket_sales INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_revenue DECIMAL(10, 2) DEFAULT 0.00;

-- Event Analytics Events Table - Track individual analytics events
CREATE TABLE IF NOT EXISTS event_analytics_events (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NULL, -- NULL for anonymous views
    event_type ENUM('view', 'ticket_view', 'purchase', 'share', 'bookmark', 'chat_message', 'refund') NOT NULL,
    metadata JSON NULL, -- Additional event-specific data (e.g., ticket_id, platform, etc.)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_event_id (event_id),
    INDEX idx_user_id (user_id),
    INDEX idx_event_type (event_type),
    INDEX idx_created_at (created_at),
    INDEX idx_event_date (event_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Event Analytics Table - Store aggregated daily analytics data
CREATE TABLE IF NOT EXISTS event_analytics (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    date DATE NOT NULL,
    views INT DEFAULT 0,
    unique_views INT DEFAULT 0,
    ticket_views INT DEFAULT 0,
    ticket_sales INT DEFAULT 0,
    revenue DECIMAL(10, 2) DEFAULT 0.00,
    refunds INT DEFAULT 0,
    refund_amount DECIMAL(10, 2) DEFAULT 0.00,
    shares INT DEFAULT 0,
    bookmarks INT DEFAULT 0,
    chat_messages INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    UNIQUE KEY unique_event_date (event_id, date),
    INDEX idx_event_id (event_id),
    INDEX idx_date (date),
    INDEX idx_event_date_range (event_id, date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Event Analytics Snapshots Table - Historical snapshots for trend analysis
CREATE TABLE IF NOT EXISTS event_analytics_snapshots (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    snapshot_type ENUM('hourly', 'daily', 'weekly', 'monthly') NOT NULL,
    snapshot_date DATETIME NOT NULL,
    metrics JSON NOT NULL, -- Store all metrics as JSON
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    INDEX idx_event_snapshot (event_id, snapshot_type, snapshot_date),
    INDEX idx_snapshot_type_date (snapshot_type, snapshot_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Event Traffic Sources Table - Track where traffic comes from
CREATE TABLE IF NOT EXISTS event_traffic_sources (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    source_type ENUM('direct', 'search', 'social', 'referral', 'email', 'sms', 'influencer', 'other') NOT NULL,
    source_name VARCHAR(255) NULL, -- e.g., 'google', 'facebook', 'twitter', influencer_id
    views INT DEFAULT 0,
    conversions INT DEFAULT 0, -- Ticket purchases from this source
    revenue DECIMAL(10, 2) DEFAULT 0.00,
    date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    UNIQUE KEY unique_event_source_date (event_id, source_type, source_name, date),
    INDEX idx_event_id (event_id),
    INDEX idx_source_type (source_type),
    INDEX idx_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


