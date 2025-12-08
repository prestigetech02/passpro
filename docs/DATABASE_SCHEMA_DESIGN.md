# Database Schema Design - Planning Document

## Overview

This document outlines the database schema design for Passpro. **Design this before implementation.**

---

## Core Tables

### 1. Users Table

**Purpose**: Store user accounts

```sql
users
├── id (UUID, Primary Key)
├── email (VARCHAR, Unique, Indexed)
├── password_hash (VARCHAR)
├── name (VARCHAR)
├── role (ENUM: 'user', 'organizer', 'admin')
├── avatar (VARCHAR, URL)
├── fcm_token (VARCHAR, Nullable)
├── email_verified (BOOLEAN, Default: false)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- email (unique)
- role
- created_at

---

### 2. Events Table

**Purpose**: Store event listings

```sql
events
├── id (UUID, Primary Key)
├── organizer_id (UUID, Foreign Key → users.id)
├── title (VARCHAR)
├── description (TEXT)
├── venue (VARCHAR)
├── location_latitude (DECIMAL)
├── location_longitude (DECIMAL)
├── location_address (VARCHAR)
├── location_city (VARCHAR)
├── location_state (VARCHAR)
├── location_country (VARCHAR)
├── start_date (DATETIME)
├── end_date (DATETIME)
├── cover_image_url (VARCHAR, Nullable) -- Single cover image (max 5MB)
├── category (VARCHAR)
├── tags (JSON, Array of strings)
├── is_featured (BOOLEAN, Default: false)
├── commission_paid_by (ENUM: 'user', 'organizer') -- Who pays commission
├── status (ENUM: 'draft', 'published', 'cancelled', 'completed')
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- organizer_id
- status
- start_date
- location_latitude, location_longitude (for "near me" queries)
- is_featured

---

### 3. Tickets Table

**Purpose**: Store ticket types for events

```sql
tickets
├── id (UUID, Primary Key)
├── event_id (UUID, Foreign Key → events.id)
├── type_name (VARCHAR) -- e.g., "VIP", "General Admission"
├── price (DECIMAL)
├── quantity (INTEGER) -- Total tickets
├── available (INTEGER) -- Remaining tickets
├── is_group_ticket (BOOLEAN, Default: false) -- Group ticket or single
├── group_size (INTEGER, Nullable) -- Number of people (if group ticket)
├── description (TEXT, Nullable)
├── sale_start_date (DATETIME)
├── sale_end_date (DATETIME)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- event_id
- sale_start_date, sale_end_date

---

### 4. Ticket Purchases Table

**Purpose**: Store purchased tickets

```sql
ticket_purchases
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key → users.id)
├── event_id (UUID, Foreign Key → events.id)
├── ticket_id (UUID, Foreign Key → tickets.id)
├── quantity (INTEGER)
├── total_amount (DECIMAL)
├── status (ENUM: 'pending', 'paid', 'cancelled', 'refunded')
├── qr_code (TEXT) -- JSON string with QR data
├── qr_code_expiry (TIMESTAMP)
├── transaction_id (VARCHAR, Nullable)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- user_id
- event_id
- transaction_id
- status
- qr_code_expiry

---

### 5. Ticket Scans Table

**Purpose**: Track QR code scans (fraud prevention)

```sql
ticket_scans
├── id (UUID, Primary Key)
├── purchase_id (UUID, Foreign Key → ticket_purchases.id)
├── scanner_id (UUID, Foreign Key → users.id) -- Verifier user
├── scanned_at (TIMESTAMP)
├── status (ENUM: 'valid', 'invalid', 'duplicate')
├── location_latitude (DECIMAL, Nullable)
├── location_longitude (DECIMAL, Nullable)
└── notes (TEXT, Nullable)
```

**Indexes:**
- purchase_id
- scanned_at
- status

---

### 6. Transactions Table

**Purpose**: Store payment records

```sql
transactions
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key → users.id)
├── purchase_id (UUID, Foreign Key → ticket_purchases.id)
├── provider (ENUM: 'flutterwave', 'paystack')
├── amount (DECIMAL)
├── currency (VARCHAR, Default: 'NGN')
├── status (ENUM: 'pending', 'success', 'failed', 'refunded')
├── reference (VARCHAR, Unique)
├── transaction_id (VARCHAR, Nullable) -- Provider's transaction ID
├── metadata (JSON, Nullable)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- user_id
- purchase_id
- reference (unique)
- transaction_id
- status

---

## Social Features Tables

### 7. Follows Table

**Purpose**: Store following relationships

```sql
follows
├── id (UUID, Primary Key)
├── follower_id (UUID, Foreign Key → users.id)
├── following_id (UUID, Foreign Key → users.id)
├── type (ENUM: 'organizer', 'user')
├── created_at (TIMESTAMP)
└── UNIQUE (follower_id, following_id)
```

**Indexes:**
- follower_id
- following_id
- Composite unique (follower_id, following_id)

---

### 8. Chat Rooms Table

**Purpose**: Store event chat rooms

```sql
chat_rooms
├── id (UUID, Primary Key)
├── event_id (UUID, Foreign Key → events.id)
├── name (VARCHAR)
├── type (ENUM: 'public', 'private')
├── created_by (UUID, Foreign Key → users.id)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- event_id
- type

---

### 9. Messages Table

**Purpose**: Store chat messages

