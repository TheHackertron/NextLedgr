# NextLedgr — Personal Finance Dashboard

A full-featured personal finance web app built on the MERN stack with a containerized microservices architecture. Track income/expenses, manage budgets, set savings goals, and get meaningful analytics.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 · Vite 5 · TypeScript · Redux Toolkit · TanStack Query · Recharts · Framer Motion |
| Backend | Node.js 20 · Express · Mongoose · BullMQ |
| Database | MongoDB 7 · Redis 7 |
| Auth | Custom JWT + TOTP MFA (Google Authenticator compatible) |
| DevOps | Docker Compose · Prometheus Metrics |
| Security | Helmet · CSP · HSTS · Rate Limiting (Redis) · Argon2 hashing |

## Architecture

```
                    ┌────────────────┐
                    │   React SPA    │ :5173
                    │   (Vite Dev)   │
                    └───────┬────────┘
                            │
                    ┌───────▼────────┐
                    │  API Gateway   │ :3000
                    │  Rate Limit    │
                    │  Auth Forward  │
                    └───────┬────────┘
                            │
         ┌──────────────────┼──────────────────┐
         │                  │                  │
    ┌────▼───┐  ┌──────────▼──────┐  ┌───────▼──────┐
    │  User  │  │  Transaction    │  │   Account    │
    │ :3001  │  │     :3003       │  │    :3002     │
    └────────┘  └─────────────────┘  └──────────────┘
         │
    ┌────▼───┐  ┌─────────┐  ┌──────────┐  ┌──────────┐
    │ Budget │  │  Goal   │  │Analytics │  │   Sync   │
    │ :3004  │  │  :3005  │  │  :3006   │  │  :3007   │
    └────────┘  └─────────┘  └──────────┘  └──────────┘
                                                │
                                          ┌─────▼──────┐
                                          │Notification│
                                          │   :3008    │
                                          └────────────┘
```

---

## 🚀 Local Development Setup

### Prerequisites

- **Node.js ≥ 20** — `node --version`
- **Docker & Docker Compose** — `docker --version`
- **Git** — `git --version`

### 1. Install Dependencies

```bash
cd /home/amg/Projects/Antigravity/NextLedgr
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your values. For **local dev with Docker MongoDB**, use:

```env
MONGODB_URI=mongodb://localhost:27017
REDIS_URL=redis://localhost:6379
JWT_SECRET=dev-secret-change-me-in-production-64chars
JWT_REFRESH_SECRET=dev-refresh-secret-change-me-64chars
ENCRYPTION_KEY=0123456789abcdef0123456789abcdef
CORS_ORIGIN=http://localhost:5173
```

### 3. Run with Docker Compose (Recommended)

This starts MongoDB, Redis, Redpanda (Kafka), and all 9 backend services:

```bash
# Start infrastructure + services
docker-compose up --build

# Or run in background
docker-compose up --build -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f gateway
```

### 4. Start the Frontend (Separate Terminal)

```bash
npm run dev:web
# → Opens at http://localhost:5173
```

### 5. Run Without Docker (Backend Only)

If you prefer running services individually (you'll need MongoDB and Redis running locally):

```bash
# Start MongoDB + Redis (via Docker or installed locally)
docker-compose up -d mongodb redis

# Run individual services
cd services/user && npm run dev
cd services/gateway && npm run dev
cd services/transaction && npm run dev
# ... etc

# Run frontend
cd web && npm run dev
```

### 6. Verify

```bash
# Health check
curl http://localhost:3000/health

# Register a test user
curl -X POST http://localhost:3000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@nextledgr.com","password":"SecureP@ss123","name":"Test User"}'

# Login
curl -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@nextledgr.com","password":"SecureP@ss123"}'
```

---

## 📦 GitHub Repository Setup

### 1. Initialize Git

```bash
cd /home/amg/Projects/Antigravity/NextLedgr
git init
git add .
git commit -m "feat: initial NextLedgr personal finance dashboard

- 9 microservices (gateway, user, transaction, account, budget, goal, analytics, sync, notification)
- React frontend with dark glassmorphism design
- JWT auth + TOTP MFA
- Prometheus observability
- Docker Compose orchestration"
```

### 2. Create GitHub Repo

```bash
# Option A: Using GitHub CLI (recommended)
gh repo create NextLedgr --public --source=. --remote=origin --push

