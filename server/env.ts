import { z } from 'zod';

/**
 * Reads and validates environment variables once, failing fast with a readable message.
 * The local console OTP fallback is refused on Vercel so it can never reach the public demo.
 * Payments are simulated in the browser (demo checkout); no payment provider is configured.
 */
const schema = z
  .object({
    NODE_ENV: z.string().default('development'),
    VERCEL: z.string().optional(),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
    EMAIL_MODE: z.enum(['gmail', 'console']).default('gmail'),
    GMAIL_USER: z.string().optional(),
    // Google shows App Passwords as "abcd efgh ijkl mnop"; spaces are ignored.
    GMAIL_APP_PASSWORD: z
      .string()
      .optional()
      .transform((v) => v?.replace(/\s+/g, '')),
  })
  .superRefine((env, ctx) => {
    const onVercel = Boolean(env.VERCEL);
    if (onVercel && env.EMAIL_MODE === 'console') {
      ctx.addIssue({ code: 'custom', message: 'EMAIL_MODE=console is not allowed on Vercel' });
    }
    if (env.EMAIL_MODE === 'gmail') {
      for (const key of ['GMAIL_USER', 'GMAIL_APP_PASSWORD'] as const) {
        if (!env[key]) ctx.addIssue({ code: 'custom', message: `${key} is required when EMAIL_MODE=gmail` });
      }
    }
  });

export type Env = z.infer<typeof schema> & { isProduction: boolean };

let cached: Env | undefined;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  cached = {
    ...parsed.data,
    isProduction: parsed.data.NODE_ENV === 'production' || Boolean(parsed.data.VERCEL),
  };
  return cached;
}

/** Test helper: forget the cached env so a test can change process.env. */
export function resetEnvCache() {
  cached = undefined;
}
