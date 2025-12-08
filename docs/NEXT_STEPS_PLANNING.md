# Next Steps: Planning & Design Phase

## Overview

Before implementation, we need to plan and design the core systems. This document outlines what needs to be designed next.

---

## 1. Database Schema Design ⚠️ CRITICAL

**Priority: HIGHEST**

Before writing any code, you need to design your database schema.

### Core Tables to Design:

#### User Management
- `users` - User accounts (user, organizer, admin)
  - Fields: id, email, password_hash, name, role, avatar, fcm_token, created_at, updated_at
  - Indexes: email (unique), role

- `user_profiles` - Extended user information
  - Fields: user_id, phone, date_of_birth, address, preferences

#### Event Management
- `events` - Event listings
  - Fields: id, organizer_id, title, description, venue, location (JSON), start_date, end_date, image_url, category, tags, is_featured, status, created_at, updated_at
  - Indexes: organizer_id, status, start_date, location (for "near me")

- `tickets` - Ticket types for events
  - Fields: id, event_id, type_name, price, quantity, available, description, sale_start_date, sale_end_date, created_at
  - Indexes: event_id

- `ticket_purchases` - Purchased tickets
  - Fields: id, user_id, event_id, ticket_id, quantity, total_amount, status, qr_code, qr_code_expiry, transaction_id, created_at
  - Indexes: user_id, event_id, transaction_id, qr_code

- `ticket_scans` - QR code scan records (fraud prevention)
  - Fields: id, purchase_id, scanner_id, scanned_at, status, location
  - Indexes: purchase_id, scanned_at

#### Payment & Transactions
- `transactions` - Payment records
  - Fields: id, user_id, purchase_id, provider, amount, currency, status, reference, transaction_id, metadata (JSON), created_at
  - Indexes: user_id, reference, transaction_id

#### Social Features
- `follows` - Following relationships
  - Fields: id, follower_id, following_id, type (organizer/user), created_at
  - Indexes: follower_id, following_id (composite unique)

- `chat_rooms` - Event chat rooms
  - Fields: id, event_id, name, type (public/private), created_at
  - Indexes: event_id

- `messages` - Chat messages
  - Fields: id, chat_room_id, user_id, content, type (text/image/file), created_at
  - Indexes: chat_room_id, created_at

#### Group Features
- `group_tickets` - Group ticket purchases
  - Fields: id, purchase_id, group_id, created_by, created_at
  - Indexes: purchase_id, group_id

- `group_members` - Group members
  - Fields: id, group_id, user_id, role, joined_at
  - Indexes: group_id, user_id

#### Gamification
- `user_points` - User points and levels
  - Fields: user_id, points, level, last_updated
  - Indexes: user_id (unique)

- `user_badges` - User badges
  - Fields: id, user_id, badge_type, earned_at
  - Indexes: user_id, badge_type

- `user_achievements` - User achievements
  - Fields: id, user_id, achievement_type, earned_at
  - Indexes: user_id, achievement_type

#### Additional Features
- `notifications` - User notifications
  - Fields: id, user_id, type, title, message, data (JSON), read, created_at
  - Indexes: user_id, read, created_at

- `featured_events` - Featured event listings
  - Fields: id, event_id, start_date, end_date, priority, created_at
  - Indexes: event_id, start_date

- `ride_shares` - Ride sharing listings
  - Fields: id, event_id, user_id, type (driver/passenger), available_seats, pickup_location (JSON), created_at
  - Indexes: event_id, user_id

### Design Considerations:
- Relationships (foreign keys)
- Indexes for performance
- Data types (JSON for flexible fields)
- Constraints (unique, not null)
- Soft deletes (if needed)
- Timestamps (created_at, updated_at)

---

## 2. API Endpoint Design

**Priority: HIGH**

Design all API endpoints before implementation.

### Authentication Endpoints
```
POST   /api/v1/auth/register          - User registration
POST   /api/v1/auth/login             - Login
POST   /api/v1/auth/refresh           - Refresh token
POST   /api/v1/auth/logout            - Logout
POST   /api/v1/auth/oauth/google       - Google OAuth
POST   /api/v1/auth/oauth/apple        - Apple OAuth
POST   /api/v1/auth/forgot-password    - Forgot password
POST   /api/v1/auth/reset-password     - Reset password
```

### User Endpoints
```
GET    /api/v1/users/me               - Get current user
PUT    /api/v1/users/me               - Update profile
GET    /api/v1/users/:id              - Get user profile
POST   /api/v1/users/me/fcm-token     - Register FCM token
```

### Event Endpoints
```
GET    /api/v1/events                 - List events (with filters)
GET    /api/v1/events/nearby          - Events near me
GET    /api/v1/events/:id              - Get event details
POST   /api/v1/events                 - Create event (organizer)
PUT    /api/v1/events/:id              - Update event
DELETE /api/v1/events/:id             - Delete event
GET    /api/v1/events/:id/tickets     - Get tickets for event
```

