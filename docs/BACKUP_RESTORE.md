# Backup & Restore Procedure

> [!WARNING]
> **Status: `UNVERIFIED`** — This procedure has not yet been executed against a live or local PostgreSQL database (Docker Desktop was unavailable during implementation). Test restoration in a non-production database before launch.

## 1. Automated Backups (Production Target)
- Enable daily automated PostgreSQL snapshots with point-in-time recovery (PITR) on your managed provider (e.g., RDS, Neon, Supabase, Railway).
- Encrypt backups at rest (provider-managed KMS) and restrict restore permissions to the `OWNER` / ops role only.
- Retain daily backups for at least 30 days (confirm legal/tax retention duration with your CA).

## 2. Manual Logical Backup (`pg_dump`)
```bash
pg_dump "$MIGRATION_DATABASE_URL" --format=custom --no-owner --file="backup_$(date +%Y%m%d_%H%M%S).dump"
```
Store the `.dump` file in private encrypted storage — **never** inside the Git repository.

## 3. Restore Test (Non-Production Database)
```bash
pg_restore --clean --if-exists --no-owner --dbname="$RESTORE_TEST_DATABASE_URL" backup_YYYYMMDD_HHMMSS.dump
```
Verify row counts across `User`, `Product`, `Variant`, `Order`, `Payment`, `StockMovement`, and `AuditLog`.
