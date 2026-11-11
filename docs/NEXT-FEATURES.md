# Next features

Planned work that hardens or extends the API. Delete an entry in the change that ships it.
Frontend counterpart: `../fdff-front/docs/NEXT-FEATURES.md`.

## Features

### Continuous integration
GitHub Actions runs build, lint without `--fix`, unit and e2e tests and `npm audit --omit=dev` on every push and pull request; Dependabot opens weekly updates.
**Improves:** regressions and vulnerable dependencies are caught before they reach `main`.

### Email verification on signup
Signup sends a confirmation link and answers the same way for every address; the account is created once the link is used. Hash the password on every path so response time is uniform.
**Improves:** registered emails stay private, and only reachable addresses get accounts. Details: `architecture/backend-implications.md` item 12.

### Email provider
A mail port with a real adapter (provider chosen later), configured through `validate-env.ts` and sending Spanish messages from a federation address. A real `IMailerPort` adapter selected by `MAIL_DRIVER`, replacing the development `outbox` driver, which writes each message to a file in `.dev-outbox/` (`MAIL_OUTBOX_DIR`). Forgot password, email verification and coach-created temporary passwords all send through it. Production refuses to start until it exists.
**Improves:** people receive their temporary passwords and confirmations by email, and production can start.

### Account and competitor profiles, coach role
`account_profiles` for every role, `competitor_profiles` for athletes, and letting a COACH create and register athletes (the COACH role and coach signup exist). Spec: `architecture/profiles-and-coaches.md`, delivery steps 3 to 5.
**Improves:** competition registration with complete, verified competitor data.

### Public judges directory endpoint
Lists active judges who opted in, with photo, full name, rank, years as judge and bio only. Spec: `architecture/profiles-and-coaches.md`.
**Improves:** the public site presents the federation's judges, with their consent.

### Email the temporary password
When a coach creates an athlete, the athlete receives their login email and temporary password by email (needs the email provider).
**Improves:** the coach no longer relays the password, and the athlete takes control of the account sooner.

### Judge profile edits
Judges edit athlete profiles, each edit recorded in `profile_audit`. Builds on the audit table from the profiles slice.
**Improves:** judges correct competitor data at check-in with a traceable history.

### Account reactivation flow
How a deactivated person gets back in, and how that meets forgot password (which serves ACTIVE accounts only) and the temporary-password rules (second use deactivates). Open: self-service request vs admin-only, who approves, whether a reactivated account needs a new temporary password. To be decided with the maintainer before building.
**Improves:** people who lost access have a clear, auditable way back.

### Bot protection on signup
A CAPTCHA on `POST /auth/register` before public launch.
**Improves:** blocks automated signups beyond the per-IP limit.

### Production hosting
Choose where production runs (single VPS with Docker, or managed platforms) and how the SPA and `/api` share one HTTPS origin. Options and trade-offs: `Deployment-Options-Prompt.md` (local file).
**Improves:** a deployment that fits the federation's budget and keeps the session cookie same-site.

### Reverse proxy with HTTPS (Traefik)
Traefik terminates TLS and serves one public origin for the SPA and `/api`; the API port is no longer published on `0.0.0.0`. Set Express `trust proxy` to the proxy hop count (nginx behind Traefik is 2).
**Improves:** encrypted traffic, the `Secure` refresh cookie works in production, and rate limits apply per client instead of per proxy.

### Shared rate-limit store (Redis)
Move throttler counters from memory to Redis.
**Improves:** limits hold when more than one API instance runs.

### File uploads (Supabase storage)
A dedicated multipart route, exempt from the JSON-only rule, storing files in Supabase.
**Improves:** athletes can attach documents and photos.

## Design decisions

Deliberate choices. Revisit one when its trigger happens.

| Decision | Revisit when |
| --- | --- |
| Refresh cookie is `SameSite=Strict` | SPA and API move to different registrable domains (prefer one origin behind the proxy) |
| Access token travels in the JSON body and lives in memory only | Never alone: it relies on the SPA's CSP and on keeping the token out of React context |
| One session per account: a new login replaces the refresh token | Users need several devices signed in at once |
| Login throttle (5/min per IP) fires before the 5-attempt lockout from a single IP | Lockout still covers distributed attempts; revisit with the Redis store |
