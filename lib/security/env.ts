import { z } from "zod";

const PLACEHOLDER_SECRETS = new Set([
  "replace_with_at_least_32_char_random_secret_for_local_dev",
  "replace_with_at_least_32_char_cron_secret_for_local_dev",
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  "changeme",
  "secret",
]);

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "ENCRYPTION_KEY must be 64 hex chars (32 bytes)"),
  ENCRYPTION_KEY_VERSION: z.coerce.number().int().positive().default(1),
  CRON_SECRET: z.string().min(32, "CRON_SECRET must be at least 32 characters"),
  REDIS_URL: z.string().optional(),
  PAYMENT_PROVIDER: z.enum(["mock", "razorpay"]).default("mock"),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  SHIPPING_PROVIDER: z.enum(["mock", "manual", "courier"]).default("mock"),
  EMAIL_PROVIDER: z.enum(["console", "mock", "resend"]).default("console"),
  EMAIL_API_KEY: z.string().optional(),
  STORAGE_PROVIDER: z.enum(["local", "r2", "s3"]).default("local"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const env = parsed.data;

  if (env.NODE_ENV === "production") {
    for (const [name, val] of [
      ["AUTH_SECRET", env.AUTH_SECRET],
      ["ENCRYPTION_KEY", env.ENCRYPTION_KEY],
      ["CRON_SECRET", env.CRON_SECRET],
    ] as const) {
      if (PLACEHOLDER_SECRETS.has(val)) {
        throw new Error(`Production startup blocked: ${name} cannot use a placeholder value.`);
      }
    }

    if (
      env.PAYMENT_PROVIDER === "razorpay" &&
      (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || !env.RAZORPAY_WEBHOOK_SECRET)
    ) {
      throw new Error(
        "Production startup blocked: Razorpay keys are required when PAYMENT_PROVIDER=razorpay."
      );
    }
  }

  return env;
}
