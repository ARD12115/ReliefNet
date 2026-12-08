# ReliefNet — Aid, precisely delivered

ReliefNet helps relief camp teams record inventory and needs, match surplus supplies to requests, and coordinate transfers.

## Current stack

- React 18, Vite, Tailwind CSS, Zustand, and Leaflet
- Node.js and Express API with Sequelize
- Neon PostgreSQL for hosted data; local PostgreSQL is available for development
- Backend-issued HS256 JWT access tokens and rotating, HttpOnly refresh-token cookies
- OSRM for driving routes, with a straight-line fallback
- Authenticated API polling every four seconds for dashboard updates

The frontend no longer depends on Supabase. Authentication is handled by this backend; it does not currently use Neon Managed Auth. Legacy backend compatibility code may remain. The polling interval is a best-effort update target and depends on API/network response time.

## Run locally

Requirements: Node.js 20+, npm, and a PostgreSQL database. Use a Neon connection string or local PostgreSQL.

1. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL`, `JWT_SECRET`, and `JWT_REFRESH_SECRET`.
2. Install both app packages:

   ```sh
   npm ci --prefix server
   npm ci --prefix client
   ```

3. Start the API and client:

   ```sh
   npm run dev
   ```

The client runs at `http://localhost:5173`; the API runs at `http://localhost:4000/api`.

## Run with Docker Compose

Copy `.env.example` to `.env`, fill in the Neon URL and two JWT secrets, then run:

```sh
docker compose up --build
```

The client is available at `http://localhost:5173`, the API at `http://localhost:4000`, and OSRM at `http://localhost:5000`. The local PostgreSQL service is optional; point `DATABASE_URL` at it if you want to use it instead of Neon.

## API and session behavior

- Login/register return a short-lived access token and set an HttpOnly refresh cookie.
- The client refreshes access tokens through `/api/auth/refresh` and restores the session from the cookie after reload.
- Logout revokes the stored refresh token and clears the cookie.
- Role checks are enforced by the API (`coordinator`, `dispatcher`, `admin`).
- Realtime-style dashboard updates are currently implemented as authenticated polling, not a WebSocket service.

## Deployment

The root `vercel.json` builds `client/` and routes `/api/*` to the Express function in `api/server.js`. Set `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and other required values in the Vercel project environment. Do not put credentials in `docker-compose.yml` or commit `.env` files.

See [DEPLOYMENT_VERIFICATION.md](DEPLOYMENT_VERIFICATION.md) for the deployment checklist and [ReliefNet_TRD.md](ReliefNet_TRD.md) for the technical design.

