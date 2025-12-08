-- Seed Tickets for Events
-- This script adds 3 sample tickets to an event
-- Event ID: 5aff653d-e6c9-44d7-9a3a-24cafb2f2f91

-- Delete existing tickets for this event (if re-running)
DELETE FROM tickets WHERE event_id = '5aff653d-e6c9-44d7-9a3a-24cafb2f2f91';

-- Insert 3 Tickets for Event
INSERT INTO tickets (
    id,
    event_id,
    type_name,
    price,
    quantity,
    available,
    is_group_ticket,
    group_size,
    description,
    sale_start_date,
    sale_end_date,
    created_at,
    updated_at
) VALUES
-- Ticket 1: General Admission (Limited quantity)
(
    UUID(),
    '5aff653d-e6c9-44d7-9a3a-24cafb2f2f91',
    'General Admission',
    5000.00,
    500, -- Total quantity
    500, -- Available (starts at full quantity)
    FALSE, -- Not a group ticket
    NULL,
    'Access to the main event area. Includes all performances and basic amenities.',
    NOW(), -- Sale starts now
    DATE_ADD(NOW(), INTERVAL 25 DAY), -- Sale ends 5 days before event
    NOW(),
    NOW()
),

-- Ticket 2: VIP Ticket (Premium, limited)
(
    UUID(),
    '5aff653d-e6c9-44d7-9a3a-24cafb2f2f91',
    'VIP',
    15000.00,
    100, -- Limited VIP tickets
    100,
    FALSE,
    NULL,
    'Premium experience with VIP access, reserved seating, complimentary drinks, and meet & greet with artists.',
    NOW(),
    DATE_ADD(NOW(), INTERVAL 25 DAY),
    NOW(),
    NOW()
),

-- Ticket 3: Early Bird (Discounted, limited time)
(
    UUID(),
    '5aff653d-e6c9-44d7-9a3a-24cafb2f2f91',
    'Early Bird',
    3500.00,
    200, -- Limited early bird tickets
    200,
    FALSE,
    NULL,
    'Special discounted price for early buyers. Same access as General Admission. Limited availability.',
    NOW(), -- Sale starts now
    DATE_ADD(NOW(), INTERVAL 10 DAY), -- Early bird sale ends in 10 days
    NOW(),
    NOW()
);

-- Verify the tickets were created
SELECT
    t.id,
    t.type_name,
    t.price,
    t.quantity,
    t.available,
    t.sale_start_date,
    t.sale_end_date,
    e.title as event_title
FROM tickets t
JOIN events e ON t.event_id = e.id
WHERE t.event_id = '5aff653d-e6c9-44d7-9a3a-24cafb2f2f91'
ORDER BY t.price ASC;

