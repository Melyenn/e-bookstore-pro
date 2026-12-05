import { z } from 'zod';

/**
 * Reads and validates environment variables once, failing fast with a readable message.
 * Local fallbacks (console OTP, mock payments) are refused on Vercel so they can never
 * reach the public demo.
 */
const schema = z
  .object({
    NODE_ENV: z.string().default('development'),
    VERCEL: z.string().optional(),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
    STRIPE_SECRET_KEY: z
      .string()
      .optional()
      .transform((v) => v || undefined)
      .refine((v) => !v || !v.startsWith('sk_live_'), 'Live Stripe keys are not allowed in this POC'),
    EMAIL_MODE: z.enum(['emailjs', 'console']).default('emailjs'),
    EMAILJS_SERVICE_ID: z.string().optional(),
    EMAILJS_TEMPLATE_ID: z.string().optional(),
    EMAILJS_PUBLIC_KEY: z.string().optional(),
    EMAILJS_PRIVATE_KEY: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    const onVercel = Boolean(env.VERCEL);
    if (onVercel && env.EMAIL_MODE === 'console') {
      ctx.addIssue({ code: 'custom', message: 'EMAIL_MODE=console is not allowed on Vercel' });
    }
    if (onVercel && !env.STRIPE_SECRET_KEY) {
      ctx.addIssue({ code: 'custom', message: 'STRIPE_SECRET_KEY is required on Vercel' });
    }
    if (env.EMAIL_MODE === 'emailjs') {
      for (const key of ['EMAILJS_SERVICE_ID', 'EMAILJS_TEMPLATE_ID', 'EMAILJS_PUBLIC_KEY', 'EMAILJS_PRIVATE_KEY'] as const) {
        if (!env[key]) ctx.addIssue({ code: 'custom', message: `${key} is required when EMAIL_MODE=emailjs` });
      }
    }
  });

export type Env = z.infer<typeof schema> & { isProduction: boolean; paymentMode: 'stripe' | 'mock' };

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
    paymentMode: parsed.data.STRIPE_SECRET_KEY ? 'stripe' : 'mock',
  };
  return cached;
}

/** Test helper: forget the cached env so a test can change process.env. */
export function resetEnvCache() {
  cached = undefined;
}
