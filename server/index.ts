import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";

import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";

const app = express();

// Enable ESModule dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

// -------------------------------------------------------------
// BODY PARSING
// -------------------------------------------------------------

// Parse JSON and capture raw body for webhook compatibility
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

// Parse URL-encoded data
app.use(express.urlencoded({ extended: false }));

// -------------------------------------------------------------
// REQUEST LOGGING (helps debug bookings not showing on dashboard)
// -------------------------------------------------------------
app.use((req: Request, _res: Response, next: NextFunction) => {
  log(`[HTTP] ${req.method} ${req.url}`);
  next();
});

// Extra focused log for booking API hits
app.use(
  "/api/public/bookings",
  (req: Request, _res: Response, next: NextFunction) => {
    log(`[BOOKING API] ${req.method} ${req.url}`);
    next();
  },
);

// -------------------------------------------------------------------
// PUBLIC BOOKING WEBSITE
// -------------------------------------------------------------------
// Your booking website lives in: client/src/website
// This mounts it at /website, and we'll also point the ROOT domain to it.
// -------------------------------------------------------------------

const publicWebsitePath = path.join(__dirname, "../client/src/website");

// Serve static assets for the public website
app.use("/website", express.static(publicWebsitePath));

log("Static booking website mapped at /website");

// Root domain handler:
// - fortunixlogistics.com and www.fortunixlogistics.com -> /website
// - dashboard.fortunixlogistics.com -> let React/Vite handle it (login)
app.get("/", (req: Request, res: Response, next: NextFunction) => {
  const host = (req.headers.host || "").toLowerCase();

  // If this is the dashboard subdomain, don't redirect — let Vite/React serve the login.
  if (host.startsWith("dashboard.")) {
    return next();
  }

  // All other hosts (fortunixlogistics.com, www.fortunixlogistics.com) go to the public website
  return res.redirect(302, "/website");
});

// -------------------------------------------------------------------
// API ROUTES
// -------------------------------------------------------------------

(async () => {
  const server = await registerRoutes(app);

  // Global error handler
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    log(`[ERROR] ${status} - ${err.message || "Internal Server Error"}`);
    res
      .status(status)
      .json({ message: err.message || "Internal Server Error" });
  });

  // -------------------------------------------------------------------
  // React/Vite client (Dashboard)
  // Only loaded AFTER static /website so they don't conflict.
  // For the main host it will still serve at "/", but the root path
  // is now intercepted above and redirected to /website, unless the
  // hostname starts with "dashboard."
  // -------------------------------------------------------------------
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // -------------------------------------------------------------------
  // SERVER LISTEN (Replit requirement: use PORT env var)
  // -------------------------------------------------------------------
  const port = parseInt(process.env.PORT || "5000", 10);

  server.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`🚀 Server running on port ${port}`);
      log(`🌐 Public website available at /website`);
      log(`📦 Booking API expected at /api/public/bookings`);
    },
  );
})();
