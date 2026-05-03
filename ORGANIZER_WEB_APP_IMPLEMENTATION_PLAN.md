# Organizer Web App & Landing Page Implementation Plan

## 📋 Overview

This document outlines the implementation plan for:
1. **Public Landing Page** - Marketing/landing page for Passpro
2. **Organizer Web App** - Web-based dashboard for organizers to manage events, view analytics, track earnings, and request withdrawals

**Key Requirements:**
- ✅ Lightweight and loads instantly
- ✅ No page reloads - pure SPA with client-side navigation
- ✅ Mobile-friendly (responsive design)
- ✅ Real-time updates via WebSocket
- ✅ Registration available on both web and mobile
- ✅ Same color scheme as mobile app

**Tech Stack:**
- **Framework:** React 18 (Pure SPA - Vite + React Router)
- **Backend:** Existing Express.js API (`https://ticket.a-shopper.com/api/v1`)
- **State Management:** Zustand
- **Data Fetching:** React Query
- **Routing:** React Router v6 (client-side only)
- **Styling:** Tailwind CSS
- **Forms:** React Hook Form + Zod
- **Real-time:** Socket.io Client
- **Build Tool:** Vite (for fast builds and instant HMR)

---

## 🎯 Project Structure

### Separate React SPA App (Confirmed)
Create a new React SPA app specifically for organizers and landing page, separate from admin-frontend.

```
packages/
├── admin-frontend/          # Existing admin dashboard (unchanged)
├── organizer-web/           # NEW: Organizer web app + landing page (React SPA)
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── pages/           # Page components
│   │   │   ├── LandingPage.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── EventsPage.tsx
│   │   │   ├── CreateEventPage.tsx
│   │   │   ├── EditEventPage.tsx
│   │   │   ├── EventDetailsPage.tsx
│   │   │   ├── AnalyticsPage.tsx
│   │   │   ├── EarningsPage.tsx
│   │   │   ├── WithdrawalsPage.tsx
│   │   │   └── ProfilePage.tsx
│   │   ├── components/      # Reusable components
│   │   │   ├── layout/
│   │   │   │   ├── DashboardLayout.tsx
│   │   │   │   ├── Sidebar.tsx
│   │   │   │   └── TopBar.tsx
│   │   │   ├── landing/
│   │   │   ├── events/
│   │   │   ├── analytics/
│   │   │   ├── earnings/
│   │   │   └── withdrawals/
│   │   ├── hooks/           # Custom hooks
│   │   ├── lib/             # Utilities, API client
│   │   ├── store/           # Zustand stores
│   │   ├── routes/          # Route configuration
│   │   ├── App.tsx          # Main app component with router
│   │   └── main.tsx         # Entry point
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── package.json
```

**Why React SPA (not Next.js)?**
- ✅ Faster initial load (no SSR overhead)
- ✅ True SPA - no page reloads, instant navigation
- ✅ Lighter bundle size
- ✅ Better for real-time updates
- ✅ Simpler deployment
- ✅ Perfect for dashboard-style apps

---

## 🏗️ Phase 1: Project Setup & Infrastructure

### 1.1 Create New React SPA with Vite
```bash
cd packages
npm create vite@latest organizer-web -- --template react-ts
cd organizer-web
npm install
```

### 1.2 Install Dependencies
```json
{
  "dependencies": {
    "@passpro/shared": "*",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.20.0",
    "axios": "^1.6.2",
    "@tanstack/react-query": "^5.12.0",
    "zustand": "^4.4.7",
    "react-hook-form": "^7.49.2",
    "zod": "^3.22.4",
    "@hookform/resolvers": "^3.3.2",
    "date-fns": "^3.0.6",
    "recharts": "^2.10.3",
    "socket.io-client": "^4.7.2"
  },
  "devDependencies": {
    "@types/react": "^18.2.45",
    "@types/react-dom": "^18.2.18",
    "@vitejs/plugin-react": "^4.2.1",
    "typescript": "^5.3.3",
    "vite": "^5.0.8",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.4.16",
    "postcss": "^8.4.32"
  }
}
```

