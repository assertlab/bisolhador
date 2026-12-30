import { PostgrestClient } from '@supabase/postgrest-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// The app only calls RPCs, so this is the part of supabase-js that makes them, without auth,
// realtime and storage (~200 KB on every page). Schema and headers are the ones supabase-js sends.
export const supabase = new PostgrestClient(`${String(supabaseUrl).replace(/\/+$/, '')}/rest/v1`, {
  schema: 'public',
  headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` },
});
