# Points & Badges System - Implementation Guide

## Overview

This document outlines the implementation strategy for the Points & Badges gamification system in Passpro.

---

## 1. Points System Implementation

### 1.1 Points Earning Actions

**Where points are earned:**
- ✅ **Ticket Purchase**: 10-50 points per ticket (based on ticket price)
- ✅ **Event Attendance**: 20 points when ticket is scanned at event
- ✅ **Event Creation** (Organizers): 100 points per published event
- ✅ **Referral**: 50 points when referred user makes first purchase
- ✅ **Review/Feedback**: 5 points per event review
- ✅ **Social Sharing**: 5 points per share (max 3 per event)
- ✅ **Profile Completion**: 25 points for completing profile

### 1.2 Points Calculation Formula

```dart
class PointsCalculator {
  // Base points per action
  static const int TICKET_PURCHASE_BASE = 10;
  static const int ATTENDANCE_POINTS = 20;
  static const int EVENT_CREATION_POINTS = 100;
  static const int REFERRAL_POINTS = 50;
  static const int REVIEW_POINTS = 5;
  static const int SHARE_POINTS = 5;
  static const int PROFILE_COMPLETION_POINTS = 25;
  
  // Calculate ticket purchase points based on price
  static int calculateTicketPurchasePoints(double ticketPrice) {
    if (ticketPrice <= 1000) return 10;
    if (ticketPrice <= 5000) return 20;
    if (ticketPrice <= 20000) return 30;
    if (ticketPrice <= 50000) return 40;
    return 50; // Above 50,000 NGN
  }
}
```

### 1.3 Level System

**Level Progression:**
- Level 1: 0-99 points (Bronze)
- Level 2: 100-299 points (Silver)
- Level 3: 300-699 points (Gold)
- Level 4: 700-1499 points (Platinum)
- Level 5: 1500+ points (Diamond)

### 1.4 Database Structure

Already defined in `DATABASE_SCHEMA_DESIGN.md`:
```sql
user_points
├── user_id (UUID, Primary Key)
├── points (INTEGER, Default: 0)
├── level (INTEGER, Default: 1)
├── last_updated (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

### 1.5 Points History Table (New)

**Purpose**: Track all point transactions for transparency

```sql
point_transactions
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key → users.id)
├── points (INTEGER) -- Can be positive or negative
├── action_type (ENUM: 'purchase', 'attendance', 'referral', 'review', etc.)
├── reference_id (UUID, Nullable) -- Links to related entity (event_id, purchase_id, etc.)
├── description (VARCHAR)
├── created_at (TIMESTAMP)
└── INDEX (user_id, created_at)
```

---

## 2. Badges System Implementation

### 2.1 Badge Types

**Milestone Badges:**
1. **First Purchase** - Earned on first ticket purchase
2. **Event Explorer** - Attend 5 events
3. **Social Butterfly** - Attend 10 events
4. **Event Lover** - Attend 25 events
5. **Veteran Attendee** - Attend 50 events
6. **Event Creator** - Create first event (Organizers)
7. **Power Organizer** - Create 10 events
8. **Top Organizer** - Create 25 events
9. **Reviewer** - Write 5 reviews
10. **Influencer** - Share 10 events

**Points-Based Badges:**
- **Bronze Member** - Reach 100 points
- **Silver Member** - Reach 300 points
- **Gold Member** - Reach 700 points
- **Platinum Member** - Reach 1500 points
- **Diamond Member** - Reach 3000 points

### 2.2 Badge Display

**On Profile Screen:**
- Show all earned badges in a grid
- Display badge count: "15 Badges Earned"
- Badges are displayed below PassPoints card

**Badge Unlock Animation:**
- Show celebration animation when badge is earned
- Push notification: "🎉 You earned the [Badge Name] badge!"

### 2.3 Database Structure

Already defined:
```sql
user_badges
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key → users.id)
├── badge_type (VARCHAR) -- e.g., 'first_purchase', 'event_explorer'
├── earned_at (TIMESTAMP)
└── UNIQUE (user_id, badge_type)
```

**Badge Definitions Table (New):**
```sql
badge_definitions
├── id (UUID, Primary Key)
├── badge_type (VARCHAR, Unique)
├── name (VARCHAR) -- Display name
├── description (TEXT)
├── icon_url (VARCHAR) -- Badge icon/image
├── category (ENUM: 'milestone', 'points', 'special')
├── requirement (JSON) -- Requirements to earn badge
└── is_active (BOOLEAN, Default: true)
```

---

## 3. Implementation Architecture

### 3.1 Backend Service Layer

**Create:** `packages/backend/src/services/pointsService.ts`

```typescript
class PointsService {
  // Add points to user
  async addPoints(userId: string, points: number, actionType: string, referenceId?: string): Promise<void>
  