### 1.3 Configure Environment Variables
```env
# .env
VITE_API_URL=https://ticket.a-shopper.com/api/v1
VITE_SOCKET_URL=https://ticket.a-shopper.com
VITE_APP_NAME=Passpro
```

### 1.4 Setup Color Scheme (Match Mobile App)
```javascript
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: '#FF8200',      // Primary orange
        accent: '#164473',        // Accent blue
        background: '#FFFFFF',
        surface: '#F5F5F5',
        error: '#B00020',
        success: '#4CAF50',
        warning: '#FF9800',
        'text-primary': '#212121',
        'text-secondary': '#757575',
        'text-disabled': '#BDBDBD',
        border: '#E0E0E0',
      },
      fontFamily: {
        sans: ['Raleway', 'sans-serif'],
      },
      borderRadius: {
        'card': '12px',
        'button': '16px',
      },
    },
  },
}
```

### 1.5 Setup Shared Utilities
- API client with axios interceptors
- Authentication store (Zustand)
- React Query provider setup
- Protected route wrapper component
- WebSocket connection manager
- Performance optimizations (lazy loading, code splitting)

---

## 🎨 Phase 2: Landing Page (Public)

### 2.1 Landing Page Structure
**Route:** `/` (public, no auth required)

**Sections:**
1. **Hero Section**
   - Headline: "Create & Manage Events with Ease"
   - Subheadline: "Powerful event management platform for organizers"
   - CTA Buttons: "Get Started" (→ login) / "View Demo"
   - Hero image/video

2. **Features Section**
   - Event Creation & Management
   - Real-time Analytics
   - Revenue Tracking
   - Ticket Management
   - Mobile App Integration

3. **How It Works**
   - Step-by-step process
   - Visual flow diagram

4. **Testimonials/Stats**
   - Number of events created
   - Total tickets sold
   - Organizer count

5. **Pricing** (if applicable)
   - Free tier
   - Premium features

6. **Footer**
   - Links (About, Contact, Privacy, Terms)
   - Social media
   - Copyright

### 2.2 Landing Page Components
```
src/components/landing/
├── HeroSection.tsx
├── FeaturesSection.tsx
├── HowItWorksSection.tsx
├── StatsSection.tsx
├── TestimonialsSection.tsx
├── PricingSection.tsx (optional)
└── Footer.tsx
```

---

## 🔐 Phase 3: Authentication & Registration

### 3.1 Login Page
**Route:** `/login`

**Features:**
- Email/Password login
- Google Sign-In (if configured)
- "Forgot Password" link
- "Sign Up" link → `/register`
- Redirect to `/dashboard` on success
- Mobile-optimized form layout

### 3.2 Registration Page
**Route:** `/register`

**Features:**
- Full name
- Email
- Password (with strength indicator)
- Confirm password
- Phone number (optional)
- Role selection (default: organizer)
- Terms & conditions checkbox
- "Already have account?" → `/login`
- Redirect to `/dashboard` on success

**API Endpoint:** `POST /api/v1/auth/register`

### 3.3 Auth Store (Zustand)
```typescript
interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
  // ... other methods
}
```

### 3.4 Protected Routes
- `ProtectedRoute` component wrapper
- Check authentication on route change
- Redirect to `/login` if not authenticated
- Role check: only `organizer` role can access dashboard
- Store intended destination for redirect after login

---

## 📊 Phase 4: Organizer Dashboard

### 4.1 Dashboard Layout
**Route:** `/dashboard`

**Layout Components:**
- **Sidebar Navigation**
  - Dashboard
  - Events
  - Analytics
  - Earnings
  - Profile
  - Logout

- **Top Bar**
  - User profile dropdown
  - Notifications (optional)
  - Search (optional)

### 4.2 Dashboard Home
**Key Metrics Cards:**
- Total Events (published, draft, completed)
- Total Revenue (all time, this month, this week)
- Tickets Sold (all time, this month, this week)
- Upcoming Events (next 7 days)

**Recent Activity:**
- Recent ticket sales
- New event registrations
- Recent earnings

