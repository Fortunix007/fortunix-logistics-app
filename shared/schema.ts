import { z } from "zod";

// User Roles
export type UserRole = "admin" | "ops_manager" | "rider";

// Delivery Status
export type DeliveryStatus = "pending" | "assigned" | "in_transit" | "delivered" | "cancelled";

// Payment Methods
export type PaymentMethod = "cash" | "transfer" | "pos";

// Rider Status
export type RiderStatus = "online" | "offline" | "on_delivery";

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

// Rider Schema
export interface Rider {
  id: string;
  userId: string;
  bikePlate: string;
  phone: string;
  status: RiderStatus;
  isActive: boolean;
  currentOrderCount: number;
}

export const insertRiderSchema = z.object({
  userId: z.string(),
  bikePlate: z.string().min(1),
  phone: z.string().min(1),
  status: z.enum(["online", "offline", "on_delivery"]).default("offline"),
  isActive: z.boolean().default(true),
});

export type InsertRider = z.infer<typeof insertRiderSchema>;

// Order Schema
export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  pickupAddress: string;
  dropoffAddress: string;
  packageDescription: string;
  deliveryFee: number;
  paymentMethod: PaymentMethod;
  status: DeliveryStatus;
  riderId: string | null;
  createdAt: string;
  updatedAt: string;
  deliveredAt: string | null;
}

export const insertOrderSchema = z.object({
  customerName: z.string().min(1, "Customer name is required"),
  customerPhone: z.string().min(1, "Customer phone is required"),
  pickupAddress: z.string().min(1, "Pickup address is required"),
  dropoffAddress: z.string().min(1, "Drop-off address is required"),
  packageDescription: z.string().min(1, "Package description is required"),
  deliveryFee: z.number().min(0, "Delivery fee must be positive"),
  paymentMethod: z.enum(["cash", "transfer", "pos"]),
  status: z.enum(["pending", "assigned", "in_transit", "delivered", "cancelled"]).default("pending"),
  riderId: z.string().nullable(),
});

// Public booking schema (for website form - no deliveryFee or riderId required)
export const publicBookingSchema = z.object({
  customerName: z.string().min(1, "Customer name is required"),
  customerPhone: z.string().min(1, "Customer phone is required"),
  pickupAddress: z.string().min(1, "Pickup address is required"),
  dropoffAddress: z.string().min(1, "Drop-off address is required"),
  packageDescription: z.string().min(1, "Package description is required"),
  paymentMethod: z.enum(["cash", "transfer", "pos"]),
});

export const updateOrderSchema = z.object({
  status: z.enum(["pending", "assigned", "in_transit", "delivered", "cancelled"]).optional(),
  riderId: z.string().nullable().optional(),
});

export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type PublicBooking = z.infer<typeof publicBookingSchema>;
export type UpdateOrder = z.infer<typeof updateOrderSchema>;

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

// Settings Schema
export interface Settings {
  id: string;
  companyName: string;
  baseLocation: string;
  defaultDeliveryFee: number;
  currency: string;
}

export const updateSettingsSchema = z.object({
  companyName: z.string().min(1).optional(),
  baseLocation: z.string().min(1).optional(),
  defaultDeliveryFee: z.number().min(0).optional(),
  currency: z.string().default("₦").optional(),
});

export type UpdateSettings = z.infer<typeof updateSettingsSchema>;

// Dashboard Stats
export interface DashboardStats {
  todayTotal: number;
  inProgress: number;
  completed: number;
  todayRevenue: number;
  activeRiders: number;
}
