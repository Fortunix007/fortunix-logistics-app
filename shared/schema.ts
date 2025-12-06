import { z } from "zod";

// User Roles
export type UserRole = "admin" | "ops_manager" | "rider";

// Enhanced Delivery Status - Full status flow for modern delivery tracking
export type DeliveryStatus = 
  | "pending_assignment"  // Order created, waiting for driver assignment
  | "on_hold"             // No drivers available, order queued
  | "driver_assigned"     // Driver assigned, not yet en route
  | "en_route_pickup"     // Driver heading to pickup location
  | "collected"           // Package picked up from sender
  | "in_transit"          // Package in transit to destination
  | "near_destination"    // Driver near delivery location
  | "delivered"           // Successfully delivered
  | "cancelled";          // Order cancelled

// Legacy status mapping for backwards compatibility
export const LEGACY_STATUS_MAP: Record<string, DeliveryStatus> = {
  "pending": "pending_assignment",
  "assigned": "driver_assigned",
  "in_transit": "in_transit",
  "delivered": "delivered",
  "cancelled": "cancelled",
};

// Status display names for UI
export const STATUS_DISPLAY_NAMES: Record<DeliveryStatus, string> = {
  "pending_assignment": "Pending Assignment",
  "on_hold": "On Hold",
  "driver_assigned": "Driver Assigned",
  "en_route_pickup": "En Route to Pickup",
  "collected": "Collected",
  "in_transit": "In Transit",
  "near_destination": "Near Destination",
  "delivered": "Delivered",
  "cancelled": "Cancelled",
};

// Valid status transitions
export const VALID_STATUS_TRANSITIONS: Record<DeliveryStatus, DeliveryStatus[]> = {
  "pending_assignment": ["driver_assigned", "on_hold", "cancelled"],
  "on_hold": ["driver_assigned", "cancelled"],
  "driver_assigned": ["en_route_pickup", "pending_assignment", "cancelled"],
  "en_route_pickup": ["collected", "cancelled"],
  "collected": ["in_transit", "cancelled"],
  "in_transit": ["near_destination", "delivered", "cancelled"],
  "near_destination": ["delivered", "cancelled"],
  "delivered": [],
  "cancelled": [],
};

// Payment Methods
export type PaymentMethod = "cash" | "transfer" | "pos";

// Rider Status
export type RiderStatus = "online" | "offline" | "on_delivery";

// Service Types
export type ServiceType = "standard" | "express";

// Package Sizes
export type PackageSize = "small" | "medium" | "large" | "extra_large";

// Contact Info (for pickup and dropoff)
export interface ContactInfo {
  name: string;
  phone: string;
}

// Price Breakdown
export interface PriceBreakdown {
  baseFare: number;
  distanceCharge: number;
  serviceMultiplier: number;
  packageSurcharge: number;
  total: number;
  estimatedDistanceKm: number;
}

// Delivery Proof
export interface DeliveryProof {
  recipientName: string;
  photoUrl: string | null;
  signatureData: string | null;
  capturedAt: string;
  notes: string | null;
}

// Location Coordinates
export interface GpsLocation {
  lat: number;
  lng: number;
  recordedAt: string;
}

// Tracking Info (public-facing)
export interface TrackingInfo {
  trackingCode: string;
  orderNumber: string;
  status: DeliveryStatus;
  statusHistory: StatusHistoryEntry[];
  pickupAddress: string;
  dropoffAddress: string;
  estimatedDeliveryTime: string | null;
  driverLocation: GpsLocation | null;
  driverName: string | null;
  driverPhone: string | null;
  deliveryProof: DeliveryProof | null;
  createdAt: string;
}

// Status History Entry
export interface StatusHistoryEntry {
  status: DeliveryStatus;
  timestamp: string;
  note: string | null;
}

