import {
  type User,
  type InsertUser,
  type Order,
  type InsertOrder,
  type UpdateOrder,
  type Rider,
  type InsertRider,
  type ActivityLog,
  type InsertActivityLog,
  type Settings,
  type UpdateSettings,
  type DashboardStats,
  type PriceBreakdown,
  type PriceEstimateRequest,
  type DeliveryProof,
  type GpsLocation,
  type StatusHistoryEntry,
  type DeliveryStatus,
  type TrackingInfo,
  type PackageSize,
  type ServiceType,
  VALID_STATUS_TRANSITIONS,
} from "@shared/schema";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;

  // Order operations
  getOrder(id: string): Promise<Order | undefined>;
  getOrderByTrackingCode(trackingCode: string): Promise<Order | undefined>;
  getAllOrders(): Promise<Order[]>;
  getOrdersByRiderId(riderId: string): Promise<Order[]>;
  getOrdersByCustomerPhone(phone: string): Promise<Order[]>;
  getOrdersByStatus(status: DeliveryStatus): Promise<Order[]>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: string, updates: UpdateOrder): Promise<Order | undefined>;
  updateOrderStatus(id: string, status: DeliveryStatus, note?: string): Promise<Order | undefined>;
  submitDeliveryProof(id: string, proof: DeliveryProof): Promise<Order | undefined>;
  deleteOrder(id: string): Promise<boolean>;

  // Rider operations
  getRider(id: string): Promise<Rider | undefined>;
  getRiderByUserId(userId: string): Promise<Rider | undefined>;
  getAllRiders(): Promise<Rider[]>;
  getAvailableRiders(): Promise<Rider[]>;
  createRider(rider: InsertRider): Promise<Rider>;
  updateRider(id: string, updates: Partial<Rider>): Promise<Rider | undefined>;
  updateRiderLocation(id: string, location: GpsLocation): Promise<Rider | undefined>;

  // Activity log operations
  createActivityLog(log: InsertActivityLog): Promise<ActivityLog>;
  getAllActivityLogs(): Promise<ActivityLog[]>;

  // Settings operations
  getSettings(): Promise<Settings>;
  updateSettings(updates: UpdateSettings): Promise<Settings>;

  // Dashboard operations
  getDashboardStats(): Promise<DashboardStats>;

  // Price calculation
  calculatePrice(request: PriceEstimateRequest): Promise<PriceBreakdown>;

  // Auto-assignment
  findBestAvailableRider(): Promise<Rider | null>;
  autoAssignOrder(orderId: string): Promise<Order | undefined>;

  // Tracking
  getTrackingInfo(trackingCode: string): Promise<TrackingInfo | null>;
}

