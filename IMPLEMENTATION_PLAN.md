# Implementation Plan: Event Analytics, Bulk SMS, and Influencer Marketing

## Overview
This document outlines the implementation plan for three major features:
1. **Event Analytics Dashboard**
2. **Bulk SMS to Attendees**
3. **Influencer Marketing and Tracking**

---

## 1. EVENT ANALYTICS DASHBOARD

### 1.1 Database Schema Changes

#### New Tables

**`event_analytics`** - Store aggregated analytics data
```sql
CREATE TABLE event_analytics (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    date DATE NOT NULL,
    views INT DEFAULT 0,
    unique_views INT DEFAULT 0,
    ticket_views INT DEFAULT 0,
    ticket_sales INT DEFAULT 0,
    revenue DECIMAL(10, 2) DEFAULT 0.00,
    refunds INT DEFAULT 0,
    refund_amount DECIMAL(10, 2) DEFAULT 0.00,
    shares INT DEFAULT 0,
    bookmarks INT DEFAULT 0,
    chat_messages INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    UNIQUE KEY unique_event_date (event_id, date),
    INDEX idx_event_id (event_id),
    INDEX idx_date (date)
);
```

**`event_analytics_snapshots`** - Historical snapshots for trend analysis
```sql
CREATE TABLE event_analytics_snapshots (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    snapshot_type ENUM('hourly', 'daily', 'weekly', 'monthly') NOT NULL,
    snapshot_date DATETIME NOT NULL,
    metrics JSON NOT NULL, -- Store all metrics as JSON
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    INDEX idx_event_snapshot (event_id, snapshot_type, snapshot_date)
);
```

**`event_analytics_events`** - Track individual analytics events
```sql
CREATE TABLE event_analytics_events (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NULL, -- NULL for anonymous views
    event_type ENUM('view', 'ticket_view', 'purchase', 'share', 'bookmark', 'chat_message', 'refund') NOT NULL,
    metadata JSON NULL, -- Additional event-specific data
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_event_id (event_id),
    INDEX idx_user_id (user_id),
    INDEX idx_event_type (event_type),
    INDEX idx_created_at (created_at)
);
```

**`event_traffic_sources`** - Track where traffic comes from
```sql
CREATE TABLE event_traffic_sources (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    source_type ENUM('direct', 'search', 'social', 'referral', 'email', 'sms', 'influencer') NOT NULL,
    source_name VARCHAR(255) NULL, -- e.g., 'google', 'facebook', 'twitter', influencer_id
    views INT DEFAULT 0,
    conversions INT DEFAULT 0, -- Ticket purchases from this source
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    INDEX idx_event_source (event_id, source_type)
);
```

#### Modifications to Existing Tables

**`events`** - Add analytics fields
```sql
ALTER TABLE events ADD COLUMN total_views INT DEFAULT 0;
ALTER TABLE events ADD COLUMN total_ticket_sales INT DEFAULT 0;
ALTER TABLE events ADD COLUMN total_revenue DECIMAL(10, 2) DEFAULT 0.00;
```

### 1.2 Backend Implementation

#### New Services

**`analyticsService.ts`**
- `trackEventView(eventId, userId, metadata)` - Track event views
- `trackTicketView(eventId, ticketId, userId)` - Track ticket detail views
- `trackPurchase(eventId, purchaseId, amount)` - Track purchases
- `trackShare(eventId, userId, platform)` - Track social shares
- `trackBookmark(eventId, userId, action)` - Track bookmark actions
- `getEventAnalytics(eventId, dateRange, granularity)` - Get analytics data
- `getEventTrends(eventId, metric, period)` - Get trend data
- `getTrafficSources(eventId, dateRange)` - Get traffic source breakdown
- `aggregateDailyAnalytics()` - Daily aggregation job
- `getRealTimeStats(eventId)` - Get real-time statistics

**`analyticsController.ts`**
- `GET /api/v1/analytics/events/:eventId` - Get event analytics
- `GET /api/v1/analytics/events/:eventId/trends` - Get trend data
- `GET /api/v1/analytics/events/:eventId/traffic-sources` - Get traffic sources
- `GET /api/v1/analytics/events/:eventId/realtime` - Get real-time stats
- `GET /api/v1/analytics/events/:eventId/export` - Export analytics data (CSV/JSON)
- `POST /api/v1/analytics/track` - Track analytics event (internal)