**Quick Actions:**
- Create New Event
- View Analytics
- View Earnings

### 4.3 Dashboard Components
```
src/components/dashboard/
├── DashboardLayout.tsx
├── Sidebar.tsx
├── TopBar.tsx
├── MetricCard.tsx
├── RecentActivity.tsx
└── QuickActions.tsx
```

---

## 🎫 Phase 5: Event Management

### 5.1 Events List Page
**Route:** `/events`

**Features:**
- List all organizer's events
- Filter by status (published, draft, cancelled, completed)
- Search events
- Sort by date, revenue, tickets sold
- Pagination

**Actions per event:**
- View Details
- Edit
- Delete
- View Analytics
- View Tickets

### 5.2 Create Event Page
**Route:** `/events/new`

**Form Fields:**
- Basic Info: Title, Description, Category
- Date & Time: Start date/time, End date/time
- Location: Venue name, Address, City, State, Country
- Media: Cover image upload
- Settings: Status (draft/published), Visibility

**API Endpoint:** `POST /api/v1/events`

### 5.3 Edit Event Page
**Route:** `/events/[id]/edit`

**Features:**
- Pre-fill form with existing event data
- Same form as create event
- Update endpoint: `PUT /api/v1/events/:id`

### 5.4 Event Details Page
**Route:** `/events/[id]`

**Sections:**
- Event Overview
- Ticket Categories Management
- Analytics Summary
- Recent Sales
- Quick Actions

### 5.5 Ticket Management
**Route:** `/events/[id]/tickets`

**Features:**
- List all ticket categories for event
- Create new ticket category
- Edit ticket category
- Delete ticket category
- View sales per ticket type

**API Endpoints:**
- `GET /api/v1/tickets?event_id=:eventId`
- `POST /api/v1/tickets`
- `PUT /api/v1/tickets/:id`
- `DELETE /api/v1/tickets/:id`

---

## 📈 Phase 6: Analytics

### 6.1 Analytics Overview Page
**Route:** `/analytics`

**Features:**
- Date range picker (default: last 30 days)
- Overall metrics:
  - Total Events
  - Total Views
  - Total Ticket Sales
  - Total Revenue
  - Total Bookmarks
  - Total Shares

**Charts:**
- Revenue over time (line chart)
- Ticket sales over time (line chart)
- Event performance comparison (bar chart)

### 6.2 Event-Specific Analytics
**Route:** `/analytics/events/[id]`

**Features:**
- Event-specific metrics
- Views, sales, revenue trends
- Traffic sources
- Geographic data (if available)

**API Endpoints:**
- `GET /api/v1/analytics/overall` (from mobile app service - may need to create)
- `GET /api/v1/analytics/events/:eventId`
- `GET /api/v1/analytics/events/:eventId/realtime`
- `GET /api/v1/analytics/events/:eventId/trends`

### 6.3 Analytics Components
```
src/components/analytics/
├── AnalyticsOverview.tsx
├── DateRangePicker.tsx
├── MetricCard.tsx
├── RevenueChart.tsx
├── SalesChart.tsx
└── EventPerformanceList.tsx
```

---

## 💰 Phase 7: Earnings & Revenue

### 7.1 Earnings Dashboard
**Route:** `/earnings`

**Features:**
- **Summary Cards:**
  - Total Earnings (all time)
  - Available Balance (ready for withdrawal)
  - Pending Withdrawals
  - This Month Earnings
  - This Week Earnings

- **Earnings Timeline:**
  - List of all earnings from ticket sales
  - Grouped by date
  - Filter by date range
  - Export to CSV (optional)
  - Real-time updates when new sales occur

- **Revenue Breakdown:**
  - Revenue by event
  - Revenue by ticket type
  - Revenue chart over time

**Note:** This is READ-ONLY earnings view. Withdrawal requests are handled in separate section.

### 7.2 Earnings Data Source
**Backend Endpoints Needed:**
- `GET /api/v1/earnings/summary` - Get earnings summary (may need to create)
- `GET /api/v1/earnings/transactions` - Get earnings transactions (may need to create)
- `GET /api/v1/earnings/by-event` - Get earnings breakdown by event (may need to create)