// Generate a unique tracking code
function generateTrackingCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Simple distance estimation using Haversine formula approximation
// In production, you'd use Google Maps Distance Matrix API
function estimateDistanceKm(pickup: string, dropoff: string): number {
  // Lagos areas with approximate coordinates for distance estimation
  const lagosAreas: Record<string, { lat: number; lng: number }> = {
    "satellite": { lat: 6.4698, lng: 3.2714 },
    "festac": { lat: 6.4654, lng: 3.2842 },
    "apapa": { lat: 6.4465, lng: 3.3584 },
    "surulere": { lat: 6.5059, lng: 3.3509 },
    "yaba": { lat: 6.5158, lng: 3.3817 },
    "ikeja": { lat: 6.6018, lng: 3.3515 },
    "maryland": { lat: 6.5712, lng: 3.3716 },
    "victoria island": { lat: 6.4281, lng: 3.4219 },
    "vi": { lat: 6.4281, lng: 3.4219 },
    "lekki": { lat: 6.4378, lng: 3.4721 },
    "ajah": { lat: 6.4684, lng: 3.5722 },
    "ikoyi": { lat: 6.4540, lng: 3.4320 },
    "lagos island": { lat: 6.4549, lng: 3.4047 },
    "mainland": { lat: 6.5244, lng: 3.3792 },
  };

  const findArea = (address: string): { lat: number; lng: number } => {
    const lowerAddress = address.toLowerCase();
    for (const [area, coords] of Object.entries(lagosAreas)) {
      if (lowerAddress.includes(area)) {
        return coords;
      }
    }
    // Default to Lagos center
    return { lat: 6.5244, lng: 3.3792 };
  };

  const pickupCoords = findArea(pickup);
  const dropoffCoords = findArea(dropoff);

  // Haversine formula
  const R = 6371; // Earth's radius in km
  const dLat = ((dropoffCoords.lat - pickupCoords.lat) * Math.PI) / 180;
  const dLng = ((dropoffCoords.lng - pickupCoords.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((pickupCoords.lat * Math.PI) / 180) *
      Math.cos((dropoffCoords.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  // Add 30% for road distance vs straight line
  return Math.round(distance * 1.3 * 10) / 10;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private orders: Map<string, Order>;
  private riders: Map<string, Rider>;
  private activityLogs: Map<string, ActivityLog>;
  private settings: Settings;
  private orderCounter: number;
  private seedReady: Promise<void>;

  constructor() {
    this.users = new Map();
    this.orders = new Map();
    this.riders = new Map();
    this.activityLogs = new Map();
    this.orderCounter = 1000;

    // Initialize settings with pricing config
    this.settings = {
      id: "default",
      companyName: "Fortunix Logistics",
      baseLocation: "Lagos, Nigeria",
      defaultDeliveryFee: 4250,
      currency: "₦",
      baseFare: 1500,
      pricePerKm: 200,
      expressMultiplier: 1.5,
      smallPackageSurcharge: 0,
      mediumPackageSurcharge: 500,
      largePackageSurcharge: 1000,
      extraLargePackageSurcharge: 2000,
    };

    // Seed initial data — store promise so callers can await completion
    this.seedReady = this.seedData();
  }

  waitForReady(): Promise<void> {
    return this.seedReady;
  }

  private async seedData() {
    // Create users with hashed passwords
    const adminUser: User = {
      id: randomUUID(),
      email: "admin@fortunix.com",
      password: await bcrypt.hash("Admin123", 10),
      name: "Fortune Akaleme",
      role: "admin",
      createdAt: new Date().toISOString(),
    };

    const opsUser: User = {
      id: randomUUID(),
      email: "ops@fortunix.com",
      password: await bcrypt.hash("Ops12345", 10),
      name: "Oluwaseun Augustine Ajayi",
      role: "ops_manager",
      createdAt: new Date().toISOString(),
    };

    const rider1User: User = {
      id: randomUUID(),
      email: "rider1@fortunix.com",
      password: await bcrypt.hash("Rider123", 10),
      name: "Tunde Adebayo",
      role: "rider",
      createdAt: new Date().toISOString(),
    };

    const rider2User: User = {
      id: randomUUID(),
      email: "rider2@fortunix.com",
      password: await bcrypt.hash("Rider123", 10),
      name: "Emeka Nwosu",
      role: "rider",
      createdAt: new Date().toISOString(),
    };

    this.users.set(adminUser.id, adminUser);
    this.users.set(opsUser.id, opsUser);
    this.users.set(rider1User.id, rider1User);
    this.users.set(rider2User.id, rider2User);

    // Create riders with enhanced fields
    const rider1: Rider = {
      id: randomUUID(),
      userId: rider1User.id,
      bikePlate: "SMK-001",
      phone: "08123456789",
      status: "online",
      isActive: true,
      currentOrderCount: 0,
      lastLocation: { lat: 6.4698, lng: 3.2714, recordedAt: new Date().toISOString() },
      maxConcurrentOrders: 3,
    };

    const rider2: Rider = {
      id: randomUUID(),
      userId: rider2User.id,
      bikePlate: "SMK-002",
      phone: "08198765432",
      status: "online",
      isActive: true,
      currentOrderCount: 0,
      lastLocation: { lat: 6.5059, lng: 3.3509, recordedAt: new Date().toISOString() },
      maxConcurrentOrders: 3,
    };

    this.riders.set(rider1.id, rider1);
    this.riders.set(rider2.id, rider2);

    // Create sample orders with enhanced schema
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const order1: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      trackingCode: generateTrackingCode(),
      pickupContact: { name: "Adebola Johnson", phone: "08034567890" },
      pickupAddress: "12 Lagos Road, Satellite Town, Lagos",
      dropoffContact: { name: "Michael Obi", phone: "08045678901" },
      dropoffAddress: "45 Victoria Island Way, Victoria Island, Lagos",
      packageDescription: "Documents - Legal Papers",
      packageSize: "small",
      packageWeightKg: 0.5,
      serviceType: "express",
      preferredPickupTime: null,
      deliveryNotes: "Call before delivery",
      priceBreakdown: {
        baseFare: 1500,
        distanceCharge: 3400,
        serviceMultiplier: 1.5,
        packageSurcharge: 0,
        total: 7350,
        estimatedDistanceKm: 17,
      },
      deliveryFee: 7350,
      paymentMethod: "cash",
      status: "in_transit",
      statusHistory: [
        { status: "pending_assignment", timestamp: now.toISOString(), note: null },
        { status: "driver_assigned", timestamp: now.toISOString(), note: null },
        { status: "en_route_pickup", timestamp: now.toISOString(), note: null },
        { status: "collected", timestamp: now.toISOString(), note: null },
        { status: "in_transit", timestamp: now.toISOString(), note: null },
      ],
      riderId: rider1.id,
      assignedAt: now.toISOString(),
      deliveryProof: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      collectedAt: now.toISOString(),
      deliveredAt: null,
      customerEmail: null,
    };

    const order2: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      trackingCode: generateTrackingCode(),
      pickupContact: { name: "Blessing Okonkwo", phone: "08156789012" },
      pickupAddress: "78 Market Street, Ajah, Lagos",
      dropoffContact: { name: "Grace Adekunle", phone: "08167890123" },
      dropoffAddress: "23 Lekki Phase 1, Lekki, Lagos",
      packageDescription: "Electronics - Laptop",
      packageSize: "medium",
      packageWeightKg: 2.5,
      serviceType: "standard",
      preferredPickupTime: null,
      deliveryNotes: null,
      priceBreakdown: {
        baseFare: 1500,
        distanceCharge: 1000,
        serviceMultiplier: 1,
        packageSurcharge: 500,
        total: 3000,
        estimatedDistanceKm: 5,
      },
      deliveryFee: 3000,
      paymentMethod: "transfer",
      status: "delivered",
      statusHistory: [
        { status: "pending_assignment", timestamp: yesterday.toISOString(), note: null },
        { status: "driver_assigned", timestamp: yesterday.toISOString(), note: null },
        { status: "en_route_pickup", timestamp: yesterday.toISOString(), note: null },
        { status: "collected", timestamp: yesterday.toISOString(), note: null },
        { status: "in_transit", timestamp: yesterday.toISOString(), note: null },
        { status: "delivered", timestamp: now.toISOString(), note: null },
      ],
      riderId: rider1.id,
      assignedAt: yesterday.toISOString(),
      deliveryProof: {
        recipientName: "Grace Adekunle",
        photoUrl: null,
        signatureData: null,
        capturedAt: now.toISOString(),
        notes: "Delivered to security guard",
      },
      createdAt: yesterday.toISOString(),
      updatedAt: now.toISOString(),
      collectedAt: yesterday.toISOString(),
      deliveredAt: now.toISOString(),
      customerEmail: null,
    };

    const order3: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      trackingCode: generateTrackingCode(),
      pickupContact: { name: "Ibrahim Mohammed", phone: "08087654321" },
      pickupAddress: "56 Apapa Road, Apapa, Lagos",
      dropoffContact: { name: "Yusuf Bello", phone: "08098765432" },
      dropoffAddress: "89 Ikeja GRA, Ikeja, Lagos",
      packageDescription: "Food Items - Groceries",
      packageSize: "large",
      packageWeightKg: 10,
      serviceType: "standard",
      preferredPickupTime: null,
      deliveryNotes: "Fragile items, handle with care",
      priceBreakdown: {
        baseFare: 1500,
        distanceCharge: 2400,
        serviceMultiplier: 1,
        packageSurcharge: 1000,
        total: 4900,
        estimatedDistanceKm: 12,
      },
      deliveryFee: 4900,
      paymentMethod: "pos",
      status: "driver_assigned",
      statusHistory: [
        { status: "pending_assignment", timestamp: now.toISOString(), note: null },
        { status: "driver_assigned", timestamp: now.toISOString(), note: null },
      ],
      riderId: rider2.id,
      assignedAt: now.toISOString(),
      deliveryProof: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      collectedAt: null,
      deliveredAt: null,
      customerEmail: null,
    };

    const order4: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      trackingCode: generateTrackingCode(),
      pickupContact: { name: "Funke Adesina", phone: "08145678901" },
      pickupAddress: "34 Surulere Road, Surulere, Lagos",
      dropoffContact: { name: "Chioma Eze", phone: "08156789012" },
      dropoffAddress: "12 Festac Town, Festac, Lagos",
      packageDescription: "Clothing - Fashion Items",
      packageSize: "medium",
      packageWeightKg: 3,
      serviceType: "standard",
      preferredPickupTime: "2:00 PM",
      deliveryNotes: null,
      priceBreakdown: {
        baseFare: 1500,
        distanceCharge: 1800,
        serviceMultiplier: 1,
        packageSurcharge: 500,
        total: 3800,
        estimatedDistanceKm: 9,
      },
      deliveryFee: 3800,
      paymentMethod: "cash",
      status: "pending_assignment",
      statusHistory: [
        { status: "pending_assignment", timestamp: now.toISOString(), note: null },
      ],
      riderId: null,
      assignedAt: null,
      deliveryProof: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      collectedAt: null,
      deliveredAt: null,
      customerEmail: null,
    };

    const order5: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      trackingCode: generateTrackingCode(),
      pickupContact: { name: "Chinedu Okoro", phone: "08023456789" },
      pickupAddress: "67 Yaba Road, Yaba, Lagos",
      dropoffContact: { name: "Ngozi Okafor", phone: "08034567890" },
      dropoffAddress: "90 Maryland, Maryland, Lagos",
      packageDescription: "Books - Educational Materials",
      packageSize: "medium",
      packageWeightKg: 5,
      serviceType: "standard",
      preferredPickupTime: null,
      deliveryNotes: null,
      priceBreakdown: {
        baseFare: 1500,
        distanceCharge: 600,
        serviceMultiplier: 1,
        packageSurcharge: 500,
        total: 2600,
        estimatedDistanceKm: 3,
      },
      deliveryFee: 2600,
      paymentMethod: "transfer",
      status: "delivered",
      statusHistory: [
        { status: "pending_assignment", timestamp: yesterday.toISOString(), note: null },
        { status: "driver_assigned", timestamp: yesterday.toISOString(), note: null },
        { status: "en_route_pickup", timestamp: yesterday.toISOString(), note: null },
        { status: "collected", timestamp: yesterday.toISOString(), note: null },
        { status: "in_transit", timestamp: yesterday.toISOString(), note: null },
        { status: "delivered", timestamp: now.toISOString(), note: null },
      ],
      riderId: rider2.id,
      assignedAt: yesterday.toISOString(),
      deliveryProof: {
        recipientName: "Ngozi Okafor",
        photoUrl: null,
        signatureData: null,
        capturedAt: now.toISOString(),
        notes: null,
      },
      createdAt: yesterday.toISOString(),
      updatedAt: now.toISOString(),
      collectedAt: yesterday.toISOString(),
      deliveredAt: now.toISOString(),
      customerEmail: null,
    };

    this.orders.set(order1.id, order1);
    this.orders.set(order2.id, order2);
    this.orders.set(order3.id, order3);
    this.orders.set(order4.id, order4);
    this.orders.set(order5.id, order5);

    // Update rider order counts
    rider1.currentOrderCount = 1; // one in transit
    rider2.currentOrderCount = 1; // one assigned

    // Create activity logs
    const activity1: ActivityLog = {
      id: randomUUID(),
      timestamp: order1.createdAt,
      userId: opsUser.id,
      userName: opsUser.name,
      action: "Created order",
      orderId: order1.id,
      orderNumber: order1.orderNumber,
      details: `New delivery to ${order1.dropoffAddress.split(",")[0]}`,
    };

    const activity2: ActivityLog = {
      id: randomUUID(),
      timestamp: order2.updatedAt,
      userId: rider1User.id,
      userName: rider1User.name,
      action: "Updated status to Delivered",
      orderId: order2.id,
      orderNumber: order2.orderNumber,
      details: `Delivered to ${order2.dropoffContact.name}`,
    };

    this.activityLogs.set(activity1.id, activity1);
    this.activityLogs.set(activity2.id, activity2);
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find((user) => user.email === email);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const hashedPassword = await bcrypt.hash(insertUser.password, 10);
    const user: User = {
      ...insertUser,
      id,
      password: hashedPassword,
      createdAt: new Date().toISOString(),
    };
    this.users.set(id, user);
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  // Order operations
  async getOrder(id: string): Promise<Order | undefined> {
    return this.orders.get(id);
  }

  async getOrderByTrackingCode(trackingCode: string): Promise<Order | undefined> {
    return Array.from(this.orders.values()).find(
      (order) => order.trackingCode === trackingCode
    );
  }

  async getAllOrders(): Promise<Order[]> {
    return Array.from(this.orders.values()).sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  async getOrdersByRiderId(riderId: string): Promise<Order[]> {
    const today = new Date().toDateString();
    return Array.from(this.orders.values())
      .filter(
        (order) =>
          order.riderId === riderId &&
          new Date(order.createdAt).toDateString() === today,
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }

  async getOrdersByCustomerPhone(phone: string): Promise<Order[]> {
    return Array.from(this.orders.values())
      .filter(
        (order) =>
          order.pickupContact.phone === phone ||
          order.dropoffContact.phone === phone
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }

  async getOrdersByStatus(status: DeliveryStatus): Promise<Order[]> {
    return Array.from(this.orders.values())
      .filter((order) => order.status === status)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }

  async createOrder(insertOrder: InsertOrder): Promise<Order> {
    const id = randomUUID();
    const orderNumber = `FTX-${this.orderCounter++}`;
    const trackingCode = generateTrackingCode();
    const now = new Date().toISOString();

    const order: Order = {
      id,
      orderNumber,
      trackingCode,
      pickupContact: insertOrder.pickupContact,
      pickupAddress: insertOrder.pickupAddress,
      dropoffContact: insertOrder.dropoffContact,
      dropoffAddress: insertOrder.dropoffAddress,
      packageDescription: insertOrder.packageDescription,
      packageSize: insertOrder.packageSize,
      packageWeightKg: insertOrder.packageWeightKg ?? null,
      serviceType: insertOrder.serviceType,
      preferredPickupTime: insertOrder.preferredPickupTime ?? null,
      deliveryNotes: insertOrder.deliveryNotes ?? null,
      priceBreakdown: insertOrder.priceBreakdown,
      deliveryFee: insertOrder.deliveryFee,
      paymentMethod: insertOrder.paymentMethod,
      status: insertOrder.status ?? "pending_assignment",
      statusHistory: [
        { status: insertOrder.status ?? "pending_assignment", timestamp: now, note: null },
      ],
      riderId: insertOrder.riderId ?? null,
      assignedAt: insertOrder.riderId ? now : null,
      deliveryProof: null,
      createdAt: now,
      updatedAt: now,
      collectedAt: null,
      deliveredAt: null,
      customerEmail: insertOrder.customerEmail ?? null,
    };

    this.orders.set(id, order);

    // Update rider order count if assigned
    if (order.riderId) {
      const rider = this.riders.get(order.riderId);
      if (rider) {
        rider.currentOrderCount++;
        if (rider.status === "offline") {
          rider.status = "online";
        }
      }
    }

    return order;
  }

  async updateOrder(
    id: string,
    updates: UpdateOrder,
  ): Promise<Order | undefined> {
    const order = this.orders.get(id);
    if (!order) return undefined;

    const oldRiderId = order.riderId;
    const now = new Date().toISOString();

    const updatedOrder: Order = {
      ...order,
      ...updates,
      updatedAt: now,
    };

    // If status changed, add to history
    if (updates.status && updates.status !== order.status) {
      updatedOrder.statusHistory = [
        ...order.statusHistory,
        { status: updates.status, timestamp: now, note: null },
      ];

      // Set collected timestamp
      if (updates.status === "collected") {
        updatedOrder.collectedAt = now;
      }

      // Set delivered timestamp
      if (updates.status === "delivered") {
        updatedOrder.deliveredAt = now;
      }
    }

    // If rider changed, update assignedAt
    if (updates.riderId !== undefined && updates.riderId !== oldRiderId) {
      updatedOrder.assignedAt = updates.riderId ? now : null;
    }

    this.orders.set(id, updatedOrder);

    // Update rider order counts
    if (updates.riderId !== undefined && oldRiderId !== updates.riderId) {
      // Decrement old rider count
      if (oldRiderId) {
        const oldRider = this.riders.get(oldRiderId);
        if (oldRider && oldRider.currentOrderCount > 0) {
          oldRider.currentOrderCount--;
        }
      }

      // Increment new rider count
      if (updates.riderId) {
        const newRider = this.riders.get(updates.riderId);
        if (newRider) {
          newRider.currentOrderCount++;
          if (newRider.status === "offline") {
            newRider.status = "online";
          }
        }
      }
    }

    // Update rider status based on order status
    if (updates.status === "delivered" || updates.status === "cancelled") {
      if (updatedOrder.riderId) {
        const rider = this.riders.get(updatedOrder.riderId);
        if (rider && rider.currentOrderCount > 0) {
          rider.currentOrderCount--;
        }
      }
    }

    return updatedOrder;
  }

  async updateOrderStatus(id: string, status: DeliveryStatus, note?: string): Promise<Order | undefined> {
    const order = this.orders.get(id);
    if (!order) return undefined;

    // Validate status transition
    const validTransitions = VALID_STATUS_TRANSITIONS[order.status];
    if (!validTransitions.includes(status)) {
      throw new Error(`Invalid status transition from ${order.status} to ${status}`);
    }

    const now = new Date().toISOString();

    const updatedOrder: Order = {
      ...order,
      status,
      statusHistory: [
        ...order.statusHistory,
        { status, timestamp: now, note: note ?? null },
      ],
      updatedAt: now,
    };

    // Set timestamps based on status
    if (status === "collected") {
      updatedOrder.collectedAt = now;
    }
    if (status === "delivered") {
      updatedOrder.deliveredAt = now;
    }

    this.orders.set(id, updatedOrder);

    // Update rider count on completion
    if (status === "delivered" || status === "cancelled") {
      if (updatedOrder.riderId) {
        const rider = this.riders.get(updatedOrder.riderId);
        if (rider && rider.currentOrderCount > 0) {
          rider.currentOrderCount--;
        }
      }
    }

    return updatedOrder;
  }

  async submitDeliveryProof(id: string, proof: DeliveryProof): Promise<Order | undefined> {
    const order = this.orders.get(id);
    if (!order) return undefined;

    const updatedOrder: Order = {
      ...order,
      deliveryProof: proof,
      updatedAt: new Date().toISOString(),
    };

    this.orders.set(id, updatedOrder);
    return updatedOrder;
  }

  async deleteOrder(id: string): Promise<boolean> {
    const order = this.orders.get(id);
    if (!order) return false;

    // Adjust rider order count if needed
    if (order.riderId) {
      const rider = this.riders.get(order.riderId);
      if (rider && rider.currentOrderCount > 0) {
        rider.currentOrderCount--;
      }
    }

    // Remove the order
    this.orders.delete(id);

    // Remove any related activity logs
    Array.from(this.activityLogs.entries()).forEach(([logId, log]) => {
      if (log.orderId === id) {
        this.activityLogs.delete(logId);
      }
    });

    return true;
  }

  // Rider operations
  async getRider(id: string): Promise<Rider | undefined> {
    return this.riders.get(id);
  }

  async getRiderByUserId(userId: string): Promise<Rider | undefined> {
    return Array.from(this.riders.values()).find(
      (rider) => rider.userId === userId,
    );
  }

  async getAllRiders(): Promise<Rider[]> {
    return Array.from(this.riders.values());
  }

  async getAvailableRiders(): Promise<Rider[]> {
    return Array.from(this.riders.values()).filter(
      (rider) =>
        rider.isActive &&
        rider.status !== "offline" &&
        rider.currentOrderCount < rider.maxConcurrentOrders
    );
  }

  async createRider(insertRider: InsertRider): Promise<Rider> {
    const id = randomUUID();
    const rider: Rider = {
      ...insertRider,
      id,
      currentOrderCount: 0,
      lastLocation: null,
      maxConcurrentOrders: 3,
    };
    this.riders.set(id, rider);
    return rider;
  }

  async updateRider(
    id: string,
    updates: Partial<Rider>,
  ): Promise<Rider | undefined> {
    const rider = this.riders.get(id);
    if (!rider) return undefined;

    const updatedRider: Rider = { ...rider, ...updates };
    this.riders.set(id, updatedRider);
    return updatedRider;
  }

  async updateRiderLocation(id: string, location: GpsLocation): Promise<Rider | undefined> {
    const rider = this.riders.get(id);
    if (!rider) return undefined;

    const updatedRider: Rider = {
      ...rider,
      lastLocation: location,
    };
    this.riders.set(id, updatedRider);
    return updatedRider;
  }

  // Activity log operations
  async createActivityLog(insertLog: InsertActivityLog): Promise<ActivityLog> {
    const id = randomUUID();
    const log: ActivityLog = {
      ...insertLog,
      id,
      timestamp: new Date().toISOString(),
    };
    this.activityLogs.set(id, log);
    return log;
  }

  async getAllActivityLogs(): Promise<ActivityLog[]> {
    return Array.from(this.activityLogs.values()).sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  }

  // Settings operations
  async getSettings(): Promise<Settings> {
    return { ...this.settings };
  }

  async updateSettings(updates: UpdateSettings): Promise<Settings> {
    this.settings = { ...this.settings, ...updates };
    return { ...this.settings };
  }

  // Dashboard operations
  async getDashboardStats(): Promise<DashboardStats> {
    const today = new Date().toDateString();
    const allOrders = Array.from(this.orders.values());

    const todayOrders = allOrders.filter(
      (order) => new Date(order.createdAt).toDateString() === today,
    );

    const todayTotal = todayOrders.length;
    const inProgress = todayOrders.filter(
      (order) => 
        order.status === "driver_assigned" || 
        order.status === "en_route_pickup" ||
        order.status === "collected" ||
        order.status === "in_transit" ||
        order.status === "near_destination"
    ).length;
    const completed = todayOrders.filter(
      (order) => order.status === "delivered",
    ).length;
    const todayRevenue = todayOrders
      .filter((order) => order.status === "delivered")
      .reduce((sum, order) => sum + order.deliveryFee, 0);

    const activeRiders = Array.from(this.riders.values()).filter(
      (rider) =>
        rider.isActive &&
        (rider.status === "online" || rider.status === "on_delivery"),
    ).length;

    const onHoldOrders = allOrders.filter(
      (order) => order.status === "on_hold"
    ).length;

    const pendingAssignment = allOrders.filter(
      (order) => order.status === "pending_assignment"
    ).length;

    return {
      todayTotal,
      inProgress,
      completed,
      todayRevenue,
      activeRiders,
      onHoldOrders,
      pendingAssignment,
    };
  }

  // Price calculation
  async calculatePrice(request: PriceEstimateRequest): Promise<PriceBreakdown> {
    const estimatedDistanceKm = estimateDistanceKm(request.pickupAddress, request.dropoffAddress);
    
    const baseFare = this.settings.baseFare;
    const distanceCharge = estimatedDistanceKm * this.settings.pricePerKm;
    
    const serviceMultiplier = request.serviceType === "express" 
      ? this.settings.expressMultiplier 
      : 1;

    const packageSurcharges: Record<PackageSize, number> = {
      small: this.settings.smallPackageSurcharge,
      medium: this.settings.mediumPackageSurcharge,
      large: this.settings.largePackageSurcharge,
      extra_large: this.settings.extraLargePackageSurcharge,
    };
    const packageSurcharge = packageSurcharges[request.packageSize];

    const subtotal = baseFare + distanceCharge + packageSurcharge;
    const total = Math.round(subtotal * serviceMultiplier);

    return {
      baseFare,
      distanceCharge: Math.round(distanceCharge),
      serviceMultiplier,
      packageSurcharge,
      total,
      estimatedDistanceKm,
    };
  }

  // Auto-assignment
  async findBestAvailableRider(): Promise<Rider | null> {
    const availableRiders = await this.getAvailableRiders();
    
    if (availableRiders.length === 0) {
      return null;
    }

    // Sort by current order count (prefer less busy riders)
    availableRiders.sort((a, b) => a.currentOrderCount - b.currentOrderCount);

    return availableRiders[0];
  }

  async autoAssignOrder(orderId: string): Promise<Order | undefined> {
    const order = await this.getOrder(orderId);
    if (!order) return undefined;

    if (order.status !== "pending_assignment" && order.status !== "on_hold") {
      return order; // Already assigned
    }

    const rider = await this.findBestAvailableRider();

    if (!rider) {
      // No riders available, put on hold
      return this.updateOrder(orderId, { status: "on_hold" });
    }

    // Assign rider
    const now = new Date().toISOString();
    const updatedOrder = await this.updateOrder(orderId, {
      status: "driver_assigned",
      riderId: rider.id,
    });

    return updatedOrder;
  }

  // Tracking
  async getTrackingInfo(trackingCode: string): Promise<TrackingInfo | null> {
    const order = await this.getOrderByTrackingCode(trackingCode);
    if (!order) return null;

    let driverLocation: GpsLocation | null = null;
    let driverName: string | null = null;
    let driverPhone: string | null = null;

    if (order.riderId) {
      const rider = await this.getRider(order.riderId);
      if (rider) {
        driverLocation = rider.lastLocation;
        driverPhone = rider.phone;
        
        // Get rider's user for name
        const riderUser = await this.getUser(rider.userId);
        if (riderUser) {
          driverName = riderUser.name;
        }
      }
    }

    // Estimate delivery time based on status
    let estimatedDeliveryTime: string | null = null;
    if (order.status === "in_transit" || order.status === "near_destination") {
      const eta = new Date(Date.now() + 30 * 60 * 1000); // 30 mins from now
      estimatedDeliveryTime = eta.toISOString();
    }

    return {
      trackingCode: order.trackingCode,
      orderNumber: order.orderNumber,
      status: order.status,
      statusHistory: order.statusHistory,
      pickupAddress: order.pickupAddress,
      dropoffAddress: order.dropoffAddress,
      estimatedDeliveryTime,
      driverLocation,
      driverName,
      driverPhone,
      deliveryProof: order.deliveryProof,
      createdAt: order.createdAt,
    };
  }
}

export const storage = new MemStorage();
