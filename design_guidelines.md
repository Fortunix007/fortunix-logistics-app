# Fortunix Logistics - Internal Dashboard Design Guidelines

## Design Philosophy

**Modern Operations Platform**: The dashboard is the command center for Fortunix Logistics - where dispatch managers coordinate deliveries, track riders, and ensure Lagos gets its packages on time. The design matches the professionalism of our public website while optimizing for 8+ hour daily use by operations staff.

**Brand Alignment**: This dashboard visually matches the new Fortunix public website with its modern navy blue (#0052CC) and vibrant orange (#FF8B00) palette, geometric F logo, and professional aesthetic.

**Design Principles**:
- **Clarity First**: Dense information presented clearly - every element serves the operator
- **Performance**: Fast loading, smooth interactions, desktop-optimized (riders use mobile app)
- **Professional**: Serious logistics platform, not a generic template
- **On-Brand**: Matches public website colors, typography, and visual language

---

## Typography System

**Font Stack**: System fonts for optimal mobile performance
- Primary: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue"
- Numbers/Data: Use tabular-nums for consistent column alignment

**Hierarchy**:
- Page Headers: `display-6` (main dashboard title)
- Section Headers: `h3` or `h4` (Orders List, Active Riders)
- Card Titles: `h5` (individual stat cards)
- Body Text: `body` class (16px base)
- Data Tables: `small` class (14px) for dense information
- Labels: `text-uppercase fw-semibold` at 12px for form labels and table headers

**Weight Usage**: 
- Regular (400): Body text, table data
- Semibold (600): Labels, table headers, active states
- Bold (700): Numbers, stats, critical information

---

## Layout & Spacing System

**Tailwind Integration with Bootstrap**: Use `p-2, p-4, p-8` equivalent spacing (Bootstrap's `p-1, p-2, p-4`)

**Container Strategy**:
- Dashboard/Tables: `container-fluid` with `px-3 px-md-4`
- Forms: `container` max-width 960px
- Modal content: `modal-lg` for order details

**Section Spacing**:
- Between major sections: `mb-4` (16px)
- Between cards/components: `mb-3` (12px)
- Within cards: `p-3` (12px)

**Grid Patterns**:
- Dashboard Stats: 4-column on desktop (`col-md-3`), 2-column tablet (`col-6`), 1-column mobile
- Orders Table: Full-width with horizontal scroll on mobile
- Rider Cards: 3-column desktop (`col-lg-4`), 1-column mobile

---

## Component Library

### Navigation
**Top Navbar**: Fixed-top with `navbar-expand-lg`
- Logo/Company name left
- Collapse menu for mobile with hamburger
- User role badge + name right
- Logout button (icon + text on desktop, icon-only mobile)

### Dashboard Components

**Stat Cards**:
- Structure: Icon (48px) + Label + Large Number + Subtitle
- Layout: `card` with `p-3`, flex-row align-center on desktop
- Icon placement: Left side, circular background
- Number size: `h2` (2.5rem)
- Trend indicators: Small arrow icons with percentage change

**Quick Actions Bar**:
- Horizontal button group below stats
- Primary button: "New Delivery" (prominent, larger)
- Secondary: "View All Orders", "Export CSV"
- Mobile: Stack vertically, full-width buttons

**Active Riders Panel**:
- List group with avatar/initial + name + status badge
- Include: Bike plate number, current order count
- Status indicators: Dot notation (• Online, • On Delivery, • Offline)

### Forms (Create/Edit Delivery)

**Two-Column Desktop Layout**:
- Left: Customer & Pickup details
- Right: Drop-off & Delivery details
- Mobile: Single column, logical flow

**Input Groups**:
- Phone inputs: Prefix with `+234` flag/code
- Currency inputs: `₦` prefix visible
- Required fields: Asterisk in label, not placeholder

**Dropdown Styling**:
- Rider assignment: Show profile pic + name + current status
- Payment method: Icon + text options
- Status: Badge preview in dropdown options

### Orders Table

**Desktop Table Structure**:
- Fixed header with sticky positioning
- Columns: Order ID | Time | Customer | Route (compact) | Rider | Fee | Status | Actions
- Alternating row backgrounds for readability
- Hover state: Subtle elevation

**Mobile Card View**:
- Convert table to cards below `md` breakpoint
- Card structure: Header (Order ID + Status badge) → Customer info → Route preview → Footer (Rider + Fee + Actions)

**Status Badges**:
- Pill shape (`badge rounded-pill`)
- Size: Small/compact for table, normal for cards
- Icons: Optional dot or checkmark prefix

### Action Buttons

**Primary Actions**: Large hit targets (min 44px height) for mobile
**Icon Buttons**: 
- View: Eye icon
- Edit: Pencil icon  
- Status Update: Chevron/arrow icon
- Reassign: User-switch icon

**Button Groups**: For status progression (Pending → Assigned → In Transit → Delivered)

### Activity Log

**Timeline Design**:
- Vertical line connecting events
- Event cards with: Timestamp (relative, e.g., "2 hours ago") + User avatar + Action description + Order link
- Most recent at top
- Date separators for multi-day logs

### Settings Page

**Tab Navigation**: 
- Company Info | Riders Management | System Settings
- Use Bootstrap nav-tabs

**Rider Management Table**:
- Inline editing capability
- Toggle switches for Active/Inactive status
- Add Rider button top-right

---

## Responsive Behavior

**Breakpoint Strategy**:
- Mobile-first: Design for 375px width minimum
- Tablet: 768px (show 2-column layouts)
- Desktop: 1024px+ (full multi-column)

**Critical Mobile Optimizations**:
- Bottom navigation for riders (fixed position)
- Pull-to-refresh on orders list
- Swipe actions on order cards (quick status update)
- Call/WhatsApp quick actions (direct tel: and wa.me links)

**Touch Targets**: Minimum 48px for all interactive elements

---

## Modals & Overlays

**Order Details Modal**:
- Full-screen on mobile, centered `modal-lg` on desktop
- Header: Order ID + Status + Close
- Body: Organized sections with clear labels
- Footer: Action buttons (Update Status primary, Reassign secondary)

**Confirmation Dialogs**: 
- Simple centered modal-sm
- Clear action buttons (destructive actions use outline style)

---

## Data Visualization

**Revenue Chart** (Dashboard):
- Simple bar chart for daily revenue
- Use Chart.js or similar lightweight library
- 7-day view on desktop, 3-day on mobile

**Rider Performance**:
- Horizontal stat bars showing completion rate
- Numbers displayed inline

---

## Empty States

**No Orders**: Icon (package) + "No deliveries yet" + "Create Delivery" button
**No Riders Assigned**: Prompt to assign riders in Settings
**Search/Filter No Results**: Clear filter link

---

## Loading States

**Skeleton Screens**: Use for table rows and stat cards
**Button Loading**: Spinner inside button, text changes to "Processing..."
**Page Transitions**: Minimal, quick fade-in

---

## Nigerian Context Integration

**Phone Number Formatting**: Display as `0803 XXX XXXX` (Nigerian format)
**Currency**: Always prefix `₦`, use thousand separators (₦4,250)
**Addresses**: Allow free-form text (Lagos addresses often lack structure)
**Time Display**: 12-hour format with AM/PM

---

## Accessibility

- All form inputs have visible labels (not just placeholders)
- ARIA labels on icon-only buttons
- Keyboard navigation support for tables and modals
- Status conveyed through text, not just color (badges include status name)

---

This design creates a professional, efficient logistics platform optimized for the Nigerian market's mobile-first reality while maintaining the visual polish expected by stakeholders in the UK.