# ReliefNet Deployment Verification

This checklist reflects the Neon PostgreSQL and backend JWT setup. Supabase authentication and Realtime checks have been retired.

## Before deploy

- [ ] Rotate the Neon database credential that was previously committed in `docker-compose.yml`.
- [ ] Set `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `NODE_ENV=production` in the deployment environment.
- [ ] Use separate, randomly generated JWT secrets; never use the sample values from `.env.example`.
- [ ] Set `CLIENT_URL` and `ALLOWED_ORIGINS` to the deployed frontend origins.
- [ ] Confirm Neon accepts the pooled connection string with TLS.
- [ ] Confirm the Vercel project uses the repository root and the root `vercel.json`.

## After deploy

- [ ] Open the frontend and confirm SPA routes load.
- [ ] Check `/api/health` and confirm it reports a successful database connection.
- [ ] Register or log in; verify an access token is returned and an HttpOnly refresh cookie is set.
- [ ] Reload the page; verify the session is restored from the refresh cookie.
- [ ] Let an access token expire; verify a protected request refreshes and retries once.
- [ ] Log out; verify the refresh cookie is cleared and the old access token is rejected after token-version invalidation.
- [ ] Change inventory, requests, or transfers in a second session; verify dashboards update through the authenticated polling flow.
- [ ] Confirm matching and route fallback behavior against realistic camp data.

## Deployment URL status

The supplied Vercel URL returned a `NOT_FOUND` response when checked on 2026-12-08. A new deployment or a corrected Vercel project/alias is needed before the post-deploy checks can be completed.

## Known implementation limits

- Dashboard polling runs every four seconds; actual update time also includes request and network latency.
- Matching is started by the long-running server process. Vercel serverless does not run that process timer, so production matching needs a scheduled trigger or an API-triggered matching flow before relying on automatic dispatch.
- User invitations do not send email or create a password setup link yet.

