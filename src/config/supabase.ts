import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

// Only initialize Supabase if URL is configured
export const supabaseAdmin = env.SUPABASE_URL
  ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY || '', {
          auth: { autoRefreshToken: false, persistSession: false },
  })
    : null;

// Public client - respects RLS, for user-scoped queries
export function createUserClient(accessToken: string) {
    if (!env.SUPABASE_URL) return null;
    return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY || '', {
          global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
}
