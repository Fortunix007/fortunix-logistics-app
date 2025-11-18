# Fortunix Logistics - Delivery Management System

## Overview
Professional delivery management platform for Fortunix Logistics, a Nigerian dispatch company based in Satellite Town, Lagos. The system enables efficient order tracking, rider management, and logistics operations.

## Project Structure

### Frontend (`client/`)
- **Framework**: React with TypeScript, Tailwind CSS, Shadcn UI
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack Query (React Query) for server state
- **Authentication**: JWT-based with local storage persistence

### Backend (`server/`)
- **Framework**: Express.js with TypeScript
- **Storage**: In-memory storage (MemStorage implementation)
- **Authentication**: JWT tokens with bcrypt password hashing

### Shared (`shared/`)
- **Schema**: Centralized TypeScript interfaces and Zod validation schemas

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

## API Endpoints (To Be Implemented)

### Authentication
- `POST /api/auth/login` - User login

### Orders
- `GET /api/orders` - List all orders
- `GET /api/orders/my-deliveries` - Rider's assigned orders
- `POST /api/orders` - Create new order
- `PATCH /api/orders/:id` - Update order status/rider

### Riders
- `GET /api/riders` - List all riders
- `PATCH /api/riders/:id` - Update rider status

### Dashboard
- `GET /api/dashboard/stats` - Dashboard statistics

### Activity
- `GET /api/activity` - Activity log entries

### Settings
- `GET /api/settings` - Company settings
- `PATCH /api/settings` - Update settings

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

## Future Enhancements

### Phase 2 (Not Yet Implemented)
- Google Maps/Mapbox integration for route visualization
- Real-time WhatsApp/SMS notifications
- Google Sheets API export
- Real-time rider location tracking
- Advanced analytics with charts
- CSV export functionality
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