  // Calculate and award points for ticket purchase
  async awardPurchasePoints(purchaseId: string): Promise<void>
  
  // Award attendance points when ticket is scanned
  async awardAttendancePoints(purchaseId: string): Promise<void>
  
  // Get user points and level
  async getUserPoints(userId: string): Promise<{ points: number, level: number }>
  
  // Get points history
  async getPointsHistory(userId: string, limit?: number): Promise<PointTransaction[]>
  
  // Calculate level from points
  calculateLevel(points: number): number
  
  // Check and award level-up badge
  async checkLevelUpBadge(userId: string, newLevel: number): Promise<void>
}
```

**Create:** `packages/backend/src/services/badgesService.ts`

```typescript
class BadgesService {
  // Award a badge to user
  async awardBadge(userId: string, badgeType: string): Promise<void>
  
  // Check if user has badge
  async hasBadge(userId: string, badgeType: string): Promise<boolean>
  
  // Get user badges
  async getUserBadges(userId: string): Promise<Badge[]>
  
  // Check and award milestone badges
  async checkMilestoneBadges(userId: string, actionType: string, count: number): Promise<void>
  
  // Get badge definition
  async getBadgeDefinition(badgeType: string): Promise<BadgeDefinition>
}
```

### 3.2 Backend API Endpoints

**Points Endpoints:**
```
GET    /api/v1/gamification/points           - Get user points & level
GET    /api/v1/gamification/points/history   - Get points history
POST   /api/v1/gamification/points/award     - Award points (Admin only)
```

**Badges Endpoints:**
```
GET    /api/v1/gamification/badges           - Get user badges
GET    /api/v1/gamification/badges/definitions - Get all badge definitions
POST   /api/v1/gamification/badges/award     - Award badge (Admin only)
```

### 3.3 Frontend Implementation

**Profile Screen Updates:**
1. Fetch user points from API
2. Display PassPoints card (already exists, just connect to API)
3. Add badges section below PassPoints card
4. Show level badge/icon

**Badges Grid Widget:**
```dart
class BadgesGrid extends StatelessWidget {
  final List<Badge> badges;
  
  // Display badges in a grid
  // Show earned badges with full color
  // Show unearned badges with grayscale (optional)
}
```

**Points Service (Frontend):**
```dart
class PointsService {
  static Future<PointsInfo> getUserPoints() async { ... }
  static Future<List<PointTransaction>> getPointsHistory() async { ... }
}
```

---

## 4. Points Awarding Flow

### 4.1 Ticket Purchase Flow

```
1. User purchases ticket
2. Payment is confirmed
3. Backend automatically awards points:
   - Calculate points based on ticket price
   - Add points to user_points table
   - Create entry in point_transactions table
   - Update user level if threshold crossed
   - Check for badge eligibility (first purchase, milestone, etc.)
   - Send notification if badge earned
