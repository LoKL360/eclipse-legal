import { MediaItem, WatchlistItem } from '../types/media';
import { supabase } from './supabase';

const NOT_SET_UP = 'Cloud save needs Supabase. Add the URL and key, then rebuild.';

/**
 * The cloud stores your numbers only: id, status, counters and a small title
 * stub. The story, cast and chapter lists stay on the device. One row is a few
 * hundred bytes, so 500 MB holds tens of thousands of libraries.
 */
interface CloudMedia {
  id: string;
  source: string;
  sourceId?: string;
  title: string;
  poster?: string;
  year?: string | number;
  category: string;
  type: string;
  runtime?: number;
}

interface CloudItem {
  i: string;
  m: CloudMedia;
  s: string;
  p: number;
  t: number;
  sc?: number;
  se?: number;
  w?: string;
  c?: string;
  n?: string;
}

function toCloud(item: WatchlistItem): CloudItem {
  const m = item.media;
  return {
    i: item.mediaId,
    m: {
      id: m.id,
      source: m.source,
      sourceId: m.sourceId,
      title: m.title,
      poster: m.poster,
      year: m.year,
      category: m.category,
      type: m.type,
      runtime: m.runtime,
    },
    s: item.status,
    p: item.progress,
    t: item.total,
    sc: item.score,
    se: item.season,
    w: item.lastWatched,
    c: item.completedAt,
    n: item.notes,
  };
}

function fromCloud(raw: any): WatchlistItem | null {
  if (!raw) return null;
  // Rows written by older builds hold the full media object. Keep those as they are.
  if (raw.media && raw.mediaId) return raw as WatchlistItem;
  if (!raw.i || !raw.m) return null;
  return {
    mediaId: String(raw.i),
    media: raw.m as MediaItem,
    status: raw.s || 'watching',
    progress: Number(raw.p) || 0,
    total: Number(raw.t) || 0,
    season: raw.se,
    score: raw.sc,
    notes: raw.n,
    lastWatched: raw.w || new Date().toISOString(),
    completedAt: raw.c,
  };
}

/** The signed-in person's own library, saved in the `user_libraries` table. */
export async function pullCloudLibrary(userId: string): Promise<WatchlistItem[]> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { data, error } = await supabase
    .from('user_libraries')
    .select('items')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const rows = Array.isArray(data?.items) ? (data.items as any[]) : [];
  return rows.map(fromCloud).filter((x): x is WatchlistItem => Boolean(x));
}

export async function pushCloudLibrary(
  userId: string,
  items: WatchlistItem[]
): Promise<void> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { error } = await supabase.from('user_libraries').upsert(
    {
      user_id: userId,
      items: items.map(toCloud),
      updated_at: new Date().toISOString(),
    },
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
