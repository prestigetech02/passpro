# PassPro Backend & Frontend Analysis

> **Note:** The Node.js/Express backend (`packages/backend`) has been removed. The API now lives in `packages/backend-laravel`. Route paths below remain valid at `/api/v1/*`.

## 📋 Overview
This document outlines what's implemented on the backend, what features exist on the frontend, and what's missing on the backend.

---

## ✅ BACKEND - What's Available

### 🔐 Authentication & Authorization (`/api/v1/auth`)
- ✅ **POST** `/register` - User registration (attendee/organizer)
- ✅ **POST** `/login` - User login with JWT tokens
- ✅ **POST** `/refresh` - Refresh access token
- ✅ **POST** `/forgot-password` - Request password reset OTP
- ✅ **POST** `/reset-password` - Reset password with OTP
- ✅ **POST** `/verify-otp` - Verify OTP code (email verification/password reset)
- ✅ **POST** `/resend-otp` - Resend OTP code
- ✅ **POST** `/2fa/setup` - Initialize 2FA (generate secret & QR code)
- ✅ **POST** `/2fa/enable` - Enable 2FA with verification code
- ✅ **POST** `/2fa/disable` - Disable 2FA with verification code
- ✅ **POST** `/2fa/verify` - Verify 2FA code (for login)

### 🎫 Events (`/api/v1/events`)
- ✅ **GET** `/` - Get all published events (with filters)
- ✅ **GET** `/nearby` - Get events near location
- ✅ **GET** `/my-events` - Get organizer's events (Private)
- ✅ **GET** `/:id` - Get event by ID
- ✅ **POST** `/` - Create new event (Private - Organizer/Admin)
- ✅ **PUT** `/:id` - Update event (Private - Organizer/Admin)
- ✅ **DELETE** `/:id` - Delete event (Private - Organizer/Admin)

### 🎟️ Tickets (`/api/v1/tickets`)
- ✅ **GET** `/event/:eventId` - Get all tickets for an event
- ✅ **GET** `/:id` - Get ticket by ID
- ✅ **POST** `/` - Create new ticket (Private - Organizer/Admin)
- ✅ **PUT** `/:id` - Update ticket (Private - Organizer/Admin)
- ✅ **DELETE** `/:id` - Delete ticket (Private - Organizer/Admin)

### 💳 Payments (`/api/v1/payments`)
- ✅ **POST** `/initialize` - Initialize payment (Paystack/Flutterwave)
- ✅ **GET** `/verify/:reference` - Verify payment status
- ✅ **POST** `/webhook/paystack` - Paystack webhook endpoint

### 📂 Categories (`/api/v1/categories`)
- ✅ **GET** `/` - Get all categories
- ✅ **GET** `/:id` - Get category by ID
- ✅ **POST** `/` - Create category (Private - Admin only)
- ✅ **PUT** `/:id` - Update category (Private - Admin only)
- ✅ **DELETE** `/:id` - Delete category (Private - Admin only)

### 🗄️ Database Models Available
- ✅ Users (with 2FA support)
- ✅ Events
- ✅ Tickets
- ✅ Ticket Purchases
- ✅ Transactions
- ✅ Categories
- ✅ OTPs
- ✅ Notifications (table exists)
- ✅ Ticket Scans (table exists)
- ✅ Follows (table exists)
- ✅ Chat Rooms (table exists)
- ✅ Messages (table exists)
- ✅ Group Tickets (table exists)
- ✅ Group Members (table exists)
- ✅ User Points (table exists)
- ✅ User Badges (table exists)
- ✅ Featured Events (table exists)
- ✅ Ride Shares (table exists)
- ✅ Support Tickets (table exists)
- ✅ Support Ticket Replies (table exists)

### 🔧 Services Available
- ✅ Cloudinary Service (image upload)
- ✅ FCM Service (push notifications)
- ✅ Payment Service (Paystack/Flutterwave)
- ✅ QR Code Service
- ✅ Two Factor Service
- ✅ Fraud Prevention Service
- ✅ Notification Service

---

## 📱 FRONTEND - What's Implemented

### Authentication Screens
- ✅ Login Screen
- ✅ Register Screen
- ✅ Forgot Password Screen
- ✅ Verify OTP Screen
- ✅ Create New Password Screen

### Profile Screens
- ✅ Profile Screen (with menu sections)
- ✅ Edit Profile Screen
- ✅ Change Password Screen
- ✅ Security Screen
- ✅ Two Factor Setup Screen
- ✅ Two Factor Verify Screen
- ✅ Transaction History Screen
- ✅ Transaction Details Screen
- ✅ Event History Screen
- ✅ Help & Support Screen
- ✅ About Screen
- ✅ Privacy Policy Screen
- ✅ Terms of Service Screen
- ✅ Appearance Screen

