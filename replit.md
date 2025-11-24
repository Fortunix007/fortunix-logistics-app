# Fortunix Logistics - Delivery Management System

## Overview
Professional delivery management platform for Fortunix Logistics, a Nigerian dispatch company based in Satellite Town, Lagos. The system enables efficient order tracking, rider management, and logistics operations.

## Multi-Domain Deployment Architecture

The application serves **two distinct frontends** from a single Node.js server:

### 1. Public Marketing Website
- **Domains**: `fortunixlogistics.com`, `www.fortunixlogistics.com`
- **Path**: Root `/`
- **Technology**: Static HTML/CSS/JavaScript
- **Location**: `client/src/website/`
- **Features**: Company information, service details, public booking form

### 2. Internal Operations Dashboard
- **Domain**: `dashboard.fortunixlogistics.com` (redirects to `/dashboard`)
- **Path**: `/dashboard`, `/login`, `/orders`, `/activity`, etc.
- **Technology**: React SPA with TypeScript, Tailwind CSS, Shadcn UI
- **Location**: `client/src/` (Vite build)
- **Features**: Order management, rider tracking, analytics, settings

### Routing Logic
```
fortunixlogistics.com/                    → Static marketing website
fortunixlogistics.com/dashboard           → React dashboard SPA
dashboard.fortunixlogistics.com/          → 301 redirect to /dashboard
dashboard.fortunixlogistics.com/orders    → React dashboard (orders page)
*/api/public/bookings                     → Public booking API (all domains)
*/api/* (authenticated)                   → Protected API endpoints
```

### Middleware Order
1. **Body Parsers & Logging** - Request parsing and logging
2. **Subdomain Redirect** - `dashboard.*` → `/dashboard`
3. **API Routes** - All `/api/*` endpoints
4. **Static Website** - Serves marketing site at root (excludes /dashboard, /api, /@vite paths)
5. **React Dashboard** - Vite dev server or static build (catch-all for remaining paths)
6. **Error Handler** - Global error handling (always last)

## Project Structure

### Frontend (`client/`)
- **React Dashboard**: React with TypeScript, Tailwind CSS, Shadcn UI
  - Routing: Wouter for client-side routing
  - State Management: TanStack Query (React Query) for server state
  - Authentication: JWT-based with local storage persistence
- **Static Website**: Bootstrap-based marketing site with booking form
  - Location: `client/src/website/`
  - Files: index.html, styles.css, script.js, images/

### Backend (`server/`)
- **Framework**: Express.js with TypeScript
- **Storage**: In-memory storage (MemStorage implementation)
- **Authentication**: JWT tokens with bcrypt password hashing

### Shared (`shared/`)
- **Schema**: Centralized TypeScript interfaces and Zod validation schemas
  - `insertOrderSchema` - For dashboard order creation (requires deliveryFee, riderId)
  - `publicBookingSchema` - For website booking form (deliveryFee and riderId auto-populated)

## User Roles

1. **Admin** (Fortune - UK based)
   - Full system access
   - Manage company settings
   - Manage riders
   - View all orders and activity

2. **Operations Manager** (Lagos)
   - Create and manage orders
   - View dashboard and analytics
   - Track rider status
   - View activity logs

3. **Dispatch Riders**
   - View assigned deliveries
   - Update delivery status
   - Mark orders as in-transit and delivered

## Features

### Dashboard
- Today's delivery statistics
- Revenue tracking
- Active rider monitoring
- Quick action buttons

### Orders Management
- Create new delivery orders
- Comprehensive order form with validation
- Desktop table view and mobile card view
- Order details modal
- Status updates and rider reassignment
- Search and filter capabilities

### Activity Log
- Complete audit trail
- Timeline view of all system events
- User attribution for all actions
- Order reference linking

### Settings (Admin Only)
- Company information management
- Default delivery fee configuration
- Rider management with active/inactive toggles
- Rider profile viewing

### Rider Dashboard
- Dedicated interface for riders
- Active deliveries with full customer details
- Status update buttons
- Completed deliveries tracking
- Mobile-optimized for on-the-go use

## Design System

