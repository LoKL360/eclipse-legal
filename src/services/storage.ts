import { MediaItem, WatchlistItem, UserStats } from '../types/media';

/**
 * How many episodes or chapters this title really has. 0 means the source did
 * not say, so the counter must not invent "1" and mark the title completed.
 */
export function getKnownTotal(media?: MediaItem | null): number {
  if (!media) return 0;
  const isBook = media.category === 'manga' || media.category === 'manhwa' || media.type === 'manga';

  if (isBook) {
    // Chapters and episodes never mix. A book counts chapters only.
    const last = Math.floor(Number(media.totalChapters) || 0);
    const listed = (media.chapters || []).length;
    return Math.max(0, last, listed);
  }

  // A video title counts episodes only. `chapters` is ignored on purpose: an
  // anime that once carried a manga chapter list must not inherit it.
  const episodes = Math.floor(Number(media.totalEpisodes) || 0);
  const seasonSum = (media.seasons || []).reduce(
    (sum, season) => sum + (Number(season?.episodeCount) || 0),
    0
  );
  return Math.max(0, episodes, seasonSum);
}

/** Sets the total in the listed watchlist item and fixes a fake "1 of 1" completion. */
export function normaliseWatchItem(item: WatchlistItem): WatchlistItem {
  const known = getKnownTotal(item.media);
  if (known > 0) {
    const progress = Math.min(item.progress, known);
    const completed = progress >= known;
    if (item.total === known && item.progress === progress && completed === (item.status === 'completed')) {
      return item;
    }
    return {
      ...item,
      total: known,
      progress,
      status: completed ? 'completed' : item.status === 'completed' ? 'watching' : item.status,
    };
  }
  if (item.media.type === 'movie' || item.total > 1 || item.progress > 1) return item;
  // Old entry saved with the fallback total of 1. Keep it as in progress.
  return {
    ...item,
    total: Math.max(item.progress, 1),
    status: item.status === 'completed' ? 'watching' : item.status,
    completedAt: undefined,
  };
}

const WATCHLIST_KEY = 'eclipse_watchlist_v3';
const STREAK_KEY = 'eclipse_streak_v3';
const THEME_KEY = 'eclipse_theme';

/** Keep the newer copy of each title when two lists meet. */
export function mergeWatchlists(local: WatchlistItem[], remote: WatchlistItem[]): WatchlistItem[] {
  const map = new Map<string, WatchlistItem>();
  for (const item of [...local, ...remote]) {
    if (!item?.mediaId || !item.media) continue;
    const prev = map.get(item.mediaId);
    if (!prev) {
      map.set(item.mediaId, item);
      continue;
    }
    const prevTime = Date.parse(prev.lastWatched || '') || 0;
    const nextTime = Date.parse(item.lastWatched || '') || 0;
    if (nextTime >= prevTime) {
      // A cloud copy holds only the counts. Keep the fuller catalog data.
      const media = !item.media.description && prev.media.description ? prev.media : item.media;
      map.set(item.mediaId, { ...item, media });
    }
  }
  return [...map.values()].sort(
    (a, b) => (Date.parse(b.lastWatched || '') || 0) - (Date.parse(a.lastWatched || '') || 0)
  );
}

/**
 * Title details (cast, seasons, reviews) change slowly. Keep them for a week so
 * one open does not mean one more API call, and so the drawer opens at once.
 */
const DETAILS_KEY = 'eclipse_details_v1';
const DETAILS_TTL = 7 * 24 * 60 * 60 * 1000;
const DETAILS_MAX = 150;

type DetailsCache = Record<string, { at: number; item: MediaItem }>;

