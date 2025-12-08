-- Add amount column to promotion_plans table if it doesn't exist
-- Run this if the table already exists but is missing the amount column
-- Note: If the column already exists, this will fail - that's okay, just skip it

ALTER TABLE promotion_plans 
ADD COLUMN amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER duration_days;

-- Update existing records with default amounts if they don't have values
UPDATE promotion_plans SET amount = 2000.00 WHERE name = 'Daily' AND (amount = 0 OR amount IS NULL);
UPDATE promotion_plans SET amount = 5000.00 WHERE name = 'Weekly' AND (amount = 0 OR amount IS NULL);
UPDATE promotion_plans SET amount = 15000.00 WHERE name = 'Monthly' AND (amount = 0 OR amount IS NULL);
UPDATE promotion_plans SET amount = 80000.00 WHERE name = 'Biannually' AND (amount = 0 OR amount IS NULL);