### Event Screens
- ✅ Home Screen
- ✅ Explore Screen
- ✅ Event Details Screen
- ✅ Featured Events Screen
- ✅ Popular Events Screen
- ✅ Upcoming Events Screen
- ✅ Recommended Events Screen
- ✅ Category Events Screen
- ✅ Ticket Selection Screen

### Ticket Screens
- ✅ My Tickets Screen
- ✅ Ticket Order Details Screen

### Payment Screens
- ✅ Payment WebView Screen
- ✅ Payment Success Bottom Sheet

### Other Screens
- ✅ Search Screen
- ✅ Favorites Screen
- ✅ Notifications Screen
- ✅ Event Community Screen
- ✅ My Communities Screen

### Services (Frontend)
- ✅ API Client (Dio-based)
- ✅ Payment Service
- ✅ QR Code Service
- ✅ Two Factor Service
- ✅ Biometric Service
- ✅ Socket Service

---

## ❌ BACKEND - What's Missing

### 👤 User Profile Management (`/api/v1/users` or `/api/v1/profile`)
**CRITICAL - Frontend expects these but they don't exist:**
- ❌ **GET** `/profile` or `/me` - Get current user profile
- ❌ **PUT** `/profile` or `/me` - Update user profile
- ❌ **PUT** `/profile/avatar` - Update user avatar
- ❌ **PUT** `/change-password` - Change password (different from reset)
- ❌ **GET** `/profile/transactions` - Get user's transaction history
- ❌ **GET** `/profile/tickets` - Get user's purchased tickets
- ❌ **GET** `/profile/events` - Get user's event history (attended events)

### 🎟️ Ticket Purchases (`/api/v1/ticket-purchases`)
**CRITICAL - Frontend needs these:**
- ❌ **POST** `/` - Purchase tickets (create ticket purchase)
- ❌ **GET** `/my-tickets` - Get user's purchased tickets
- ❌ **GET** `/:id` - Get ticket purchase details
- ❌ **GET** `/event/:eventId` - Get user's tickets for an event
- ❌ **POST** `/:id/cancel` - Cancel ticket purchase
- ❌ **POST** `/:id/refund` - Request refund

### 🔍 Search & Filters
- ❌ **GET** `/api/v1/search` - Search events by keyword
- ❌ **GET** `/api/v1/events?search=...` - Enhanced search in events endpoint

### ⭐ Favorites/Wishlist
**Frontend has Favorites Screen but no backend:**
- ❌ **POST** `/api/v1/favorites` - Add event to favorites
- ❌ **DELETE** `/api/v1/favorites/:eventId` - Remove from favorites
- ❌ **GET** `/api/v1/favorites` - Get user's favorite events

### 🔔 Notifications
**Table exists but no endpoints:**
- ❌ **GET** `/api/v1/notifications` - Get user notifications
- ❌ **PUT** `/api/v1/notifications/:id/read` - Mark notification as read
- ❌ **PUT** `/api/v1/notifications/read-all` - Mark all as read
- ❌ **DELETE** `/api/v1/notifications/:id` - Delete notification

### 🎫 Ticket Scanning (Verifier App)
**Table exists but no endpoints:**
- ❌ **POST** `/api/v1/tickets/scan` - Scan ticket QR code
- ❌ **GET** `/api/v1/tickets/scans/:purchaseId` - Get scan history for ticket
- ❌ **GET** `/api/v1/events/:eventId/scans` - Get all scans for an event (organizer)

### 💬 Chat/Community
**Tables exist but no endpoints:**
- ❌ **GET** `/api/v1/chat/rooms` - Get chat rooms for user
- ❌ **GET** `/api/v1/chat/rooms/:id` - Get chat room details
- ❌ **POST** `/api/v1/chat/rooms` - Create chat room
- ❌ **GET** `/api/v1/chat/rooms/:id/messages` - Get messages
- ❌ **POST** `/api/v1/chat/rooms/:id/messages` - Send message
- ❌ **GET** `/api/v1/events/:eventId/community` - Get event community/chat

### 👥 Social Features
**Tables exist but no endpoints:**
- ❌ **POST** `/api/v1/follow/:userId` - Follow user/organizer
- ❌ **DELETE** `/api/v1/follow/:userId` - Unfollow user/organizer
- ❌ **GET** `/api/v1/followers` - Get user's followers
- ❌ **GET** `/api/v1/following` - Get users user is following