```sql
messages
├── id (UUID, Primary Key)
├── chat_room_id (UUID, Foreign Key → chat_rooms.id)
├── user_id (UUID, Foreign Key → users.id)
├── content (TEXT)
├── type (ENUM: 'text', 'image', 'file')
├── file_url (VARCHAR, Nullable)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- chat_room_id
- created_at
- user_id

---

## Group Features Tables

### 10. Group Tickets Table

**Purpose**: Store group ticket purchases

```sql
group_tickets
├── id (UUID, Primary Key)
├── purchase_id (UUID, Foreign Key → ticket_purchases.id)
├── group_id (UUID) -- Group identifier
├── created_by (UUID, Foreign Key → users.id)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- purchase_id
- group_id
- created_by

---

### 11. Group Members Table

**Purpose**: Store group members

```sql
group_members
├── id (UUID, Primary Key)
├── group_id (UUID)
├── user_id (UUID, Foreign Key → users.id)
├── role (ENUM: 'owner', 'member')
├── joined_at (TIMESTAMP)
└── UNIQUE (group_id, user_id)
```

**Indexes:**
- group_id
- user_id
- Composite unique (group_id, user_id)

---

## Gamification Tables

### 12. User Points Table

**Purpose**: Store user points and levels

```sql
user_points
├── user_id (UUID, Primary Key, Foreign Key → users.id)
├── points (INTEGER, Default: 0)
├── level (INTEGER, Default: 1)
├── last_updated (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- points (for leaderboard)
- level

---

### 13. User Badges Table

**Purpose**: Store user badges

```sql
user_badges
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key → users.id)
├── badge_type (VARCHAR) -- e.g., 'first_purchase', 'event_creator'
├── earned_at (TIMESTAMP)
└── UNIQUE (user_id, badge_type)
```

**Indexes:**
- user_id
- badge_type
- Composite unique (user_id, badge_type)

---

### 14. Support Tickets Table

**Purpose**: Store user support tickets

```sql
support_tickets
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key → users.id)
├── subject (VARCHAR)
├── message (TEXT)
├── status (ENUM: 'open', 'in_progress', 'resolved', 'closed')
├── priority (ENUM: 'low', 'medium', 'high', 'urgent')
├── assigned_to (UUID, Nullable, Foreign Key → users.id) -- Admin
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- user_id
- status
- created_at

---

### 15. Support Ticket Replies Table

**Purpose**: Store replies to support tickets

```sql
support_ticket_replies
├── id (UUID, Primary Key)
├── ticket_id (UUID, Foreign Key → support_tickets.id)
├── user_id (UUID, Foreign Key → users.id) -- Who replied
├── message (TEXT)
├── is_admin_reply (BOOLEAN, Default: false)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- ticket_id
- created_at

---

### 16. Bad Words Table (Optional)

**Purpose**: Store bad words for chat filtering

```sql
bad_words
├── id (UUID, Primary Key)
├── word (VARCHAR, Unique)
├── severity (ENUM: 'low', 'medium', 'high')
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- word (unique)
- severity

**Note:** Can also be stored in config file instead of database

---

## Additional Features Tables

### 15. Notifications Table

**Purpose**: Store user notifications

```sql
notifications
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key → users.id)
├── type (VARCHAR) -- e.g., 'event_reminder', 'ticket_purchased'
├── title (VARCHAR)
├── message (TEXT)
├── data (JSON, Nullable) -- Additional data
├── read (BOOLEAN, Default: false)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- user_id
- read
- created_at
- type

---

### 16. Featured Events Table

**Purpose**: Store featured event listings

```sql
featured_events
├── id (UUID, Primary Key)
├── event_id (UUID, Foreign Key → events.id)
├── start_date (DATETIME)
├── end_date (DATETIME)
├── priority (INTEGER, Default: 0) -- Higher = more prominent
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- event_id
- start_date, end_date
- priority

---

### 17. Ride Shares Table

**Purpose**: Store ride sharing listings

```sql
ride_shares
├── id (UUID, Primary Key)
├── event_id (UUID, Foreign Key → events.id)
├── user_id (UUID, Foreign Key → users.id)
├── type (ENUM: 'driver', 'passenger')
├── available_seats (INTEGER, Nullable) -- For drivers
├── pickup_latitude (DECIMAL)
├── pickup_longitude (DECIMAL)
├── pickup_address (VARCHAR)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Indexes:**
- event_id
- user_id
- type
- pickup_latitude, pickup_longitude (for location queries)

---

## Relationships Summary

```
users
  ├── events (organizer_id)
  ├── ticket_purchases (user_id)
  ├── follows (follower_id, following_id)
  ├── messages (user_id)
  └── notifications (user_id)

events
  ├── tickets (event_id)
  ├── ticket_purchases (event_id)
  ├── chat_rooms (event_id)
  └── ride_shares (event_id)

ticket_purchases
  ├── ticket_scans (purchase_id)
  ├── transactions (purchase_id)
  └── group_tickets (purchase_id)

chat_rooms
  └── messages (chat_room_id)
```

---

## Design Decisions Needed

### 1. UUID vs Auto-Increment ID
- **Recommendation**: UUID for better security and distributed systems
- **Alternative**: Auto-increment for performance

### 2. JSON Fields
- Location data: Separate columns vs JSON?
- Tags: JSON array vs separate table?
- Metadata: JSON vs structured columns?

### 3. Soft Deletes
- Should deleted records be soft-deleted (is_deleted flag)?
- Or hard-deleted from database?

### 4. Timestamps
- created_at, updated_at on all tables?
- deleted_at for soft deletes?

### 5. Indexing Strategy
- Which fields need indexes?
- Composite indexes for common queries?

---

## Next Steps

1. Review and approve this schema
2. Create migration files
3. Set up database
4. Test relationships
5. Optimize indexes

