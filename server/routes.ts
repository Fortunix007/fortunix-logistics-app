import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import {
  loginSchema,
  insertOrderSchema,
  publicBookingSchema,
  updateOrderSchema,
  updateSettingsSchema,
  type User,
  type UserPublic,
  type InsertOrder,
  type Order,
} from "@shared/schema";

const JWT_SECRET =
  process.env.SESSION_SECRET || "fortunix-logistics-secret-key-2024";

// JWT Middleware
interface AuthRequest extends Express.Request {
  user?: User;
}

async function authenticateToken(
  req: AuthRequest,
  res: Express.Response,
  next: Express.NextFunction,
) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    const user = await storage.getUser(decoded.userId);

    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(403).json({ message: "Invalid or expired token" });
  }
}

// Role-based authorization middleware
function requireRole(...roles: string[]) {
  return (
    req: AuthRequest,
    res: Express.Response,
    next: Express.NextFunction,
  ) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }
    next();
  };
}

// Customer notification helper
async function notifyCustomerStatusChange(
  previousOrder: Order,
  updatedOrder: Order,
): Promise<void> {
  // Only notify if status actually changed
  if (previousOrder.status === updatedOrder.status) {
    return;
  }

  // Define notification messages for each status
  const statusMessages: Record<string, string> = {
    assigned: `Good news! Your package (Order #${updatedOrder.orderNumber}) has been COLLECTED by our rider and is being prepared for delivery. We'll notify you when it's on the way.`,
    in_transit: `Your package (Order #${updatedOrder.orderNumber}) is now IN TRANSIT! Our rider is on the way to deliver it to ${updatedOrder.dropoffAddress.split(",")[0]}.`,
    delivered: `Success! Your package (Order #${updatedOrder.orderNumber}) has been DELIVERED. Thank you for choosing Fortunix Logistics. We Ride With Pride!`,
  };

  // Check if we should send a notification for this status
  const message = statusMessages[updatedOrder.status];
  if (!message) {
    return; // No notification needed for "pending" or "cancelled"
  }

  // Log the notification (in production, this would call SMS/WhatsApp API)
  console.log("📲 CUSTOMER NOTIFICATION:");
  console.log(`   To: ${updatedOrder.customerPhone}`);
  console.log(`   Customer: ${updatedOrder.customerName}`);
  console.log(`   Status: ${updatedOrder.status.toUpperCase()}`);
  console.log(`   Message: ${message}`);
  console.log("---");

  // TODO: In production, integrate with SMS/WhatsApp API here
  // Example:
  // await sendSMS(updatedOrder.customerPhone, message);
  // or
  // await sendWhatsAppMessage(updatedOrder.customerPhone, message);
}

