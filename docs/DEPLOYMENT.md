# Deployment Guide (Document Only — Do Not Deploy Automatically)

## Recommended Target Architecture
- **App Hosting**: Vercel (Next.js App Router) or equivalent Node.js platform
- **Database**: Managed PostgreSQL 16 with separate `DATABASE_URL` (app role, no DDL) and `MIGRATION_DATABASE_URL` (migration role)
- **Cache / Rate Limiting**: Upstash Redis or managed Redis 7 (`REDIS_URL`)
- **Object Storage**: Cloudflare R2 or AWS S3 (private bucket by default)
- **Email**: Resend or equivalent transactional provider (`EMAIL_API_KEY`)

## Pre-Deployment Steps
1. Generate unique 32+ byte random secrets for `AUTH_SECRET`, `ENCRYPTION_KEY` (64 hex chars), and `CRON_SECRET`. Placeholder values are automatically blocked in `production` mode by `lib/security/env.ts`.
2. Upgrade `prisma` past the `6.19.3` transitive advisories noted in `docs/SECURITY.md` and re-run `npm run audit`.
3. Run `npm run db:validate` against the staging database.
4. Configure HTTPS-only and verify CSP/security headers in response inspection.
5. Run an independent security review / penetration test before accepting real customers.