// User Schema
export interface User {
  id: string;
  email: string;
  password: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export const insertUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  role: z.enum(["admin", "ops_manager", "rider"]),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type LoginCredentials = z.infer<typeof loginSchema>;

// Public user type (no password) for client-side use
export type UserPublic = Omit<User, "password">;

// Rider Schema - Enhanced with location tracking
export interface Rider {
  id: string;
  userId: string;
  bikePlate: string;
  phone: string;
  status: RiderStatus;
  isActive: boolean;
  currentOrderCount: number;
  lastLocation: GpsLocation | null;
  maxConcurrentOrders: number;
}

export const insertRiderSchema = z.object({
  userId: z.string(),
  bikePlate: z.string().min(1),
  phone: z.string().min(1),
  status: z.enum(["online", "offline", "on_delivery"]).default("offline"),
  isActive: z.boolean().default(true),
});

export type InsertRider = z.infer<typeof insertRiderSchema>;

// Enhanced Order Schema
export interface Order {
  id: string;
  orderNumber: string;
  trackingCode: string;
  
  // Pickup details
  pickupContact: ContactInfo;
  pickupAddress: string;
  
  // Dropoff details  
  dropoffContact: ContactInfo;
  dropoffAddress: string;
  
  // Package details
  packageDescription: string;
  packageSize: PackageSize;
  packageWeightKg: number | null;
  
  // Service options
  serviceType: ServiceType;
  preferredPickupTime: string | null;
  deliveryNotes: string | null;
  
  // Pricing
  priceBreakdown: PriceBreakdown;
  deliveryFee: number;
  paymentMethod: PaymentMethod;
  
  // Status & Assignment
  status: DeliveryStatus;
  statusHistory: StatusHistoryEntry[];
  riderId: string | null;
  assignedAt: string | null;
  
  // Delivery proof
  deliveryProof: DeliveryProof | null;
  
  // Timestamps
  createdAt: string;
  updatedAt: string;
  collectedAt: string | null;
  deliveredAt: string | null;
  
  // Customer reference (for history)
  customerEmail: string | null;
}

// Zod schemas for validation
const contactInfoSchema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().min(10, "Valid phone number required"),
});

const priceBreakdownSchema = z.object({
  baseFare: z.number().min(0),
  distanceCharge: z.number().min(0),
  serviceMultiplier: z.number().min(1),
  packageSurcharge: z.number().min(0),
  total: z.number().min(0),
  estimatedDistanceKm: z.number().min(0),
});

const deliveryProofSchema = z.object({
  recipientName: z.string().min(1, "Recipient name is required"),
  photoUrl: z.string().nullable(),
  signatureData: z.string().nullable(),
  capturedAt: z.string(),
  notes: z.string().nullable(),
});

const statusHistoryEntrySchema = z.object({
  status: z.enum([
    "pending_assignment", "on_hold", "driver_assigned", "en_route_pickup",
    "collected", "in_transit", "near_destination", "delivered", "cancelled"
  ]),
  timestamp: z.string(),
  note: z.string().nullable(),
});

// Full order insert schema (internal use)
export const insertOrderSchema = z.object({
  pickupContact: contactInfoSchema,
  pickupAddress: z.string().min(1, "Pickup address is required"),
  dropoffContact: contactInfoSchema,
  dropoffAddress: z.string().min(1, "Drop-off address is required"),
  packageDescription: z.string().min(1, "Package description is required"),
  packageSize: z.enum(["small", "medium", "large", "extra_large"]).default("medium"),
  packageWeightKg: z.number().nullable().default(null),
  serviceType: z.enum(["standard", "express"]).default("standard"),
  preferredPickupTime: z.string().nullable().default(null),
  deliveryNotes: z.string().nullable().default(null),
  priceBreakdown: priceBreakdownSchema,
  deliveryFee: z.number().min(0, "Delivery fee must be positive"),
  paymentMethod: z.enum(["cash", "transfer", "pos"]),
  status: z.enum([
    "pending_assignment", "on_hold", "driver_assigned", "en_route_pickup",
    "collected", "in_transit", "near_destination", "delivered", "cancelled"
  ]).default("pending_assignment"),
  riderId: z.string().nullable().default(null),
  customerEmail: z.string().email().nullable().default(null),
});