export async function registerRoutes(app: Express): Promise<Server> {
  // ---------------------------------------------------------------------------
  // AUTH ROUTES
  // ---------------------------------------------------------------------------
  app.post("/api/auth/login", async (req, res) => {
    try {
      const credentials = loginSchema.parse(req.body);

      const user = await storage.getUserByEmail(credentials.email);
      if (!user) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const isValidPassword = await bcrypt.compare(
        credentials.password,
        user.password,
      );
      if (!isValidPassword) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
        expiresIn: "7d",
      });

      const { password, ...userWithoutPassword } = user;
      const response: UserPublic & { token: string } = {
        ...userWithoutPassword,
        token,
      };
      res.json(response);
    } catch (error) {
      console.error("Login error:", error);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  // ---------------------------------------------------------------------------
  // PUBLIC BOOKING ROUTE (WEBSITE FORM)
  // ---------------------------------------------------------------------------
  app.post("/api/public/bookings", async (req, res) => {
    try {
      // Parse public booking data (no deliveryFee or riderId required)
      const bookingData = publicBookingSchema.parse(req.body);

      // Add backend-controlled fields
      const cleanOrderData: InsertOrder = {
        ...bookingData,
        deliveryFee: 0, // You can update this later from dashboard
        status: "pending" as const,
        riderId: null,
      };

      const order = await storage.createOrder(cleanOrderData);

      // Attach booking to your Ops Manager in activity log (if exists)
      const opsUser = await storage.getUserByEmail("ops@fortunix.com");
      if (opsUser) {
        await storage.createActivityLog({
          userId: opsUser.id,
          userName: opsUser.name,
          action: "New booking from website",
          orderId: order.id,
          orderNumber: order.orderNumber,
          details: `Website booking from ${order.customerName}`,
        });
      }

      return res.status(201).json({
        success: true,
        orderId: order.id,
        orderNumber: order.orderNumber,
        message: "Booking received and logged in Fortunix dashboard.",
      });
    } catch (error: any) {
      console.error("Public booking error:", error);
      return res.status(400).json({
        success: false,
        message: "Invalid booking data",
        details: error?.message ?? "Validation failed",
      });
    }
  });

  // ---------------------------------------------------------------------------
  // DASHBOARD ROUTES
  // ---------------------------------------------------------------------------
  app.get(
    "/api/dashboard/stats",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (_req: AuthRequest, res) => {
      try {
        const stats = await storage.getDashboardStats();
        res.json(stats);
      } catch (error) {
        console.error("Dashboard stats error:", error);
        res.status(500).json({ message: "Failed to fetch dashboard stats" });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // ORDER ROUTES
  // ---------------------------------------------------------------------------
  app.get(
    "/api/orders",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (_req: AuthRequest, res) => {
      try {
        const orders = await storage.getAllOrders();
        res.json(orders);
      } catch (error) {
        console.error("Get orders error:", error);
        res.status(500).json({ message: "Failed to fetch orders" });
      }
    },
  );

  app.get(
    "/api/orders/my-deliveries",
    authenticateToken,
    requireRole("rider"),
    async (req: AuthRequest, res) => {
      try {
        if (!req.user) {
          return res.status(401).json({ message: "Unauthorized" });
        }

        const rider = await storage.getRiderByUserId(req.user.id);
        if (!rider) {
          return res.status(404).json({ message: "Rider profile not found" });
        }

        const orders = await storage.getOrdersByRiderId(rider.id);
        res.json(orders);
      } catch (error) {
        console.error("Get my deliveries error:", error);
        res.status(500).json({ message: "Failed to fetch deliveries" });
      }
    },
  );

  app.post(
    "/api/orders",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
      try {
        const orderData = insertOrderSchema.parse(req.body);
        const order = await storage.createOrder(orderData);

        if (req.user) {
          await storage.createActivityLog({
            userId: req.user.id,
            userName: req.user.name,
            action: "Created order",
            orderId: order.id,
            orderNumber: order.orderNumber,
            details: `New delivery from ${orderData.pickupAddress.split(",")[0]} to ${
              orderData.dropoffAddress.split(",")[0]
            }`,
          });
        }

        res.status(201).json(order);
      } catch (error) {
        console.error("Create order error:", error);
        res.status(400).json({ message: "Invalid order data" });
      }
    },
  );

  app.patch(
    "/api/orders/:id",
    authenticateToken,
    requireRole("admin", "ops_manager", "rider"),
    async (req: AuthRequest, res) => {
      try {
        const { id } = req.params;

        const existingOrder = await storage.getOrder(id);
        if (!existingOrder) {
          return res.status(404).json({ message: "Order not found" });
        }

        let updates;

        if (req.user?.role === "rider") {
          const rider = await storage.getRiderByUserId(req.user.id);
          if (!rider || existingOrder.riderId !== rider.id) {
            return res.status(403).json({
              message: "You can only update orders assigned to you",
            });
          }

          const allowedKeys = ["status"];
          const providedKeys = Object.keys(req.body);
          const unauthorizedKeys = providedKeys.filter(
            (key) => !allowedKeys.includes(key),
          );

          if (unauthorizedKeys.length > 0) {
            return res.status(403).json({
              message: "Riders can only update order status",
              unauthorizedFields: unauthorizedKeys,
            });
          }

          if (
            !req.body.status ||
            typeof req.body.status !== "string" ||
            req.body.status.trim() === ""
          ) {
            return res.status(400).json({
              message:
                "Status field is required and must be a valid non-empty string",
            });
          }

          const riderUpdateSchema = updateOrderSchema.pick({ status: true });
          updates = riderUpdateSchema.parse(req.body);
        } else {
          updates = updateOrderSchema.parse(req.body);
        }

        const order = await storage.updateOrder(id, updates);
        if (!order) {
          return res.status(404).json({ message: "Order not found" });
        }

        // Notify customer if status changed
        await notifyCustomerStatusChange(existingOrder, order);

        if (req.user) {
          let action = "";
          let details = "";

          if (updates.status) {
            action = `Updated status to ${updates.status.replace("_", " ")}`;
            details = `Changed from ${existingOrder.status} to ${updates.status}`;
          } else if (updates.riderId !== undefined) {
            action = "Reassigned rider";
            const riders = await storage.getAllRiders();
            const newRider = riders.find((r) => r.id === updates.riderId);
            const oldRider = riders.find((r) => r.id === existingOrder.riderId);
            const newRiderUser = newRider
              ? await storage.getUser(newRider.userId)
              : null;
            const oldRiderUser = oldRider
              ? await storage.getUser(oldRider.userId)
              : null;

            details = `Changed from ${
              oldRiderUser ? oldRiderUser.name : "Unassigned"
            } to ${newRiderUser ? newRiderUser.name : "Unassigned"}`;
          }

          if (action) {
            await storage.createActivityLog({
              userId: req.user.id,
              userName: req.user.name,
              action,
              orderId: order.id,
              orderNumber: order.orderNumber,
              details,
            });
          }
        }

        res.json(order);
      } catch (error) {
        console.error("Update order error:", error);
        res.status(400).json({ message: "Invalid update data" });
      }
    },
  );

  // NEW: DELETE ORDER ROUTE
  app.delete(
    "/api/orders/:id",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
      try {
        const { id } = req.params;

        const existingOrder = await storage.getOrder(id);
        if (!existingOrder) {
          return res.status(404).json({ message: "Order not found" });
        }

        await storage.deleteOrder(id);

        if (req.user) {
          await storage.createActivityLog({
            userId: req.user.id,
            userName: req.user.name,
            action: "Deleted order",
            orderId: existingOrder.id,
            orderNumber: existingOrder.orderNumber,
            details: "Order deleted from dashboard",
          });
        }

        return res.status(200).json({ success: true });
      } catch (error) {
        console.error("Delete order error:", error);
        return res.status(500).json({ message: "Failed to delete order" });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // RIDER ROUTES
  // ---------------------------------------------------------------------------
  app.get(
    "/api/riders",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (_req: AuthRequest, res) => {
      try {
        const riders = await storage.getAllRiders();

        const ridersWithUsers = await Promise.all(
          riders.map(async (rider) => {
            const user = await storage.getUser(rider.userId);
            return {
              ...rider,
              user: user
                ? {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                  }
                : null,
            };
          }),
        );

        res.json(ridersWithUsers);
      } catch (error) {
        console.error("Get riders error:", error);
        res.status(500).json({ message: "Failed to fetch riders" });
      }
    },
  );

  app.patch(
    "/api/riders/:id",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
      try {
        const { id } = req.params;
        const updates = req.body;

        const rider = await storage.updateRider(id, updates);
        if (!rider) {
          return res.status(404).json({ message: "Rider not found" });
        }

        res.json(rider);
      } catch (error) {
        console.error("Update rider error:", error);
        res.status(400).json({ message: "Invalid update data" });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // RIDER PERFORMANCE ROUTE
  // ---------------------------------------------------------------------------
  app.get(
    "/api/performance/riders",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (_req: AuthRequest, res) => {
      try {
        const riders = await storage.getAllRiders();
        const users = await storage.getAllUsers();
        const allOrders = await storage.getAllOrders();

        const performance = riders.map((rider) => {
          const riderUser = users.find((u) => u.id === rider.userId);

          const riderOrders = allOrders.filter((o) => o.riderId === rider.id);
          const delivered = riderOrders.filter(
            (o) => o.status === "delivered",
          ).length;
          const cancelled = riderOrders.filter(
            (o) => o.status === "cancelled",
          ).length;
          const inTransit = riderOrders.filter(
            (o) => o.status === "in_transit",
          ).length;
          const assigned = riderOrders.filter(
            (o) => o.status === "assigned",
          ).length;

          const totalOrders = riderOrders.length;

          // Option 3 scoring: Delivered*3 + In Transit*1 - Cancelled*2
          const score = delivered * 3 + inTransit * 1 - cancelled * 2;

          return {
            riderId: rider.id,
            name: riderUser?.name || "Unknown",
            bikePlate: rider.bikePlate,
            delivered,
            inTransit,
            assigned,
            cancelled,
            totalOrders,
            score,
          };
        });

        res.json(performance);
      } catch (error) {
        console.error("Performance route error:", error);
        res.status(500).json({ message: "Failed to fetch rider performance" });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // ACTIVITY LOG ROUTES
  // ---------------------------------------------------------------------------
  app.get(
    "/api/activity",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (_req: AuthRequest, res) => {
      try {
        const activities = await storage.getAllActivityLogs();
        res.json(activities);
      } catch (error) {
        console.error("Get activity logs error:", error);
        res.status(500).json({ message: "Failed to fetch activity logs" });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // SETTINGS ROUTES
  // ---------------------------------------------------------------------------
  app.get(
    "/api/settings",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (_req: AuthRequest, res) => {
      try {
        const settings = await storage.getSettings();
        res.json(settings);
      } catch (error) {
        console.error("Get settings error:", error);
        res.status(500).json({ message: "Failed to fetch settings" });
      }
    },
  );

  app.patch(
    "/api/settings",
    authenticateToken,
    requireRole("admin"),
    async (req: AuthRequest, res) => {
      try {
        const updates = updateSettingsSchema.parse(req.body);
        const settings = await storage.updateSettings(updates);

        if (req.user) {
          await storage.createActivityLog({
            userId: req.user.id,
            userName: req.user.name,
            action: "Updated company settings",
            orderId: null,
            orderNumber: null,
            details: `Modified company configuration`,
          });
        }

        res.json(settings);
      } catch (error) {
        console.error("Update settings error:", error);
        res.status(400).json({ message: "Invalid settings data" });
      }
    },
  );

  const httpServer = createServer(app);
  return httpServer;
}
