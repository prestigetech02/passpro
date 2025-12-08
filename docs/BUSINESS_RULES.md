# Business Rules & Decisions

## Commission Structure

**Per Ticket Commission:**
- **4% of ticket price** + **100 Naira** flat fee
- Can be borne by:
  - **User** (added to ticket price)
  - **Organizer** (deducted from ticket price)

**Decision made at event creation:**
- Organizer chooses who pays commission when creating event
- This is set per event, not per ticket type

**Example:**
- Ticket price: 5,000 NGN
- Commission: (5,000 × 0.04) + 100 = 200 + 100 = 300 NGN
- If user pays: User pays 5,300 NGN, Organizer receives 5,000 NGN
- If organizer pays: User pays 5,000 NGN, Organizer receives 4,700 NGN

---

## Ticket Transfer Policy

**Users CANNOT transfer tickets**
- Tickets are non-transferable
- Once purchased, tied to the purchasing user
- No ticket transfer functionality

---

## Refund Policy

**NO refund policy for now**
- All sales are final
- No refunds for:
  - Cancelled events (unless organizer decides otherwise)
  - User change of mind
  - Duplicate purchases
  - Any other reason

**Future consideration:**
- May add refund policy later
- For now, keep it simple

---

## Event Duration

**Events can be held as long as event is not expired**
- Events remain active until:
  - Event end date/time has passed
  - Event is manually cancelled
  - Event status is set to "completed"

**No automatic expiration based on:**
- Start date (event can start in the past if still ongoing)
- Only end date matters for expiration

---

## Group Tickets

**Created by organizers only**
- Organizers create group ticket types when creating event
- Two types of group tickets:
  1. **Single Admission** - One ticket admits one person
  2. **Group Admission** - One ticket admits a group (specified number)

**Group ticket rules:**
- Organizer sets group size when creating ticket type
- Example: "Group of 5" ticket = one purchase admits 5 people
- All group members must be present together for entry

---

## File Upload Limits

**Maximum upload size: 5MB**
- Applies to:
  - Event cover images
  - Profile pictures
  - Chat images/files
  - Any file uploads

**Event Images:**
- **One image per event** - the event cover image
- No additional images
- No image galleries

---

## Rate Limiting (API Endpoints)

**What is Rate Limiting?**
Rate limiting controls how many API requests a user can make in a given time period.

**Example:**
- User can make 100 requests per minute
- If they exceed this, requests are blocked temporarily
- Prevents abuse, DDoS attacks, and ensures fair usage

**For Passpro:**
- **Decision needed:** What rate limits should we set?
  - Per user/IP address?
  - Different limits for different endpoints?
  - Example: 100 requests/minute per user?

**Common rate limits:**
- Authentication endpoints: 5 requests/minute (prevent brute force)
- General API: 100 requests/minute
- Payment endpoints: 10 requests/minute (prevent abuse)
- File upload: 10 uploads/hour

**Recommendation:** Start with generous limits, adjust based on usage.

---

## QR Code Refresh Interval

**5 minutes**
- QR codes automatically refresh every 5 minutes
- Old QR codes expire after 5 minutes
- Prevents screenshot/reuse fraud

---

## Payment Failure Handling

**If payment fails:**
- User is NOT charged
- Ticket is NOT issued
- User can retry payment
- No ticket details sent until successful payment

**Payment success flow:**
1. Payment verified
2. Ticket issued
3. QR code generated
4. Confirmation email sent
5. Ticket details sent to user

---

## Ticket Purchase Cancellation

**Users CANNOT cancel ticket purchases after payment**
- Once payment is successful:
  - Purchase is final
  - No cancellation
  - No refunds
  - Ticket is issued and cannot be revoked

**Before payment:**
- User can abandon cart
- No ticket issued until payment confirmed

---

## Support & Issue Reporting

**Users can report issues via:**
1. **Support Ticket System** - In-app support ticket
2. **Social Media Links** - Links to social media accounts
3. **Email** - Direct email support

**Support ticket system:**
- Users create tickets in-app
- Admin responds via admin dashboard
- Ticket status tracking

---

## Chat Moderation

**Manual moderation by admin:**
- Admins can:
  - Delete messages
  - Ban users from chat
  - Moderate chat rooms
  - Review reported messages

**Automatic filtering:**
- Negative/abusive words filtering
- Automatic flagging of messages with bad words
- Messages with flagged words:
  - Hidden automatically
  - Flagged for admin review
  - User warned

**Bad words list:**
- Maintained by admin
- Updated as needed
- Applied to all chat rooms

---

## Gamification System

**Simplified to:**
- **Points** - User points system
- **Badges** - User badges
- **NO Achievements** - Removed from scope

**Points:**
- Earned through various actions
- Tracked in user_points table
- Levels based on points

**Badges:**
- Earned for milestones
- Displayed on user profile
- Tracked in user_badges table

---

## Summary of Decisions

| Feature | Decision |
|---------|----------|
| **Commission** | 4% + 100 NGN, user or organizer pays |
| **Ticket Transfer** | Not allowed |
| **Refunds** | Not allowed |
| **Event Duration** | Until end date passes |
| **Group Tickets** | Organizer-created, single or group admission |
| **File Upload** | Max 5MB, one image per event |
| **Rate Limiting** | To be decided (see recommendations) |
| **QR Refresh** | 5 minutes |
| **Payment Failure** | No charge, no ticket |
| **Cancellation** | Not allowed after payment |
| **Support** | Tickets, social media, email |
| **Chat Moderation** | Manual admin + bad words filter |
| **Gamification** | Points + Badges only |

---

## Database Schema Updates Needed

Based on these decisions:

1. **Events Table:**
   - Add `commission_paid_by` (ENUM: 'user', 'organizer')
   - Add `cover_image_url` (single image)

2. **Tickets Table:**
   - Add `is_group_ticket` (BOOLEAN)
   - Add `group_size` (INTEGER, nullable) - for group tickets

3. **Support Tickets Table:**
   - New table needed for support tickets

4. **Bad Words Table:**
   - New table for chat moderation (optional, can be in config)

5. **Remove:**
   - `user_achievements` table (not needed)

---

## API Endpoint Updates Needed

1. **Support Endpoints:**
   - `POST /api/v1/support/tickets` - Create support ticket
   - `GET /api/v1/support/tickets` - Get user tickets
   - `GET /api/v1/support/tickets/:id` - Get ticket details
   - `POST /api/v1/support/tickets/:id/reply` - Reply to ticket

2. **Admin Support Endpoints:**
   - `GET /api/v1/admin/support/tickets` - List all tickets
   - `PUT /api/v1/admin/support/tickets/:id/status` - Update status
   - `POST /api/v1/admin/support/tickets/:id/reply` - Admin reply

3. **Chat Moderation Endpoints:**
   - `DELETE /api/v1/admin/chat/messages/:id` - Delete message
   - `POST /api/v1/admin/chat/users/:id/ban` - Ban user
   - `GET /api/v1/admin/chat/flagged` - Get flagged messages

4. **Remove:**
   - Achievement-related endpoints

---

## Next Steps

1. Update database schema design with these decisions
2. Update API endpoint design
3. Design support ticket system
4. Design chat moderation system
5. Design rate limiting strategy
6. Update business logic documentation