### Colors (Fortunix Branding)
- **Primary**: Navy Blue (HSL: 220, 85%, 35%) - Professional, trustworthy
- **Accent**: Yellow/Orange (HSL: 38, 95%, 55%) - Energy, action
- **Success**: Green for completed deliveries
- **Muted**: Gray tones for secondary information

### Typography
- **Font**: Inter (system fonts fallback)
- **Hierarchy**: Clear distinction between headings, body, and data
- **Tabular Numbers**: Consistent column alignment in tables

### Responsive Design
- **Mobile-first**: Optimized for 375px minimum width
- **Breakpoints**: 
  - Mobile: < 768px (cards, stacked layouts)
  - Tablet: 768px - 1024px (2-column layouts)
  - Desktop: > 1024px (full multi-column)

### Components
- Shadcn UI components throughout
- Consistent spacing and elevation
- Proper hover and active states
- Loading skeletons for async content

## Authentication Flow

1. User visits login page
2. Enters email and password
3. Backend validates credentials and returns JWT + user object
4. Frontend stores user in localStorage and AuthContext
5. Protected routes check authentication status
6. Riders redirected to `/rider-dashboard`, others to `/dashboard`

## Security Implementation

### Password Protection
- All user passwords hashed with bcrypt (salt rounds: 10)
- `UserPublic` type prevents password field exposure to client-side
- JWT tokens stored in localStorage with automatic inclusion in API requests

### Role-Based Authorization Matrix

| Endpoint | Admin | Ops Manager | Rider | Middleware |
|----------|-------|-------------|-------|------------|
| POST /api/auth/login | ✓ | ✓ | ✓ | Public |
| GET /api/dashboard/stats | ✓ | ✓ | ✗ | requireRole("admin", "ops_manager") |
| GET /api/orders | ✓ | ✓ | ✗ | requireRole("admin", "ops_manager") |
| POST /api/orders | ✓ | ✓ | ✗ | requireRole("admin", "ops_manager") |
| PATCH /api/orders/:id | ✓ all fields | ✓ all fields | ✓ own/status only | requireRole + 5-layer validation |
| GET /api/orders/my-deliveries | ✗ | ✗ | ✓ | requireRole("rider") |
| GET /api/riders | ✓ | ✓ | ✗ | requireRole("admin", "ops_manager") |
| PATCH /api/riders/:id | ✓ | ✓ | ✗ | requireRole("admin", "ops_manager") |
| GET /api/activity | ✓ | ✓ | ✗ | requireRole("admin", "ops_manager") |
| GET /api/settings | ✓ | ✓ | ✗ | requireRole("admin", "ops_manager") |
| PATCH /api/settings | ✓ | ✗ | ✗ | requireRole("admin") |

### Rider Order Update Security (5-Layer Validation)
When riders update orders via PATCH /api/orders/:id, the system enforces:

1. **Ownership Verification**: Rider must be assigned to the order
2. **Key Whitelist**: Only "status" field allowed (rejects all other fields)
3. **Required Field**: Status field must be present
4. **Type Validation**: Status must be a string (not object/array)
5. **Non-Empty Validation**: Status cannot be empty or whitespace-only

This multi-layer defense prevents:
- Riders from updating orders not assigned to them
- Privilege escalation via extra fields (riderId, deliveryFee, etc.)
- Empty or malformed payloads
- Type confusion attacks

### Frontend Route Guards
- Login page accessible to all (redirects if already authenticated)
- `/dashboard`, `/orders`, `/activity` - Admin and Operations Manager only
- `/settings` - Admin only
- `/rider-dashboard` - Riders only
- Unauthorized access attempts redirect to appropriate landing page

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login (public)

### Orders
- `GET /api/orders` - List all orders (admin, ops_manager)
- `GET /api/orders/my-deliveries` - Rider's assigned orders (rider only)
- `POST /api/orders` - Create new order (admin, ops_manager)
- `PATCH /api/orders/:id` - Update order (role-dependent access)

### Riders
- `GET /api/riders` - List all riders (admin, ops_manager)
- `PATCH /api/riders/:id` - Update rider status (admin, ops_manager)

### Dashboard
- `GET /api/dashboard/stats` - Dashboard statistics (admin, ops_manager)