### 🎮 Gamification
**Tables exist but no endpoints:**
- ❌ **GET** `/api/v1/profile/points` - Get user points/level
- ❌ **GET** `/api/v1/profile/badges` - Get user badges
- ❌ **POST** `/api/v1/points/earn` - Award points (internal)

### 🚗 Ride Sharing
**Table exists but no endpoints:**
- ❌ **POST** `/api/v1/rides` - Create ride share offer/request
- ❌ **GET** `/api/v1/events/:eventId/rides` - Get ride shares for event
- ❌ **PUT** `/api/v1/rides/:id` - Update ride share
- ❌ **DELETE** `/api/v1/rides/:id` - Cancel ride share

### 🎯 Featured Events
**Table exists but no endpoints:**
- ❌ **GET** `/api/v1/events/featured` - Get featured events (might be handled by filter)
- ❌ **POST** `/api/v1/events/:id/feature` - Feature an event (Admin)

### 🎫 Group Tickets
**Tables exist but no endpoints:**
- ❌ **POST** `/api/v1/group-tickets` - Create group ticket purchase
- ❌ **GET** `/api/v1/group-tickets/:id` - Get group ticket details
- ❌ **POST** `/api/v1/group-tickets/:id/join` - Join group ticket
- ❌ **GET** `/api/v1/group-tickets/:id/members` - Get group members

### 🎫 Ticket Verification (for Verifier App)
- ❌ **POST** `/api/v1/verify/ticket` - Verify ticket QR code
- ❌ **GET** `/api/v1/verify/events` - Get events for verifier

### 📊 Analytics/Reports (for Organizers)
- ❌ **GET** `/api/v1/events/:id/analytics` - Get event analytics
- ❌ **GET** `/api/v1/events/:id/sales` - Get event sales data
- ❌ **GET** `/api/v1/events/:id/attendees` - Get event attendees list

### 🎨 Admin Features
- ❌ **GET** `/api/v1/admin/users` - Get all users (Admin)
- ❌ **PUT** `/api/v1/admin/users/:id` - Update user (Admin)
- ❌ **DELETE** `/api/v1/admin/users/:id` - Delete user (Admin)
- ❌ **GET** `/api/v1/admin/events` - Get all events (Admin)
- ❌ **GET** `/api/v1/admin/transactions` - Get all transactions (Admin)
- ❌ **GET** `/api/v1/admin/analytics` - Get platform analytics

### 🎫 Support Tickets
**Tables exist but no endpoints:**
- ❌ **POST** `/api/v1/support/tickets` - Create support ticket
- ❌ **GET** `/api/v1/support/tickets` - Get user's support tickets
- ❌ **GET** `/api/v1/support/tickets/:id` - Get ticket details
- ❌ **POST** `/api/v1/support/tickets/:id/replies` - Reply to ticket
- ❌ **GET** `/api/v1/support/tickets/:id/replies` - Get ticket replies

### 🔐 Security Features
- ❌ **GET** `/api/v1/profile/security` - Get security settings
- ❌ **GET** `/api/v1/profile/sessions` - Get active sessions
- ❌ **DELETE** `/api/v1/profile/sessions/:id` - Revoke session
- ❌ **POST** `/api/v1/profile/logout-all` - Logout from all devices

---

## 🎯 Priority Recommendations

### 🔴 HIGH PRIORITY (Critical for Frontend)
1. **User Profile Management** - Frontend has Edit Profile, Change Password screens
2. **Ticket Purchases** - Frontend has My Tickets screen
3. **Transaction History** - Frontend has Transaction History screen
4. **Favorites** - Frontend has Favorites screen
5. **Notifications** - Frontend has Notifications screen

### 🟡 MEDIUM PRIORITY (Important Features)
1. **Search** - Frontend has Search screen
2. **Ticket Scanning** - For verifier app
3. **Chat/Community** - Frontend has Community screens
4. **Support Tickets** - Frontend has Help & Support screen

### 🟢 LOW PRIORITY (Nice to Have)
1. **Gamification** - Points and badges
2. **Ride Sharing** - Social feature
3. **Group Tickets** - Advanced feature
4. **Analytics** - For organizers

---

## 📝 Notes

- The backend has comprehensive database schema with many tables that aren't being used yet
- Frontend has many screens that expect backend endpoints that don't exist
- Payment flow is partially implemented (initialize and verify exist)
- Socket.io is set up but no real-time features implemented yet
- FCM service exists but notification endpoints are missing

---

## 🚀 Next Steps

1. **Start with User Profile endpoints** - Most critical for frontend
2. **Implement Ticket Purchase flow** - Complete the payment → ticket purchase flow
3. **Add Favorites functionality** - Simple but important for UX
4. **Implement Notifications** - Users need to see updates
5. **Add Search functionality** - Basic search for events

