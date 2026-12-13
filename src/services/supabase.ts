import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase is the only backend this build has. It stores the shared library
 * and the member list for the leaderboard.
 *
 * Set these in `.env.local` (and in GitHub → Settings → Secrets for the build):
 *   VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
 *   VITE_SUPABASE_ANON_KEY=YOUR-ANON-PUBLIC-KEY
 *
 * The anon key is public by design. Never put the service role key here.
 */
const url = String((import.meta as any).env?.VITE_SUPABASE_URL || '').trim();
const anonKey = String((import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '').trim();

export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey) : null;

export const isSupabaseReady = Boolean(supabase);