#### Background Jobs

**`analyticsAggregationJob.ts`**
- Run daily at midnight to aggregate previous day's analytics
- Calculate daily metrics from `event_analytics_events`
- Update `event_analytics` table
- Create snapshots in `event_analytics_snapshots`

### 1.3 Frontend Implementation (Mobile App - Organizer)

#### New Screens

**`analytics_screen.dart`** - Main analytics dashboard
- Overview cards (Total Views, Sales, Revenue, Conversion Rate)
- Date range picker
- Metric selector (Views, Sales, Revenue, etc.)
- Chart visualization (Line/Bar charts)
- Real-time stats section

**`analytics_detail_screen.dart`** - Detailed analytics view
- Traffic sources breakdown
- Geographic distribution
- Device/browser breakdown
- Time-based trends
- Export functionality

#### New Widgets

**`analytics_chart_widget.dart`** - Reusable chart component
- Line charts for trends
- Bar charts for comparisons
- Pie charts for distributions

**`metric_card_widget.dart`** - Metric display card
- Current value
- Change percentage
- Trend indicator

**`traffic_source_widget.dart`** - Traffic source visualization
- Source breakdown
- Conversion rates per source

### 1.4 Key Metrics to Track

**Engagement Metrics:**
- Total views (unique and total)
- Ticket detail views
- Bookmark count
- Share count
- Chat message count

**Sales Metrics:**
- Ticket sales (count and revenue)
- Conversion rate (views to purchases)
- Average ticket price
- Refunds (count and amount)

**Traffic Metrics:**
- Traffic sources (direct, search, social, referral, email, SMS, influencer)
- Geographic distribution
- Device/browser breakdown
- Time-based patterns

**Real-time Metrics:**
- Current active viewers
- Recent purchases
- Live chat activity

---

## 2. BULK SMS TO ATTENDEES

### 2.1 Database Schema Changes

#### New Tables

**`sms_templates`** - Pre-defined SMS message templates
```sql
CREATE TABLE sms_templates (
    id VARCHAR(36) PRIMARY KEY,
    organizer_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    variables JSON NULL, -- e.g., {event_name, attendee_name, ticket_type}
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (organizer_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_organizer_id (organizer_id)
);
```

**`sms_campaigns`** - SMS campaign management
```sql
CREATE TABLE sms_campaigns (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    organizer_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    template_id VARCHAR(36) NULL,
    recipient_type ENUM('all', 'purchased', 'bookmarked', 'custom') NOT NULL,
    recipient_filters JSON NULL, -- Custom filters (ticket types, dates, etc.)
    scheduled_at DATETIME NULL, -- NULL for immediate send
    status ENUM('draft', 'scheduled', 'sending', 'completed', 'failed', 'cancelled') DEFAULT 'draft',
    total_recipients INT DEFAULT 0,
    sent_count INT DEFAULT 0,
    failed_count INT DEFAULT 0,
    delivery_count INT DEFAULT 0,
    read_count INT DEFAULT 0,
    cost DECIMAL(10, 4) DEFAULT 0.0000,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY (organizer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (template_id) REFERENCES sms_templates(id) ON DELETE SET NULL,
    INDEX idx_event_id (event_id),
    INDEX idx_organizer_id (organizer_id),
    INDEX idx_status (status),
    INDEX idx_scheduled_at (scheduled_at)
);
```

**`sms_messages`** - Individual SMS message tracking
```sql
CREATE TABLE sms_messages (
    id VARCHAR(36) PRIMARY KEY,
    campaign_id VARCHAR(36) NOT NULL,
    recipient_id VARCHAR(36) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    status ENUM('pending', 'sent', 'delivered', 'failed', 'undelivered') DEFAULT 'pending',
    provider_message_id VARCHAR(255) NULL, -- Provider's message ID
    provider_response JSON NULL, -- Full provider response
    cost DECIMAL(10, 4) DEFAULT 0.0000,
    sent_at DATETIME NULL,
    delivered_at DATETIME NULL,
    error_message TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (campaign_id) REFERENCES sms_campaigns(id) ON DELETE CASCADE,
    FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_campaign_id (campaign_id),
    INDEX idx_recipient_id (recipient_id),
    INDEX idx_status (status),
    INDEX idx_phone_number (phone_number)
);
```

