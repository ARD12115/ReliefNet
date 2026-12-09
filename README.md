# ReliefNet - Aid Precisely Delivered

A real-time relief coordination platform that matches supply surplus at one relief camp with unmet demand at another, and recommends optimal delivery routes to move aid efficiently during disaster response.

## Tech Stack

### Frontend
- React 18 + Vite
- Tailwind CSS
- Leaflet.js / React-Leaflet for maps
- Zustand for state management
- Axios for API calls

### Backend
- Node.js + Express.js
- PostgreSQL + Sequelize (Neon managed PostgreSQL)
- JWT authentication (access + refresh tokens)
- OSRM (Open Source Routing Machine) for routing

### DevOps / Hosting
- Vercel (frontend static build + backend serverless API)
- Neon PostgreSQL (managed, pooled + direct connections)
- GitHub Actions CI

## Quick Start

### Hosted (Production)
Frontend: https://reliefnet-orpin.vercel.app
Backend API: https://reliefnet-orpin.vercel.app/api

### Local Development

1. Install dependencies:
\`\`\`bash
cd server && npm install
cd ../client && npm install
\`\`\`

2. Configure environment:
\`\`\`bash
cp server/.env.example server/.env
# Edit server/.env with your Neon DATABASE_URL and JWT secrets
\`\`\`

3. Start PostgreSQL and Valkey (using Docker):
\`\`\`bash
docker-compose up -d postgres valkey osrm
\`\`\`

4. Start development servers:
\`\`\`bash
# Terminal 1 - Backend
cd server && npm run dev

# Terminal 2 - Frontend
cd client && npm run dev
\`\`\`

5. Access the application:
- Frontend: http://localhost:5173
- Backend API: http://localhost:4000
- OSRM Routing: http://localhost:5000

## Seed Mock Data

The repo includes a seed script that populates Neon with camps, users, inventory items, requests, and transfers spread over the last 6 months (for analytics trend charts):

\`\`\`bash
cd server
npm run seed:mock
\`\`\`

**Test credentials:**

| Role | Email | Password |
|------|-------|----------|
| Admin | \`admin@reliefnet.org\` | \`AdminPass123!\` |
| Coordinator | \`rajesh@reliefnet.org\` | \`CoordPass123!\` |
| Coordinator | \`priya@reliefnet.org\` | \`CoordPass123!\` |
| Dispatcher | \`vikram@reliefnet.org\` | \`DispatchPass123!\` |
| Dispatcher | \`lakshmi@reliefnet.org\` | \`DispatchPass123!\` |

## Project Structure

\`\`\`
ReliefNet/
├── client/                 # React frontend (Vite)
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Page components
│   │   ├── store/         # Zustand stores
│   │   ├── services/      # API service (axios)
│   │   └── hooks/         # Custom hooks
│   └── package.json
├── server/                 # Node/Express backend
│   ├── src/
│   │   ├── config/        # Database config (Neon)
│   │   ├── controllers/   # Route controllers
│   │   ├── middleware/    # Auth, error handling
│   │   ├── models/        # Sequelize models
│   │   ├── routes/        # API routes
│   │   ├── services/      # Business logic
│   │   └── utils/         # Utilities
│   ├── scripts/           # Seed scripts
│   │   └── seed-mock-data.js
│   └── package.json
├── api/                    # Vercel serverless entry (api/server.js)
├── docker-compose.yml
├── vercel.json
└── README.md
\`\`\`

## System Architecture

\`\`\`text
┌─────────────────────────────────────────────────────────────────────────┐
│                      React Frontend (Vite + Vercel)                     │
│  React 18 + Tailwind + Zustand + Leaflet Maps + Axios API client        │
└──────────────┬──────────────────────────────────────────────────────────┘
               │ HTTPS (Vercel Edge)
               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Express.js Backend (Vercel Serverless)               │
│  • Auth (JWT access + refresh tokens)                                   │
│  • Camps, Inventory, Requests, Transfers CRUD                           │
│  • Matching Engine (cron + manual trigger)                              │
│  • Rate Limiting, Validation, CORS                                      │
│  • Analytics (overview, trends, distribution, performance)              │
└──────────────┬──────────────────────────────────────────────────────────┘
               │ Sequelize ORM + SSL (Neon)
               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Neon PostgreSQL (Managed)                            │
│  • Tables: users, camps, inventory_items, requests, transfers           │
│  • Pooled connection (app runtime) + Direct connection (migrations)     │
└──────────────┬──────────────────────────────────────────────────────────┘
               │ HTTP
               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     OSRM Routing Service (Docker)                       │
│  • Driving routes with geometry (India map extract)                     │
│  • Fallback: Haversine distance calculation                             │
└─────────────────────────────────────────────────────────────────────────┘
\`\`\`

### Data Flow

1. **Coordinator** logs in → JWT access token issued (via backend JWT auth)
2. **Coordinator** creates inventory/request → REST API → Neon PostgreSQL
3. **Frontend** re-fetches data via Zustand store refresh buttons (no auto-realtime)
4. **Matching Engine** (cron every 5 min or manual trigger) finds surplus↔shortage matches → creates transfers
5. **Dispatcher** assigns driver → marks transfer \`in_transit\` → deducts source inventory
6. **Transfer delivered** → adds destination inventory, fulfills request
7. **Admin** views all camps, inventory, requests, transfers, analytics charts
8. **OSRM** computes driving route for each transfer pair; Haversine fallback if OSRM unavailable

### Authentication Flow

| Method | Used For |
|--------|----------|
| **JWT Backend** | Access tokens (15 min) + refresh tokens (7 days) for all API calls |

### Key Design Decisions

- **Neon PostgreSQL**: Managed PostgreSQL with pooled connection for app runtime and direct connection for migrations/seeding
- **Vercel Serverless**: Frontend static build + backend API as `@vercel/node` serverless functions
- **JWT-only auth**: Supabase fully removed; access + refresh tokens with \`tokenVersion\` for revocation on password change/logout
- **Polling/refresh**: Frontend uses Zustand stores with manual refresh buttons (no Supabase Realtime)
- **Graceful degradation**: Haversine distance fallback when OSRM is unavailable
- **Token versioning**: \`tokenVersion\` incremented on logout/password change to invalidate all sessions

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login
- `POST /api/auth/register` - Register new user
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

### Camps
- `GET /api/camps` - List camps
- `POST /api/camps` - Create camp (admin)
- `GET /api/camps/:id` - Get camp details
- `PATCH /api/camps/:id` - Update camp
- `DELETE /api/camps/:id` - Delete camp (admin)
- `GET /api/camps/nearby?lat=&lng=&radius=` - Find nearby camps

### Inventory
- `GET /api/inventory` - List inventory items
- `GET /api/inventory/camp/:campId` - Get camp inventory (grouped)
- `POST /api/inventory` - Create inventory item
- `PATCH /api/inventory/:id` - Update item
- `DELETE /api/inventory/:id` - Delete item
- `GET /api/inventory/summary` - Inventory summary stats

### Requests
- `GET /api/requests` - List requests
- `POST /api/requests` - Create request
- `GET /api/requests/:id` - Get request details
- `PATCH /api/requests/:id` - Update request
- `POST /api/requests/:id/cancel` - Cancel request
- `GET /api/requests/stats` - Request statistics

### Transfers
- `GET /api/transfers` - List transfers
- `GET /api/transfers/:id` - Get transfer details
- `POST /api/transfers/:id/assign` - Assign driver (dispatcher)
- `PATCH /api/transfers/:id/status` - Update status
- `DELETE /api/transfers/:id` - Delete transfer (admin)
- `GET /api/transfers/stats` - Transfer statistics

### Analytics (Admin)
- `GET /api/admin/analytics/overview` - KPIs
- `GET /api/admin/analytics/requests-trend` - Monthly request trend
- `GET /api/admin/analytics/inventory-distribution` - By category/camp
- `GET /api/admin/analytics/transfer-performance` - By status/priority/routes
- `GET /api/admin/analytics/camp-performance` - Per-camp stats

## User Roles

| Role | Permissions |
|------|-------------|
| Coordinator | Manage own camp inventory, create requests |
| Dispatcher | View all transfers, assign drivers, update status |
| Admin | Full access, manage camps/users, system config, view analytics |

## Matching Algorithm

The matching engine runs every 5 minutes (configurable via cron) and:

1. Finds all open/partial requests
2. For each request, finds camps with surplus of the same item
3. Scores matches by: `urgency_weight * quantity_factor / distance_factor`
4. Creates transfer proposals for best matches

## Routing

- Primary: OSRM (self-hosted via Docker)
- Fallback: Haversine distance calculation
- Supports: Driving routes with geometry

## Development

### Running Tests
\`\`\`bash
cd server && npm test
cd client && npm test
\`\`\`

### Linting
\`\`\`bash
cd server && npm run lint
cd client && npm run lint
\`\`\`

### Building for Production (Vercel)
The project is deployed on Vercel. Push to `main` branch triggers automatic deployment, or run `vercel --prod` manually.

## License

MIT
