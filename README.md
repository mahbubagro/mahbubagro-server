# mahbubagro-server

## Clinic operations API

- `GET/POST /api/v1/appointments`, `PATCH /api/v1/appointments/:appointmentId`: schedule clinic appointments. Appointments are clinic- and animal-scoped.
- `GET /api/v1/reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD`: date-range activity and payment summary (admin/veterinarian).
- `GET /api/v1/reports/export?format=csv&dataset=visits&from=...&to=...`: CSV for one dataset. `format=xlsx` downloads a workbook with owners, animals, cases, visits, and appointments (admin/veterinarian).
- `GET /api/v1/reports/backup`: download all clinic records as JSON (admin only; excludes password hashes).
- `GET /api/v1/activity?page=1&limit=30`: paginated successful write/export audit events (admin only).
- `GET /api/v1/search?q=...&entity=animal&species=cattle&status=open&from=YYYY-MM-DD&to=YYYY-MM-DD`: filtered clinic record search.

Role policy: administrators have full access; veterinarians can edit animal/case clinical records and download reports; assistants can create routine records and manage appointments, but cannot edit animal/case clinical details, view audit logs, download reports, or create backups. The current deployment has one user and no staff-management UI. Backups are manual downloads; restore and scheduled cloud storage are not implemented.
