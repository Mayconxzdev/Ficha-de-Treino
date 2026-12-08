import { createClient } from '@supabase/supabase-js';

// Publishable details are intentionally embedded so Netlify works on first deploy.
// They are not secrets; RLS, not key secrecy, protects the users' data.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || (import.meta.env.DEV ? '' : 'https://kdjfabewdldvcrharzzp.supabase.co');
export const SUPABASE_PUBLIC_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || (import.meta.env.DEV ? '' : 'sb_publishable_GIxAtOdfUpDHxCShQ-nmkg_e7tXVmcb');

// Publishable key is safe for the browser. The secret/service_role key must NEVER appear here.
export const supabase = SUPABASE_URL && SUPABASE_PUBLIC_KEY
  ? createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;
