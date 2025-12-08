# Points and Badges System - Implementation Strategy

## Overview
This document outlines the complete implementation strategy for the PassPoints and Badges system, including backend synchronization, business rules, and frontend integration.

---

## 1. Database Schema

### Existing Tables (from schema.sql)
- `user_points` - Stores user point balances
- `user_badges` - Stores user badge achievements

### Required Migrations/Updates

#### 1.1 Points Transaction History Table
```sql
CREATE TABLE IF NOT EXISTS points_transactions (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    points INTEGER NOT NULL, -- Can be positive (earned) or negative (spent)
    transaction_type VARCHAR(50) NOT NULL, -- 'earned', 'spent', 'expired', 'refunded'
    source_type VARCHAR(50) NOT NULL, -- 'ticket_purchase', 'event_attendance', 'referral', etc.
    source_id VARCHAR(36) NULL, -- Reference to the source (event_id, ticket_purchase_id, etc.)
    description TEXT NULL,
    expires_at TIMESTAMP NULL, -- For points that expire
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_transaction_type (transaction_type),
    INDEX idx_source_type (source_type),
    INDEX idx_created_at (created_at),
    INDEX idx_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

#### 1.2 Badges Definition Table
```sql
CREATE TABLE IF NOT EXISTS badges (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT NULL,
    icon_url VARCHAR(500) NULL,
    badge_type VARCHAR(50) NOT NULL, -- 'milestone', 'achievement', 'special', 'event_series'
    criteria_type VARCHAR(50) NOT NULL, -- 'points_total', 'events_attended', 'tickets_purchased', etc.
    criteria_value INTEGER NOT NULL, -- Threshold value
    rarity VARCHAR(20) DEFAULT 'common', -- 'common', 'rare', 'epic', 'legendary'
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_badge_name (name),
    INDEX idx_badge_type (badge_type),
    INDEX idx_criteria_type (criteria_type),
    INDEX idx_rarity (rarity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

#### 1.3 Update user_points table (if needed)
```sql
-- Ensure user_points has all required fields
ALTER TABLE user_points 
ADD COLUMN IF NOT EXISTS lifetime_points INTEGER DEFAULT 0, -- Total points ever earned
ADD COLUMN IF NOT EXISTS points_expiring_soon INTEGER DEFAULT 0, -- Points expiring in next 30 days
ADD COLUMN IF NOT EXISTS last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;
```

#### 1.4 Update user_badges table (if needed)
```sql
-- Ensure user_badges has all required fields
ALTER TABLE user_badges
ADD COLUMN IF NOT EXISTS unlocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN IF NOT EXISTS progress INTEGER DEFAULT 0, -- For progress tracking
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT FALSE; -- For displaying featured badges
```

---

## 2. Points Earning Rules

### 2.1 Points Earning Actions

| Action | Points | Notes |
|--------|--------|-------|
| Ticket Purchase | 10 points per ticket | Awarded on successful payment |
| Event Attendance | 20 points | Awarded when event ends (if ticket was used) |
| First Event | 50 bonus points | One-time bonus for first event |
| Referral Signup | 100 points | When referred user signs up |
| Referral Purchase | 50 points | When referred user makes first purchase |
| Event Review | 5 points | Per review submitted |
| Profile Completion | 25 points | One-time when profile is 100% complete |
| Social Share | 5 points | Per event shared (max 3 per day) |
| Check-in at Event | 10 points | Using QR code at event venue |
| Weekly Login Streak | 10 points | For 7 consecutive days |
| Monthly Active User | 50 points | For using app 15+ days in a month |

### 2.2 Points Expiration Rules
- Points expire after **6 months** of inactivity
- Points earned from purchases expire after **24 months**
- Points earned from referrals never expire
- Users receive notification 30 days before points expire

### 2.3 Points Spending Rules
- Points can be redeemed for discounts (e.g., 100 points = 5% discount)
- Points can be used for exclusive event access
- Minimum redemption: 50 points
- Points cannot be transferred between users

---

## 3. Badges System

### 3.1 Badge Categories

#### Milestone Badges
- **First Steps** - Attend your first event (0 points)
- **Event Explorer** - Attend 5 events (100 points)
- **Social Butterfly** - Attend 10 events (250 points)
- **Event Enthusiast** - Attend 25 events (500 points)
- **Event Master** - Attend 50 events (1000 points)
- **Points Collector** - Earn 100 points (0 points)
- **Points Champion** - Earn 500 points (0 points)
- **Points Legend** - Earn 2000 points (0 points)

#### Achievement Badges
- **Early Bird** - Purchase tickets within 24 hours of event creation
- **Loyal Customer** - Purchase 10 tickets from same organizer
- **Reviewer** - Submit 5 event reviews
- **Social Sharer** - Share 10 events
- **Referral Master** - Refer 5 users who sign up
- **Perfect Attendance** - Attend all events you purchased tickets for (in a month)

#### Special Badges
- **Founding Member** - Join during beta/launch period
- **VIP Member** - Maintain 1000+ points for 3 months
- **Community Leader** - Active in 5+ event communities

### 3.2 Badge Unlocking Logic
- Badges are automatically checked and awarded when:
  - User completes an action (purchase, attendance, etc.)
  - User points balance changes
  - Periodic background job runs (daily) to check milestone badges

---

## 4. Backend Implementation

### 4.1 Models

#### PointsModel (`packages/backend/src/models/Points.ts`)
```typescript
- getUserPoints(userId: string)
- updatePoints(userId: string, points: number, transactionType: string, sourceType: string, sourceId?: string)
- getPointsHistory(userId: string, limit?: number, offset?: number)
- getExpiringPoints(userId: string, days?: number)
- calculateLifetimePoints(userId: string)
```

#### BadgeModel (`packages/backend/src/models/Badge.ts`)
```typescript
- getAllBadges()
- getBadgeById(badgeId: string)
- getUserBadges(userId: string)
- awardBadge(userId: string, badgeId: string)
- checkAndAwardBadges(userId: string) // Check all badge criteria
- getBadgeProgress(userId: string, badgeId: string)
```

#### PointsTransactionModel (`packages/backend/src/models/PointsTransaction.ts`)
```typescript
- createTransaction(data: CreateTransactionData)
- getUserTransactions(userId: string, filters?: TransactionFilters)
- getTransactionsBySource(sourceType: string, sourceId: string)
```

### 4.2 Services

#### PointsService (`packages/backend/src/services/pointsService.ts`)
```typescript
- awardPoints(userId: string, points: number, sourceType: string, sourceId?: string, description?: string)
- spendPoints(userId: string, points: number, description: string)
- expirePoints(userId: string) // Background job
- getPointsBalance(userId: string)
- getPointsHistory(userId: string)
```

#### BadgeService (`packages/backend/src/services/badgeService.ts`)
```typescript
- checkMilestoneBadges(userId: string)
- checkAchievementBadges(userId: string, action: string, metadata?: any)
- awardBadge(userId: string, badgeId: string)
- getUserBadges(userId: string)
- getBadgeProgress(userId: string, badgeId: string)
```

### 4.3 Controllers

#### PointsController (`packages/backend/src/controllers/pointsController.ts`)
```typescript
- GET /api/v1/points - Get user points balance
- GET /api/v1/points/history - Get points transaction history
- GET /api/v1/points/expiring - Get expiring points
- POST /api/v1/points/spend - Spend points (for discounts, etc.)
```

#### BadgeController (`packages/backend/src/controllers/badgeController.ts`)
```typescript
- GET /api/v1/badges - Get all available badges
- GET /api/v1/badges/user - Get user's badges
- GET /api/v1/badges/:badgeId/progress - Get badge progress
```

### 4.4 Integration Points

#### Ticket Purchase Integration
```typescript
// In bookingController.ts - confirmBooking()
if (isPaymentSuccessful) {
  // Award points for ticket purchase
  await PointsService.awardPoints(
    purchases[0].user_id,
    10 * totalTickets, // 10 points per ticket
    'ticket_purchase',
    transaction.id,
    `Points for purchasing ${totalTickets} ticket(s)`
  );
  
  // Check for badge eligibility
  await BadgeService.checkAchievementBadges(
    purchases[0].user_id,
    'ticket_purchase',
    { ticketCount: totalTickets, eventId: event.id }
  );
}
```

#### Event Attendance Integration
```typescript
// When QR code is scanned at event (in verification/check-in endpoint)
await PointsService.awardPoints(
  userId,
  20,
  'event_attendance',
  eventId,
  'Points for attending event'
);

await BadgeService.checkAchievementBadges(
  userId,
  'event_attendance',
  { eventId, totalAttended: userTotalAttended }
);
```

#### Background Jobs
```typescript
// Daily job to check milestone badges and expire points
- Check all users for milestone badge eligibility
- Expire points older than 12 months (inactive) or 24 months (purchase)
- Send notifications for expiring points
```

---

## 5. Frontend Implementation

### 5.1 Services

#### PointsService (`packages/mobile-app/lib/core/services/points_service.dart`)
```dart
- getPointsBalance() -> Future<int>
- getPointsHistory({int? limit, int? offset}) -> Future<List<PointsTransaction>>
- getExpiringPoints() -> Future<List<PointsTransaction>>
- spendPoints(int points, String description) -> Future<bool>
```

#### BadgeService (`packages/mobile-app/lib/core/services/badge_service.dart`)
```dart
- getAllBadges() -> Future<List<Badge>>
- getUserBadges() -> Future<List<UserBadge>>
- getBadgeProgress(String badgeId) -> Future<BadgeProgress>
```

### 5.2 State Management (Riverpod)

#### PointsProvider
```dart
final pointsProvider = StateNotifierProvider<PointsNotifier, PointsState>((ref) {
  return PointsNotifier();
});

class PointsState {
  final int balance;
  final int lifetimePoints;
  final bool isLoading;
  final String? error;
  final List<PointsTransaction> recentTransactions;
}

class PointsNotifier extends StateNotifier<PointsState> {
  - loadPoints()
  - refreshPoints()
  - loadPointsHistory()
}
```

#### BadgesProvider
```dart
final badgesProvider = StateNotifierProvider<BadgesNotifier, BadgesState>((ref) {
  return BadgesNotifier();
});

class BadgesState {
  final List<Badge> allBadges;
  final List<UserBadge> userBadges;
  final bool isLoading;
  final String? error;
}

class BadgesNotifier extends StateNotifier<BadgesState> {
  - loadBadges()
  - loadUserBadges()
  - refreshBadges()
}
```

### 5.3 UI Components

#### PointsDisplay Widget
- Display current points balance
- Show lifetime points
- Show expiring points warning
- Link to points history

#### BadgesGrid Widget
- Display all badges in a grid
- Show locked/unlocked state
- Show progress for in-progress badges
- Badge detail modal

#### PointsHistoryScreen
- List of all points transactions
- Filter by type (earned/spent)
- Show dates and descriptions

#### BadgesScreen
- User's unlocked badges
- Available badges to unlock
- Badge categories (Milestone, Achievement, Special)
- Progress indicators

### 5.4 Integration Points

#### Profile Screen
- Update PassPoints display to use `pointsProvider`
- Show recent badges

#### Ticket Purchase Success
- Show points earned notification
- Display badge unlock notification if applicable

#### Event Check-in
- Award points and show notification
- Check for badge unlocks

---

## 6. Synchronization Strategy

### 6.1 Real-time Sync
- **Socket.io Events**: 
  - `points:updated` - When points balance changes
  - `badge:unlocked` - When user unlocks a badge
  - `points:expiring` - Notification for expiring points

### 6.2 Polling Strategy
- **Points Balance**: Refresh every 30 seconds when on relevant screens
- **Badges**: Refresh on app launch and when returning to badges screen
- **Points History**: Load on-demand, refresh on pull-to-refresh

### 6.3 Caching Strategy
- Cache points balance locally (SharedPreferences)
- Cache user badges locally
- Invalidate cache on:
  - Points transaction
  - Badge unlock
  - App launch (refresh from server)

### 6.4 Offline Support
- Queue points transactions if offline
- Sync when connection restored
- Show cached data with "last updated" indicator

---

## 7. Notification Integration

### 7.1 Points Notifications
- **Points Earned**: "You earned 10 PassPoints for purchasing tickets!"
- **Points Expiring**: "50 PassPoints will expire in 7 days"
- **Milestone Reached**: "Congratulations! You've reached 500 PassPoints!"

### 7.2 Badge Notifications
- **Badge Unlocked**: "🎉 You unlocked the 'Event Explorer' badge!"
- **Progress Update**: "You're 2 events away from 'Social Butterfly' badge"

---

## 8. Implementation Phases

### Phase 1: Core Points System
1. Database migrations
2. Backend models and services
3. Points earning on ticket purchase
4. Frontend points display
5. Points history screen

### Phase 2: Badges Foundation
1. Badges database and models
2. Badge definitions (seed data)
3. Badge unlocking logic
4. Badges display UI

### Phase 3: Advanced Features
1. Points expiration system
2. Points spending/redeeming
3. Badge progress tracking
4. Real-time sync via Socket.io

### Phase 4: Polish & Optimization
1. Background jobs for badge checks
2. Caching and offline support
3. Analytics and reporting
4. Admin dashboard for badge management

---

## 9. API Endpoints Summary

### Points Endpoints
```
GET    /api/v1/points                    - Get user points balance
GET    /api/v1/points/history            - Get points transaction history
GET    /api/v1/points/expiring           - Get expiring points
POST   /api/v1/points/spend              - Spend points
GET    /api/v1/points/leaderboard        - Get points leaderboard (optional)
```

### Badges Endpoints
```
GET    /api/v1/badges                    - Get all available badges
GET    /api/v1/badges/user               - Get user's badges
GET    /api/v1/badges/:badgeId           - Get badge details
GET    /api/v1/badges/:badgeId/progress  - Get badge progress
```

---

## 10. Testing Considerations

### Unit Tests
- Points calculation logic
- Badge eligibility checks
- Points expiration logic
- Transaction creation

### Integration Tests
- Points earning on ticket purchase
- Badge unlocking on milestones
- Points spending flow
- Sync between frontend and backend

### E2E Tests
- Complete user journey: purchase → earn points → unlock badge
- Points history display
- Badge display and progress

---

## 11. Security Considerations

- **Points Validation**: Verify points balance before spending
- **Transaction Integrity**: Use database transactions for points updates
- **Rate Limiting**: Prevent abuse of points earning endpoints
- **Audit Trail**: Log all points transactions for accountability
- **Badge Verification**: Verify badge criteria before awarding

---

## 12. Performance Optimization

- **Indexing**: Proper indexes on user_id, transaction_type, source_type
- **Caching**: Cache points balance and badges in Redis (optional)
- **Batch Operations**: Batch badge checks for multiple users
- **Lazy Loading**: Load points history and badges on-demand
- **Pagination**: Paginate points history and badges list

---

This strategy provides a comprehensive roadmap for implementing the points and badges system with proper backend synchronization, business rules, and frontend integration.

