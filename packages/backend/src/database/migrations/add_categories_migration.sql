-- Migration: Add Categories Table and Update Events Table
-- Run this SQL to update your existing database schema
-- Date: 2024

-- ============================================
-- STEP 1: Create Categories Table
-- ============================================
CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT NULL,
    created_by VARCHAR(36) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- STEP 2: Add category_id column to events table
-- ============================================
-- First, add the new category_id column (nullable for now)
ALTER TABLE events 
ADD COLUMN category_id VARCHAR(36) NULL AFTER category;

-- ============================================
-- STEP 3: Create a default category and migrate existing data
-- ============================================
-- Insert a default "General" category
INSERT INTO categories (id, name, description, created_by, created_at, updated_at)
VALUES (
    UUID(),
    'General',
    'General events category',
    NULL,
    NOW(),
    NOW()
)
ON DUPLICATE KEY UPDATE name = name;

-- Get the default category ID (you may need to adjust this)
SET @default_category_id = (SELECT id FROM categories WHERE name = 'General' LIMIT 1);

-- Update existing events to use the default category
UPDATE events 
SET category_id = @default_category_id 
WHERE category_id IS NULL;

-- ============================================
-- STEP 4: Make category_id NOT NULL and add foreign key
-- ============================================
-- Make category_id required (NOT NULL)
ALTER TABLE events 
MODIFY COLUMN category_id VARCHAR(36) NOT NULL;

-- Add foreign key constraint
ALTER TABLE events 
ADD CONSTRAINT fk_events_category 
FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT;

-- Add index for better query performance
ALTER TABLE events 
ADD INDEX idx_category_id (category_id);

-- ============================================
-- STEP 5: Remove old category column (optional - uncomment if you want to remove it)
-- ============================================
-- ALTER TABLE events DROP COLUMN category;

-- ============================================
-- STEP 6: Update tickets table for unlimited stock support
-- ============================================
-- Make quantity and available nullable (for unlimited tickets)
ALTER TABLE tickets 
MODIFY COLUMN quantity INTEGER NULL COMMENT 'NULL means unlimited';

ALTER TABLE tickets 
MODIFY COLUMN available INTEGER NULL COMMENT 'NULL means unlimited';

-- ============================================
-- Migration Complete!
-- ============================================
-- Your database is now updated with:
-- 1. Categories table created
-- 2. Events table using category_id (foreign key)
-- 3. Tickets table supporting unlimited stock (NULL = unlimited)
-- 
-- Note: The old 'category' column in events table is still there.
-- You can remove it later if you want by uncommenting STEP 5.

