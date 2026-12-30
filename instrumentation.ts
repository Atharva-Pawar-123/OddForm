import { validateEnv } from "@/lib/security/env";

/**
 * Next.js official startup instrumentation hook.
 * Validates required environment variables on server boot so misconfigured
 * production deployments fail fast instead of silently degrading security.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    validateEnv();
  }
}
