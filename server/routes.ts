import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import {
  loginSchema,
  insertOrderSchema,
  updateOrderSchema,
  updateSettingsSchema,
  type User,
  type UserPublic,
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

// Small helper to make CSV safe
function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const str = String(value);
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Authentication Routes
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

  // Dashboard Routes
  app.get(
    "/api/dashboard/stats",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
      try {
        const stats = await storage.getDashboardStats();
        res.json(stats);
      } catch (error) {
        console.error("Dashboard stats error:", error);
        res.status(500).json({ message: "Failed to fetch dashboard stats" });
      }
    },
  );

  // Order Routes
  app.get(
    "/api/orders",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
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
            return res
              .status(403)
              .json({ message: "You can only update orders assigned to you" });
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
            details = `Changed from ${
              oldRider
                ? (await storage.getUser(oldRider.userId))?.name
                : "Unassigned"
            } to ${
              newRider
                ? (await storage.getUser(newRider.userId))?.name
                : "Unassigned"
            }`;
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

  // 🔥 NEW: Export orders as CSV
  app.get(
    "/api/orders/export",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
      try {
        const orders = await storage.getAllOrders();
        const riders = await storage.getAllRiders();
        const users = await storage.getAllUsers();

        const riderMap = new Map<string, string>(); // riderId -> riderName
        for (const rider of riders) {
          const u = users.find((usr) => usr.id === rider.userId);
          riderMap.set(rider.id, u?.name || "Unassigned");
        }

        const header = [
          "Order Number",
          "Date/Time",
          "Customer Name",
          "Customer Phone",
          "Pickup Address",
          "Drop-off Address",
          "Package Description",
          "Delivery Fee (NGN)",
          "Payment Method",
          "Status",
          "Rider Name",
        ];

        const rows = orders.map((order) => {
          const riderName = order.riderId
            ? riderMap.get(order.riderId) || "Unassigned"
            : "Unassigned";

          return [
            csvEscape(order.orderNumber),
            csvEscape(new Date(order.createdAt).toISOString()),
            csvEscape(order.customerName),
            csvEscape(order.customerPhone),
            csvEscape(order.pickupAddress),
            csvEscape(order.dropoffAddress),
            csvEscape(order.packageDescription),
            csvEscape(order.deliveryFee),
            csvEscape(order.paymentMethod),
            csvEscape(order.status),
            csvEscape(riderName),
          ].join(",");
        });

        const csv = [header.map(csvEscape).join(","), ...rows].join("\n");

        // Return CSV wrapped in JSON so we can use apiRequest() on the client
        res.json({ csv });
      } catch (error) {
        console.error("Export orders CSV error:", error);
        res.status(500).json({ message: "Failed to export orders" });
      }
    },
  );

  // Rider Routes
  app.get(
    "/api/riders",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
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

  // Activity Log Routes
  app.get(
    "/api/activity",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
      try {
        const activities = await storage.getAllActivityLogs();
        res.json(activities);
      } catch (error) {
        console.error("Get activity logs error:", error);
        res.status(500).json({ message: "Failed to fetch activity logs" });
      }
    },
  );

  // Settings Routes
  app.get(
    "/api/settings",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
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
