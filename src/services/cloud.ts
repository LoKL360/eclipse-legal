import { WatchlistItem } from '../types/media';
import { supabase } from './supabase';

const NOT_SET_UP = 'Cloud save needs Supabase. Add the URL and key, then rebuild.';

/** The signed-in person's own library, saved in the `user_libraries` table. */
export async function pullCloudLibrary(userId: string): Promise<WatchlistItem[]> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { data, error } = await supabase
    .from('user_libraries')
    .select('items')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Array.isArray(data?.items) ? (data.items as WatchlistItem[]) : [];
}

export async function pushCloudLibrary(
  userId: string,
  items: WatchlistItem[]
): Promise<void> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { error } = await supabase.from('user_libraries').upsert(
    { user_id: userId, items, updated_at: new Date().toISOString() },
    { onConflict: 'user_id' }
  );
  if (error) throw new Error(error.message);
}

/** Only the timestamp, to skip big reads when nothing changed. */
export async function pullCloudStamp(userId: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_libraries')
    .select('updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data?.updated_at) return null;
  return String(data.updated_at);
}

export async function clearCloudLibrary(userId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('user_libraries').update({ items: [] }).eq('user_id', userId);
}