**`sms_opt_outs`** - Track users who opted out of SMS
```sql
CREATE TABLE sms_opt_outs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    reason VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_phone (user_id, phone_number),
    INDEX idx_user_id (user_id),
    INDEX idx_phone_number (phone_number)
);
```

#### Modifications to Existing Tables

**`users`** - Add SMS preferences
```sql
ALTER TABLE users ADD COLUMN sms_opt_in BOOLEAN DEFAULT TRUE;
ALTER TABLE users ADD COLUMN sms_notifications_enabled BOOLEAN DEFAULT TRUE;
```

### 2.2 Third-Party Integration

#### SMS Provider Options

**Option 1: Twilio** (Recommended)
- Pros: Reliable, good delivery rates, webhook support, global coverage
- Cons: Slightly more expensive
- Features: Delivery receipts, read receipts (SMS), webhooks

**Option 2: AWS SNS**
- Pros: Cost-effective, scalable, integrates with AWS ecosystem
- Cons: Less feature-rich, requires AWS setup
- Features: Delivery receipts, webhooks

**Option 3: Termii** (Nigerian provider)
- Pros: Local provider, good rates for Nigeria
- Cons: Limited global coverage
- Features: Delivery receipts, webhooks

**Recommended: Twilio** for reliability and features

### 2.3 Backend Implementation

#### New Services

**`smsService.ts`**
- `sendSMS(phoneNumber, message, options)` - Send single SMS
- `sendBulkSMS(recipients, message, campaignId)` - Send bulk SMS
- `scheduleSMS(campaignId, scheduledAt)` - Schedule SMS campaign
- `getDeliveryStatus(messageId)` - Check delivery status
- `handleWebhook(payload)` - Handle provider webhooks
- `validatePhoneNumber(phoneNumber)` - Validate phone format
- `formatPhoneNumber(phoneNumber, countryCode)` - Format phone number
- `checkOptOut(phoneNumber)` - Check if user opted out
- `optOutUser(userId, phoneNumber, reason)` - Opt out user

**`smsTemplateService.ts`**
- `createTemplate(organizerId, templateData)` - Create template
- `updateTemplate(templateId, templateData)` - Update template
- `getTemplates(organizerId)` - Get organizer's templates
- `deleteTemplate(templateId)` - Delete template
- `renderTemplate(templateId, variables)` - Render template with variables

**`smsCampaignService.ts`**
- `createCampaign(eventId, organizerId, campaignData)` - Create campaign
- `updateCampaign(campaignId, campaignData)` - Update campaign
- `getRecipients(campaignData)` - Get recipient list based on filters
- `sendCampaign(campaignId)` - Execute campaign send
- `getCampaignStatus(campaignId)` - Get campaign status
- `cancelCampaign(campaignId)` - Cancel scheduled campaign
- `getCampaignAnalytics(campaignId)` - Get campaign analytics

#### New Controllers

**`smsController.ts`**
- `POST /api/v1/sms/campaigns` - Create SMS campaign
- `GET /api/v1/sms/campaigns` - List campaigns
- `GET /api/v1/sms/campaigns/:id` - Get campaign details
- `PUT /api/v1/sms/campaigns/:id` - Update campaign
- `POST /api/v1/sms/campaigns/:id/send` - Send campaign immediately
- `DELETE /api/v1/sms/campaigns/:id` - Cancel campaign
- `GET /api/v1/sms/campaigns/:id/analytics` - Get campaign analytics
- `POST /api/v1/sms/templates` - Create template
- `GET /api/v1/sms/templates` - List templates
- `PUT /api/v1/sms/templates/:id` - Update template
- `DELETE /api/v1/sms/templates/:id` - Delete template
- `POST /api/v1/sms/opt-out` - Opt out of SMS
- `POST /api/v1/sms/webhook` - Handle provider webhooks

#### Background Jobs