**Data to Display:**
- Revenue from ticket sales (from `ticket_purchases` table)
- Commission deducted (if applicable)
- Net earnings per transaction
- Transaction date

### 7.3 Earnings Components
```
src/components/earnings/
├── EarningsSummary.tsx
├── EarningsTimeline.tsx
├── RevenueBreakdown.tsx
├── EarningsChart.tsx
└── EarningsTable.tsx
```

---

## 💸 Phase 8: Withdrawal Requests

### 8.1 Withdrawals Page
**Route:** `/withdrawals`

**Features:**
- **Withdrawal Request Form:**
  - Available balance display (real-time)
  - Amount input (with min/max validation)
  - Bank account details:
    - Bank name (dropdown or search)
    - Account number
    - Account name (auto-validated if possible)
  - Withdrawal fee display (2% of amount)
  - Net amount calculation (amount - fee)
  - Submit button

- **Withdrawal History:**
  - List of all withdrawal requests
  - Status badges (pending, processing, completed, failed, cancelled)
  - Filter by status
  - Sort by date
  - View details modal

- **Withdrawal Settings:**
  - Minimum withdrawal amount (₦1,000)
  - Withdrawal fee percentage (2%)
  - Processing time (2-3 business days)

### 8.2 Withdrawal Request Flow
1. User enters amount
2. System validates:
   - Amount >= minimum (₦1,000)
   - Amount <= available balance
   - Account details are valid
3. Calculate fee (2% of amount)
4. Show net amount
5. Submit request
6. Create withdrawal request record
7. Deduct amount from available balance (status: pending)
8. Show success message
9. Update withdrawal history list

### 8.3 Withdrawal Data Source
**Backend Endpoints:**
- `POST /api/v1/wallet/withdraw` - Create withdrawal request (may need to create)
- `GET /api/v1/wallet/withdrawals` - Get withdrawal history (may need to create)
- `GET /api/v1/wallet/withdrawals/:id` - Get withdrawal details (may need to create)
- `GET /api/v1/wallet/balance` - Get available balance (exists)
- `GET /api/v1/wallet/settings` - Get withdrawal settings (exists)

**Data Structure:**
```typescript
interface WithdrawalRequest {
  id: string;
  amount: number;
  fee: number;
  netAmount: number;
  bankName: string;
  accountNumber: string;
  accountName: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  createdAt: string;
  processedAt?: string;
  adminNotes?: string;
  paymentReference?: string;
}
```

### 8.4 Withdrawal Components
```
src/components/withdrawals/
├── WithdrawalForm.tsx
├── WithdrawalHistory.tsx
├── WithdrawalCard.tsx
├── BankAccountInput.tsx
└── WithdrawalStatusBadge.tsx
```

### 8.5 Real-time Updates
- WebSocket event: `withdrawal_status_updated`
- Auto-refresh withdrawal history when status changes
- Show notification when withdrawal is processed

---

## 👤 Phase 9: Profile Management

### 8.1 Profile Page
**Route:** `/profile`

**Sections:**
- **Personal Information:**
  - Name, Email, Phone
  - Avatar upload
  - Bio/Description

- **Account Settings:**
  - Change Password
  - Email Notifications
  - Two-Factor Authentication (if available)

- **Organization Info** (if applicable):
  - Organization name
  - Website
  - Social media links

**API Endpoints:**
- `GET /api/v1/users/me`
- `PUT /api/v1/users/me`
- `POST /api/v1/users/change-password`

---

## 🔄 Phase 10: Real-time Updates (WebSocket)

### 10.1 WebSocket Setup
**Connection:** Connect to backend Socket.io server
**URL:** `https://ticket.a-shopper.com` (same as API base URL)

### 10.2 Real-time Events to Listen For
- **Analytics Updates:**
  - `event_view` - New event view
  - `ticket_sale` - New ticket purchase
  - `event_bookmark` - Event bookmarked/unbookmarked

- **Earnings Updates:**
  - `ticket_purchase_completed` - New sale completed
  - `revenue_updated` - Revenue updated

