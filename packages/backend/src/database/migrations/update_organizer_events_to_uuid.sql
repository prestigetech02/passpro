-- Update All Event IDs for Organizer to Valid UUIDs
-- Organizer ID: 7fd1f7c7-d4ad-4129-844c-fa42763d7667
-- This script will update all events belonging to this organizer and all their dependencies

SET @organizer_id = '7fd1f7c7-d4ad-4129-844c-fa42763d7667';

-- Step 1: Check which events belong to this organizer
SELECT 
    id,
    title,
    status,
    start_date
FROM events 
WHERE organizer_id = @organizer_id
ORDER BY created_at;

-- Step 2: Generate new UUIDs for each event and update
-- We'll create a temporary mapping table to track old -> new IDs

-- Create temporary table to store ID mappings
CREATE TEMPORARY TABLE IF NOT EXISTS event_id_mapping (
    old_id VARCHAR(36) PRIMARY KEY,
    new_id VARCHAR(36) NOT NULL
);

-- Insert mappings with new UUIDs for each event
INSERT INTO event_id_mapping (old_id, new_id)
SELECT 
    id as old_id,
    UUID() as new_id
FROM events 
WHERE organizer_id = @organizer_id;

-- Verify the mappings
SELECT 
    e.id as old_event_id,
    e.title,
    m.new_id as new_event_id
FROM events e
JOIN event_id_mapping m ON e.id = m.old_id
WHERE e.organizer_id = @organizer_id;

-- Step 3: Start transaction
START TRANSACTION;

-- Temporarily disable foreign key checks
SET FOREIGN_KEY_CHECKS = 0;

-- Update all dependent tables for each event

-- 1. Update tickets table
UPDATE tickets t
JOIN event_id_mapping m ON t.event_id = m.old_id
SET t.event_id = m.new_id;

-- 2. Update ticket_purchases table
UPDATE ticket_purchases tp
JOIN event_id_mapping m ON tp.event_id = m.old_id
SET tp.event_id = m.new_id;

-- 3. Update event_bookmarks table (if it exists)
UPDATE event_bookmarks eb
JOIN event_id_mapping m ON eb.event_id = m.old_id
SET eb.event_id = m.new_id;

-- 4. Update event_communities table (if it exists)
UPDATE event_communities ec
JOIN event_id_mapping m ON ec.event_id = m.old_id
SET ec.event_id = m.new_id;

-- 5. Update event_attendees table (if it exists)
UPDATE event_attendees ea
JOIN event_id_mapping m ON ea.event_id = m.old_id
SET ea.event_id = m.new_id;

-- 6. Now update the events table itself
UPDATE events e
JOIN event_id_mapping m ON e.id = m.old_id
SET e.id = m.new_id;

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = 1;

-- Step 4: Verify the updates
SELECT 
    e.id as new_event_id,
    e.title,
    e.status,
    e.start_date,
    COUNT(DISTINCT t.id) as ticket_count,
    COUNT(DISTINCT tp.id) as purchase_count
FROM events e
LEFT JOIN tickets t ON e.id = t.event_id
LEFT JOIN ticket_purchases tp ON e.id = tp.event_id
WHERE e.organizer_id = @organizer_id
GROUP BY e.id, e.title, e.status, e.start_date
ORDER BY e.start_date;

-- Step 5: Show the ID mappings for reference (save these!)
SELECT 
    old_id,
    new_id,
    (SELECT title FROM events WHERE id = new_id) as event_title
FROM event_id_mapping
ORDER BY old_id;

-- IMPORTANT: Review all results above before committing!
-- If everything looks good, uncomment the COMMIT line below:
-- COMMIT;

-- If something went wrong, use ROLLBACK instead:
-- ROLLBACK;

-- Clean up temporary table (after commit/rollback)
-- DROP TEMPORARY TABLE IF EXISTS event_id_mapping;

