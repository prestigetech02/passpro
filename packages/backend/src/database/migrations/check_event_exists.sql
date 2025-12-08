-- Check if event exists
-- Run this first to verify the event ID exists in your database

SELECT 
    id,
    title,
    status,
    start_date,
    end_date,
    organizer_id
FROM events 
WHERE id = '63e60bfa-63ae-4db4-80eb-89c5abacefef';

-- If the above query returns no rows, the event doesn't exist.
-- You can either:
-- 1. Use an existing event ID from the query below
-- 2. Create a new event with that ID

-- List all existing events to find an event ID to use:
SELECT 
    id,
    title,
    status,
    start_date
FROM events 
ORDER BY created_at DESC
LIMIT 10;