- **Withdrawal Updates:**
  - `withdrawal_status_updated` - Withdrawal status changed

- **Event Updates:**
  - `event_updated` - Event details changed
  - `ticket_category_updated` - Ticket category changed

### 10.3 WebSocket Manager
```typescript
// src/lib/websocket.ts
class WebSocketManager {
  private socket: Socket | null = null;
  
  connect(token: string): void;
  disconnect(): void;
  subscribe(event: string, callback: Function): void;
  unsubscribe(event: string): void;
}
```

### 10.4 Real-time UI Updates
- Update dashboard metrics in real-time
- Show live notification badges
- Auto-refresh data without user action
- Smooth animations for number updates
- Toast notifications for important events

---

## 🚫 Excluded Features (Mobile-Only)

The following features from the mobile app will **NOT** be included in the web app:

1. **Wallet Management**
   - Wallet balance viewing
   - Wallet transactions
   - Wallet deposits
   - PassPoints conversion

2. **Airtime & Data**
   - Airtime purchase
   - Data purchase
   - Bills payment

3. **PassPoints**
   - PassPoints balance
   - PassPoints earning/spending
   - PassPoints history

**Rationale:** These features are mobile-specific and don't fit the web organizer workflow. The web app focuses on event management, revenue tracking, and withdrawal requests.

**Note:** Withdrawal requests ARE included in the web app (see Phase 8).

---

## 🔌 Backend API Integration

### Existing Endpoints (Ready to Use)
- ✅ `GET /api/v1/events/my-events` - Get organizer's events
- ✅ `POST /api/v1/events` - Create event
- ✅ `PUT /api/v1/events/:id` - Update event
- ✅ `DELETE /api/v1/events/:id` - Delete event
- ✅ `GET /api/v1/events/:id` - Get event details
- ✅ `GET /api/v1/tickets?event_id=:eventId` - Get tickets
- ✅ `POST /api/v1/tickets` - Create ticket
- ✅ `PUT /api/v1/tickets/:id` - Update ticket
- ✅ `DELETE /api/v1/tickets/:id` - Delete ticket
- ✅ `GET /api/v1/analytics/events/:eventId` - Event analytics
- ✅ `GET /api/v1/users/me` - Get user profile
- ✅ `PUT /api/v1/users/me` - Update profile
- ✅ `POST /api/v1/auth/login` - Login
- ✅ `POST /api/v1/auth/logout` - Logout

### Endpoints to Create (Backend Work Needed)
- ⚠️ `GET /api/v1/analytics/overall` - Overall analytics for organizer
- ⚠️ `GET /api/v1/earnings/summary` - Earnings summary
- ⚠️ `GET /api/v1/earnings/transactions` - Earnings transactions
- ⚠️ `GET /api/v1/earnings/by-event` - Earnings by event breakdown
- ⚠️ `GET /api/v1/dashboard/stats` - Dashboard statistics
- ⚠️ `POST /api/v1/wallet/withdraw` - Create withdrawal request
- ⚠️ `GET /api/v1/wallet/withdrawals` - Get withdrawal history
- ⚠️ `GET /api/v1/wallet/withdrawals/:id` - Get withdrawal details
- ⚠️ `POST /api/v1/auth/register` - User registration (if not exists)

---

## 📱 Responsive Design (Mobile-First)

### Breakpoints
- **Mobile:** < 768px (Primary focus)
- **Tablet:** 768px - 1024px
- **Desktop:** > 1024px

### Mobile-First Design Principles
- **Touch-Friendly:**
  - Minimum touch target: 44x44px
  - Adequate spacing between interactive elements
  - Swipe gestures where appropriate

- **Performance:**
  - Optimize images (WebP format, lazy loading)
  - Code splitting per route
  - Lazy load heavy components
  - Minimize bundle size

- **Navigation:**
  - Bottom navigation on mobile (like mobile app)
  - Hamburger menu for sidebar on mobile
  - Smooth transitions between pages
  - No page reloads - instant navigation

