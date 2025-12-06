# Fortunix Logistics - Delivery Management System

## Overview
Fortunix Logistics is a professional delivery management platform designed for a Nigerian dispatch company. The system aims to streamline order tracking, rider management, and overall logistics operations. It features a dual-frontend architecture: a public marketing website and an internal operations dashboard, both served from a single Node.js backend. The project focuses on efficiency, robust security, and a user-friendly experience tailored to the Nigerian market, with ambitions for future enhancements like real-time tracking and advanced analytics.

## Recent Updates (December 2025)
- **SEO Enhancements**: Comprehensive SEO updates to marketing website:
  - Updated meta titles, descriptions, and Open Graph tags on all pages
  - Added JSON-LD structured data (Organization, LocalBusiness, Article schemas)
  - SEO files (`/public/robots.txt`, `/public/sitemap.xml`) served at root domain
  - Added Google Analytics 4 placeholder on all pages (TODO: Replace G-XXXXXXXXXX with real ID)
- **New Contact Page** (`/contact.html`): Professional contact page with:
  - Phone, WhatsApp, email contact options
  - Quick action buttons for booking, tracking, business accounts
  - Business hours and service area information
  - Social media links (Instagram, Facebook)
- **New Services Page** (`/services.html`): Detailed SEO-optimized page covering:
  - On-Demand Dispatch Delivery
  - Dedicated Daily Rider for Businesses
  - Ecommerce & Social Media Seller Delivery
  - Restaurant & Food Delivery
  - Pharmacy & Medical Delivery
  - Coverage Areas in Lagos
- **New Blog Section** (`/blog.html`): SEO content hub with articles:
  - "How to Choose a Dispatch Company in Lagos"
  - "Why Fast Delivery Is Important for Online Sellers in Lagos"
- **Enhanced Booking Form**: Redesigned with separate pickup/dropoff contact sections, package size selector, service type (standard/express), and live price estimation
- **Customer Tracking Page**: New `/track.html` page allows customers to track deliveries using their tracking number with visual timeline
- **Live Price Estimation**: Real-time price calculation as customers fill out booking form (debounced 500ms) - Base fare ₦1,500 + ₦200/km + package surcharge + service multiplier
- **8-Status Delivery Flow**: PENDING_ASSIGNMENT → DRIVER_ASSIGNED → EN_ROUTE_PICKUP → COLLECTED → IN_TRANSIT → NEAR_DESTINATION → DELIVERED (plus ON_HOLD, CANCELLED)
- **Customer Notifications**: Automated notification system that alerts customers via SMS when order status changes
- **Rider Dashboard Enhancements**: GPS location tracking (auto-update every 60s), delivery proof capture (recipient name, photo, notes), mobile-optimized interface
- **Operations Dashboard Updates**: Updated create order form with pickup/dropoff contacts, assignment queue banner, enhanced status controls with valid transitions
- Fixed production deployment routing for dashboard.fortunixlogistics.com asset serving
- Added company contact emails throughout public website

## User Preferences
I prefer simple language and clear explanations. I want iterative development with regular updates. Ask before making major architectural changes or introducing new dependencies. I prefer detailed explanations for complex logic. Do not make changes to the `shared/` folder without explicit instruction.

## System Architecture

### Multi-Domain Deployment
The application serves two distinct frontends from a single Node.js server:
1.  **Public Marketing Website**: `fortunixlogistics.com`, `www.fortunixlogistics.com` (static HTML/CSS/JS located in `client/src/website/`). Provides company information, service details, and a public booking form.
2.  **Internal Operations Dashboard**: `dashboard.fortunixlogistics.com` (React SPA with TypeScript, Tailwind CSS, Shadcn UI, located in `client/src/`). Features order management, rider tracking, analytics, and settings.

**Routing Logic**:
-   `fortunixlogistics.com/` → Static marketing website
-   `fortunixlogistics.com/dashboard` → React dashboard SPA
-   `dashboard.fortunixlogistics.com/` → 301 redirect to `/dashboard`
-   `*/api/public/bookings` → Public booking API
-   `*/api/public/estimates` → Price estimation API (unauthenticated)
-   `*/api/public/tracking/:code` → Customer tracking API (unauthenticated)
-   `*/api/*` (authenticated) → Protected API endpoints