// Public booking schema (for website form)
export const publicBookingSchema = z.object({
  pickupContact: contactInfoSchema,
  pickupAddress: z.string().min(1, "Pickup address is required"),
  dropoffContact: contactInfoSchema,
  dropoffAddress: z.string().min(1, "Drop-off address is required"),
  packageDescription: z.string().min(1, "Package description is required"),
  packageSize: z.enum(["small", "medium", "large", "extra_large"]).default("medium"),
  packageWeightKg: z.number().nullable().optional(),
  serviceType: z.enum(["standard", "express"]).default("standard"),
  preferredPickupTime: z.string().nullable().optional(),
  deliveryNotes: z.string().nullable().optional(),
  paymentMethod: z.enum(["cash", "transfer", "pos"]),
  customerEmail: z.string().email().nullable().optional(),
});

// Price estimate request schema
export const priceEstimateRequestSchema = z.object({
  pickupAddress: z.string().min(1, "Pickup address is required"),
  dropoffAddress: z.string().min(1, "Drop-off address is required"),
  packageSize: z.enum(["small", "medium", "large", "extra_large"]).default("medium"),
  serviceType: z.enum(["standard", "express"]).default("standard"),
});

// Update order schema
export const updateOrderSchema = z.object({
  status: z.enum([
    "pending_assignment", "on_hold", "driver_assigned", "en_route_pickup",
    "collected", "in_transit", "near_destination", "delivered", "cancelled"
  ]).optional(),
  riderId: z.string().nullable().optional(),
  deliveryNotes: z.string().nullable().optional(),
});

// Delivery proof submission schema
export const deliveryProofSubmitSchema = z.object({
  recipientName: z.string().min(1, "Recipient name is required"),
  photoUrl: z.string().nullable().optional(),
  signatureData: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

// Rider location update schema
export const riderLocationUpdateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type PublicBooking = z.infer<typeof publicBookingSchema>;
export type UpdateOrder = z.infer<typeof updateOrderSchema>;
export type PriceEstimateRequest = z.infer<typeof priceEstimateRequestSchema>;
export type DeliveryProofSubmit = z.infer<typeof deliveryProofSubmitSchema>;
export type RiderLocationUpdate = z.infer<typeof riderLocationUpdateSchema>;

// Activity Log Schema
export interface ActivityLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  action: string;
  orderId: string | null;
  orderNumber: string | null;
  details: string;
}

export const insertActivityLogSchema = z.object({
  userId: z.string(),
  userName: z.string(),
  action: z.string(),
  orderId: z.string().nullable(),
  orderNumber: z.string().nullable(),
  details: z.string(),
});

export type InsertActivityLog = z.infer<typeof insertActivityLogSchema>;

// Settings Schema - Enhanced with pricing config
export interface Settings {
  id: string;
  companyName: string;
  baseLocation: string;
  defaultDeliveryFee: number;
  currency: string;
  // Pricing configuration
  baseFare: number;
  pricePerKm: number;
  expressMultiplier: number;
  smallPackageSurcharge: number;
  mediumPackageSurcharge: number;
  largePackageSurcharge: number;
  extraLargePackageSurcharge: number;
}

export const updateSettingsSchema = z.object({
  companyName: z.string().min(1).optional(),
  baseLocation: z.string().min(1).optional(),
  defaultDeliveryFee: z.number().min(0).optional(),
  currency: z.string().default("₦").optional(),
  baseFare: z.number().min(0).optional(),
  pricePerKm: z.number().min(0).optional(),
  expressMultiplier: z.number().min(1).optional(),
  smallPackageSurcharge: z.number().min(0).optional(),
  mediumPackageSurcharge: z.number().min(0).optional(),
  largePackageSurcharge: z.number().min(0).optional(),
  extraLargePackageSurcharge: z.number().min(0).optional(),
});

export type UpdateSettings = z.infer<typeof updateSettingsSchema>;

// Dashboard Stats
export interface DashboardStats {
  todayTotal: number;
  inProgress: number;
  completed: number;
  todayRevenue: number;
  activeRiders: number;
  onHoldOrders: number;
  pendingAssignment: number;
}

// Notification Types
export type NotificationType = 
  | "booking_confirmed"
  | "driver_assigned"
  | "en_route_pickup"
  | "package_collected"
  | "in_transit"
  | "near_destination"
  | "delivered"
  | "on_hold"
  | "cancelled";

export interface NotificationEvent {
  type: NotificationType;
  orderId: string;
  orderNumber: string;
  trackingCode: string;
  recipientPhone: string;
  recipientName: string;
  message: string;
  metadata: Record<string, any>;
}
