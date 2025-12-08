-- Add used_at field to ticket_purchases table for check-in tracking
ALTER TABLE ticket_purchases 
ADD COLUMN IF NOT EXISTS used_at TIMESTAMP NULL,
ADD INDEX IF NOT EXISTS idx_used_at (used_at);