**Middleware Order**: Body Parsers & Logging, Subdomain Redirect, API Routes, Static Website, React Dashboard, Error Handler.

### Frontend
-   **React Dashboard**: React with TypeScript, Tailwind CSS, Shadcn UI. Uses Wouter for routing, TanStack Query for server state, and JWT for authentication.
-   **Static Website**: Bootstrap-based marketing site with integrated booking form and tracking page.

### Backend
-   **Framework**: Express.js with TypeScript.
-   **Storage**: In-memory storage (MemStorage implementation).
-   **Authentication**: JWT tokens with bcrypt password hashing.
-   **Notifications**: Server-side notification service (SMS/email ready, currently logging to console).

### Shared
-   **Schema**: Centralized TypeScript interfaces and Zod validation schemas for consistent data validation across frontends and backend.

### User Roles
-   **Admin**: Full system access, manages company settings and riders, views all orders.
-   **Operations Manager**: Creates and manages orders, views dashboard and analytics, tracks riders.
-   **Dispatch Riders**: Views assigned deliveries, updates delivery status, submits delivery proof.

### Core Features
-   **Dashboard**: Delivery statistics, revenue tracking, active rider monitoring.
-   **Orders Management**: Create, view, update (status, rider reassignment), search, and filter orders with comprehensive validation.
-   **Activity Log**: Audit trail of system events with user attribution.
-   **Settings (Admin Only)**: Manage company info, default delivery fees, and rider profiles.
-   **Rider Dashboard**: Mobile-optimized interface for riders to view and update assigned deliveries with GPS tracking and delivery proof capture.
-   **Price Estimation**: Automatic calculation based on distance (Haversine formula with Lagos area coordinates), package size, and service type.
-   **Customer Tracking**: Public tracking page for customers to track deliveries via tracking code.

### API Endpoints
**Public (Unauthenticated)**:
- `POST /api/public/bookings` - Create booking from public website
- `POST /api/public/estimates` - Get price estimate for delivery
- `GET /api/public/tracking/:code` - Get tracking info by tracking code

**Protected (Authenticated)**:
- `GET/POST /api/orders` - List/create orders
- `PATCH /api/orders/:id` - Update order status/rider
- `POST /api/orders/:id/proof` - Submit delivery proof
- `POST /api/riders/location` - Update rider GPS location
- `GET /api/orders/my-deliveries` - Rider's assigned deliveries

### 8-Status Delivery Flow
```
PENDING_ASSIGNMENT → DRIVER_ASSIGNED → EN_ROUTE_PICKUP → COLLECTED → IN_TRANSIT → NEAR_DESTINATION → DELIVERED
                  ↘ ON_HOLD
                  ↘ CANCELLED
```

Status transitions are enforced by `VALID_STATUS_TRANSITIONS` in the schema.

