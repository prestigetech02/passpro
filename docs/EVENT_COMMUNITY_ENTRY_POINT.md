# Event Community/Chat - Entry Point Design

## Overview

This document outlines the best entry points and UX flow for the Event Community feature - a group chat where event attendees can meet, discuss, and network before and during events.

---

## 1. Recommended Entry Points

### 🎯 **Primary Entry Point: Event Details Screen**

**Location:** Directly accessible from the event details screen

**Rationale:**
- ✅ Users are already viewing event information
- ✅ Context is clear - chat is for this specific event
- ✅ High discoverability - users see it when researching events
- ✅ Natural flow: View event → Join community → Purchase ticket

**UI Placement Options:**

#### Option A: Floating Action Button (Recommended)
```
┌─────────────────────────────────────┐
│                                     │
│      [Event Image/Header]           │
│                                     │
├─────────────────────────────────────┤
│  Event Title                        │
│  Date | Location | Organizer        │
│                                     │
│  [Buy Tickets Button]               │
│                                     │
│  ┌───────────────────────────────┐ │
│  │  💬 Event Community            │ │
│  │  Join 245 attendees            │ │
│  │  [→ Join Chat]                 │ │
│  └───────────────────────────────┘ │
│                                     │
│  About | Tickets | Map | etc.      │
└─────────────────────────────────────┘
         ↑
    FAB: 💬 (sticky)
```

#### Option B: Dedicated Section Card
Place a prominent card in the event details content:
- After the event info section
- Before the "About the Event" section
- Shows: Member count, recent message preview, "Join Community" button

#### Option C: Tab Navigation
Add a "Community" tab alongside "Details", "Tickets", "Map":
- Tab: Community
- Shows chat interface directly
- Only visible to users who purchased tickets OR all users (TBD)

---

### 🎯 **Secondary Entry Points**

#### 1. **My Events Screen** (After Ticket Purchase)
- When user purchases ticket, show:
  - ✅ "Join Event Community" notification
  - ✅ Quick access button on event card
  - ✅ Entry in "Upcoming Events" with community badge

#### 2. **Notification Center**
- When event community is created
- When someone mentions you in chat
- Daily/weekly digest of community activity

#### 3. **Profile Screen**
- New section: "My Communities"
- Shows all event communities user is part of
- Quick access to active chats

---

## 2. Entry Point Design Recommendations

### 🏆 **Recommended: Hybrid Approach**

**Primary (Event Details):**
- Prominent card showing community stats
- "Join Community" button (for ticket holders)
- "View Community" button (for non-ticket holders - read-only preview)

**Secondary (My Events):**
- Quick access badge on event cards
- Notification after ticket purchase

**Tertiary (Profile):**
- "My Communities" section for easy access to all joined communities

---

## 3. Detailed UI/UX Flow

### 3.1 Event Details Screen Integration

**Component:** `EventCommunityCard` widget

```dart
class EventCommunityCard extends StatelessWidget {
  final String eventId;
  final int memberCount;
  final String? lastMessage;
  final bool hasTicket;
  
  // Shows:
  // - Community icon
  // - Member count: "245 attendees chatting"
  // - Last message preview (optional)
  // - Join/View button
  // - Badge: "You're a member" if already joined
}
```

**Placement:** 
- After event info section (date, location, organizer)
- Before "About the Event" section
- Prominent enough to be noticed

### 3.2 Access Levels

**Tier 1: Ticket Holders (Full Access)**
- Can join community automatically
- Can send messages
- Can see all members
- Receive notifications

**Tier 2: Interested Users (Preview Mode)**
- Can view community (read-only)
- See member count and activity
- Encouraged to purchase ticket for full access
- Can see preview of recent messages

**Tier 3: Event Organizers (Moderator)**
- Full access + moderation tools
- Pin messages
- Remove members if needed
- Announcements

### 3.3 Community Screen Layout

**Screen:** `packages/mobile-app/lib/features/community/presentation/screens/event_community_screen.dart`

```
┌─────────────────────────────────────┐
│  ← Event Community                  │
│     245 Members  •  Lagos Summit    │
├─────────────────────────────────────┤
│                                     │
│  [Chat Messages List]               │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ 👤 Sarah: Excited for this!   │ │
│  │    2m ago                     │ │
│  └───────────────────────────────┘ │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ 👤 John: Anyone carpooling?   │ │
│  │    5m ago                     │ │
│  └───────────────────────────────┘ │
│                                     │
├─────────────────────────────────────┤
│  [Type a message...]         [Send] │
└─────────────────────────────────────┘
```

---

## 4. Technical Implementation

### 4.1 Entry Point Components

**1. Event Details Screen - Add Community Card**
```dart
// In event_details_screen.dart
SliverToBoxAdapter(
  child: Padding(
    padding: const EdgeInsets.symmetric(horizontal: 24),
    child: EventCommunityCard(
      eventId: widget.eventId,
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => EventCommunityScreen(
              eventId: widget.eventId,
              eventTitle: widget.title,
            ),
          ),
        );
      },
    ),
  ),
),
```

**2. Create Community Card Widget**
```dart
// packages/mobile-app/lib/shared/widgets/event_community_card.dart
class EventCommunityCard extends StatelessWidget {
  final String eventId;
  final int memberCount;
  final bool hasTicket;
  final VoidCallback onTap;
  
  // Displays community preview and join button
}
```