### Activity
- `GET /api/activity` - Activity log entries (admin, ops_manager)

### Settings
- `GET /api/settings` - Company settings (admin, ops_manager)
- `PATCH /api/settings` - Update settings (admin only)

## Data Models

### User
- id, email, password (hashed), name, role, createdAt

### Rider
- id, userId, bikePlate, phone, status, isActive, currentOrderCount

### Order
- id, orderNumber, customerName, customerPhone, pickupAddress, dropoffAddress
- packageDescription, deliveryFee, paymentMethod, status, riderId
- createdAt, updatedAt, deliveredAt

### ActivityLog
- id, timestamp, userId, userName, action, orderId, orderNumber, details

### Settings
- id, companyName, baseLocation, defaultDeliveryFee, currency

## Seeded Demo Accounts

### Admin
- **Email**: admin@fortunix.com
- **Password**: Admin123
- **Access**: Full system access

### Operations Manager
- **Email**: ops@fortunix.com
- **Password**: Ops12345
- **Access**: Dashboard, orders, activity

### Riders
- **Rider 1**: rider1@fortunix.com / Rider123
- **Rider 2**: rider2@fortunix.com / Rider123

## Recent Changes

### November 24, 2025 - Production Deployment & Multi-Domain Routing Fix
- **Fixed production routing**: Updated server/index.ts to properly serve dashboard routes in production
  - Production mode now correctly serves React dashboard at /dashboard and dashboard routes
  - Marketing website properly serves at root (/) without interference
  - Static assets correctly routed for both sites
- **Production build**: Built dist/ folder with corrected routing configuration
- **Multi-domain setup complete**: 
  - fortunixlogistics.com → Marketing website ✓
  - www.fortunixlogistics.com → Marketing website ✓
  - dashboard.fortunixlogistics.com → React dashboard (redirects to /dashboard) ✓
- Implemented subdomain redirect middleware for dashboard.fortunixlogistics.com
- Configured static marketing website to serve at root path (/)
- React dashboard now accessible at /dashboard path
- Created separate publicBookingSchema for website form submissions
- Fixed booking API to work without requiring deliveryFee/riderId from frontend
- Reorganized middleware stack for proper routing precedence

### November 18, 2025 - Security Hardening Complete
- Implemented comprehensive role-based authorization across all backend endpoints
- Added UserPublic type to prevent password exposure to client-side
- Deployed 5-layer validation for rider order updates
- Protected all sensitive endpoints with requireRole middleware
- Added frontend route guards mirroring backend authorization
- Received architect approval confirming production-ready security standards

## Future Enhancements

### Recommended for Future Iterations
- Automated regression tests for role-based access control
- End-to-end test suite covering all user journeys
- Periodic security audits
- Google Maps/Mapbox integration for route visualization
- Real-time WhatsApp/SMS notifications
- Google Sheets API export
- Real-time rider location tracking
- Advanced analytics with charts
- Print delivery receipts

### Placeholder Functions
- `sendDeliveryNotification()` - SMS/WhatsApp integration point
- `exportToGoogleSheets()` - Sheets API integration point
- `getRouteDistance()` - Maps API integration point

## Nigerian Context

### Phone Numbers
- Format: 0803 XXX XXXX (11 digits)
- Click-to-call functionality on mobile

### Currency
- Symbol: ₦ (Naira)
- Formatting: ₦4,250 (thousand separators)

### Addresses
- Free-form text input (Lagos addresses lack structure)
- Satellite Town as default base location

### Time Display
- 12-hour format with AM/PM
- Relative timestamps (e.g., "2 hours ago")

## Development

### Running Locally
```bash
npm install
npm run dev
```

The application runs on a single port with Express serving the Vite frontend.

### Project Commands
- `npm run dev` - Start development server
- `npm run build` - Build for production

## Technology Stack Summary
- **Frontend**: React, TypeScript, Tailwind CSS, Shadcn UI
- **Backend**: Express.js, TypeScript
- **Storage**: In-memory (production would use PostgreSQL)
- **Authentication**: JWT + bcrypt
- **Validation**: Zod
- **Forms**: React Hook Form
- **State**: TanStack Query
- **Routing**: Wouter