- **Layout:**
  - Single column on mobile
  - Stack cards vertically
  - Collapsible sections
  - Sticky headers/footers

- **Forms:**
  - Full-width inputs on mobile
  - Large input fields (min 48px height)
  - Native date/time pickers on mobile
  - Auto-focus on first input

- **Charts/Graphs:**
  - Responsive chart containers
  - Horizontal scroll for wide charts on mobile
  - Simplified views on small screens

### Design Principles
- Mobile-first approach (design for mobile, enhance for desktop)
- Clean, modern UI matching mobile app
- Consistent branding (colors, fonts, spacing)
- Accessible (WCAG 2.1 AA)
- Fast and lightweight

---

## 🎨 UI/UX Guidelines

### Color Scheme (Match Mobile App)
- **Primary:** `#FF8200` (Orange)
- **Accent:** `#164473` (Blue)
- **Background:** `#FFFFFF`
- **Surface:** `#F5F5F5`
- **Success:** `#4CAF50` (Green)
- **Error:** `#B00020` (Red)
- **Warning:** `#FF9800` (Orange)
- **Text Primary:** `#212121`
- **Text Secondary:** `#757575`
- **Text Disabled:** `#BDBDBD`
- **Border:** `#E0E0E0`

### Typography
- **Font Family:** Raleway (Google Fonts)
- **Headings:** Bold, clear hierarchy
  - H1: 32px, Bold
  - H2: 24px, Bold
  - H3: 20px, Semi-bold (600)
- **Body:** 16px base, normal weight
- **Small:** 14px, normal weight
- **Caption:** 12px, normal weight
- **Code/Data:** Monospace for numbers

### Components
- Reusable component library
- Consistent spacing (4px grid)
- Loading states (skeleton loaders for better UX)
- Error states (user-friendly messages)
- Empty states (helpful guidance)
- Smooth animations (fade, slide transitions)
- Optimistic UI updates (for better perceived performance)

### Performance Optimizations
- **Code Splitting:**
  - Route-based code splitting
  - Lazy load heavy components
  - Dynamic imports for charts

- **Asset Optimization:**
  - Image optimization (WebP, lazy loading)
  - Font subsetting (only used characters)
  - SVG icons (inline or sprite)

- **Caching:**
  - React Query caching (stale-while-revalidate)
  - LocalStorage for auth token
  - Service Worker for offline support (optional)

- **Bundle Size:**
  - Tree shaking
  - Remove unused dependencies
  - Use lightweight alternatives where possible

---

## 🧪 Testing Strategy

### Unit Tests
- Component tests (React Testing Library)
- Utility function tests

### Integration Tests
- API integration tests
- Form submission tests

### E2E Tests (Optional)
- Critical user flows
- Login → Create Event → View Analytics

---

## 📦 Deployment

### Build Configuration
```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "lint": "eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0"
  }
}
```

### Build Output
- Static files in `dist/` folder
- Single HTML file with injected scripts
- Optimized and minified assets
- Source maps for production debugging (optional)

### Environment Setup
- Production: `VITE_API_URL=https://ticket.a-shopper.com/api/v1`
- Staging: Separate staging API URL

### Hosting Options
- **Vercel** (recommended - excellent for SPAs)
- **Netlify** (great for static sites)
- **Cloudflare Pages** (fast CDN)
- **AWS S3 + CloudFront** (scalable)
- **Self-hosted** (Nginx, Apache)

### Deployment Steps
1. Build: `npm run build`
2. Upload `dist/` folder to hosting
3. Configure redirects (all routes → `index.html` for SPA)
4. Set environment variables
5. Test production build

---

## 📅 Implementation Timeline

### Week 1: Setup & Landing Page
- [ ] Project setup (Vite + React + TypeScript)
- [ ] Tailwind CSS configuration with mobile app colors
- [ ] Landing page design & implementation
- [ ] React Router setup
- [ ] Basic routing structure
- [ ] Mobile-responsive landing page

### Week 2: Authentication & Registration
- [ ] Authentication system (Zustand store)
- [ ] Login page (mobile-optimized)
- [ ] Registration page (mobile-optimized)
- [ ] Protected routes wrapper
- [ ] API client setup with interceptors
- [ ] Error handling for auth