**`smsCampaignJob.ts`**
- Check for scheduled campaigns
- Execute scheduled campaigns
- Process delivery status updates
- Update campaign statistics

### 2.4 Frontend Implementation (Mobile App - Organizer)

#### New Screens

**`bulk_sms_screen.dart`** - Main SMS campaign screen
- List of past campaigns
- Create new campaign button
- Campaign status indicators

**`create_sms_campaign_screen.dart`** - Create/edit SMS campaign
- Step 1: Select recipients (All, Purchased, Bookmarked, Custom)
- Step 2: Compose message (with template selector)
- Step 3: Schedule or send immediately
- Step 4: Review and confirm
- Cost estimation
- Recipient count preview

**`sms_template_screen.dart`** - Manage templates
- List of templates
- Create/edit template
- Template variables helper
- Preview template

**`sms_campaign_detail_screen.dart`** - Campaign details
- Campaign info
- Delivery statistics
- Recipient list with status
- Resend failed messages option

#### New Widgets

**`recipient_selector_widget.dart`** - Select recipients
- Filter options
- Recipient count
- Preview list

**`sms_template_selector_widget.dart`** - Template picker
- List templates
- Preview template
- Use template button

**`sms_cost_calculator_widget.dart`** - Cost estimation
- Per SMS cost
- Total cost calculation
- Cost breakdown

### 2.5 Features

**Message Composition:**
- Template system with variables
- Character counter (160 chars = 1 SMS, 160+ = multiple SMS)
- Preview with sample data
- Personalization (event name, attendee name, ticket type, etc.)

**Recipient Selection:**
- All attendees
- Purchased tickets only
- Bookmarked users
- Custom filters (ticket type, purchase date, location, etc.)

**Scheduling:**
- Send immediately
- Schedule for future date/time
- Timezone handling

**Tracking:**
- Delivery status per message
- Read receipts (if supported)
- Failed message retry
- Cost tracking

**Compliance:**
- Opt-out handling
- Opt-in confirmation
- Unsubscribe link in messages
- Rate limiting

---

## 3. INFLUENCER MARKETING AND TRACKING

### 3.1 Database Schema Changes

#### New Tables

**`influencers`** - Influencer profiles
```sql
CREATE TABLE influencers (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL, -- Link to users table
    influencer_code VARCHAR(50) UNIQUE NOT NULL, -- Unique referral code
    display_name VARCHAR(255) NULL,
    bio TEXT NULL,
    social_media_links JSON NULL, -- {instagram, twitter, youtube, tiktok, etc.}
    follower_count INT DEFAULT 0,
    category VARCHAR(100) NULL, -- e.g., 'lifestyle', 'tech', 'music'
    commission_rate DECIMAL(5, 2) DEFAULT 5.00, -- Percentage commission
    status ENUM('pending', 'active', 'suspended', 'inactive') DEFAULT 'pending',
    total_referrals INT DEFAULT 0,
    total_conversions INT DEFAULT 0,
    total_earnings DECIMAL(10, 2) DEFAULT 0.00,
    paid_earnings DECIMAL(10, 2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_influencer (user_id),
    INDEX idx_influencer_code (influencer_code),
    INDEX idx_status (status),
    INDEX idx_user_id (user_id)
);
```

**`influencer_campaigns`** - Campaign assignments to influencers
```sql
CREATE TABLE influencer_campaigns (
    id VARCHAR(36) PRIMARY KEY,
    event_id VARCHAR(36) NOT NULL,
    influencer_id VARCHAR(36) NOT NULL,
    organizer_id VARCHAR(36) NOT NULL,
    campaign_name VARCHAR(255) NOT NULL,
    commission_rate DECIMAL(5, 2) NOT NULL, -- Override default rate
    start_date DATETIME NOT NULL,
    end_date DATETIME NOT NULL,
    status ENUM('draft', 'active', 'paused', 'completed', 'cancelled') DEFAULT 'draft',
    unique_code VARCHAR(50) NULL, -- Campaign-specific code
    target_conversions INT NULL,
    bonus_structure JSON NULL, -- e.g., {100_conversions: 500_bonus}
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY (influencer_id) REFERENCES influencers(id) ON DELETE CASCADE,
    FOREIGN KEY (organizer_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_event_id (event_id),
    INDEX idx_influencer_id (influencer_id),
    INDEX idx_status (status),
    INDEX idx_unique_code (unique_code)
);
```

