# mahbubagro-server

## Clinic operations API

- `GET/POST /api/v1/appointments`, `PATCH /api/v1/appointments/:appointmentId`: schedule clinic appointments. Appointments are clinic- and animal-scoped.
- `GET /api/v1/reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD`: date-range activity and payment summary (admin/veterinarian).
- `GET /api/v1/reports/export?format=csv&dataset=visits&from=...&to=...`: CSV for one dataset. `format=xlsx` downloads a workbook with owners, animals, cases, visits, and appointments (admin/veterinarian).
- `GET /api/v1/reports/backup`: download all clinic records as JSON (admin only; excludes password hashes).
- `GET /api/v1/activity?page=1&limit=30`: paginated successful write/export audit events (admin only).
- `GET /api/v1/search?q=...&entity=animal&species=cattle&status=open&from=YYYY-MM-DD&to=YYYY-MM-DD`: filtered clinic record search.

Role policy: administrators have full access; veterinarians can edit animal/case clinical records and download reports; assistants can create routine records and manage appointments, but cannot edit animal/case clinical details, view audit logs, download reports, or create backups. The current deployment has one user and no staff-management UI. Backups are manual downloads; restore and scheduled cloud storage are not implemented.

## Render keepalive

`.github/workflows/keepalive.yml` sends a request to `/api/v1/health` every 10 minutes.
It also supports a manual run from GitHub Actions.

In this repository's **Settings > Secrets and variables > Actions**:

- Add an optional repository variable `BACKEND_KEEPALIVE_URL`. The default is `https://mahbubagro-server.onrender.com/api/v1/health`.
- Add an optional repository variable `FRONTEND_KEEPALIVE_URL` with the Vercel health URL, for example `https://your-project.vercel.app/api/health`.
- `KEEPALIVE_SECRET` is optional and is sent as `X-Keepalive-Secret`; the public health endpoint does not require authentication.

GitHub-hosted scheduled workflows can occasionally run late or be skipped, so this is a keepalive aid rather than a service-level guarantee.
