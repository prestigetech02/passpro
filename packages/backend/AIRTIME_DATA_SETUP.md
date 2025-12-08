# Airtime Recharge & Internet Data Setup Guide

## Overview
This guide explains how to use the Airtime Recharge and Internet Data purchase features using SmartSMS Solutions API.

## Prerequisites
1. SmartSMS Solutions account with KYC completed
2. API token from SmartSMS Solutions
3. Account balance sufficient for transactions

## Environment Variables

The same SmartSMS token used for SMS is used for airtime and data:

```env
SMARTSMS_TOKEN=your_api_token_here
```

## Database Migration

Run the migration to create the transactions table:

```bash
npm run migrate
```

Or manually run:
```sql
source packages/backend/src/database/migrations/add_airtime_data_transactions_migration.sql
```

## API Endpoints

### 1. Get Network Providers
**GET** `/api/v1/airtime-data/networks`

Response:
```json
{
  "success": true,
  "data": {
    "networks": [
      { "code": "MTN", "name": "MTN" },
      { "code": "AIRTEL", "name": "AIRTEL" },
      { "code": "GLO", "name": "GLO" },
      { "code": "ETISALAT", "name": "9mobile" }
    ]
  }
}
```

### 2. Purchase Airtime (Recharge)
**POST** `/api/v1/airtime-data/airtime`

Request body:
```json
{
  "phoneNumber": "08012345678",
  "amount": 500,
  "network": "MTN"
}
```

**Note:** Minimum amount is 50 NGN

Response:
```json
{
  "success": true,
  "message": "Airtime recharge successful",
  "data": {
    "transactionId": "TXN123456789"
  }
}
```

### 3. Purchase Internet Data
**POST** `/api/v1/airtime-data/data`

Request body:
```json
{
  "phoneNumber": "08012345678",
  "dataPlan": "1GB",
  "network": "MTN"
}
```

**Data Plan Formats:**
- "500MB", "1GB", "2GB", "5GB", "10GB", etc.
- Or use plan codes from the data plans endpoint

Response:
```json
{
  "success": true,
  "message": "Data purchase successful",
  "data": {
    "transactionId": "TXN123456789"
  }
}
```

### 4. Get Available Data Plans
**GET** `/api/v1/airtime-data/data-plans/:network`

Example: `GET /api/v1/airtime-data/data-plans/MTN`

Response:
```json
{
  "success": true,
  "data": {
    "network": "MTN",
    "plans": [
      {
        "code": "MTN_1GB",
        "name": "1GB Data",
        "amount": 500,
        "validity": "30 days"
      },
      {
        "code": "MTN_2GB",
        "name": "2GB Data",
        "amount": 1000,
        "validity": "30 days"
      }
    ]
  }
}
```

### 5. Get Transaction Status
**GET** `/api/v1/airtime-data/transaction/:transactionId`

Response:
```json
{
  "success": true,
  "data": {
    "transactionId": "TXN123456789",
    "status": "success"
  }
}
```

**Status Values:**
- `pending` - Transaction is being processed
- `processing` - Transaction is in progress
- `success` - Transaction completed successfully
- `failed` - Transaction failed

### 6. Get User Transaction History
**GET** `/api/v1/airtime-data/transactions?type=airtime&limit=50&offset=0`

Query Parameters:
- `type` (optional): Filter by `airtime` or `data`
- `limit` (optional): Number of records (default: 50)
- `offset` (optional): Pagination offset (default: 0)

Response:
```json
{
  "success": true,
  "data": {
    "transactions": [
      {
        "id": "uuid",
        "type": "airtime",
        "phone_number": "2348012345678",
        "amount": 500,
        "network": "MTN",
        "data_plan": null,
        "transaction_id": "TXN123456789",
        "status": "success",
        "created_at": "2024-01-15T10:30:00Z"
      }
    ],
    "total": 1
  }
}
```

## Network Providers

Supported networks:
- **MTN** - MTN Nigeria
- **AIRTEL** - Airtel Nigeria
- **GLO** - Globacom
- **ETISALAT** - 9mobile (formerly Etisalat)

## Phone Number Format

Phone numbers are automatically validated and formatted:
- `08012345678` → `2348012345678`
- `2348012345678` → `2348012345678` (already formatted)
- `8012345678` → `2348012345678`

## Features

1. **Airtime Recharge**: Recharge any Nigerian mobile number
2. **Internet Data Purchase**: Buy data bundles for any network
3. **Transaction Tracking**: All transactions are saved to database
4. **Status Monitoring**: Check transaction status in real-time
5. **Transaction History**: View all past airtime and data purchases
6. **Data Plans Discovery**: Get available data plans for each network

## Error Handling

Common errors:
- `Invalid phone number format`: Phone number doesn't match Nigerian format
- `Minimum recharge amount is 50 NGN`: Amount is too low
- `Invalid network provider`: Network not in supported list
- `Failed to recharge airtime`: Provider error or insufficient balance

## SmartSMS Solutions API

The integration uses SmartSMS Solutions API. Refer to their documentation:
https://developer.smartsmssolutions.com/

**Note:** The actual API endpoints may vary. The service tries multiple common endpoint patterns:
- `/airtime/purchase` or `/api/airtime` or `/recharge`
- `/data/purchase` or `/api/data` or `/internet`
- `/api/data/plans` or `/data/plans`

If you know the exact endpoints, you can update the service file.

## Testing

1. Test airtime recharge:
```bash
curl -X POST http://localhost:5000/api/v1/airtime-data/airtime \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "phoneNumber": "08012345678",
    "amount": 100,
    "network": "MTN"
  }'
```

2. Test data purchase:
```bash
curl -X POST http://localhost:5000/api/v1/airtime-data/data \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "phoneNumber": "08012345678",
    "dataPlan": "1GB",
    "network": "MTN"
  }'
```

3. Get data plans:
```bash
curl -X GET http://localhost:5000/api/v1/airtime-data/data-plans/MTN \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Notes

- All endpoints require authentication
- Transactions are automatically saved to the database
- Minimum airtime recharge is 50 NGN
- Phone numbers are automatically validated and formatted
- Transaction status can be checked immediately after purchase
- Failed transactions are logged with error messages

## Integration with Payment System

You may want to integrate this with your payment system:
1. User initiates airtime/data purchase
2. Charge user's account/wallet
3. Process airtime/data purchase
4. Update transaction status
5. Refund if transaction fails

This can be done by extending the controllers to check user balance before processing.