**`influencer_referrals`** - Track referrals and conversions
```sql
CREATE TABLE influencer_referrals (
    id VARCHAR(36) PRIMARY KEY,
    influencer_id VARCHAR(36) NOT NULL,
    campaign_id VARCHAR(36) NULL,
    referrer_user_id VARCHAR(36) NOT NULL, -- User who clicked/referred
    referred_user_id VARCHAR(36) NULL, -- User who was referred (if registered)
    referral_code VARCHAR(50) NOT NULL,
    referral_source VARCHAR(255) NULL, -- 'link', 'qr_code', 'social_media'
    referral_url TEXT NULL,
    ip_address VARCHAR(45) NULL,
    user_agent TEXT NULL,
    first_click_at DATETIME NOT NULL,
    converted_at DATETIME NULL, -- When purchase was made
    conversion_type ENUM('ticket_purchase', 'event_view', 'bookmark') NULL,
    ticket_purchase_id VARCHAR(36) NULL,
    event_id VARCHAR(36) NULL,
    revenue DECIMAL(10, 2) DEFAULT 0.00,
    commission DECIMAL(10, 2) DEFAULT 0.00,
    commission_status ENUM('pending', 'approved', 'paid', 'cancelled') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (influencer_id) REFERENCES influencers(id) ON DELETE CASCADE,
    FOREIGN KEY (campaign_id) REFERENCES influencer_campaigns(id) ON DELETE SET NULL,
    FOREIGN KEY (referrer_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (referred_user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (ticket_purchase_id) REFERENCES ticket_purchases(id) ON DELETE SET NULL,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
    INDEX idx_influencer_id (influencer_id),
    INDEX idx_campaign_id (campaign_id),
    INDEX idx_referral_code (referral_code),
    INDEX idx_referred_user_id (referred_user_id),
    INDEX idx_conversion_status (commission_status),
    INDEX idx_converted_at (converted_at)
);
```

**`influencer_payouts`** - Track payments to influencers
```sql
CREATE TABLE influencer_payouts (
    id VARCHAR(36) PRIMARY KEY,
    influencer_id VARCHAR(36) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'NGN',
    payment_method ENUM('bank_transfer', 'mobile_money', 'paypal', 'crypto') NOT NULL,
    payment_details JSON NULL, -- Account details, etc.
    status ENUM('pending', 'processing', 'completed', 'failed') DEFAULT 'pending',
    referral_ids JSON NULL, -- Array of referral IDs included in payout
    transaction_reference VARCHAR(255) NULL,
    processed_at DATETIME NULL,
    notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (influencer_id) REFERENCES influencers(id) ON DELETE CASCADE,
    INDEX idx_influencer_id (influencer_id),
    INDEX idx_status (status)
);
```

#### Modifications to Existing Tables

**`ticket_purchases`** - Add referral tracking
```sql
ALTER TABLE ticket_purchases ADD COLUMN referral_code VARCHAR(50) NULL;
ALTER TABLE ticket_purchases ADD COLUMN influencer_id VARCHAR(36) NULL;
ALTER TABLE ticket_purchases ADD COLUMN campaign_id VARCHAR(36) NULL;
ALTER TABLE ticket_purchases ADD INDEX idx_referral_code (referral_code);
ALTER TABLE ticket_purchases ADD INDEX idx_influencer_id (influencer_id);
```

**`events`** - Add influencer tracking
```sql
ALTER TABLE events ADD COLUMN influencer_referrals INT DEFAULT 0;
ALTER TABLE events ADD COLUMN influencer_revenue DECIMAL(10, 2) DEFAULT 0.00;
```

### 3.2 Backend Implementation

#### New Services

**`influencerService.ts`**
- `registerInfluencer(userId, influencerData)` - Register new influencer
- `getInfluencerProfile(influencerId)` - Get influencer profile
- `updateInfluencerProfile(influencerId, data)` - Update profile
- `generateReferralCode(influencerId, campaignId)` - Generate unique code
- `trackReferral(referralCode, userId, metadata)` - Track referral click
- `convertReferral(referralId, purchaseId, revenue)` - Mark referral as converted
- `calculateCommission(referralId, revenue, commissionRate)` - Calculate commission
- `getInfluencerStats(influencerId, dateRange)` - Get influencer statistics
- `getInfluencerEarnings(influencerId, dateRange)` - Get earnings breakdown

