-- Check if event exists and create/update it
-- This script will help you either update an existing event or create a new one

SET @new_event_id = '5aff653d-e6c9-44d7-9a3a-24cafb2f2f91';
SET @old_event_id = '63e60bfa-63ae-4db4-80eb-89c5abacefef'; -- Your old event ID

-- Step 1: Check if old event exists
SELECT 
    id,
    title,
    status,
    start_date,
    organizer_id,
    category_id
FROM events 
WHERE id = @old_event_id;

-- Step 2: Check if new event ID already exists
SELECT 
    id,
    title,
    status
FROM events 
WHERE id = @new_event_id;

-- OPTION A: If old event exists, update it to new UUID
-- Run the update_event_id_to_uuid.sql script first, then come back here

-- OPTION B: If no event exists, create a new event with the new UUID
-- Uncomment and modify the INSERT below if you need to create a new event:

/*
INSERT INTO events (
    id,
    organizer_id,
    title,
    description,
    venue,
    location_latitude,
    location_longitude,
    location_address,
    location_city,
    location_state,
    location_country,
    start_date,
    end_date,
    cover_image_url,
    category_id,
    tags,
    is_featured,
    commission_paid_by,
    status,
    created_at,
    updated_at
) VALUES (
    @new_event_id,
    'YOUR_ORGANIZER_ID_HERE', -- Replace with actual organizer user ID
    'Sample Event',
    'This is a sample event description',
    'Sample Venue',
    6.5244, -- Lagos latitude
    3.3792, -- Lagos longitude
    'Sample Address',
    'Lagos',
    'Lagos State',
    'Nigeria',
    DATE_ADD(NOW(), INTERVAL 30 DAY),
    DATE_ADD(NOW(), INTERVAL 30 DAY) + INTERVAL 6 HOUR,
    NULL,
    'YOUR_CATEGORY_ID_HERE', -- Replace with actual category ID
    JSON_ARRAY('sample', 'event'),
    FALSE,
    'attendee',
    'published',
    NOW(),
    NOW()
);
*/

-- Step 3: After creating/updating event, verify it exists
SELECT 
    id,
    title,
    status,
    start_date
FROM events 
WHERE id = @new_event_id;

