-- Subscription Plans Migration
-- Creates the subscription_plans table for managing organizer subscription plans

CREATE TABLE IF NOT EXISTS subscription_plans (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    plan_type ENUM('free', 'premium') NOT NULL DEFAULT 'free',
    billing_period ENUM('monthly', 'biannually', 'annually', 'lifetime') NULL, -- NULL for free plan
    amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    description TEXT NULL,
    features JSON NULL, -- Store plan features/benefits as JSON
    restrictions JSON NULL, -- Store plan restrictions/limits as JSON (flexible for future)
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE, -- Only one plan should be default (free plan)
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_plan_type (plan_type),
    INDEX idx_billing_period (billing_period),
    INDEX idx_is_active (is_active),
    INDEX idx_is_default (is_default),
    INDEX idx_display_order (display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert default subscription plans (only if they don't exist)
INSERT IGNORE INTO subscription_plans (id, name, plan_type, billing_period, amount, description, is_default, display_order, features, restrictions) VALUES
(UUID(), 'Free', 'free', NULL, 0.00, 'Basic plan for all organizers', TRUE, 1, 
 '["Basic event creation", "Standard analytics", "Community features"]', 
 '{"max_events_per_month": null, "max_ticket_types": 3, "custom_branding": false}'),
(UUID(), 'Premium Monthly', 'premium', 'monthly', 0.00, 'Premium plan billed monthly', FALSE, 2,
 '["Unlimited events", "Advanced analytics", "Custom branding", "Priority support"]',
 '{"max_events_per_month": null, "max_ticket_types": null, "custom_branding": true}'),
(UUID(), 'Premium Biannually', 'premium', 'biannually', 0.00, 'Premium plan billed every 6 months', FALSE, 3,
 '["Unlimited events", "Advanced analytics", "Custom branding", "Priority support"]',
 '{"max_events_per_month": null, "max_ticket_types": null, "custom_branding": true}'),
(UUID(), 'Premium Annually', 'premium', 'annually', 0.00, 'Premium plan billed yearly', FALSE, 4,
 '["Unlimited events", "Advanced analytics", "Custom branding", "Priority support"]',
 '{"max_events_per_month": null, "max_ticket_types": null, "custom_branding": true}');

