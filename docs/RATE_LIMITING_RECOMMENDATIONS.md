# Rate Limiting Recommendations

## What is Rate Limiting?

Rate limiting controls how many API requests a user can make in a given time period. It prevents:
- Abuse and spam
- DDoS attacks
- Server overload
- Unfair usage

## How It Works

**Example:**
- Limit: 100 requests per minute
- User makes 101st request → Blocked
- After 1 minute → Limit resets, user can make requests again

## Recommended Rate Limits for Passpro

### Authentication Endpoints
**Stricter limits (prevent brute force attacks):**
- `POST /api/v1/auth/login` - **5 requests per 15 minutes per IP**
- `POST /api/v1/auth/register` - **3 requests per hour per IP**
- `POST /api/v1/auth/forgot-password` - **3 requests per hour per IP**
- `POST /api/v1/auth/reset-password` - **5 requests per hour per IP**

### Payment Endpoints
**Moderate limits (prevent abuse):**
- `POST /api/v1/payments/initialize` - **10 requests per minute per user**
- `POST /api/v1/payments/verify` - **20 requests per minute per user**

### File Upload Endpoints
**Stricter limits (prevent storage abuse):**
- `POST /api/v1/events/:id/image` - **5 uploads per hour per user**
- `POST /api/v1/users/me/avatar` - **3 uploads per hour per user**
- `POST /api/v1/chat/messages` (with file) - **10 uploads per hour per user**

### General API Endpoints
**Generous limits (normal usage):**
- `GET /api/v1/events` - **100 requests per minute per user**
- `GET /api/v1/tickets` - **100 requests per minute per user**
- `POST /api/v1/tickets/purchase` - **20 requests per minute per user**
- `GET /api/v1/chat/messages` - **100 requests per minute per user**
- `POST /api/v1/chat/messages` - **50 requests per minute per user**

### Support Endpoints
**Moderate limits:**
- `POST /api/v1/support/tickets` - **5 tickets per hour per user**
- `POST /api/v1/support/tickets/:id/reply` - **20 replies per hour per user**

### Admin Endpoints
**Higher limits (admins need more access):**
- All admin endpoints - **500 requests per minute per admin**

## Implementation Strategy

### Phase 1: MVP (Start Generous)
- Use default limits (100 requests/minute for most endpoints)
- Monitor usage
- Adjust based on actual usage patterns

### Phase 2: Production (Tighten Up)
- Implement specific limits per endpoint
- Monitor for false positives
- Adjust as needed

## Rate Limiting Libraries

### For Node.js/Express:
- **express-rate-limit** - Simple, popular
- **rate-limiter-flexible** - More advanced, Redis-based
- **express-slow-down** - Gradual slowdown instead of hard limit

### Recommended: express-rate-limit
- Already in your dependencies
- Simple to use
- Good for MVP

## Example Implementation (When Ready)

```typescript
import rateLimit from 'express-rate-limit';

// General API limit
const generalLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute
  message: 'Too many requests, please try again later.'
});

// Auth limit (stricter)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per 15 minutes
  message: 'Too many login attempts, please try again later.'
});

// Apply to routes
app.use('/api/v1/auth', authLimiter);
app.use('/api/v1', generalLimiter);
```

## Decision Needed

**Choose one:**
1. **Start with generous limits** (100/min for most, 5/min for auth)
2. **Start with strict limits** (as recommended above)
3. **No rate limiting initially** (add later)

**Recommendation:** Start with generous limits, monitor, then tighten.

