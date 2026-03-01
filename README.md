# Fortunix Logistics – Delivery Management System

A full-stack delivery management platform for a Nigerian dispatch company. The system serves a **public marketing website** and an **internal operations dashboard** from a single Node.js/Express server.

---

## Stack Summary

| Layer | Technology |
|---|---|
| Language | TypeScript |
| Runtime | Node.js 20 |
| Backend | Express.js |
| Frontend | React 18 + Vite |
| UI Components | Shadcn UI + Tailwind CSS |
| Routing (frontend) | Wouter |
| Data fetching | TanStack Query v5 |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Storage | In-memory (MemStorage – no database required) |
| Package manager | npm |

---

## Project Structure

```
├── client/
│   └── src/
│       ├── pages/          # React dashboard pages
│       ├── components/     # Shared React components
│       ├── lib/            # Auth helpers, API client
│       └── website/        # Static marketing site (plain HTML/CSS/JS)
│           ├── index.html
│           ├── services.html
│           ├── contact.html
│           ├── track.html
│           ├── blog.html
│           └── blog/       # Individual blog post pages
├── server/
│   ├── index.ts            # Express server entry point
│   ├── routes.ts           # All API endpoints
│   ├── storage.ts          # In-memory data store + seeding
│   └── notifications.ts    # SMS/email notification stubs
├── shared/
│   └── schema.ts           # Zod schemas + TypeScript types
├── public/
│   ├── robots.txt
│   └── sitemap.xml
├── .env.example            # Environment variable template
└── package.json
```

---

## Local Setup

### Prerequisites

- **Node.js 20** (recommended). Check with `node --version`.
  Install from https://nodejs.org or use [nvm](https://github.com/nvm-sh/nvm):
  ```bash
  nvm install 20
  nvm use 20
  ```

### 1. Clone or extract the project

```bash
# If cloning from git:
git clone <repo-url>
cd fortunix-logistics

# Or extract the downloaded ZIP and open the folder in VS Code.
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Open `.env` and set your values (see `.env.example` for descriptions). The only required variable is `SESSION_SECRET`.

### 4. Run in development mode

```bash
npm run dev
```

This starts:
- **Express API** on port 5000
- **Vite dev server** (proxied through Express) on port 5000

Open **http://localhost:5000** in your browser.

| URL | What you see |
|---|---|
| http://localhost:5000/ | Public marketing website |
| http://localhost:5000/dashboard | Operations dashboard (login required) |

### 5. Build for production

```bash
npm run build
```

This runs two steps:
1. `vite build` — compiles the React SPA to `dist/public/`
2. `esbuild server/index.ts` — bundles the Express server to `dist/index.js`

### 6. Run the production build locally

```bash
npm start
```

Open **http://localhost:5000** — same URLs as development.

---

## Test Credentials

These accounts are seeded automatically in memory on every server start:

| Role | Email | Password |
|---|---|---|
| Admin | admin@fortunix.com | Admin123 |
| Operations Manager | ops@fortunix.com | Ops12345 |
| Rider | rider1@fortunix.com | Rider123 |
| Rider | rider2@fortunix.com | Rider123 |

> **Note:** Because storage is in-memory, all data (orders, activity logs, etc.) resets when the server restarts. Only the seeded accounts above persist across restarts.

---

## Environment Variables Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `5000` | Port the Express server listens on |
| `SESSION_SECRET` | Yes | fallback string | Signs JWT auth tokens – use a strong random value in production |

Generate a secure secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Deployment Guide

This is a **unified full-stack Node.js app** — the Express server serves both the API and all frontend assets. You only need to deploy one process.

### A) Deploy to Railway (recommended)

1. Push the project to a GitHub repository.
2. Create a new project on [railway.app](https://railway.app) and connect the repo.
3. Railway auto-detects Node.js. Set the build and start commands:
   - **Build command:** `npm run build`
   - **Start command:** `npm start`
4. Add environment variables in the Railway dashboard:
   - `SESSION_SECRET` — a long random string
   - `NODE_ENV` — `production`
5. Deploy. Railway provides a public URL automatically.

### B) Deploy to Render

1. Create a new **Web Service** on [render.com](https://render.com).
2. Connect your GitHub repo.
3. Set:
   - **Build command:** `npm install && npm run build`
   - **Start command:** `npm start`
   - **Environment:** Node
4. Add environment variables:
   - `SESSION_SECRET`
   - `NODE_ENV=production`
5. Deploy.

### C) Deploy to a VPS / generic Node host

```bash
# On the server:
git clone <repo-url> && cd fortunix-logistics
npm install
npm run build

# Set environment variables:
export SESSION_SECRET="your-secret-here"
export NODE_ENV="production"
export PORT="5000"   # or whatever port your host uses

npm start
```

Use a process manager like `pm2` to keep it running:
```bash
npm install -g pm2
pm2 start "npm start" --name fortunix
pm2 save
pm2 startup
```

### D) Custom domain setup

The app uses a single origin with path-based routing:

| Path | Content |
|---|---|
| `/` | Public marketing website |
| `/dashboard` | React operations dashboard |
| `/api/*` | REST API |

Point your domain's DNS `A` record to your server's IP address. No extra proxy config is needed — Express handles everything on port 5000 (or whatever `PORT` is set to).

### E) Deploying to Vercel / Netlify (not recommended)

This app has a Node.js backend and uses in-memory storage — it is **not** suitable for serverless platforms like Vercel or Netlify Functions as-is. Use Railway, Render, Fly.io, or a VPS instead.

---

## NPM Scripts

| Script | Command | Purpose |
|---|---|---|
| `npm run dev` | `NODE_ENV=development tsx server/index.ts` | Development server with hot reload |
| `npm run build` | `vite build && esbuild ...` | Production build |
| `npm start` | `NODE_ENV=production node dist/index.js` | Start production build |
| `npm run check` | `tsc` | TypeScript type checking |
| `npm run db:push` | `drizzle-kit push` | Drizzle ORM schema push (not used – app uses in-memory storage) |

---

## Notes for Local Development

- The Replit-specific Vite plugins (`@replit/vite-plugin-*`) are guarded by a `REPL_ID` environment variable check and are safely ignored when running outside Replit.
- The `runtimeErrorOverlay` plugin is a dev-only overlay and has no effect in production builds.
- No database setup is needed — all data is stored in memory and seeded on startup.