**3. Community Screen**
```dart
// packages/mobile-app/lib/features/community/presentation/screens/event_community_screen.dart
class EventCommunityScreen extends StatefulWidget {
  final String eventId;
  final String eventTitle;
  
  // Full chat interface
  // WebSocket connection
  // Message sending/receiving
  // Member list
}
```

### 4.2 Database Considerations

**Chat Rooms Table** (Already defined):
```sql
chat_rooms
├── id (UUID, Primary Key)
├── event_id (UUID, Foreign Key → events.id)
├── name (VARCHAR) -- Usually "Event Name Community"
├── type (ENUM: 'public', 'private')
├── created_by (UUID, Foreign Key → users.id)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

**Chat Room Members Table (New - Recommended):**
```sql
chat_room_members
├── id (UUID, Primary Key)
├── chat_room_id (UUID, Foreign Key → chat_rooms.id)
├── user_id (UUID, Foreign Key → users.id)
├── role (ENUM: 'member', 'moderator', 'admin')
├── has_ticket (BOOLEAN) -- Full access vs preview
├── joined_at (TIMESTAMP)
└── UNIQUE (chat_room_id, user_id)
```

### 4.3 Real-time Communication

**Options:**
1. **Socket.IO** (Recommended)
   - Real-time bidirectional communication
   - Room-based messaging
   - Easy to implement

2. **Firebase Realtime Database**
   - Serverless option
   - Good for smaller scale
   - Built-in offline support

3. **WebSockets (Native)**
   - Full control
   - More complex setup
   - Better for large scale

---

## 5. User Flow Diagrams

### Flow 1: Discover Community (Event Details)
```
User browses events
    ↓
Opens Event Details Screen
    ↓
Sees "Event Community" card
    ↓
[Has Ticket?]
    ├─ Yes → "Join Community" → Full Access
    └─ No  → "Preview Community" → Read-only (prompt to buy ticket)
```

### Flow 2: Access from My Events
```
User purchases ticket
    ↓
Redirected to "My Events"
    ↓
Event card shows "💬 Community" badge
    ↓
Taps badge
    ↓
Opens Community Screen (auto-joined)
```

### Flow 3: Notification Entry
```
Event community created
    ↓
Push notification: "Join the [Event] community!"
    ↓
User taps notification
    ↓
Opens Event Details → Community Card
    ↓
Join Community
```

---

## 6. Visual Design Recommendations

### 6.1 Community Card on Event Details

**Design:**
- Gradient background (subtle)
- Community icon (💬 or group icon)
- Member count with icon
- Primary CTA button
- Subtle animation on hover/tap

**Example:**
```
┌─────────────────────────────────────┐
│  💬                                │
│  Event Community                    │
│                                     │
│  👥 245 attendees chatting          │
│                                     │
│  [Join Community →]                 │
└─────────────────────────────────────┘
```

### 6.2 Badge on Event Cards

**Design:**
- Small icon badge on event card
- Shows when user is member
- Pulsing animation if unread messages
- Tap to quick-access community

---

## 7. Entry Point Priority

**Phase 1: MVP**
1. ✅ Event Details Screen - Community Card (Primary)
2. ✅ My Events - Badge on event cards (Secondary)

**Phase 2: Enhanced**
3. ✅ Profile Screen - "My Communities" section
4. ✅ Notification entry points
5. ✅ Quick access from home screen (if event has active community)

**Phase 3: Advanced**
6. ✅ Dedicated "Communities" tab in navigation
7. ✅ Community recommendations
8. ✅ Trending communities

---

## 8. Key Considerations

### 8.1 Privacy & Moderation
- ✅ Only ticket holders can post (or read-only for preview)
- ✅ Auto-moderate using bad words filter
- ✅ Admin/organizer can moderate
- ✅ Report inappropriate messages
- ✅ Block users

### 8.2 Engagement
- ✅ Welcome message when joining
- ✅ Event reminders in community
- ✅ Facilitate networking before event
- ✅ Share photos, meetups, carpooling requests

### 8.3 Performance
- ✅ Lazy load messages (pagination)
- ✅ Cache recent messages locally
- ✅ WebSocket connection pooling
- ✅ Message rate limiting (prevent spam)

---

## 9. Implementation Checklist

### Backend
- [ ] Chat room creation API (auto-create when event is published)
- [ ] Join/leave community endpoints
- [ ] Message send/receive endpoints
- [ ] Real-time messaging (WebSocket/Socket.IO)
- [ ] Moderation endpoints
- [ ] Member list endpoint

### Frontend
- [ ] EventCommunityCard widget
- [ ] EventCommunityScreen (full chat UI)
- [ ] Integration in EventDetailsScreen
- [ ] Badge on event cards in My Events
- [ ] Community access from Profile screen
- [ ] Notification handling

### Features
- [ ] Message sending/receiving
- [ ] Typing indicators
- [ ] Read receipts (optional)
- [ ] Image sharing (optional)
- [ ] Member list
- [ ] Moderation tools (admin)

---

## 10. Recommendation Summary

**🏆 Best Entry Point: Event Details Screen**

**Why:**
- Highest discoverability
- Natural user flow
- Context-aware
- Encourages engagement

**Secondary Entry Points:**
- My Events screen (after purchase)
- Profile screen (quick access)

**Implementation Priority:**
1. Event Details Screen card (MVP)
2. My Events badge (MVP)
3. Profile communities section (Phase 2)
4. Notification entry (Phase 2)

This creates a comprehensive, discoverable entry point system while keeping the primary focus on the Event Details Screen where users are already engaged with the event.


