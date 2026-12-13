import { supabase } from './supabase';

const NOT_SET_UP = 'Friends need Supabase. Add the URL and key, then rebuild.';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export interface Profile {
  userId: string;
  handle: string;
  name: string;
  hours: number;
  episodes: number;
  chapters: number;
  completed: number;
}

export function makeHandle(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return `ECL-${code}`;
}

function rowToProfile(row: any): Profile {
  return {
    userId: String(row.user_id),
    handle: String(row.handle || ''),
    name: String(row.display_name || row.handle || 'Reader'),
    hours: Number(row.hours) || 0,
    episodes: Number(row.episodes) || 0,
    chapters: Number(row.chapters) || 0,
    completed: Number(row.completed) || 0,
  };
}

export async function getMyProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id,handle,display_name,hours,episodes,chapters,completed')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return rowToProfile(data);
}

/** Makes the public user ID once per account. It never changes after that. */
export async function ensureProfile(userId: string, fallbackName: string): Promise<Profile> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const existing = await getMyProfile(userId);
  if (existing) return existing;

  for (let attempt = 0; attempt < 5; attempt++) {
    const handle = makeHandle();
    const { error } = await supabase.from('profiles').insert({
      user_id: userId,
      handle,
      display_name: fallbackName.slice(0, 24) || 'Reader',
    });
    if (!error) {
      const made = await getMyProfile(userId);
      if (made) return made;
    } else if (!/duplicate|unique|already/i.test(error.message)) {
      throw new Error(error.message);
    }
  }
  throw new Error('Could not make your user ID. Please try again.');
}

export async function pushProfileStats(
  userId: string,
  stats: { name: string; hours: number; episodes: number; chapters: number; completed: number }
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('profiles')
    .update({
      display_name: stats.name.slice(0, 24),
      hours: stats.hours,
      episodes: stats.episodes,
      chapters: stats.chapters,
      completed: stats.completed,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

/** Finds a person by their user ID. Any case works, with or without the dash. */
export async function searchProfiles(query: string): Promise<Profile[]> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const clean = query.trim().toUpperCase().replace(/\s+/g, '');
  if (clean.length < 4) return [];
  const withPrefix = clean.startsWith('ECL') ? clean : `ECL-${clean}`;
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id,handle,display_name,hours,episodes,chapters,completed')
    .or(`handle.eq.${withPrefix},handle.ilike.%${clean}%,display_name.ilike.%${query.trim()}%`)
    .limit(5);
  if (error) throw new Error(error.message);
  return (data || []).map(rowToProfile);
}

/** One side is enough: the friend does not have to accept. */
export async function addFriend(ownerId: string, friendId: string): Promise<void> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { error } = await supabase
    .from('friends')
    .insert({ owner_id: ownerId, friend_id: friendId });
  if (error && !/duplicate|unique/i.test(error.message)) throw new Error(error.message);
}

export async function removeFriend(ownerId: string, friendId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('friends')
    .delete()
    .eq('owner_id', ownerId)
    .eq('friend_id', friendId);
  if (error) throw new Error(error.message);
}

export async function listFriends(ownerId: string): Promise<Profile[]> {
  if (!supabase) return [];
  const { data: links, error } = await supabase
    .from('friends')
    .select('friend_id')
    .eq('owner_id', ownerId);
  if (error || !links?.length) return [];
  const ids = links.map((l: any) => String(l.friend_id));
  const { data, error: second } = await supabase
    .from('profiles')
    .select('user_id,handle,display_name,hours,episodes,chapters,completed')
    .in('user_id', ids);
  if (second || !data) return [];
  const order = new Map(ids.map((id, index) => [id, index]));
  return data
    .map(rowToProfile)
    .sort((a, b) => (order.get(a.userId) ?? 0) - (order.get(b.userId) ?? 0));
}