### Week 3: Dashboard & Layout
- [ ] Dashboard layout (mobile-first)
- [ ] Sidebar navigation (collapsible on mobile)
- [ ] Top bar with user menu
- [ ] Dashboard home page with metrics
- [ ] Real-time WebSocket connection setup
- [ ] Loading and error states

### Week 4: Event Management
- [ ] Events list page (mobile-optimized)
- [ ] Create event page (multi-step form)
- [ ] Edit event page
- [ ] Event details page
- [ ] Ticket management
- [ ] Image upload handling

### Week 5: Analytics & Earnings
- [ ] Analytics overview
- [ ] Event-specific analytics
- [ ] Earnings dashboard
- [ ] Revenue breakdown
- [ ] Charts (responsive)
- [ ] Date range filtering

### Week 6: Withdrawals & Profile
- [ ] Withdrawal request form
- [ ] Withdrawal history
- [ ] Bank account validation
- [ ] Profile page
- [ ] Settings management

### Week 7: Real-time & Polish
- [ ] WebSocket integration for real-time updates
- [ ] Real-time dashboard updates
- [ ] Notification system
- [ ] Error handling improvements
- [ ] Loading states (skeleton loaders)
- [ ] Mobile optimization pass

### Week 8: Backend Integration & Testing
- [ ] Create missing backend endpoints
- [ ] Integration testing
- [ ] Performance optimization
- [ ] Bundle size optimization
- [ ] Cross-browser testing
- [ ] Mobile device testing
- [ ] Bug fixes

---

## 🔄 Data Flow

### Authentication Flow
```
User → Login/Register Page → API Call → Store Token in Zustand + LocalStorage → 
WebSocket Connect → Redirect to Dashboard (no page reload)
```

### Event Creation Flow
```
User → Create Event Form → Client-side Validation → API Call → 
Success → Update React Query Cache → Navigate to Events List (instant)
```

### Analytics Flow
```
User → Analytics Page → Select Date Range → API Call → 
Display Charts/Data → WebSocket Listen for Updates → Auto-refresh
```

### Earnings Flow
```
User → Earnings Page → API Call → Display Summary & Transactions → 
WebSocket Listen for New Sales → Real-time Update Metrics
```

### Withdrawal Flow
```
User → Withdrawals Page → Enter Amount & Bank Details → 
Validation → API Call → Update Balance → Show Success → 
Refresh Withdrawal History → WebSocket Listen for Status Updates
```

### Real-time Update Flow
```
Backend Event → WebSocket Emit → Client Receives → 
Update Zustand Store → React Query Invalidate → 
UI Auto-updates → Show Notification (optional)
```

---

## 🛠️ Development Workflow

### Git Workflow
- Feature branches: `feature/landing-page`, `feature/event-management`
- Main branch: `main` or `develop`
- Commit messages: Conventional Commits format

### Code Standards
- TypeScript strict mode
- ESLint + Prettier
- Component documentation (JSDoc)
- API response type definitions
- Consistent file naming (PascalCase for components)
- Folder structure organization

### Development Server
```bash
npm run dev  # Vite dev server (instant HMR)
```

### Performance Monitoring
- Lighthouse CI for performance metrics
- Bundle analyzer for size optimization
- React DevTools Profiler
- Network tab monitoring

---

## 📝 Notes & Considerations

### Security
- All API calls must include auth token (axios interceptor)
- Sensitive data should not be exposed in client-side code
- Input validation on both client and server
- XSS protection (React auto-escapes)
- CSRF protection (if needed)
- Secure token storage (httpOnly cookies preferred, but localStorage acceptable for SPA)

### Performance
- **Initial Load:**
  - Target: < 2s first contentful paint
  - Code splitting per route
  - Lazy load heavy components (charts, modals)
  - Preload critical resources

- **Runtime:**
  - React Query caching (stale-while-revalidate)
  - Memoization for expensive computations
  - Virtual scrolling for long lists
  - Debounce search/filter inputs