**`influencerCampaignService.ts`**
- `createCampaign(eventId, organizerId, campaignData)` - Create campaign
- `assignInfluencer(campaignId, influencerId, rate)` - Assign influencer
- `getCampaignStats(campaignId)` - Get campaign statistics
- `getTopInfluencers(eventId, limit)` - Get top performing influencers
- `updateCampaignStatus(campaignId, status)` - Update campaign status

**`influencerPayoutService.ts`**
- `createPayoutRequest(influencerId, amount, method)` - Create payout request
- `processPayout(payoutId)` - Process payout
- `getPayoutHistory(influencerId)` - Get payout history
- `calculatePendingEarnings(influencerId)` - Calculate pending earnings

#### New Controllers

**`influencerController.ts`**
- `POST /api/v1/influencers/register` - Register as influencer
- `GET /api/v1/influencers/profile` - Get own profile
- `PUT /api/v1/influencers/profile` - Update profile
- `GET /api/v1/influencers/:id` - Get influencer profile (public)
- `GET /api/v1/influencers/:id/stats` - Get influencer statistics
- `GET /api/v1/influencers/:id/earnings` - Get earnings
- `GET /api/v1/influencers/:id/referrals` - Get referral history
- `GET /api/v1/influencers/:id/payouts` - Get payout history
- `POST /api/v1/influencers/payouts/request` - Request payout

**`influencerCampaignController.ts`** (Organizer endpoints)
- `POST /api/v1/influencer-campaigns` - Create campaign
- `GET /api/v1/influencer-campaigns` - List campaigns
- `GET /api/v1/influencer-campaigns/:id` - Get campaign details
- `PUT /api/v1/influencer-campaigns/:id` - Update campaign
- `POST /api/v1/influencer-campaigns/:id/assign` - Assign influencer
- `GET /api/v1/influencer-campaigns/:id/stats` - Get campaign stats
- `GET /api/v1/influencer-campaigns/:id/influencers` - Get campaign influencers

**`referralController.ts`** (Public endpoints)
- `GET /api/v1/refer/:code` - Track referral click (redirects to event)
- `POST /api/v1/refer/track` - Track referral (internal)

### 3.3 Frontend Implementation

#### Mobile App - Organizer Screens

**`influencer_campaigns_screen.dart`** - Manage influencer campaigns
- List of campaigns
- Create new campaign
- Campaign performance overview

**`create_influencer_campaign_screen.dart`** - Create/edit campaign
- Event selection
- Campaign details
- Assign influencers
- Commission rates
- Bonus structure

**`influencer_campaign_detail_screen.dart`** - Campaign details
- Campaign info
- Assigned influencers
- Performance metrics
- Referral breakdown
- Commission tracking

**`influencer_analytics_screen.dart`** - Influencer analytics
- Top influencers
- Conversion rates
- Revenue attribution
- ROI analysis

#### Mobile App - Influencer Screens

**`influencer_dashboard_screen.dart`** - Influencer dashboard
- Profile overview
- Earnings summary
- Active campaigns
- Quick stats

**`influencer_profile_screen.dart`** - Profile management
- Edit profile
- Social media links
- Referral code display
- QR code for referral link

**`influencer_referrals_screen.dart`** - Referral history
- List of referrals
- Conversion status
- Earnings per referral
- Filter and search

**`influencer_earnings_screen.dart`** - Earnings management
- Earnings breakdown
- Pending earnings
- Payout history
- Request payout

#### Mobile App - Public Features

**Referral Link Handling:**
- Deep link support (`passpro://refer/:code`)
- Web link support (`https://passpro.com/refer/:code`)
- QR code scanning
- Automatic attribution on ticket purchase

### 3.4 Features

**Influencer Registration:**
- User can register as influencer
- Profile creation with social media links
- Unique referral code generation
- Verification process (optional)

