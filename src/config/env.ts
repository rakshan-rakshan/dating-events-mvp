function fallback(val: unknown, def: string): string {
        return typeof val === 'string' && val.length > 0 ? val : def;
}

const raw = process.env;

export const env = {
        NODE_ENV: (raw.NODE_ENV || 'development') as 'development' | 'staging' | 'production',
        PORT: Number(raw.PORT) || 3001,
        SUPABASE_URL: fallback(raw.SUPABASE_URL, 'https://placeholder.supabase.co'),
        SUPABASE_ANON_KEY: fallback(raw.SUPABASE_ANON_KEY, 'placeholder'),
        SUPABASE_SERVICE_ROLE_KEY: fallback(raw.SUPABASE_SERVICE_ROLE_KEY, 'placeholder'),
        STRIPE_SECRET_KEY: raw.STRIPE_SECRET_KEY || '',
        STRIPE_WEBHOOK_SECRET: raw.STRIPE_WEBHOOK_SECRET || '',
        STRIPE_PUBLISHABLE_KEY: raw.STRIPE_PUBLISHABLE_KEY || '',
        JWT_SECRET: fallback(raw.JWT_SECRET, 'dev-secret-change-me-in-production-32chars'),
        FRONTEND_URL: fallback(raw.FRONTEND_URL, 'http://localhost:8081'),
};

export type Env = typeof env;

if (env.SUPABASE_URL === 'https://placeholder.supabase.co') {
        console.warn('Warning: SUPABASE_URL not configured');
}
if (!env.STRIPE_SECRET_KEY) {
        console.warn('Warning: STRIPE_SECRET_KEY not configured');
}