- **Assets:**
  - Image optimization (WebP, lazy loading)
  - Font subsetting
  - SVG icons (inline or sprite)
  - Minimize bundle size

### Accessibility
- Semantic HTML
- ARIA labels for interactive elements
- Keyboard navigation (Tab, Enter, Escape)
- Screen reader support
- Focus management
- Color contrast (WCAG AA minimum)

### Browser Support
- Chrome (latest 2 versions)
- Firefox (latest 2 versions)
- Safari (latest 2 versions)
- Edge (latest 2 versions)
- Mobile browsers (iOS Safari, Chrome Mobile)

### Mobile-Specific Considerations
- Touch gestures (swipe, pull-to-refresh)
- Viewport meta tag
- Safe area insets (notch support)
- Prevent zoom on input focus (if needed)
- Fast tap (300ms delay removal)

---

## ✅ Success Criteria

1. ✅ Landing page is live and converts visitors
2. ✅ Users can register and log in successfully (web)
3. ✅ Organizers can create, edit, and delete events
4. ✅ Organizers can manage ticket categories
5. ✅ Organizers can view analytics for their events (with real-time updates)
6. ✅ Organizers can view earnings/revenue data (with real-time updates)
7. ✅ Organizers can request withdrawals
8. ✅ All pages are responsive and work perfectly on mobile/tablet/desktop
9. ✅ Application loads instantly (< 2s first contentful paint)
10. ✅ No page reloads - smooth SPA navigation
11. ✅ Real-time updates work correctly
12. ✅ No critical bugs in production
13. ✅ Mobile experience matches or exceeds mobile app UX

---

## 🚀 Next Steps

1. ✅ **Review this plan** - DONE
2. ✅ **Decide on project structure** - Separate React SPA (confirmed)
3. ✅ **Registration flow** - Both web and mobile (confirmed)
4. ✅ **Real-time updates** - WebSocket integration (confirmed)
5. ✅ **Color scheme** - Match mobile app (confirmed)
6. ✅ **Withdrawal requests** - Included in web app (confirmed)
7. **Create backend endpoints** for earnings/analytics/withdrawals if needed
8. **Start with Phase 1** (Project Setup with Vite)
9. **Iterate and refine** based on feedback

---

## 📞 Questions to Resolve (Before Implementation)

1. ✅ Separate app or extend admin? → **Separate React SPA**
2. ✅ Registration on web? → **Yes, both web and mobile**
3. ✅ Real-time updates? → **Yes, WebSocket**
4. ✅ Color scheme? → **Match mobile app (#FF8200, #164473)**
5. ✅ Withdrawal requests? → **Yes, included**
6. ⚠️ **What's the exact earnings data structure?** (Need to check backend - gross vs net revenue)
7. ⚠️ **Bank account validation:** Do we integrate with a bank API for account name verification?
8. ⚠️ **Withdrawal endpoint:** Does `POST /api/v1/wallet/withdraw` exist, or do we need to create it?
9. ⚠️ **Registration endpoint:** Does `POST /api/v1/auth/register` exist, or do we need to create it?
10. ⚠️ **WebSocket events:** What exact events does the backend emit? (Need to coordinate)
11. ⚠️ **Logo/assets:** Where are the logo files located? (For landing page)
12. ⚠️ **Google Sign-In:** Is it configured for web, or mobile-only?

---

**Document Version:** 2.0  
**Last Updated:** [Current Date]  
**Author:** AI Assistant  
**Status:** Updated - Ready for Review

## 📋 Summary of Changes (v2.0)

- ✅ Changed from Next.js to React SPA (Vite + React Router)
- ✅ Added registration flow (web + mobile)
- ✅ Added withdrawal requests feature
- ✅ Added real-time updates (WebSocket integration)
- ✅ Updated color scheme to match mobile app exactly
- ✅ Enhanced mobile-first responsive design guidelines
- ✅ Added performance optimization strategies
- ✅ Updated timeline to include all new features
- ✅ Clarified SPA requirements (no page reloads)
- ✅ Added WebSocket event specifications