### Design System (Updated December 2025)
-   **Colors**: 
    -   Navy Blue Background: #001F4D (deep navy)
    -   Panel/Card Background: #1F2A5C (lighter navy)
    -   Input Background: #0E1A39 (dark navy)
    -   Primary Buttons: #003B95 (medium blue)
    -   Accent/CTAs: #FF8B00 (vibrant orange)
    -   Text: White on navy backgrounds, blue-200/blue-300 for secondary text
    -   Success: Green (#10B981 or similar)
-   **Typography**: Inter font, clear hierarchy.
-   **Responsive Design**: Mobile-first approach with breakpoints for mobile (< 768px), tablet (768px - 1024px), and desktop (> 1024px).
-   **Components**: Utilizes Shadcn UI for consistent interface elements with custom navy/orange theming.
-   **Modern Aesthetic**: Clean card-based layouts, subtle shadows, geometric F lettermark logo, professional branding matching public website.

### Authentication & Security
-   **Authentication Flow**: JWT-based, with tokens stored in localStorage. Riders are redirected to `/rider-dashboard`, others to `/dashboard`.
-   **Test Credentials** (seeded in-memory storage):
    -   Admin: `admin@fortunix.com` / `Admin123`
    -   Operations Manager: `ops@fortunix.com` / `Ops12345`
    -   Rider 1: `rider1@fortunix.com` / `Rider123`
    -   Rider 2: `rider2@fortunix.com` / `Rider123`
-   **Password Protection**: Passwords hashed with bcrypt (10 salt rounds). `UserPublic` type prevents password exposure.
-   **Role-Based Authorization**: Granular access control for all API endpoints based on user roles (Admin, Ops Manager, Rider).
-   **Rider Order Update Security**: 5-layer validation for rider updates (ownership, key whitelist, required field, type validation, non-empty validation) to prevent unauthorized modifications.
-   **Frontend Route Guards**: Client-side protection mirroring backend authorization, redirecting unauthorized access attempts.

### Data Models
Key entities:
- **User**: id, name, email, password, role (admin/operations_manager/rider)
- **Rider**: id, userId, bikePlate, isActive, currentLocation, lastLocationUpdate
- **Order**: id, orderNumber, trackingCode, pickupContact, dropoffContact, pickupAddress, dropoffAddress, packageDescription, packageSize, serviceType, deliveryFee, priceBreakdown, status, riderId, deliveryProof, createdAt, deliveredAt
- **ContactInfo**: name, phone
- **PriceBreakdown**: baseFare, distanceCharge, serviceMultiplier, packageSurcharge, total, estimatedDistanceKm
- **DeliveryProof**: recipientName, photoUrl, notes, capturedAt, signatureData
- **ActivityLog**: id, action, description, userId, metadata, createdAt
- **Settings**: companyName, defaultDeliveryFee, pricingConfig

### Nigerian Context
-   **Phone Numbers**: 11-digit format (0803 XXX XXXX) with click-to-call.
-   **Currency**: Nigerian Naira (₦) with thousand separators.
-   **Addresses**: Free-form text input due to lack of structured addressing in Lagos.
-   **Time Display**: 12-hour format with AM/PM and relative timestamps.
-   **Service Branding**: "From Lagos to everywhere else"

### Pricing Configuration
Default pricing formula:
- **Base Fare**: ₦1,500
- **Distance Charge**: ₦200 per kilometer
- **Package Size Surcharge**: Small ₦0, Medium ₦300, Large ₦600, Extra Large ₦1,000
- **Service Multiplier**: Standard 1.0x, Express 1.5x
- **Distance Calculation**: Haversine formula with Lagos area coordinates, 30% road distance multiplier

## External Dependencies
-   **React**: Frontend library for building user interfaces.
-   **TypeScript**: Superset of JavaScript for type-safe development.
-   **Tailwind CSS**: Utility-first CSS framework.
-   **Shadcn UI**: Reusable UI components.
-   **Express.js**: Backend web application framework for Node.js.
-   **Wouter**: Small routing library for React.
-   **TanStack Query (React Query)**: Data-fetching and state management library.
-   **JWT (JSON Web Tokens)**: For secure authentication.
-   **bcrypt**: For password hashing.
-   **Zod**: TypeScript-first schema declaration and validation library.
-   **React Hook Form**: For form management with validation.
-   **date-fns**: Date formatting utilities.
-   **Lucide React**: Icon library.

## File Structure
```
client/
├── src/
│   ├── pages/
│   │   ├── dashboard.tsx       # Main dashboard with stats
│   │   ├── orders.tsx          # Order management (ops/admin)
│   │   ├── rider-dashboard.tsx # Rider mobile interface
│   │   ├── settings.tsx        # Admin settings
│   │   └── activity.tsx        # Activity log
│   ├── components/             # Shared React components
│   ├── lib/                    # Auth, API client utilities
│   └── website/
│       ├── index.html          # Public marketing site
│       ├── script.js           # Booking form, price estimation
│       └── track.html          # Customer tracking page
server/
├── routes.ts                   # All API endpoints
├── storage.ts                  # In-memory storage implementation
├── notifications.ts            # SMS/email notification service
└── index.ts                    # Express server setup
shared/
└── schema.ts                   # Types, Zod schemas, status enums
```
