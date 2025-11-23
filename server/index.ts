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
// PUBLIC WEBSITE AT ROOT DOMAIN
// -------------------------------------------------------------------
// Files live in: client/src/website
// Behaviour:
// - fortunixlogistics.com and www.fortunixlogistics.com -> PUBLIC WEBSITE
// - dashboard.fortunixlogistics.com -> SKIP website, let React/Vite handle
// -------------------------------------------------------------------

const publicWebsitePath = path.join(__dirname, "../client/src/website");
const publicStatic = express.static(publicWebsitePath);

// Host-aware static website middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const host = (req.headers.host || "").toLowerCase();

  // If the request is for the dashboard subdomain, do NOT serve the public site
  if (host.startsWith("dashboard.")) {
    return next();
  }

  // For fortunixlogistics.com, www.fortunixlogistics.com, etc.,
  // try to serve the public site (index.html, assets, etc.)
  return publicStatic(req, res, next);
});

log(
  "🌐 Public website served at root for fortunixlogistics.com and www.fortunixlogistics.com",
);

// -------------------------------------------------------------------
// API ROUTES + DASHBOARD (React/Vite client)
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
  // -------------------------------------------------------------------
  // For any requests that are NOT:
  // - static public website files
  // - API routes
  // this will serve the React app (used for dashboard).
  //
  // On dashboard.fortunixlogistics.com, '/' will hit this React app
  // because the public-site middleware above is skipped for that host.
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
      log(`🌐 Public website available at root (/)`);
      log(
        `🔐 Dashboard served by React/Vite (e.g. /dashboard or dashboard subdomain)`,
      );
      log(`📦 Booking API expected at /api/public/bookings`);
    },
  );
})();
