import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { notificationService } from "./notifications";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import {
  loginSchema,
  insertOrderSchema,
  publicBookingSchema,
  updateOrderSchema,
  updateSettingsSchema,
  priceEstimateRequestSchema,
  deliveryProofSubmitSchema,
  riderLocationUpdateSchema,
  type User,
  type UserPublic,
  type InsertOrder,
  type DeliveryStatus,
  VALID_STATUS_TRANSITIONS,
  STATUS_DISPLAY_NAMES,
} from "@shared/schema";

const JWT_SECRET =
  process.env.SESSION_SECRET || "fortunix-logistics-secret-key-2024";

// JWT Middleware
interface AuthRequest extends Request {
  user?: User;
}

async function authenticateToken(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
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
    res: Response,
    next: NextFunction,
  ) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }
    next();
  };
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
  // PUBLIC ROUTES (NO AUTH REQUIRED)
  // ---------------------------------------------------------------------------
  
  // Price estimation endpoint
  app.post("/api/public/estimates", async (req, res) => {
    try {
      const request = priceEstimateRequestSchema.parse(req.body);
      const priceBreakdown = await storage.calculatePrice(request);
      
      res.json({
        success: true,
        priceBreakdown,
        currency: "₦",
        formattedTotal: `₦${priceBreakdown.total.toLocaleString()}`,
      });
    } catch (error: any) {
      console.error("Price estimate error:", error);
      res.status(400).json({
        success: false,
        message: "Failed to calculate price",
        details: error?.message ?? "Validation failed",
      });
    }
  });

  // Public booking endpoint (website form)
  app.post("/api/public/bookings", async (req, res) => {
    try {
      const bookingData = publicBookingSchema.parse(req.body);

      // Calculate price for the booking
      const priceBreakdown = await storage.calculatePrice({
        pickupAddress: bookingData.pickupAddress,
        dropoffAddress: bookingData.dropoffAddress,
        packageSize: bookingData.packageSize,
        serviceType: bookingData.serviceType,
      });

      // Create full order data
      const orderData: InsertOrder = {
        pickupContact: bookingData.pickupContact,
        pickupAddress: bookingData.pickupAddress,
        dropoffContact: bookingData.dropoffContact,
        dropoffAddress: bookingData.dropoffAddress,
        packageDescription: bookingData.packageDescription,
        packageSize: bookingData.packageSize,
        packageWeightKg: bookingData.packageWeightKg ?? null,
        serviceType: bookingData.serviceType,
        preferredPickupTime: bookingData.preferredPickupTime ?? null,
        deliveryNotes: bookingData.deliveryNotes ?? null,
        priceBreakdown,
        deliveryFee: priceBreakdown.total,
        paymentMethod: bookingData.paymentMethod,
        status: "pending_assignment",
        riderId: null,
        customerEmail: bookingData.customerEmail ?? null,
      };

      const order = await storage.createOrder(orderData);

      // Try auto-assignment
      const assignedOrder = await storage.autoAssignOrder(order.id);

      // Send booking confirmation notification
      await notificationService.notifyBookingConfirmed(assignedOrder || order);

      // Log activity
      const opsUser = await storage.getUserByEmail("ops@fortunix.com");
      if (opsUser) {
        await storage.createActivityLog({
          userId: opsUser.id,
          userName: opsUser.name,
          action: "New booking from website",
          orderId: order.id,
          orderNumber: order.orderNumber,
          details: `Website booking from ${order.pickupContact.name}`,
        });
      }

      return res.status(201).json({
        success: true,
        orderId: order.id,
        orderNumber: order.orderNumber,
        trackingCode: order.trackingCode,
        trackingUrl: `/track/${order.trackingCode}`,
        status: assignedOrder?.status || order.status,
        priceBreakdown,
        message: assignedOrder?.status === "driver_assigned" 
          ? "Booking confirmed! A driver has been assigned."
          : "Booking received! We're finding you a driver.",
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

  // Public tracking endpoint
  app.get("/api/public/track/:trackingCode", async (req, res) => {
    try {
      const { trackingCode } = req.params;
      const trackingInfo = await storage.getTrackingInfo(trackingCode);

      if (!trackingInfo) {
        return res.status(404).json({
          success: false,
          message: "Tracking code not found",
        });
      }

      res.json({
        success: true,
        tracking: trackingInfo,
      });
    } catch (error) {
      console.error("Tracking error:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fetch tracking info",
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

  // Get orders by status (for assignment queue)
  app.get(
    "/api/orders/pending",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (_req: AuthRequest, res) => {
      try {
        const pendingOrders = await storage.getOrdersByStatus("pending_assignment");
        const onHoldOrders = await storage.getOrdersByStatus("on_hold");
        res.json([...pendingOrders, ...onHoldOrders]);
      } catch (error) {
        console.error("Get pending orders error:", error);
        res.status(500).json({ message: "Failed to fetch pending orders" });
      }
    },
  );

  app.post(
    "/api/orders",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body;
        
        // Calculate price if not provided
        let priceBreakdown = body.priceBreakdown;
        let deliveryFee = body.deliveryFee;
        
        if (!priceBreakdown || !deliveryFee) {
          priceBreakdown = await storage.calculatePrice({
            pickupAddress: body.pickupAddress,
            dropoffAddress: body.dropoffAddress,
            packageSize: body.packageSize || "small",
            serviceType: body.serviceType || "standard",
          });
          deliveryFee = priceBreakdown.total;
        }
        
        // Build full order data with computed fields
        const orderData: InsertOrder = {
          pickupContact: body.pickupContact,
          pickupAddress: body.pickupAddress,
          dropoffContact: body.dropoffContact,
          dropoffAddress: body.dropoffAddress,
          packageDescription: body.packageDescription,
          packageSize: body.packageSize || "small",
          packageWeightKg: body.packageWeightKg ?? null,
          serviceType: body.serviceType || "standard",
          preferredPickupTime: body.preferredPickupTime ?? null,
          deliveryNotes: body.deliveryNotes ?? null,
          priceBreakdown,
          deliveryFee,
          paymentMethod: body.paymentMethod || "cash",
          status: body.riderId ? "driver_assigned" : "pending_assignment",
          riderId: body.riderId ?? null,
          customerEmail: body.customerEmail ?? null,
        };
        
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

  // Auto-assign order endpoint
  app.post(
    "/api/orders/:id/auto-assign",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (req: AuthRequest, res) => {
      try {
        const { id } = req.params;
        const existingOrder = await storage.getOrder(id);
        
        if (!existingOrder) {
          return res.status(404).json({ message: "Order not found" });
        }

        const order = await storage.autoAssignOrder(id);
        
        if (!order) {
          return res.status(404).json({ message: "Order not found" });
        }

        if (order.status === "driver_assigned" && order.riderId) {
          // Notify about driver assignment
          await notificationService.notifyStatusChange(order, existingOrder.status);
          
          if (req.user) {
            const rider = await storage.getRider(order.riderId);
            const riderUser = rider ? await storage.getUser(rider.userId) : null;
            
            await storage.createActivityLog({
              userId: req.user.id,
              userName: req.user.name,
              action: "Auto-assigned rider",
              orderId: order.id,
              orderNumber: order.orderNumber,
              details: `Assigned to ${riderUser?.name || "rider"}`,
            });
          }
        }

        res.json(order);
      } catch (error) {
        console.error("Auto-assign error:", error);
        res.status(500).json({ message: "Failed to auto-assign order" });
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

          // Validate status transition
          const newStatus = req.body.status as DeliveryStatus;
          const validTransitions = VALID_STATUS_TRANSITIONS[existingOrder.status];
          if (!validTransitions.includes(newStatus)) {
            return res.status(400).json({
              message: `Invalid status transition from ${existingOrder.status} to ${newStatus}`,
              validTransitions,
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
        if (updates.status) {
          await notificationService.notifyStatusChange(order, existingOrder.status);
        }

        if (req.user) {
          let action = "";
          let details = "";

          const fullUpdates = updates as { status?: DeliveryStatus; riderId?: string | null };

          if (fullUpdates.status) {
            action = `Updated status to ${STATUS_DISPLAY_NAMES[fullUpdates.status] || fullUpdates.status}`;
            details = `Changed from ${existingOrder.status} to ${fullUpdates.status}`;
          } else if (fullUpdates.riderId !== undefined) {
            action = "Reassigned rider";
            const riders = await storage.getAllRiders();
            const newRider = riders.find((r) => r.id === fullUpdates.riderId);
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

  // Delivery proof submission
  app.post(
    "/api/orders/:id/proof",
    authenticateToken,
    requireRole("rider"),
    async (req: AuthRequest, res) => {
      try {
        const { id } = req.params;

        const order = await storage.getOrder(id);
        if (!order) {
          return res.status(404).json({ message: "Order not found" });
        }

        if (req.user?.role === "rider") {
          const rider = await storage.getRiderByUserId(req.user.id);
          if (!rider || order.riderId !== rider.id) {
            return res.status(403).json({
              message: "You can only submit proof for orders assigned to you",
            });
          }
        }

        const proofData = deliveryProofSubmitSchema.parse(req.body);

        const proof = {
          recipientName: proofData.recipientName,
          photoUrl: proofData.photoUrl ?? null,
          signatureData: proofData.signatureData ?? null,
          capturedAt: new Date().toISOString(),
          notes: proofData.notes ?? null,
        };

        const updatedOrder = await storage.submitDeliveryProof(id, proof);

        if (updatedOrder && req.user) {
          await storage.createActivityLog({
            userId: req.user.id,
            userName: req.user.name,
            action: "Submitted delivery proof",
            orderId: updatedOrder.id,
            orderNumber: updatedOrder.orderNumber,
            details: `Delivered to ${proof.recipientName}`,
          });
        }

        res.json(updatedOrder);
      } catch (error) {
        console.error("Delivery proof error:", error);
        res.status(400).json({ message: "Invalid proof data" });
      }
    },
  );

  // DELETE ORDER ROUTE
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

  // Get available riders
  app.get(
    "/api/riders/available",
    authenticateToken,
    requireRole("admin", "ops_manager"),
    async (_req: AuthRequest, res) => {
      try {
        const riders = await storage.getAvailableRiders();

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
        console.error("Get available riders error:", error);
        res.status(500).json({ message: "Failed to fetch available riders" });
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

  // Rider location update
  app.post(
    "/api/riders/me/location",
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

        const locationData = riderLocationUpdateSchema.parse(req.body);

        const location = {
          lat: locationData.lat,
          lng: locationData.lng,
          recordedAt: new Date().toISOString(),
        };

        const updatedRider = await storage.updateRiderLocation(rider.id, location);

        res.json({
          success: true,
          location: updatedRider?.lastLocation,
        });
      } catch (error) {
        console.error("Location update error:", error);
        res.status(400).json({ message: "Invalid location data" });
      }
    },
  );

  // Rider status update
  app.post(
    "/api/riders/me/status",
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

        const { status } = req.body;
        if (!["online", "offline", "on_delivery"].includes(status)) {
          return res.status(400).json({ message: "Invalid status" });
        }

        const updatedRider = await storage.updateRider(rider.id, { status });

        res.json({
          success: true,
          status: updatedRider?.status,
        });
      } catch (error) {
        console.error("Status update error:", error);
        res.status(400).json({ message: "Invalid status data" });
      }
    },
  );

  // Rider delivery history
  app.get(
    "/api/riders/me/history",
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

        // Get all orders for this rider (not just today)
        const allOrders = await storage.getAllOrders();
        const riderOrders = allOrders.filter(order => order.riderId === rider.id);

        res.json(riderOrders);
      } catch (error) {
        console.error("Rider history error:", error);
        res.status(500).json({ message: "Failed to fetch delivery history" });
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
            (o) => o.status === "in_transit" || o.status === "near_destination",
          ).length;
          const assigned = riderOrders.filter(
            (o) => o.status === "driver_assigned" || o.status === "en_route_pickup" || o.status === "collected",
          ).length;

          const totalOrders = riderOrders.length;

          // Scoring: Delivered*3 + In Transit*1 - Cancelled*2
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