### Ticket Endpoints
```
GET    /api/v1/tickets/my-tickets     - User's purchased tickets
GET    /api/v1/tickets/:id            - Get ticket details
POST   /api/v1/tickets/purchase       - Purchase tickets
POST   /api/v1/tickets/group           - Create group ticket
GET    /api/v1/tickets/:id/qr-code   - Get QR code (with refresh)
```

### Payment Endpoints
```
POST   /api/v1/payments/initialize     - Initialize payment
POST   /api/v1/payments/verify         - Verify payment
GET    /api/v1/payments/providers      - Get available providers
POST   /api/v1/payments/webhook/flutterwave - Flutterwave webhook
POST   /api/v1/payments/webhook/paystack    - Paystack webhook
```

### Verification Endpoints
```
POST   /api/v1/verification/scan       - Scan and validate ticket
GET    /api/v1/verification/history    - Scan history (organizer)
```

### Chat Endpoints
```
GET    /api/v1/chat/rooms/:eventId     - Get chat rooms for event
POST   /api/v1/chat/rooms              - Create chat room
GET    /api/v1/chat/messages/:roomId   - Get messages
POST   /api/v1/chat/messages           - Send message
```

### Social Endpoints
```
POST   /api/v1/social/follow           - Follow user/organizer
DELETE /api/v1/social/follow/:id       - Unfollow
GET    /api/v1/social/following        - Get following list
GET    /api/v1/social/followers        - Get followers list
GET    /api/v1/social/recommendations  - Get recommendations
```

### Gamification Endpoints
```
GET    /api/v1/gamification/points     - Get user points
GET    /api/v1/gamification/badges     - Get user badges
GET    /api/v1/gamification/leaderboard - Get leaderboard
```

### Support Endpoints
```
POST   /api/v1/support/tickets         - Create support ticket
GET    /api/v1/support/tickets         - Get user tickets
GET    /api/v1/support/tickets/:id     - Get ticket details
POST   /api/v1/support/tickets/:id/reply - Reply to ticket
```

### Admin Support Endpoints
```
GET    /api/v1/admin/support/tickets  - List all tickets
PUT    /api/v1/admin/support/tickets/:id/status - Update status
POST   /api/v1/admin/support/tickets/:id/reply - Admin reply
```

### Chat Moderation Endpoints (Admin)
```
DELETE /api/v1/admin/chat/messages/:id - Delete message
POST   /api/v1/admin/chat/users/:id/ban - Ban user from chat
GET    /api/v1/admin/chat/flagged     - Get flagged messages
PUT    /api/v1/admin/chat/messages/:id/unflag - Unflag message
```

### Notification Endpoints
```
GET    /api/v1/notifications            - Get notifications
PUT    /api/v1/notifications/:id/read  - Mark as read
POST   /api/v1/notifications/register-token - Register FCM token
```

### Ride Sharing Endpoints
```
GET    /api/v1/rides/event/:eventId    - Get rides for event
POST   /api/v1/rides                   - Create ride listing
GET    /api/v1/rides/:id               - Get ride details
```

### Admin Endpoints
```
GET    /api/v1/admin/users             - List users
GET    /api/v1/admin/events            - List all events
PUT    /api/v1/admin/events/:id/feature - Feature event
GET    /api/v1/admin/analytics          - Get analytics
GET    /api/v1/admin/revenue            - Get revenue reports
```

### Design Considerations:
- Request/Response schemas
- Error responses
- Pagination
- Filtering & sorting
- Rate limiting
- Authentication requirements
- Authorization (roles)

---

## 3. Authentication & Authorization Flow

**Priority: HIGH**

### Authentication Flow:
1. User registration/login
2. JWT token generation (access + refresh)
3. Token storage (secure storage in mobile, httpOnly cookies for web)
4. Token refresh mechanism
5. OAuth flow (Google, Apple)

### Authorization Levels:
- **Public** - No auth required
- **User** - Authenticated user
- **Organizer** - User with organizer role
- **Admin** - Admin role

### Protected Routes:
- Define which endpoints require authentication
- Define which endpoints require specific roles
- Middleware for role checking

---

## 4. Payment Flow Design

**Priority: HIGH**

### Payment Flow:
1. User selects tickets
2. Initialize payment (choose provider: Flutterwave/Paystack)
3. Redirect to payment gateway
4. User completes payment
5. Webhook receives payment confirmation
6. Verify payment
7. Update ticket purchase status
8. Generate QR codes
9. Send confirmation notification

### Error Handling:
- Payment failures
- Timeout handling
- Duplicate payment prevention
- Refund flow (if needed)

---