```

### 4.2 Attendance Flow

```
1. Ticket is scanned at event
2. Backend records scan as successful
3. Backend checks if attendance points already awarded
4. If not awarded:
   - Award 20 attendance points
   - Create transaction record
   - Check for milestone badges (Event Explorer, Social Butterfly, etc.)
   - Update level if needed
   - Send notification
```

### 4.3 Event Creation Flow (Organizers)

```
1. Organizer creates and publishes event
2. Backend awards 100 points
3. Check for organizer badges:
   - Event Creator (first event)
   - Power Organizer (10 events)
   - Top Organizer (25 events)
4. Create transaction record
5. Send notification
```

---

## 5. UI Components

### 5.1 Points Display Card (Already Exists)

The PassPoints card on profile screen should:
- Show current points (from API)
- Show current level with badge icon
- Link to points history screen
- Animate when points update

### 5.2 Badges Screen

**New Screen:** `packages/mobile-app/lib/features/profile/presentation/screens/badges_screen.dart`

Features:
- Grid of all badges
- Earned badges shown with full color
- Unearned badges shown with grayscale (optional)
- Tap badge to see description and requirements
- Progress indicator for milestone badges (e.g., "3/5 events attended")

### 5.3 Points History Screen

**New Screen:** `packages/mobile-app/lib/features/profile/presentation/screens/points_history_screen.dart`

Features:
- List of all point transactions
- Show: Date, Action, Points (+/-), Running total
- Filter by action type
- Pull to refresh

---

## 6. Integration Points

### 6.1 Where to Award Points

1. **Payment Controller** (`packages/backend/src/controllers/paymentController.ts`)
   - After successful payment → Award purchase points

2. **Ticket Scan Controller** (`packages/backend/src/controllers/ticketController.ts`)
   - After valid ticket scan → Award attendance points

3. **Event Controller** (`packages/backend/src/controllers/eventController.ts`)
   - After event published → Award creation points (organizers)

4. **Review Controller** (Future)
   - After review submitted → Award review points

5. **Share Service** (Future)
   - After event shared → Award share points

---

## 7. Notifications

**Push Notifications for:**
- 🎉 Badge earned: "You earned the [Badge Name] badge!"
- 📈 Level up: "You reached Level [X]!"
- ⭐ Points earned: "+[X] points for [action]"
- 🏆 Milestone: "You've attended [X] events!"

---

## 8. Testing Strategy

1. **Unit Tests:**
   - Points calculation logic
   - Level calculation
   - Badge eligibility checks

2. **Integration Tests:**
   - Points awarding flow
   - Badge awarding flow
   - Points history retrieval

3. **E2E Tests:**
   - Complete purchase → points awarded
   - Ticket scan → attendance points awarded
   - Badge earned → notification received

---

## 9. Implementation Phases

### Phase 1: Backend Foundation (Week 1)
- ✅ Create database tables (points, badges, transactions)
- ✅ Implement PointsService
- ✅ Implement BadgesService
- ✅ Create API endpoints
- ✅ Add points awarding to purchase flow

### Phase 2: Basic Frontend (Week 2)
- ✅ Connect PassPoints card to API
- ✅ Display user points and level
- ✅ Create badges screen
- ✅ Show badges on profile

### Phase 3: Advanced Features (Week 3)
- ✅ Points history screen
- ✅ Badge unlock animations
- ✅ Notifications for achievements
- ✅ Milestone badge checking

### Phase 4: Polish & Testing (Week 4)
- ✅ UI/UX improvements
- ✅ Performance optimization
- ✅ Comprehensive testing
- ✅ Documentation

---

## 10. Future Enhancements

- Points redemption system (exchange points for discounts)
- Leaderboards (top users by points)
- Seasonal challenges/events
- Social sharing of achievements
- Badge rarity levels (Common, Rare, Epic, Legendary)

---

## Notes

- Points should never be negative (only positive additions)
- Points cannot be transferred between users
- Points expire after 1 year of inactivity (optional, to be decided)
- Badges are permanent once earned
- All point transactions should be logged for audit purposes