# Option B: Manual
# 1. Go to https://github.com/new
# 2. Create a new repo named "NextLedgr" (public, no README)
# 3. Then:
git remote add origin https://github.com/YOUR_USERNAME/NextLedgr.git
git branch -M main
git push -u origin main
```

---

## ☁️ Cloudflare Deployment

Since NextLedgr has a **microservices backend + React frontend**, your Cloudflare deployment strategy will differ for each:

### Frontend → Cloudflare Pages (Free Tier)

Cloudflare Pages is perfect for hosting the React SPA:

#### 1. Connect GitHub to Cloudflare Pages

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create**
2. Select **Pages** → **Connect to Git**
3. Authorize and select your `NextLedgr` GitHub repo
4. Configure build settings:

| Setting | Value |
|---|---|
| **Framework preset** | None |
| **Build command** | `cd web && npm install && npm run build` |
| **Build output directory** | `web/dist` |
| **Root directory** | `/` |
| **Node version** | `20` |

5. Add environment variables:
   - `VITE_API_URL` = `https://api.your-domain.com` (your backend URL)

6. Click **Save and Deploy**

#### 2. Custom Domain (Optional)

1. In Cloudflare Pages → Your project → **Custom domains**
2. Add `nextledgr.your-domain.com`
3. Cloudflare auto-provisions SSL

### Backend → Deploy Options

Cloudflare doesn't natively host Node.js servers. For the backend microservices, you have several options:

#### Option A: Railway / Render / Fly.io (Easiest)

These platforms support Docker and are ideal for microservices:

```bash
# Example: Railway
# 1. Install Railway CLI
npm install -g @railway/cli

# 2. Login
railway login

# 3. Deploy each service
cd services/gateway && railway up
cd services/user && railway up
# ... etc
```

#### Option B: Cloudflare Workers (Advanced Refactor)

To go **fully Cloudflare**, you'd need to refactor each service to use Cloudflare Workers + D1 (SQLite) or Hyperdrive (proxy to external DB). This is a significant rewrite:

```toml
# wrangler.toml (per service)
name = "nextledgr-gateway"
main = "src/worker.ts"
compatibility_date = "2024-01-01"

[vars]
ENVIRONMENT = "production"

[[d1_databases]]
binding = "DB"
database_name = "nextledgr"
database_id = "xxx"
```

> **⚠️ Not recommended** unless you want to refactor the entire backend. Workers have a different runtime (no `express`, no `mongoose`).

#### Option C: VPS + Docker (Most Flexible)

Deploy the entire Docker Compose stack to a VPS and point Cloudflare DNS to it:

1. **Get a VPS** (Hetzner, DigitalOcean, Linode — \~$6/mo)
2. **Install Docker** on the VPS
3. **Clone and deploy**:
   ```bash
   ssh user@your-vps
   git clone https://github.com/YOUR_USERNAME/NextLedgr.git
   cd NextLedgr
   cp .env.example .env
   # Edit .env with production values
   docker-compose up -d
   ```
4. **Point Cloudflare DNS** to your VPS IP:
   - `A` record: `api.your-domain.com` → VPS IP (Proxied ✅)
   - This gives you Cloudflare's CDN, DDoS protection, and SSL for free

5. **Update frontend** `VITE_API_URL`:
   ```
   VITE_API_URL=https://api.your-domain.com
   ```

### Recommended Setup

| Component | Platform | Cost |
|---|---|---|
| Frontend (React) | **Cloudflare Pages** | Free |
| Backend (9 services) | **Hetzner VPS + Docker** | ~$6/mo |
| MongoDB | **MongoDB Atlas Free Tier** | Free (512MB) |
| Redis | **Upstash Redis** | Free (10K cmds/day) |
| DNS + CDN + SSL | **Cloudflare** (proxy mode) | Free |

Total: **~$6/month** for a fully hosted production app with CDN and DDoS protection.

---

## 📂 Project Structure

```
NextLedgr/
├── docker-compose.yml         # Full-stack orchestration
├── .env.example               # Environment template
├── packages/
│   ├── shared-types/          # TypeScript interfaces
│   └── shared-utils/          # Logger, crypto, validation, metrics
├── services/
│   ├── gateway/               # API Gateway + rate limiting
│   ├── user/                  # Auth, MFA, onboarding
│   ├── account/               # Bank accounts + Plaid stubs
│   ├── transaction/           # CRUD, search, CSV/PDF export
│   ├── budget/                # Category budgets + alerts
│   ├── goal/                  # Savings goals + contributions
│   ├── analytics/             # Aggregation + smart insights
│   ├── sync/                  # BullMQ background workers
│   └── notification/          # Email/SMS stubs (Handlebars)
└── web/                       # React + Vite frontend
```

---

## 🛠 Useful Commands

```bash
# Install all dependencies
npm install

# Run frontend dev server
npm run dev:web

# Run everything via Docker
docker-compose up --build

# TypeScript check all services
for svc in services/*/; do (cd "$svc" && npx tsc --noEmit --skipLibCheck); done

# Check frontend types
cd web && npx tsc --noEmit

# Clean all node_modules
npm run clean
```

---

## License

MIT