## 5. Real-Time Features Design

**Priority: MEDIUM**

### Socket.io Events to Design:

#### Chat Events:
- `join-room` - Join chat room
- `leave-room` - Leave chat room
- `send-message` - Send message
- `new-message` - Receive new message
- `typing` - User typing indicator

#### Event Updates:
- `event-updated` - Event details changed
- `ticket-availability` - Real-time ticket count
- `event-reminder` - Event starting soon

#### Notifications:
- `notification` - Real-time notification

### Room Management:
- Event-based rooms
- Private rooms
- User presence

---

## 6. QR Code & Fraud Prevention Flow

**Priority: HIGH**

### QR Code Flow:
1. Generate QR code on purchase
2. Dynamic refresh (every 5 minutes)
3. Offline validation (cryptographic signature)
4. Online validation (database check)
5. Duplicate detection
6. Scan history

### Fraud Prevention:
- QR code expiry
- Signature verification
- Duplicate scan detection
- Rate limiting
- Suspicious pattern detection

---

## 7. Notification System Design

**Priority: MEDIUM**

### Notification Types:
- Event reminders
- Ticket purchase confirmation
- Event updates
- New messages
- Friend/organizer follows
- Achievements/badges

### Delivery Channels:
- Push notifications (FCM)
- In-app notifications
- Email (Zepto Mail)
- SMS (future)

### Notification Preferences:
- User settings for notification types
- Quiet hours
- Channel preferences

---

## 8. Gamification System Design

**Priority: LOW (MVP)**

**Simplified to Points + Badges only (no achievements)**

### Points System:
- Points per ticket purchase
- Points per event creation
- Points per referral
- Level progression based on points

### Badges:
- First purchase
- Event creator
- Social butterfly
- Early adopter
- Other milestone badges

---

## 9. Security Considerations

**Priority: HIGH**

### Security Measures:
- Password hashing (bcrypt)
- JWT token security
- Rate limiting
- Input validation
- SQL injection prevention
- XSS protection
- CORS configuration
- HTTPS enforcement
- API key security
- Webhook signature verification

---

## 10. Error Handling Strategy

**Priority: MEDIUM**

### Error Types:
- Validation errors (400)
- Authentication errors (401)
- Authorization errors (403)
- Not found (404)
- Server errors (500)

### Error Response Format:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": {}
  }
}
```

---

## 11. Testing Strategy

**Priority: MEDIUM**

### Test Types:
- Unit tests
- Integration tests
- API endpoint tests
- Socket.io event tests
- Payment flow tests
- QR code validation tests

### Test Coverage:
- Critical paths (payment, authentication)
- Edge cases
- Error scenarios

---

## 12. Deployment Strategy

**Priority: MEDIUM**

### Environments:
- Development
- Staging
- Production

### Deployment Considerations:
- Environment variables
- Database migrations
- SSL certificates
- Domain configuration
- CDN setup (for static assets)
- Monitoring & logging

---

## Recommended Order of Planning

1. **Database Schema** ⚠️ - Do this FIRST
2. **API Endpoint Design** - Critical for frontend/backend coordination
3. **Authentication Flow** - Needed for everything else
4. **Payment Flow** - Core business logic
5. **QR Code & Fraud Prevention** - Core feature
6. **Real-Time Features** - Socket.io events
7. **Notification System** - User engagement
8. **Security Considerations** - Throughout
9. **Error Handling** - User experience
10. **Gamification** - Nice to have (can be later)
11. **Testing Strategy** - As you build
12. **Deployment Strategy** - Before launch

---

## Questions Answered ✅

### Business Logic:
- [x] Commission structure: **4% + 100 NGN per ticket, paid by user or organizer**
- [x] Ticket transfer: **Not allowed**
- [x] Refund policy: **No refunds**
- [x] Event duration: **Until end date passes**
- [x] Group tickets: **Created by organizer, single or group admission**

### Technical:
- [x] Maximum file upload size: **5MB**
- [x] Images per event: **One cover image**
- [x] Rate limits: **To be decided (see recommendations in BUSINESS_RULES.md)**
- [x] QR code refresh interval: **5 minutes**

### User Experience:
- [x] Payment failure: **No charge, no ticket issued**
- [x] Cancel purchases: **Not allowed after payment**
- [x] Report issues: **Support tickets, social media, email**
- [x] Chat moderation: **Manual admin + bad words filtering**

---

## Next Immediate Steps

1. **Design Database Schema** - Create ER diagram or table definitions
2. **Design API Endpoints** - Document all endpoints with request/response examples
3. **Design Authentication Flow** - Flowchart or sequence diagram
4. **Design Payment Flow** - Step-by-step flow with error handling
5. **Create API Documentation** - Use OpenAPI/Swagger format

Once these are designed, you'll have a clear roadmap for implementation!

