# ReliefNet - Aid Precisely Delivered

A real-time relief coordination platform that matches supply surplus at one relief camp with unmet demand at another, and recommends optimal delivery routes to move aid efficiently during disaster response.

## Tech Stack

### Frontend
- React 18 + Vite
- Tailwind CSS + shadcn/ui components
- Leaflet.js / React-Leaflet for maps
- Zustand for state management
- Supabase Realtime for live updates

### Backend
- Node.js + Express.js
- PostgreSQL + Sequelize
- JWT authentication + Supabase Auth (dual auth)
- OSRM (Open Source Routing Machine) for routing

### DevOps
- Docker + docker-compose
- PostgreSQL / Local PostgreSQL
- GitHub Actions CI

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 20+ (for local development)

### Using Docker (Recommended)

1. Clone and navigate to the project:
```bash
cd ReliefNet
```

2. Copy environment files:
```bash
cp server/.env.example server/.env
```

3. Start all services:
```bash
docker-compose up -d
```

4. Access the application:
- Frontend: http://localhost:5173
- Backend API: http://localhost:4000
- OSRM Routing: http://localhost:5000

### Local Development

1. Install dependencies:
```bash
cd server && npm install
cd ../client && npm install
```

2. Start PostgreSQL and Valkey (using Docker):
```bash
docker-compose up -d postgres valkey osrm
```

3. Configure environment:
```bash
cp server/.env.example server/.env
# Edit server/.env with your settings
```

4. Start development servers:
```bash
# Terminal 1 - Backend
cd server && npm run dev

# Terminal 2 - Frontend
cd client && npm run dev
```

## Project Structure

```
ReliefNet/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Page components
│   │   ├── store/         # Zustand stores
│   │   ├── services/      # API & Socket services
│   │   └── hooks/         # Custom hooks
│   └── package.json
│
├── server/                 # Node/Express backend
│   ├── src/
│   │   ├── config/        # Database config
│   │   ├── controllers/   # Route controllers
│   │   ├── middleware/    # Auth, error handling
│   │   ├── models/        # Sequelize models
│   │   ├── routes/        # API routes
│   │   ├── services/      # Business logic
│   │   └── utils/         # Utilities
│   └── package.json
│
├── docker-compose.yml
└── README.md
```

## System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                           React Frontend (Vite)                        │
│  React 18 + Tailwind + Zustand + Supabase Realtime + Leaflet Maps      │
└──────────────┬──────────────────────────────────────────────────────────┘
               │ HTTP/REST + Supabase Realtime (postgres_changes)
               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        Express.js Backend API                           │
│  • Auth (JWT + Supabase Auth dual auth)                                │
│  • Camps, Inventory, Requests, Transfers CRUD                          │
│  • Matching Engine (cron + real-time trigger)                          │
│  • Rate Limiting, Validation, CORS                                     │
└──────────────┬──────────────────────────────────────────────────────────┘
               │ Sequelize ORM + SSL
               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   Supabase PostgreSQL (Managed)                         │
│  • Tables: users, camps, inventory_items, requests, transfers           │
│  • Realtime: postgres_changes on all 4 tables                          │
└──────────────┬──────────────────────────────────────────────────────────┘
               │ HTTP
               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     OSRM Routing Service (Docker)                       │
│  • Driving routes with geometry (India map extract)                     │
│  • Fallback: Haversine distance calculation                             │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **Coordinator** logs in → JWT access token issued (via Supabase Auth or JWT backend)
2. **Coordinator** creates inventory/request → REST API → Supabase PostgreSQL
3. **Supabase Realtime** emits `postgres_changes` → frontend subscribed hooks re-render
4. **Matching Engine** (cron every 5 min or real-time trigger) finds surplus↔shortage matches → creates transfers
5. **Dispatcher** assigns driver → marks transfer `in_transit` → deducts source inventory
6. **Transfer delivered** → adds destination inventory, fulfills request, emits real-time event
7. **Admin** views all camps, inventory, requests, transfers, analytics charts
8. **OSRM** computes driving route for each transfer pair; Haversine fallback if OSRM unavailable

### Authentication Flow

| Method | Used For |
|--------|----------|
| **Supabase Auth** | Email/password signup/login, OAuth (GitHub, Google), email confirmation |
| **JWT Backend** | Access tokens (15 min) + refresh tokens (7 days) for API calls |
| **Dual Auth** | Frontend signs in via Supabase, then calls `/auth/supabase-callback` to get backend JWT |

### Key Design Decisions

- **Supabase as single source of truth**: PostgreSQL + Auth + Realtime all in one managed service
- **No separate Socket.IO**: Supabase Realtime replaces WebSocket server for live updates
- **Dual auth**: JWT remains for existing users; Supabase added for OAuth providers and real-time
- **Graceful degradation**: Haversine distance fallback when OSRM is unavailable
- **Token versioning**: `tokenVersion` incremented on logout/password change to invalidate all sessions

## (Done in Postman)
### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh access token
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
- `POST /api/inventory/camp/:campId/bulk` - Bulk update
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

## Real-time Events (Supabase Realtime)

Frontend subscribes to PostgreSQL table changes via Supabase Realtime (`postgres_changes`).
The backend writes to Supabase PostgreSQL; Supabase pushes updates to subscribed clients.

### Subscribed tables

- `inventory_items` — inventory created/updated/deleted
- `requests` — request created/updated/cancelled
- `transfers` — transfer created/updated/assigned/deleted
- `camps` — camp created/updated/deleted

### Client → Server

All real-time updates flow through standard REST API writes. Supabase Realtime handles
push delivery to subscribed clients.

### Server → Client

Supabase Realtime emits `postgres_changes` events on INSERT/UPDATE/DELETE for each
table above. Frontend hooks (`useInventorySocket`, `useRequestSocket`,
`useTransferSocket`, `useAdminSocket`, `useDispatcherSocket`) subscribe to the
relevant tables and re-fetch or update local Zustand state on change.

## User Roles

| Role        | Permissions                                       |
|------|----------------------------------------------------------|
| Coordinator | Manage own camp inventory, create requests        |
| Dispatcher  | View all transfers, assign drivers, update status |
| Admin       | Full access, manage camps/users, system config    |

## Matching Algorithm

The matching engine runs every 5 minutes (configurable via cron) and:

1. Finds all open/partial requests
2. For each request, finds camps with surplus of the same item
3. Scores matches by: `urgency_weight * quantity_factor / distance_factor`
4. Creates transfer proposals for best matches
5. Emits real-time events for new matches

## Routing

- Primary: OSRM (self-hosted via Docker)
- Fallback: Haversine distance calculation
- Supports: Driving routes with geometry

## Development

### Running Tests
```bash
cd server && npm test
cd client && npm test
```

### Linting
```bash
cd server && npm run lint
cd client && npm run lint
```

### Building for Production
```bash
cd client && npm run build
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

## License

MIT