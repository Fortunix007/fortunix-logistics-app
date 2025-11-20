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
  getAllOrders(): Promise<Order[]>;
  getOrdersByRiderId(riderId: string): Promise<Order[]>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: string, updates: UpdateOrder): Promise<Order | undefined>;
  deleteOrder(id: string): Promise<boolean>; // 🔥 NEW

  // Rider operations
  getRider(id: string): Promise<Rider | undefined>;
  getRiderByUserId(userId: string): Promise<Rider | undefined>;
  getAllRiders(): Promise<Rider[]>;
  createRider(rider: InsertRider): Promise<Rider>;
  updateRider(id: string, updates: Partial<Rider>): Promise<Rider | undefined>;

  // Activity log operations
  createActivityLog(log: InsertActivityLog): Promise<ActivityLog>;
  getAllActivityLogs(): Promise<ActivityLog[]>;

  // Settings operations
  getSettings(): Promise<Settings>;
  updateSettings(updates: UpdateSettings): Promise<Settings>;

  // Dashboard operations
  getDashboardStats(): Promise<DashboardStats>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private orders: Map<string, Order>;
  private riders: Map<string, Rider>;
  private activityLogs: Map<string, ActivityLog>;
  private settings: Settings;
  private orderCounter: number;

  constructor() {
    this.users = new Map();
    this.orders = new Map();
    this.riders = new Map();
    this.activityLogs = new Map();
    this.orderCounter = 1000;

    // Initialize settings
    this.settings = {
      id: "default",
      companyName: "Fortunix Logistics",
      baseLocation: "Satellite Town, Lagos",
      defaultDeliveryFee: 4250,
      currency: "₦",
    };

    // Seed initial data
    this.seedData();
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

    // Create riders
    const rider1: Rider = {
      id: randomUUID(),
      userId: rider1User.id,
      bikePlate: "SMK-001",
      phone: "08123456789",
      status: "online",
      isActive: true,
      currentOrderCount: 0,
    };

    const rider2: Rider = {
      id: randomUUID(),
      userId: rider2User.id,
      bikePlate: "SMK-002",
      phone: "08198765432",
      status: "online",
      isActive: true,
      currentOrderCount: 0,
    };

    this.riders.set(rider1.id, rider1);
    this.riders.set(rider2.id, rider2);

    // Create sample orders
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const order1: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      customerName: "Adebola Johnson",
      customerPhone: "08034567890",
      pickupAddress: "12 Lagos Road, Satellite Town, Lagos",
      dropoffAddress: "45 Victoria Island Way, Victoria Island, Lagos",
      packageDescription: "Documents - Legal Papers",
      deliveryFee: 5000,
      paymentMethod: "cash",
      status: "in_transit",
      riderId: rider1.id,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      deliveredAt: null,
    };

    const order2: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      customerName: "Blessing Okonkwo",
      customerPhone: "08156789012",
      pickupAddress: "78 Market Street, Ajah, Lagos",
      dropoffAddress: "23 Lekki Phase 1, Lekki, Lagos",
      packageDescription: "Electronics - Laptop",
      deliveryFee: 6500,
      paymentMethod: "transfer",
      status: "delivered",
      riderId: rider1.id,
      createdAt: yesterday.toISOString(),
      updatedAt: now.toISOString(),
      deliveredAt: now.toISOString(),
    };

    const order3: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      customerName: "Ibrahim Mohammed",
      customerPhone: "08087654321",
      pickupAddress: "56 Apapa Road, Apapa, Lagos",
      dropoffAddress: "89 Ikeja GRA, Ikeja, Lagos",
      packageDescription: "Food Items - Groceries",
      deliveryFee: 4250,
      paymentMethod: "pos",
      status: "assigned",
      riderId: rider2.id,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      deliveredAt: null,
    };

    const order4: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      customerName: "Funke Adesina",
      customerPhone: "08145678901",
      pickupAddress: "34 Surulere Road, Surulere, Lagos",
      dropoffAddress: "12 Festac Town, Festac, Lagos",
      packageDescription: "Clothing - Fashion Items",
      deliveryFee: 3500,
      paymentMethod: "cash",
      status: "pending",
      riderId: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      deliveredAt: null,
    };

    const order5: Order = {
      id: randomUUID(),
      orderNumber: `FTX-${this.orderCounter++}`,
      customerName: "Chinedu Okoro",
      customerPhone: "08023456789",
      pickupAddress: "67 Yaba Road, Yaba, Lagos",
      dropoffAddress: "90 Maryland, Maryland, Lagos",
      packageDescription: "Books - Educational Materials",
      deliveryFee: 4000,
      paymentMethod: "transfer",
      status: "delivered",
      riderId: rider2.id,
      createdAt: yesterday.toISOString(),
      updatedAt: now.toISOString(),
      deliveredAt: now.toISOString(),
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
      details: `Delivered to ${order2.customerName}`,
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

  async createOrder(insertOrder: InsertOrder): Promise<Order> {
    const id = randomUUID();
    const orderNumber = `FTX-${this.orderCounter++}`;
    const now = new Date().toISOString();

    const order: Order = {
      ...insertOrder,
      id,
      orderNumber,
      createdAt: now,
      updatedAt: now,
      deliveredAt: null,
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
    const oldStatus = order.status;

    const updatedOrder: Order = {
      ...order,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    // Set deliveredAt timestamp if status changed to delivered
    if (updates.status === "delivered" && oldStatus !== "delivered") {
      updatedOrder.deliveredAt = new Date().toISOString();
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
    for (const [logId, log] of this.activityLogs) {
      if (log.orderId === id) {
        this.activityLogs.delete(logId);
      }
    }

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

  async createRider(insertRider: InsertRider): Promise<Rider> {
    const id = randomUUID();
    const rider: Rider = {
      ...insertRider,
      id,
      currentOrderCount: 0,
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
      (order) => order.status === "assigned" || order.status === "in_transit",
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

    return {
      todayTotal,
      inProgress,
      completed,
      todayRevenue,
      activeRiders,
    };
  }
}

export const storage = new MemStorage();
