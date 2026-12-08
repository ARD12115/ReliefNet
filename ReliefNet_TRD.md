# ReliefNet — Technical Requirements Document

## 1. Current technology

### Client

- React 18 and Vite
- Tailwind CSS and reusable React components
- Leaflet / React-Leaflet for maps
- Zustand for client state
- Axios for authenticated API calls
- Four-second API polling for dashboard refreshes

### API and database

- Node.js and Express REST API
- PostgreSQL on Neon, accessed with Sequelize and `pg`
- App-owned JWT authentication (`jsonwebtoken`, HS256)
- Access tokens expire after 15 minutes by default; refresh tokens rotate and are stored hashed in PostgreSQL
- Refresh tokens are sent in HttpOnly cookies
- `bcryptjs` password hashing
- Redis/Valkey for shared rate limiting when configured, with a local fallback

Supabase packages, auth callbacks, and Realtime subscriptions are not part of the current client/API flow. `neon.ts` declares Neon branch services; the current application login flow still issues its own backend JWTs and does not use Neon Managed Auth.

### Routing and matching

- OSRM supplies driving routes and ETA when available.
- The routing service falls back to Haversine distance if OSRM cannot respond.
- A Node.js service scores surplus inventory against open requests and creates transfer recommendations.
- In the local long-running server, matching runs at startup and every five minutes.

## 2. Architecture

```text
React/Vite client
    | REST + HttpOnly refresh cookie
    v
Express API (api/ on Vercel; server/ for local development)
    | Sequelize / pg over TLS
    v
Neon PostgreSQL

Express API ---> OSRM route service
Client -------> authenticated REST polling every 4 seconds
```

The API enforces role-based access for coordinators, dispatchers, and admins. The client stores the short-lived access token in memory and restores a session after reload by calling the refresh endpoint with the HttpOnly cookie.

`api/src/` and `server/src/` currently contain parallel backend trees. Changes to API behavior and data models must be applied to both until one is made the sole source of truth.

## 3. Data model summary

- **User:** email, password hash, role, camp assignment, activation and verification state, token version, hashed refresh token.
- **Camp:** name, coordinates, capacity, contact details, and status.
- **InventoryItem:** camp, category, item, quantity, unit, minimum threshold, and update metadata.
- **Request:** camp, item/category, amount needed, urgency, fulfillment state, and requester.
- **Transfer:** source/destination camps, request, quantity, route/ETA, assignment, status, and timestamps.
- **InventoryHistory / CampMembership / UserSession:** supporting audit, membership, and session records.

## 4. Session and security requirements

- Verify every API access token with `JWT_SECRET` and an explicit HS256 algorithm allowlist.
- Compare the JWT `tokenVersion` claim to the current user record on every authenticated request.
- Store only a bcrypt hash of each refresh token; rotate it after successful refresh and revoke it on logout or account security changes.
- Keep refresh cookies `HttpOnly`, `Secure` in production, and scoped to the required API path/domain.
- Hash passwords with bcrypt; validate inputs and restrict actions by role and camp membership.
- Keep Neon and JWT secrets in environment settings. Do not commit credentials or `.env` files.
- Use TLS for the Neon connection and configure CORS for the deployed client origin.

## 5. Live update behavior

The client currently polls authenticated REST list endpoints every four seconds and refreshes the relevant store when a row is inserted, updated, or removed. This is near-real-time best effort, not a guaranteed under-five-second delivery channel. Polling volume and response time should be measured at the intended scale. A managed realtime transport can replace it later without changing API authorization rules.

## 6. Deployment notes

- Local development runs `server/`; Vercel runs `api/server.js`.
- Root Vercel configuration builds the client and routes API requests to the serverless Express handler.
- The server timer used for matching runs only in the long-running local/container process. Production serverless matching needs a scheduled or request-triggered execution path.
- Database schema changes must be applied safely to existing Neon tables; `sequelize.sync()` alone does not migrate existing columns.

