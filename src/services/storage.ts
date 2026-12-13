import { MediaItem, WatchlistItem, UserStats } from '../types/media';

/**
 * How many episodes or chapters this title really has. 0 means the source did
 * not say, so the counter must not invent "1" and mark the title completed.
 */
export function getKnownTotal(media?: MediaItem | null): number {
  if (!media) return 0;
  const seasonSum = (media.seasons || []).reduce(
    (sum, season) => sum + (Number(season?.episodeCount) || 0),
    0
  );
  const counts = [
    Number(media.totalEpisodes) || 0,
    Number(media.totalChapters) || 0,
    seasonSum,
    (media.chapters || []).length,
  ];
  return Math.max(0, ...counts);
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
    if (nextTime >= prevTime) map.set(item.mediaId, item);
  }
  return [...map.values()].sort(
    (a, b) => (Date.parse(b.lastWatched || '') || 0) - (Date.parse(a.lastWatched || '') || 0)
  );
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

export function setStoredWatchlist(list: WatchlistItem[]): void {
  try {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list));
  } catch {}
}

export function checkAndUpdateStreak(): number {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    const today = new Date().toISOString().slice(0, 10);
    if (!raw) {
      localStorage.setItem(STREAK_KEY, JSON.stringify({ count: 1, lastDate: today }));
      return 1;
    }
    const data = JSON.parse(raw);
    if (data.lastDate === today) return data.count || 1;
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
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

  for (const item of watchlist) {
    const cat = item.media.category || 'movies';
    categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + 1;

    if (item.status === 'completed') completedCount++;
    else if (item.status === 'watching') inProgressCount++;

    if (cat === 'manhwa' || cat === 'manga') {
      chaptersRead += item.progress;
    } else if (cat === 'movies') {
      if (item.progress > 0 || item.status === 'completed') episodesWatched += 1;
    } else {
      episodesWatched += item.progress;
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
      chapterHours += item.progress * 0.12;
    } else if (cat === 'movies') {
      const watched = item.progress > 0 || item.status === 'completed' ? 1 : 0;
      movieHours += watched * ((runtime > 0 ? runtime : 110) / 60);
    } else {
      episodeHours += item.progress * ((runtime > 0 ? runtime : 25) / 60);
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
