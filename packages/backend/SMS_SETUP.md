# SMS Setup Guide - SmartSMS Solutions Integration

## Overview
This guide explains how to set up and use the Bulk SMS feature using SmartSMS Solutions API.

## Prerequisites
1. SmartSMS Solutions account
2. API token from SmartSMS Solutions
3. Sender ID (approved by SmartSMS Solutions)

## Environment Variables

Add these to your `.env` file:

```env
# SmartSMS Solutions Configuration
SMARTSMS_TOKEN=your_api_token_here
SMARTSMS_SENDER_ID=your_sender_id_here
SMARTSMS_BASE_URL=https://api.smartsmssolutions.com/sms/api.php
```

## Database Migration

Run the migration to create SMS tables:

```bash
npm run migrate
```

Or manually run:
```sql
-- Run the migration file
source packages/backend/src/database/migrations/add_sms_tables_migration.sql
```

## API Endpoints

### 1. Validate Phone Number
**POST** `/api/v1/sms/validate-phone`

Request body:
```json
{
  "phoneNumber": "08012345678"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "valid": true,
    "formatted": "2348012345678",
    "error": null
  }
}
```

### 2. Send Single SMS
**POST** `/api/v1/sms/send`

Request body:
```json
{
  "phoneNumber": "08012345678",
  "message": "Hello from Passpro!",
  "senderId": "PASSPRO" // Optional
}
```

Response:
```json
{
  "success": true,
  "message": "SMS sent successfully",
  "data": {
    "messageId": "1234567890"
  }
}
```

### 3. Get Delivery Status
**GET** `/api/v1/sms/delivery-status/:messageId`

Response:
```json
{
  "success": true,
  "data": {
    "status": "delivered",
    "delivered": true
  }
}
```

### 4. Create SMS Campaign
**POST** `/api/v1/sms/campaigns`

Request body:
```json
{
  "eventId": "event-uuid",
  "name": "Event Reminder",
  "message": "Don't forget about the event tomorrow!",
  "recipientType": "purchased", // Options: "all", "purchased", "bookmarked", "custom"
  "recipientFilters": {}, // Optional, for custom filters
  "scheduledAt": "2024-12-25T10:00:00Z" // Optional, for scheduling
}
```

Response:
```json
{
  "success": true,
  "message": "Campaign created successfully",
  "data": {
    "campaignId": "campaign-uuid"
  }
}
```

### 5. Get All Campaigns
**GET** `/api/v1/sms/campaigns?eventId=xxx&status=completed&limit=50&offset=0`

Response:
```json
{
  "success": true,
  "data": {
    "campaigns": [...],
    "total": 10
  }
}
```

### 6. Get Campaign Details
**GET** `/api/v1/sms/campaigns/:id`

Response:
```json
{
  "success": true,
  "data": {
    "id": "campaign-uuid",
    "name": "Event Reminder",
    "status": "completed",
    "total_recipients": 100,
    "sent_count": 98,
    "failed_count": 2,
    "statistics": {
      "total": 100,
      "sent": 98,
      "delivered": 95,
      "failed": 2
    }
  }
}
```

### 7. Send Campaign
**POST** `/api/v1/sms/campaigns/:id/send`

Sends the campaign immediately.

### 8. Cancel Campaign
**DELETE** `/api/v1/sms/campaigns/:id`

Cancels a draft or scheduled campaign.

### 9. Opt Out of SMS
**POST** `/api/v1/sms/opt-out`

Request body:
```json
{
  "phoneNumber": "08012345678",
  "reason": "No longer interested" // Optional
}
```

## Recipient Types

- **all**: All users who have interacted with the event (purchased tickets or bookmarked)
- **purchased**: Only users who purchased tickets
- **bookmarked**: Only users who bookmarked the event
- **custom**: Custom filters (requires recipientFilters)

## Phone Number Format

The system automatically formats Nigerian phone numbers:
- `08012345678` → `2348012345678`
- `2348012345678` → `2348012345678` (already formatted)
- `8012345678` → `2348012345678`

## Features

1. **Automatic Phone Validation**: Validates and formats Nigerian phone numbers
2. **Opt-Out Management**: Users can opt out, and the system respects opt-outs
3. **Delivery Tracking**: Track delivery status of sent messages
4. **Bulk Sending**: Send to multiple recipients efficiently
5. **Campaign Management**: Create, schedule, and manage SMS campaigns
6. **Cost Tracking**: Track costs per campaign and message

## SmartSMS Solutions API

The integration uses SmartSMS Solutions API. Refer to their documentation:
https://developer.smartsmssolutions.com/

## Error Handling

Common errors:
- `Invalid phone number format`: Phone number doesn't match Nigerian format
- `User has opted out of SMS`: Recipient has opted out
- `Campaign not found`: Invalid campaign ID
- `You do not have permission`: User doesn't own the event/campaign

## Testing

1. Test phone validation:
```bash
curl -X POST http://localhost:5000/api/v1/sms/validate-phone \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "08012345678"}'
```

2. Test sending SMS:
```bash
curl -X POST http://localhost:5000/api/v1/sms/send \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "08012345678", "message": "Test message"}'
```

## Notes

- All endpoints require authentication
- Only organizers can create campaigns for their events
- SMS sending respects user opt-out preferences
- Delivery status is tracked in the database
- Failed messages are logged for retry



