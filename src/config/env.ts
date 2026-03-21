import { z } from 'zod';

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'staging', 'production']).default('development'),
    PORT: z.coerce.number().default(3001),
    SUPABASE_URL: z.string().url().optional().default('https://placeholder.supabase.co'),
    SUPABASE_ANON_KEY: z.string().min(1).optional().default('placeholder'),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional().default('placeholder'),
    STRIPE_SECRET_KEY: z.string().optional().default(''),
    STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
    STRIPE_PUBLISHABLE_KEY: z.string().optional().default(''),
    JWT_SECRET: z.string().min(1).default('dev-secret-change-me-in-production-please-32chars'),
    FRONTEND_URL: z.string().url().default('http://localhost:8081'),
});

export const env = envSchema.parse(process.env);
export type Env = z.infer<typeof envSchema>;

// Log warnings for missing critical config (but don't crash)
if (env.SUPABASE_URL === 'https://placeholder.supabase.co') {
    console.warn('⚠️  SUPABASE_URL is not configured — database features will not work');
}
if (!env.STRIPE_SECRET_KEY) {
    console.warn('⚠️  STRIPE_SECRET_KEY is not configured — payment features will not work');
}
