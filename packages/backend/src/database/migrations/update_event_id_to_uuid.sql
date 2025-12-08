-- Update Event ID to Valid UUID
-- This script updates an event ID and all dependent foreign key references
-- Replace 'OLD_EVENT_ID' with your current event ID
-- Replace '5aff653d-e6c9-44d7-9a3a-24cafb2f2f91' with the new UUID if you want a different one

SET @old_event_id = '63e60bfa-63ae-4db4-80eb-89c5abacefef'; -- Your current event ID
SET @new_event_id = '5aff653d-e6c9-44d7-9a3a-24cafb2f2f91'; -- New valid UUID

-- Verify the event exists
SELECT 
    id,
    title,
    status,
    start_date
FROM events 
WHERE id = @old_event_id;

-- If the above query returns no rows, the event doesn't exist. Stop here.

-- Start transaction for safety
START TRANSACTION;

-- Temporarily disable foreign key checks (to allow updates)
SET FOREIGN_KEY_CHECKS = 0;

-- Update all dependent tables first (before updating events table)

-- 1. Update tickets table
UPDATE tickets 
SET event_id = @new_event_id 
WHERE event_id = @old_event_id;

-- 2. Update ticket_purchases table
UPDATE ticket_purchases 
SET event_id = @new_event_id 
WHERE event_id = @old_event_id;

-- 3. Update event_bookmarks table (if it exists)
UPDATE event_bookmarks 
SET event_id = @new_event_id 
WHERE event_id = @old_event_id;

-- 4. Update event_communities table (if it exists)
UPDATE event_communities 
SET event_id = @new_event_id 
WHERE event_id = @old_event_id;

-- 5. Update event_attendees table (if it exists)
UPDATE event_attendees 
SET event_id = @new_event_id 
WHERE event_id = @old_event_id;

-- 6. Now update the events table itself
UPDATE events 
SET id = @new_event_id 
WHERE id = @old_event_id;

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = 1;

-- Verify the update
SELECT 
    e.id,
    e.title,
    e.status,
    COUNT(DISTINCT t.id) as ticket_count,
    COUNT(DISTINCT tp.id) as purchase_count
FROM events e
LEFT JOIN tickets t ON e.id = t.event_id
LEFT JOIN ticket_purchases tp ON e.id = tp.event_id
WHERE e.id = @new_event_id
GROUP BY e.id, e.title, e.status;

-- If everything looks good, commit the transaction
-- COMMIT;

-- If something went wrong, rollback:
-- ROLLBACK;

-- IMPORTANT: Review the results above before committing!
-- Uncomment the COMMIT line above if everything is correct.
-- If you see any issues, use ROLLBACK instead.

