# ADR 0001: Backend security hardening and MVP hosting boundary

- Status: Implemented in code; infrastructure rollout pending
- Date: 2026-11-22
- Owners: GuideKit engineering

## Context

The original backend connected with a PostgreSQL role that owned tenant tables and had `BYPASSRLS`. The public runtime path explicitly disabled row security, Origin validation was optional on several SDK endpoints, request collections and document uploads were not consistently bounded, authorization stopped at workspace membership, and published manifests were written to the container filesystem.

These properties made tenant isolation dependent on application queries and made a single missing filter capable of exposing another workspace. Container-local manifests would also disappear whenever a serverless container restarted.

## Decisions

### Database isolation

- Application logins are `NOSUPERUSER NOBYPASSRLS` and own no tenant tables.
- `guidekit_dashboard` and `guidekit_runtime` use separate connection strings and grants.
- All tenant tables use `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.
- Dashboard requests set `app.current_developer_id`; runtime requests set `app.current_project_id`.
- RLS context is reapplied whenever endpoint code starts a new transaction, preventing an endpoint-level commit from silently dropping its tenant scope.
- The only bypass-capable identity is the non-login `guidekit_policy_owner`, which owns a small boolean policy helper, cannot be assumed by application roles, and cannot return tenant rows.
- Organization/member policies use non-row-returning security-definer predicates to avoid recursive RLS evaluation. Pending invitees can write only their own grant and only when its six booleans exactly match an unexpired invitation.
- Explicit application permission checks remain mandatory. RLS is the isolation backstop, not the only authorization layer.

### Workspace and project access

- Workspace owners implicitly hold all project permissions. Workspace admins can manage workspace membership and create projects but do not automatically see existing projects.
- Non-owners require a `project_permissions` row with six independent capabilities: View, Edit, Publish, Runtime, Access, and Delete.
- Viewer, Editor, and Manager are UI presets; persisted authorization remains boolean and customisable.
- Managers can grant only permissions they already possess. Owner access cannot be removed or downgraded.
- Invitation links are 256-bit, stored only as hashes, bound to a verified Clerk email, single-use, revocable, and valid for seven days. Tokens travel in the URL fragment and are POSTed after authentication.

### Browser SDK boundary

- New publishable keys use `gk_pk_v2_<project scope>_<secret>` so runtime code can establish project RLS before verifying the complete key hash.
- Legacy keys are accepted only in local development. Production rejects them.
- A registered, exact `Origin` is mandatory. Missing, `null`, wildcard, malformed, and unregistered Origins fail closed.
- Query-string API keys are removed.
- A five-minute challenge ticket plus Cloudflare Turnstile produces a signed 60-minute anonymous SDK session.
- Sessions bind project, Origin, HMAC-hashed network prefix, country, expiry, and a unique token ID.
- MAC addresses and browser fingerprints are not collected. Browsers cannot reliably expose a MAC address, and fingerprints are privacy-invasive and spoofable.

### Rate and cost controls

- Rate counters use atomic PostgreSQL fixed windows; Redis is intentionally not introduced for the MVP.
- Each increment commits before endpoint work continues, so invalid or failed expensive requests still consume their security budget. Every signed runtime session also has a 120-request/minute envelope in addition to chat quotas.
- Raw IPs are never stored. IPv4 `/24` and IPv6 `/56` prefixes are HMAC-hashed with a dedicated pepper.
- Publishing and runtime sessions require an owner-confirmed quota configuration.
- Strict preset: 6 messages/minute/session, 60/day/session, 1,000/day/project.
- Balanced preset: 12/minute/session, 200/day/session, 5,000/day/project.
- Custom values remain bounded by 30/minute/session, 1,000/day/session, 50,000/day/project, plus a deployer-controlled emergency ceiling.
- Country access is worldwide by default. An enabled allowlist denies unknown and unlisted countries.

### Upload and artifact storage

- File uploads are streamed in 64 KiB chunks and rejected above 10 MiB.
- Supported originals are PDF, TXT, and Markdown. PDFs require a valid signature, cannot be encrypted, are limited to 300 pages, and have a 30-second parser timeout.
- Extracted content is capped at 2,000,000 characters and 1,000 chunks per document.
- JSON, workflow, knowledge, chat, healing, and telemetry payloads have route-specific body and collection limits.
- Production artifacts use a private Cloudflare R2 bucket. Manifest objects are immutable and the database owns the current-version pointer. Original accepted documents are private and stored under opaque project/source keys.
- Local filesystem storage is a development-only fallback. Staging and production fail artifact operations without R2 configuration.

### API documentation and user interface

- Swagger, ReDoc, and the OpenAPI route are disabled in staging and production. Local development retains them.
- New security UI uses `UIUXGUIDELINES.md` as its visual source: Tailwind neutral scale, one white primary action per context, hairlines, left alignment, quiet color transitions, and no gradients or decorative animation.
- Existing HeroUI behavior primitives may remain for accessible toasts or overlays, but new visual styling comes only from Tailwind classes.
- The interface includes stable loading regions, useful errors with retry, keyboard-labelled controls, responsive tables, and 44px primary targets.

## Hosting decision

- Backend: Azure Container Apps Consumption, Central India, scale 0–3.
- Database: Azure Database for PostgreSQL Flexible Server with `pgvector`, separate dashboard/runtime roles, TLS, and provider backups.
- Edge: Cloudflare Free proxy, WAF, Turnstile, and trusted country/IP headers. Azure ingress must allow only Cloudflare source ranges before those headers are trusted.
- Artifacts: private Cloudflare R2 Standard bucket.
- No Redis, Azure API Management, Azure Blob, or paid email service for the MVP.
- Azure deployment is intentionally not performed by this change. It requires the account, subscription, domain, Cloudflare zone, and production secrets to be selected interactively during the deployment phase.

## Alternatives rejected

- Application-only tenant filters: one missed predicate becomes a data breach.
- A login role with `BYPASSRLS`: defeats forced tenant isolation.
- IP-only or fingerprint-only rate limiting: easy to rotate, unfair to shared networks, and privacy-hostile.
- In-memory rate limiting: resets on container restart and diverges across replicas.
- Public R2 objects: bypass Origin and session enforcement.
- Container filesystem manifests: ephemeral on Azure Container Apps.
- Azure Communication Services Email: unnecessary cost while secure copied links satisfy the MVP.
- Production owner-only Swagger: still increases public attack surface and maintenance.

## Rollout and rollback

1. Back up the current PostgreSQL database and record row counts per tenant table.
2. Apply `backend/sql/security_hardening_v1.sql` with the migration identity.
3. Verify application roles are `NOBYPASSRLS`, own no tables, and every listed tenant table has `relforcerowsecurity = true`.
4. Configure separate dashboard/runtime URLs, rate pepper, Turnstile, R2, and edge restrictions.
5. Revoke legacy publishable keys and issue scoped v2 keys.
6. Deploy a staging revision and run cross-tenant, Origin, country, quota, invitation, upload, and R2 tests through Cloudflare.
7. Shift production traffic only after the verification checklist passes. Roll back the application revision if necessary; do not roll back the RLS role separation.

## Verification evidence required

- Backend unit and schema tests.
- Real-PostgreSQL tests using the actual dashboard/runtime roles and two tenants.
- Frontend unit tests, TypeScript build, keyboard traversal, and 1440/1024/768/390/320 responsive checks.
- SDK build and tests with session-token headers.
- Dependency and static security scans.
- Staging smoke tests through the Cloudflare hostname and a failed direct-origin request.

## Known follow-up

PDF parsing currently runs in a bounded worker thread with size, page, character, chunk, and wall-time limits. Before accepting documents from unknown public uploaders, move PDF parsing into a disposable process/container with an enforced memory limit. Dashboard uploads are authenticated and permission-gated in this MVP.
