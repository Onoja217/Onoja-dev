import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || 'https://esueoyfmbaentkmlgnxx.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || 'sb_publishable_qZuesnGhFvMM3SIs66OSyg_X-_A2Sj2';

/**
 * Contact form integration is optional during local development and first deployment.
 * A missing environment configuration must not prevent the public portfolio from rendering.
 * Never use a Supabase service-role key in this client-side application.
 */
export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;