**Referral Tracking:**
- Unique referral codes per influencer/campaign
- Click tracking (IP, user agent, timestamp)
- Cookie/localStorage tracking for web
- Deep linking for mobile
- QR code generation

**Conversion Tracking:**
- Automatic attribution on ticket purchase
- Multiple conversion types (purchase, view, bookmark)
- Revenue tracking
- Commission calculation

**Campaign Management:**
- Organizers create campaigns
- Assign multiple influencers
- Custom commission rates per campaign
- Bonus structures (tiered rewards)
- Campaign performance tracking

**Analytics:**
- Referral clicks vs conversions
- Conversion rate per influencer
- Revenue attribution
- ROI calculation
- Top performing influencers

**Payout System:**
- Pending earnings tracking
- Payout requests
- Multiple payment methods
- Payment history
- Commission approval workflow

---

## IMPLEMENTATION PHASES

### Phase 1: Foundation (Week 1-2)
1. Database schema creation
2. Basic backend services setup
3. Core API endpoints
4. Authentication/authorization

### Phase 2: Event Analytics (Week 3-4)
1. Analytics tracking service
2. Analytics aggregation jobs
3. Analytics API endpoints
4. Basic analytics dashboard UI
5. Chart components

### Phase 3: Bulk SMS (Week 5-6)
1. SMS provider integration (Twilio)
2. SMS service implementation
3. Campaign management
4. Template system
5. SMS campaign UI
6. Webhook handling

### Phase 4: Influencer Marketing (Week 7-8)
1. Influencer registration system
2. Referral tracking system
3. Campaign management
4. Conversion tracking
5. Influencer dashboard
6. Organizer campaign UI

### Phase 5: Integration & Testing (Week 9-10)
1. Integrate all features
2. End-to-end testing
3. Performance optimization
4. Documentation
5. Deployment

---

## TECHNICAL CONSIDERATIONS

### Performance
- Use database indexes for analytics queries
- Implement caching for frequently accessed data
- Use background jobs for heavy operations
- Pagination for large datasets

### Security
- Rate limiting on SMS sending
- Validate phone numbers
- Secure referral code generation
- Commission calculation verification
- Payout request authorization

### Scalability
- Queue system for bulk SMS (Bull/BullMQ)
- Batch processing for analytics aggregation
- CDN for static assets
- Database read replicas for analytics queries

### Cost Management
- SMS cost tracking and limits
- Commission calculation accuracy
- Payout reconciliation
- Cost alerts for organizers

### Compliance
- SMS opt-in/opt-out compliance
- GDPR considerations for analytics
- Data retention policies
- Privacy settings

---

## DEPENDENCIES

### New NPM Packages (Backend)
- `twilio` - SMS service
- `bull` or `bullmq` - Job queue for SMS campaigns
- `chart.js` or similar - Analytics chart generation (if needed server-side)
- `csv-writer` - CSV export for analytics

### New Flutter Packages (Mobile)
- `fl_chart` or `syncfusion_flutter_charts` - Chart visualization
- `qr_flutter` - QR code generation
- `url_launcher` - Deep linking
- `share_plus` - Share referral links

### Environment Variables
```
# SMS Configuration
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
SMS_RATE_LIMIT_PER_HOUR=1000

# Analytics
ANALYTICS_RETENTION_DAYS=365
ANALYTICS_AGGREGATION_HOUR=0

# Influencer
DEFAULT_COMMISSION_RATE=5.00
MIN_PAYOUT_AMOUNT=1000.00
```

---

## SUCCESS METRICS

### Event Analytics
- Real-time dashboard load time < 2s
- Historical data queries < 5s
- 100% event view tracking accuracy

### Bulk SMS
- 99%+ delivery rate
- Campaign execution time < 5 minutes for 10k recipients
- Cost tracking accuracy 100%

### Influencer Marketing
- Referral attribution accuracy 100%
- Commission calculation accuracy 100%
- Payout processing time < 48 hours

---

## NOTES

- All features should respect user privacy settings
- Implement proper error handling and logging
- Add comprehensive unit and integration tests
- Document all API endpoints
- Consider mobile app performance (battery, data usage)
- Implement proper caching strategies
- Add monitoring and alerting for critical operations