function readDetails(): DetailsCache {
  try {
    const raw = localStorage.getItem(DETAILS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? (parsed as DetailsCache) : {};
  } catch {
    return {};
  }
}

export function getCachedDetails(source: string, id: string): MediaItem | null {
  const entry = readDetails()[`${source}:${id}`];
  if (!entry?.item) return null;
  if (Date.now() - entry.at > DETAILS_TTL) return null;
  return entry.item;
}

export function setCachedDetails(source: string, id: string, item: MediaItem): void {
  try {
    const all = readDetails();
    all[`${source}:${id}`] = { at: Date.now(), item };
    const keys = Object.keys(all);
    if (keys.length > DETAILS_MAX) {
      keys
        .sort((a, b) => all[a].at - all[b].at)
        .slice(0, keys.length - DETAILS_MAX)
        .forEach((k) => delete all[k]);
    }
    localStorage.setItem(DETAILS_KEY, JSON.stringify(all));
  } catch {
    /* a full disk only means the cache is skipped */
  }
}

/** Remembers that this device already has the cloud copy at this stamp. */
export function getStoredStamp(userId: string): string | null {
  try {
    return localStorage.getItem(`eclipse_stamp_v1_${userId}`);
  } catch {
    return null;
  }
}

export function setStoredStamp(userId: string, stamp: string): void {
  try {
    localStorage.setItem(`eclipse_stamp_v1_${userId}`, stamp);
  } catch {}
}

/** One copy of a title, not two. Same name, year and type is the same work. */
export function dedupeWatchlist(list: WatchlistItem[]): WatchlistItem[] {
  const key = (item: WatchlistItem) =>
    `${item.media.type}|${String(item.media.year)}|${item.media.title
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')}`;
  const seen = new Set<string>();
  const out: WatchlistItem[] = [];
  for (const item of list) {
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

/** 12 -> "12h", 0.4 -> "0.4h". */
export function formatHours(hours: number): string {
  const value = Math.round((Number(hours) || 0) * 10) / 10;
  return `${Number.isInteger(value) ? value : value.toFixed(1)}h`;
}

export function getStoredTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {}
  return 'light';
}

export function setStoredTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
}

export function getStoredWatchlist(): WatchlistItem[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && item.mediaId && item.media && item.media.source);
  } catch {
    return [];
  }
}

/** Returns false when the device refuses the write (full disk, private mode). */
export function setStoredWatchlist(list: WatchlistItem[]): boolean {
  try {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** The local day, so a streak does not reset at the wrong hour. */
export function localDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function checkAndUpdateStreak(): number {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    const today = localDay();
    if (!raw) {
      localStorage.setItem(STREAK_KEY, JSON.stringify({ count: 1, lastDate: today }));
      return 1;
    }
    const data = JSON.parse(raw);
    if (data.lastDate === today) return data.count || 1;
    const yesterday = localDay(new Date(Date.now() - 86400000));
    const next = data.lastDate === yesterday ? (data.count || 1) + 1 : 1;
    localStorage.setItem(STREAK_KEY, JSON.stringify({ count: next, lastDate: today }));
    return next;
  } catch {
    return 1;
  }
}

export function calculateUserStats(watchlist: WatchlistItem[], streakDays: number): UserStats {
  let episodesWatched = 0;
  let chaptersRead = 0;
  let completedCount = 0;
  let inProgressCount = 0;
  const categoryBreakdown: Record<string, number> = {
    movies: 0,
    series: 0,
    anime: 0,
    manga: 0,
    manhwa: 0,
    kdrama: 0,
  };

  /** A count can never be bigger than the known total of the title. */
  const counted = (item: WatchlistItem) => {
    const progress = Math.max(0, Number(item.progress) || 0);
    const total = getKnownTotal(item.media);
    return total > 0 ? Math.min(progress, total) : progress;
  };

  for (const item of watchlist) {
    const cat = item.media.category || 'movies';
    categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + 1;

    if (item.status === 'completed') completedCount++;
    else if (item.status === 'watching') inProgressCount++;

    if (cat === 'manhwa' || cat === 'manga') {
      chaptersRead += counted(item);
    } else if (cat === 'movies') {
      if (item.progress > 0 || item.status === 'completed') episodesWatched += 1;
    } else {
      episodesWatched += counted(item);
    }
  }

  // Hours per title use the real runtime when the source gives one, so a 2h film
  // counts 2h and not a flat guess. A chapter is about 7 minutes.
  let movieHours = 0;
  let episodeHours = 0;
  let chapterHours = 0;
  for (const item of watchlist) {
    const cat = item.media.category || 'movies';
    const runtime = Number(item.media.runtime) || 0;
    if (cat === 'manhwa' || cat === 'manga') {
      chapterHours += counted(item) * 0.12;
    } else if (cat === 'movies') {
      const watched = item.progress > 0 || item.status === 'completed' ? 1 : 0;
      movieHours += watched * ((runtime > 0 ? runtime : 110) / 60);
    } else {
      episodeHours += counted(item) * ((runtime > 0 ? runtime : 25) / 60);
    }
  }
  const totalHoursWatched = Math.round((movieHours + episodeHours + chapterHours) * 10) / 10;
  const totalDaysWatched = Math.round((totalHoursWatched / 24) * 10) / 10;

  return {
    totalHoursWatched,
    totalDaysWatched,
    completedCount,
    inProgressCount,
    episodesWatched,
    chaptersRead,
    streakDays,
    categoryBreakdown,
  };
}
