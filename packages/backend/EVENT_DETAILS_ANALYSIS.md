# Event Details Screen - Database Field Analysis

## Fields Required by Event Details Screen

### ✅ Available in `events` table:
1. **eventId** → `events.id` ✅
2. **title** → `events.title` ✅
3. **coverImageUrl** → `events.cover_image_url` ✅
4. **startDate** → `events.start_date` ✅
5. **endDate** → `events.end_date` ✅
6. **venue** → `events.venue` ✅
7. **address** → `events.location_address` ✅
8. **city** → `events.location_city` ✅
9. **country** → `events.location_country` ✅
10. **description** → `events.description` ✅
11. **state** → `events.location_state` ✅ (used in DirectionsWidget)
12. **latitude/longitude** → `events.location_latitude`, `events.location_longitude` ✅ (used in DirectionsWidget)
13. **tags** → `events.tags` ✅ (JSON field)

### ❌ Missing - Need JOINs or Calculations:

#### 1. **Organizer Information** (Currently only has `organizer_id`)
- **organizerName** → Need JOIN with `users` table
  - Query: `SELECT u.name FROM users u WHERE u.id = events.organizer_id`
- **organizerAvatarUrl** → Need JOIN with `users` table
  - Query: `SELECT u.avatar FROM users u WHERE u.id = events.organizer_id`

#### 2. **Attendee Information** (Not stored directly)
- **attendeeCount** → Need calculation from `ticket_purchases` table
  - Query: `SELECT COUNT(DISTINCT user_id) FROM ticket_purchases WHERE event_id = ? AND status = 'paid'`
- **attendeeAvatars** → Need JOIN with `ticket_purchases` and `users` tables
  - Query: `SELECT DISTINCT u.avatar FROM ticket_purchases tp JOIN users u ON tp.user_id = u.id WHERE tp.event_id = ? AND tp.status = 'paid' AND u.avatar IS NOT NULL LIMIT 3`

#### 3. **User-Specific Data** (Not in events table)
- **isBookmarked** → Need separate `user_favorites` or `bookmarks` table
  - Currently not implemented in database

## Current Backend Implementation

The `getEvent` endpoint (`GET /api/v1/events/:id`) currently only returns:
```typescript
{
  id, organizer_id, title, description, venue,
  location_latitude, location_longitude, location_address,
  location_city, location_state, location_country,
  start_date, end_date, cover_image_url, category_id,
  tags, is_featured, commission_paid_by, status,
  created_at, updated_at
}
```

**Missing from response:**
- Organizer name and avatar
- Attendee count
- Attendee avatars
- Category name (only has category_id)
- User's bookmark status (if authenticated)

## Recommendations

### Option 1: Enhance `getEvent` endpoint (Recommended)
Modify `EventModel.findById()` or create `EventModel.findByIdWithDetails()` to:
1. JOIN with `users` table to get organizer info
2. Calculate attendee count from `ticket_purchases`
3. Get attendee avatars (top 3-5) from `ticket_purchases` + `users` JOIN
4. JOIN with `categories` table to get category name
5. If user is authenticated, check if event is bookmarked

### Option 2: Create separate endpoints
- `GET /api/v1/events/:id/organizer` - Get organizer details
- `GET /api/v1/events/:id/attendees` - Get attendee count and avatars
- `GET /api/v1/events/:id/bookmarked` - Check if user bookmarked (requires auth)

**Recommendation: Use Option 1** - Single endpoint with all data is more efficient.

## Database Tables Status

✅ **events** table - Has all core event fields
✅ **users** table - Has organizer info (name, avatar) - Need JOIN
✅ **ticket_purchases** table - Has attendee data - Need calculation
❌ **bookmarks/favorites** table - NOT EXISTS - Need to create if bookmarking is required

## Summary

**All required fields exist in the database**, but they need to be:
1. **JOINed** (organizer info from users table)
2. **Calculated** (attendee count from ticket_purchases)
3. **Aggregated** (attendee avatars from ticket_purchases + users)

The backend `getEvent` endpoint needs to be enhanced to include these JOINs and calculations.

