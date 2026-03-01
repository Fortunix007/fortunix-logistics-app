import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

import cors from "cors";

import { registerRoutes } from "./routes";
import { storage } from "./storage";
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
// CORS – allow the public website to call the API
// -------------------------------------------------------------
app.use(
  cors({
    origin: [
      "https://fortunixlogistics.com",
      "https://www.fortunixlogistics.com",
    ],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// -------------------------------------------------------------
// BODY PARSING
// -------------------------------------------------------------

// Parse JSON and capture raw body
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

// -------------------------------------------------------------
// SUBDOMAIN REDIRECT MIDDLEWARE
// Redirect dashboard.* subdomain to /dashboard path
// -------------------------------------------------------------
app.use((req: Request, res: Response, next: NextFunction) => {
  const host = req.headers.host || "";
  
  // If accessing from dashboard subdomain and not already on /dashboard path
  if (host.startsWith("dashboard.")) {
    // Don't redirect API calls or asset requests
    if (!req.url.startsWith("/dashboard") && !req.url.startsWith("/api") && !req.url.startsWith("/assets")) {
      log(`[REDIRECT] ${host}${req.url} → /dashboard`);
      return res.redirect(301, "/dashboard");
    }
  }
  next();
});

// -------------------------------------------------------------
// REQUEST LOGGING
// -------------------------------------------------------------
app.use((req: Request, _res: Response, next: NextFunction) => {
  log(`[HTTP] ${req.method} ${req.url}`);
  next();
});

// Focused log for public booking API
app.use(
  "/api/public/bookings",
  (req: Request, _res: Response, next: NextFunction) => {
    log(`[BOOKING API] ${req.method} ${req.url}`);
    next();
  },
);

// -------------------------------------------------------------
// MAIN BOOTSTRAP – API + Website + Dashboard
// -------------------------------------------------------------

(async () => {
  // Wait for in-memory storage to finish seeding (bcrypt hashing) before accepting requests
  await storage.waitForReady();
  log("✅ Storage seeded and ready");

  // Register all API routes (auth, orders, riders, performance, activity, settings)
  const server = await registerRoutes(app);

  // -------------------------------------------------------------
  // PUBLIC FOLDER (robots.txt, sitemap.xml, etc.)
  // Serve at root for SEO files - must come before other static handlers
  // -------------------------------------------------------------
  const publicPath = path.join(__dirname, "../public");
  
  // Explicit routes for SEO files to ensure they always work
  app.get("/robots.txt", (_req, res) => {
    log(`[SEO] Serving robots.txt`);
    res.sendFile(path.join(publicPath, "robots.txt"));
  });
  
  app.get("/sitemap.xml", (_req, res) => {
    log(`[SEO] Serving sitemap.xml`);
    res.sendFile(path.join(publicPath, "sitemap.xml"));
  });
  
  // Also serve public folder as static for any other files
  app.use(express.static(publicPath));

  // -------------------------------------------------------------
  // STATIC WEBSITE (Public Marketing Site)
  // Serve at root for fortunixlogistics.com and www.fortunixlogistics.com
  // -------------------------------------------------------------
  const websitePath = path.join(__dirname, "../client/src/website");
  
  // Serve static assets (CSS, JS, images) from website folder at root
  // This handles /styles.css, /script.js, /images/*, etc.
  app.use((req, res, next) => {
    // Only handle non-dashboard, non-API, non-assets requests
    // Exclude /assets so dashboard production assets can be served
    if (!req.url.startsWith("/dashboard") && !req.url.startsWith("/api") && !req.url.startsWith("/@") && !req.url.startsWith("/assets")) {
      return express.static(websitePath)(req, res, next);
    }
    next();
  });
  
  // Serve index.html for root path explicitly
  app.get("/", (_req, res) => {
    log(`[WEBSITE] Serving marketing site index.html`);
    res.sendFile(path.join(websitePath, "index.html"));
  });

  // -------------------------------------------------------------
  // DASHBOARD (React/Vite SPA)
  // Mount under /dashboard for dashboard.fortunixlogistics.com
  // -------------------------------------------------------------
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    // In production, serve the built React SPA for dashboard routes only
    const distPath = path.join(__dirname, "public");
    
    if (!fs.existsSync(distPath)) {
      log(`⚠️  Warning: Build directory not found at ${distPath}`);
      log(`⚠️  Run 'npm run build' to create production build`);
    } else {
      // Serve static assets (JS, CSS, images) from build directory
      // Assets need to be accessible at /assets/* for the built HTML
      app.use("/assets", express.static(path.join(distPath, "assets")));
      app.use("/dashboard", express.static(distPath));
      
      // Serve React app for all dashboard routes
      app.get("/dashboard*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
      
      // Also serve React app for other dashboard-related routes
      app.get(["/login", "/orders", "/activity", "/settings", "/rider-dashboard", "/performance", "/rider-performance"], (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
      
      log(`📱 Dashboard React app served from ${distPath}`);
    }
  }

  // -------------------------------------------------------------
  // GLOBAL ERROR HANDLER (Must be last)
  // -------------------------------------------------------------
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    log(`[ERROR] ${status} - ${err.message || "Internal Server Error"}`);
    res
      .status(status)
      .json({ message: err.message || "Internal Server Error" });
  });

  const port = parseInt(process.env.PORT || "5000", 10);

  server.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`🚀 Server running on port ${port}`);
      log(`🌐 Marketing website at root (/)`);
      log(`🔐 Dashboard SPA at /dashboard`);
      log(`📦 Booking API at /api/public/bookings`);
    },
  );
})();
