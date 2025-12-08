-- Add additional profile fields for attendees
-- Phone number, address fields, and interests for event recommendations

ALTER TABLE users 
ADD COLUMN phone VARCHAR(20) NULL,
ADD COLUMN street VARCHAR(255) NULL,
ADD COLUMN town VARCHAR(100) NULL,
ADD COLUMN country VARCHAR(100) NULL,
ADD COLUMN state VARCHAR(100) NULL,
ADD COLUMN interests JSON NULL,
ADD INDEX idx_phone (phone),
ADD INDEX idx_country (country),
ADD INDEX idx_state (state);

