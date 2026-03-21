import { z } from 'zod';

// Helper: treat empty strings as undefined so Zod defaults kick in
const optionalString = z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.string().optional()
    );
const optionalUrl = z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.string().url().optional()
    );

const envSchema = z.object({
      NODE_ENV: z.enum(['development', 'staging', 'production']).default('development'),
      PORT: z.coerce.number().default(3001),
      SUPABASE_URL: optionalUrl,
      SUPABASE_ANON_KEY: optionalString,
      SUPABASE_SERVICE_ROLE_KEY: optionalString,
      STRIPE_SECRET_KEY: optionalString,
      STRIPE_WEBHOOK_SECRET: optionalString,
      STRIPE_PUBLISHABLE_KEY: optionalString,
      JWT_SECRET: z.string().min(1).default('dev-secret-change-me-in-production-32chars'),
      FRONTEND_URL: z.string().url().default('http://localhost:8081'),
});

export const env = envSchema.parse(process.env);
export type Env = z.infer<typeof envSchema>;

if (!env.SUPABASE_URL) {
      console.warn('Warning: SUPABASE_URL not configured');
}
if (!env.STRIPE_SECRET_KEY) {
      console.warn('Warning: STRIPE_SECRET_KEY not configured');
}
