import { MediaCategory, MediaItem, MediaSourceType } from '../types/media';
import { getCachedDetails, setCachedDetails } from './storage';

/**
 * Browser-only data layer.
 *
 * The app has no server. Every request goes straight from the browser to a
 * public API: TMDB, AniList and MangaDex all allow cross-origin calls.
 * That means no hosting bill, no key on a server, and no rate limit shared
 * with other people.
 *
 * The one thing a browser cannot do is read another site's headers, so the
 * live source health check is gone. All players are listed and the user picks
 * one.
 */

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_W500 = 'https://image.tmdb.org/t/p/w500';
const TMDB_IMG_W185 = 'https://image.tmdb.org/t/p/w185';
const TMDB_IMG_ORIG = 'https://image.tmdb.org/t/p/original';
const TMDB_IMG_W1280 = 'https://image.tmdb.org/t/p/w1280';
const ANILIST_URL = 'https://graphql.anilist.co';
const MANGADEX_BASE = 'https://api.mangadex.org';

// A free public key, used only when the visitor has not set their own. Each
// visitor should set one in the browser: see getTmdbKey / setTmdbKey.
const FALLBACK_TMDB_KEY = '15d2ea6d0dc1d476efbca3eba2b9bbfb';
const TMDB_KEY_STORAGE = 'eclipse_tmdb_key_v1';

export function getTmdbKey(): string {
  try {
    const own = localStorage.getItem(TMDB_KEY_STORAGE);
    if (own && own.trim()) return own.trim();
  } catch {}
  const fromBuild = (import.meta as any).env?.VITE_TMDB_KEY;
  return (fromBuild && String(fromBuild).trim()) || FALLBACK_TMDB_KEY;
}

export function setTmdbKey(key: string): void {
  try {
    if (key && key.trim()) localStorage.setItem(TMDB_KEY_STORAGE, key.trim());
    else localStorage.removeItem(TMDB_KEY_STORAGE);
  } catch {}
}

/**
 * Chapter pages load straight from the MangaDex CDN. Covers do not: Chrome
 * blocks them from other sites, so a cover goes through the small proxy.
 */
export function proxyImgUrl(raw: string): string {
  if (!raw) return '';
  if (!raw.includes('uploads.mangadex.org')) return raw;
  const proxy = String((import.meta as any).env?.VITE_MANGADEX_PROXY || '').trim();
  if (proxy) return `${proxy}/img?url=${encodeURIComponent(raw)}`;
  if ((import.meta as any).env?.DEV) {
    // Local stand-in, handled by the Vite dev server.
    return `/mdcovers${raw.slice('https://uploads.mangadex.org'.length)}`;
  }
  return raw;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}
const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached(key: string, data: unknown, ttlMs = CACHE_TTL_MS): void {
  if (cache.size > 300) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  cache.set(key, { expiresAt: Date.now() + ttlMs, data });
}

async function fetchJson(url: string, init?: RequestInit, timeoutMs = 12000): Promise<any> {
  const method = (init?.method || 'GET').toUpperCase();
  const key = method === 'GET' ? `json:${url}` : `json:${method}:${url}:${String(init?.body || '')}`;
  const hit = getCached<any>(key);
  if (hit) return hit;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    setCached(key, data);
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function tmdb(path: string, params: Record<string, string> = {}): Promise<any> {
  const query = new URLSearchParams({ api_key: getTmdbKey(), ...params });
  return fetchJson(`${TMDB_BASE}${path}?${query.toString()}`);
}

function anilist(query: string, variables: Record<string, unknown>): Promise<any> {
  return fetchJson(ANILIST_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
}

/**
 * MangaDex does not allow browser calls, so it goes through a small proxy:
 * the Supabase function in production, the Vite dev proxy locally.
 */
const MANGADEX_PROXY = String(
  (import.meta as any).env?.VITE_MANGADEX_PROXY ||
    ((import.meta as any).env?.DEV ? '/mdx' : '')
).trim();

function mangadex(path: string): Promise<any> {
  return fetchJson(MANGADEX_PROXY ? `${MANGADEX_PROXY}${path}` : `${MANGADEX_BASE}${path}`);
}

const titleKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

function stripHtml(value?: string | null): string {
  if (!value) return '';
  return String(value)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------
// Normalisers (same shape as the server version)
// ---------------------------------------------------------------------------

const TMDB_GENRE_MAP: Record<number, string> = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
  27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
  10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western',
  10759: 'Action & Adventure', 10762: 'Kids', 10763: 'News', 10764: 'Reality',
  10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10767: 'Talk', 10768: 'War & Politics',
};

function normalizeTMDBItem(
  item: any,
  forcedCategory?: 'movies' | 'series' | 'kdrama' | 'anime' | 'india'
): MediaItem {
  const isMovie =
    forcedCategory === 'movies' || item.media_type === 'movie' || Boolean(item.title && !item.name);
  const originCountry: string[] = item.origin_country || [];
  const genreIds: number[] = item.genre_ids || (item.genres || []).map((g: any) => g.id);

  let category: 'movies' | 'series' | 'kdrama' | 'anime' =
    forcedCategory === 'india'
      ? isMovie
        ? 'movies'
        : 'series'
      : forcedCategory || (isMovie ? 'movies' : 'series');
  if (!forcedCategory && !isMovie) {
    if (genreIds.includes(16) && item.original_language === 'ja') {
      category = 'anime';
    } else if (
      !genreIds.includes(16) &&
      (originCountry.some((c) => ['KR', 'CN', 'TW', 'TH'].includes(c)) ||
        ['ko', 'th', 'zh'].includes(item.original_language))
    ) {
      category = 'kdrama';
    }
  }

  const genres = item.genres
    ? item.genres.map((g: any) => g.name).filter(Boolean)
    : genreIds.map((id) => TMDB_GENRE_MAP[id]).filter(Boolean);

  const releaseDate = item.release_date || item.first_air_date || '';
  const year = releaseDate ? releaseDate.slice(0, 4) : '';
  const score =
    typeof item.vote_average === 'number' && item.vote_average > 0
      ? Number(item.vote_average.toFixed(1))
      : null;

  return {
    id: `tmdb-${isMovie ? 'movie' : 'tv'}-${item.id}`,
    source: isMovie ? 'tmdb-movie' : 'tmdb-tv',
    sourceId: String(item.id),
    tmdbId: item.id,
    title: item.title || item.name || 'Untitled',
    originalTitle: item.original_title || item.original_name || '',
    category,
    type: isMovie ? 'movie' : 'tv',
    poster: item.poster_path ? `${TMDB_IMG_W500}${item.poster_path}` : '',
    backdrop: item.backdrop_path ? `${TMDB_IMG_W1280}${item.backdrop_path}` : '',
    description: item.overview || '',
    score: score ?? 'NR',
    genres: genres.length > 0 ? genres.slice(0, 4) : [isMovie ? 'Feature Film' : 'Series'],
    year: year || '—',
    totalEpisodes: item.number_of_episodes || undefined,
    totalSeasons: item.number_of_seasons || undefined,
  };
}

function normalizeAniListAnime(item: any): MediaItem {
  const title =
    item.title?.english || item.title?.romaji || item.title?.native || 'Untitled Anime';
  const score =
    typeof item.averageScore === 'number' && item.averageScore > 0
      ? Number((item.averageScore / 10).toFixed(1))
      : 'NR';

  return {
    id: `anilist-anime-${item.id}`,
    source: 'anilist-anime',
    sourceId: String(item.id),
    malId: item.idMal || undefined,
    title,
    originalTitle: item.title?.native || item.title?.romaji || '',
    category: 'anime',
    type: item.format === 'MOVIE' ? 'movie' : 'tv',
    poster: item.coverImage?.extraLarge || item.coverImage?.large || '',
    backdrop: item.bannerImage || item.coverImage?.extraLarge || '',
    description: stripHtml(item.description),
    score,
    genres: (item.genres || []).slice(0, 4),
    year: item.seasonYear || item.startDate?.year || '—',
    // Never invent a count. Airing shows report the episodes that exist; a show
    // with no count stays unknown, so the counter cannot show a fake total.
    totalEpisodes:
      Number(item.episodes) > 0
        ? Number(item.episodes)
        : Number(item.nextAiringEpisode?.episode) > 1
          ? Number(item.nextAiringEpisode.episode) - 1
          : undefined,
    runtime: Number(item.duration) > 0 ? Number(item.duration) : undefined,
    status: item.status || '',
    studio: item.studios?.nodes?.[0]?.name || '',
    trailerYoutubeId: item.trailer?.site === 'youtube' ? item.trailer.id : undefined,
  };
}

function normalizeMangaDexItem(manga: any, kind: 'manhwa' | 'manga' = 'manhwa'): MediaItem {
  const attrs = manga.attributes || {};
  const titleObj = attrs.title || {};
  const altTitles: Record<string, string>[] = attrs.altTitles || [];
  const englishAlt = altTitles.find((t) => t.en)?.en;
  const title =
    titleObj.en || englishAlt || titleObj['ko-ro'] || Object.values(titleObj)[0] || 'Untitled Manhwa';

  const descObj = attrs.description || {};
  const description = descObj.en || Object.values(descObj)[0] || '';

  const coverRel = (manga.relationships || []).find((r: any) => r.type === 'cover_art');
  // MangaDex covers live at <fileName>.256.jpg; fileName already has its
  // own extension, so the double extension here is correct. 256 px is enough
  // for a card and about a third of the data of 512 px.
  const fileName = coverRel?.attributes?.fileName;
  const rawCover = fileName ? `https://uploads.mangadex.org/covers/${manga.id}/${fileName}.256.jpg` : '';

  const tags = (attrs.tags || [])
    .filter((t: any) => t.attributes?.group === 'genre' || t.attributes?.group === 'theme')
    .map((t: any) => t.attributes?.name?.en)
    .filter(Boolean)
    .slice(0, 4);

  const authorRel = (manga.relationships || []).find((r: any) => r.type === 'author');
  const artistRel = (manga.relationships || []).find((r: any) => r.type === 'artist');

  return {
    id: `mangadex-${kind}-${manga.id}`,
    source: kind === 'manga' ? 'mangadex-manga' : 'mangadex-manhwa',
    sourceId: manga.id,
    mangadexId: manga.id,
    title,
    originalTitle: altTitles.find((t) => t.ko)?.ko || titleObj['ko-ro'] || '',
    category: kind,
    type: 'manga',
    poster: proxyImgUrl(rawCover),
    backdrop: proxyImgUrl(rawCover),
    description: String(description).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'),
    score: 'NR',
    genres: tags.length > 0 ? tags : [kind === 'manga' ? 'Manga' : 'Manhwa'],
    year: attrs.year || '—',
    totalChapters: attrs.lastChapter ? Number(attrs.lastChapter) || undefined : undefined,
    status: attrs.status || '',
    author: authorRel?.attributes?.name || '',
    artist: artistRel?.attributes?.name || '',
  };
}

function isReleasedTMDBItem(r: any, todayIso = new Date().toISOString().slice(0, 10)): boolean {
  if (!r?.poster_path) return false;
  const releaseDate: string | undefined = r.release_date || r.first_air_date;
  if (!releaseDate || releaseDate > todayIso) return false;
  return (r.vote_count || 0) > 0;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export interface CatalogResponse {
  items: MediaItem[];
  sections?: {
    movies: MediaItem[];
    series: MediaItem[];
    anime: MediaItem[];
    manhwa: MediaItem[];
    manga: MediaItem[];
    kdrama: MediaItem[];
  };
  page: number;
  category: string;
}

async function fetchTMDBMovies(page = 1): Promise<MediaItem[]> {
  const url =
    page === 1 ? '/trending/movie/week' : '/movie/popular';
  const data = await tmdb(url, { page: String(page) });
  return (data?.results || [])
    .filter((r: any) => isReleasedTMDBItem(r))
    .map((r: any) => normalizeTMDBItem(r, 'movies'));
}

async function fetchTMDBSeries(page = 1): Promise<MediaItem[]> {
  const url = page === 1 ? '/trending/tv/week' : '/tv/popular';
  const data = await tmdb(url, { page: String(page) });
  return (data?.results || [])
    .filter(
      (r: any) =>
        isReleasedTMDBItem(r) && !(r.genre_ids || []).includes(16) && r.original_language !== 'ko'
    )
    .map((r: any) => normalizeTMDBItem(r, 'series'));
}

async function fetchTMDBKDrama(page = 1): Promise<MediaItem[]> {
  const data = await tmdb('/discover/tv', {
    with_origin_country: 'KR|CN|TW|JP|TH',
    without_genres: '16',
    sort_by: 'popularity.desc',
    page: String(page),
  });
  return (data?.results || [])
    .filter((r: any) => isReleasedTMDBItem(r))
    .map((r: any) => normalizeTMDBItem(r, 'kdrama'));
}

/** Indian films and series, optionally in one regional language. */
async function fetchTMDBIndia(page = 1, language = 'all'): Promise<MediaItem[]> {
  const base: Record<string, string> = {
    with_origin_country: 'IN',
    without_genres: '16',
    sort_by: 'popularity.desc',
    page: String(page),
  };
  if (language && language !== 'all') base.with_original_language = language;

  const [tvData, movieData] = await Promise.all([
    tmdb('/discover/tv', base),
    tmdb('/discover/movie', base),
  ]);

  const tv = (tvData?.results || [])
    .filter((r: any) => isReleasedTMDBItem(r))
    .map((r: any) => normalizeTMDBItem(r, 'india'));
  const movies = (movieData?.results || [])
    .filter((r: any) => isReleasedTMDBItem(r))
    .map((r: any) => normalizeTMDBItem(r, 'india'));

  const items: MediaItem[] = [];
  for (let i = 0; i < Math.max(tv.length, movies.length) && items.length < 40; i++) {
    if (movies[i]) items.push(movies[i]);
    if (tv[i]) items.push(tv[i]);
  }
  return items;
}

const ANIME_CARD_FIELDS = `
  id
  idMal
  format
  status
  title { romaji english native }
  coverImage { extraLarge large }
  bannerImage
  description(asHtml: false)
  averageScore
  genres
  seasonYear
  startDate { year }
  episodes
  duration
  nextAiringEpisode { episode }
  popularity
  studios(isMain: true) { nodes { name } }
  trailer { id site }
`;

async function fetchAniListAnime(page = 1, perPage = 20): Promise<MediaItem[]> {
  const query = `
    query ($page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        media(type: ANIME, sort: [TRENDING_DESC, POPULARITY_DESC], isAdult: false) {
          ${ANIME_CARD_FIELDS}
        }
      }
    }
  `;
  const data = await anilist(query, { page, perPage });
  return (data?.data?.Page?.media || [])
    .filter((m: any) => m.coverImage?.extraLarge || m.coverImage?.large)
    .map(normalizeAniListAnime);
}

async function fetchMangaDexReadable(
  page = 1,
  limit = 20,
  kind: 'manhwa' | 'manga' = 'manhwa'
): Promise<MediaItem[]> {
  const offset = (page - 1) * limit;
  const origin = kind === 'manga' ? 'ja' : 'ko';
  const data = await mangadex(
    `/manga?limit=${limit}&offset=${offset}&originalLanguage[]=${origin}&hasAvailableChapters=true` +
      `&order[followedCount]=desc&contentRating[]=safe&contentRating[]=suggestive` +
      `&includes[]=cover_art&includes[]=author&includes[]=artist`
  );
  return (data?.data || [])
    .map((m: any) => normalizeMangaDexItem(m, kind))
    .filter((m: MediaItem) => Boolean(m.poster));
}

function blend(groups: MediaItem[][], limit: number): MediaItem[] {
  const out: MediaItem[] = [];
  const seen = new Set<string>();
  const longest = Math.max(...groups.map((g) => g.length), 0);
  for (let i = 0; i < longest && out.length < limit; i++) {
    for (const group of groups) {
      const item = group[i];
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export async function fetchCatalog(
  category: MediaCategory = 'all',
  page = 1,
  language?: string
): Promise<CatalogResponse> {
  if (category === 'movies') {
    return { items: await fetchTMDBMovies(page), page, category };
  }
  if (category === 'series') {
    return { items: await fetchTMDBSeries(page), page, category };
  }
  if (category === 'kdrama') {
    return { items: await fetchTMDBKDrama(page), page, category };
  }
  if (category === 'india') {
    return { items: await fetchTMDBIndia(page, language), page, category };
  }
  if (category === 'anime') {
    return { items: await fetchAniListAnime(page, 20), page, category };
  }
  if (category === 'manhwa') {
    return { items: await fetchMangaDexReadable(page, 20, 'manhwa'), page, category };
  }
  if (category === 'manga') {
    return { items: await fetchMangaDexReadable(page, 20, 'manga'), page, category };
  }

  // Books are not part of this app. Mixing a manhwa into "All" gave titles
  // that looked like an anime but counted chapters.
  const [movies, series, anime, kdrama] = await Promise.all([
    fetchTMDBMovies(page),
    fetchTMDBSeries(page),
    fetchAniListAnime(page, 12),
    fetchTMDBKDrama(page),
  ]);
  const sections = { movies, series, anime, manhwa: [], manga: [], kdrama };
  return { items: blend([movies, series, anime, kdrama], 42), sections, page, category };
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export async function searchMedia(query: string, category: MediaCategory = 'all'): Promise<MediaItem[]> {
  const q = query.trim();
  if (!q) return [];
  const key = `search:${category}:${q.toLowerCase()}`;
  const hit = getCached<MediaItem[]>(key);
  if (hit) return hit;

  const tasks: Promise<MediaItem[]>[] = [];

  if (['all', 'movies', 'series', 'kdrama', 'india'].includes(category)) {
    tasks.push(
      tmdb('/search/multi', { query: q, include_adult: 'false' }).then((d) =>
        (d?.results || [])
          .filter((r: any) => (r.media_type === 'movie' || r.media_type === 'tv') && r.poster_path)
          .slice(0, 12)
          .map((r: any) => normalizeTMDBItem(r))
          .filter((item: MediaItem) => category === 'all' || category === 'india' || item.category === category)
      )
    );
  }

  if (category === 'all' || category === 'anime') {
    const query2 = `
      query ($search: String) {
        Page(page: 1, perPage: 10) {
          media(type: ANIME, search: $search, isAdult: false, sort: POPULARITY_DESC) {
            ${ANIME_CARD_FIELDS}
          }
        }
      }
    `;
    tasks.push(
      anilist(query2, { search: q }).then((d: any) =>
        (d?.data?.Page?.media || []).map(normalizeAniListAnime)
      )
    );
  }

  // MangaDex only when the caller asks for books by name. The All tab and the
  // search box stay clean, so "Solo Leveling" cannot return the 200-chapter
  // manhwa next to the 12-episode anime with no way to tell them apart.
  if (['manhwa', 'manga'].includes(category)) {
    tasks.push(
      mangadex(
        `/manga?title=${encodeURIComponent(q)}&limit=20&availableTranslatedLanguage[]=en` +
          `&contentRating[]=safe&contentRating[]=suggestive&includes[]=cover_art` +
          `&includes[]=author&includes[]=artist&order[relevance]=desc`
      ).then((d) =>
        (d?.data || [])
          .map((m: any) =>
            normalizeMangaDexItem(m, m.attributes?.originalLanguage === 'ja' ? 'manga' : 'manhwa')
          )
          .filter((m: MediaItem) => Boolean(m.poster) && (category === 'all' || m.category === category))
      )
    );
  }

  const groups = await Promise.all(tasks);
  const qKey = titleKey(q);
  const relevance = (title: string) => {
    const t = titleKey(title || '');
    if (!t) return 4;
    if (t === qKey) return 0;
    if (t.startsWith(qKey)) return 1;
    if (t.includes(qKey)) return 2;
    return 3;
  };
  const merged = groups.flat().sort((a, b) => relevance(a.title) - relevance(b.title));

  const seen = new Set<string>();
  const unique = merged.filter((item) => {
    const k = `${item.category}:${titleKey(item.title)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  setCached(key, unique, 3 * 60 * 1000);
  return unique;
}

// ---------------------------------------------------------------------------
// Details
// ---------------------------------------------------------------------------

export interface TmdbResolution {
  tmdbId: number;
  matchedTitle?: string;
  /** TMDB season that holds this anime arc. */
  tmdbSeason?: number;
  /** Episodes to add: this title's episode 1 is TMDB episode episodeBase + 1. */
  episodeBase?: number;
  episodeCount?: number;
}

function sameTitle(a: string, b: string): boolean {
  const na = titleKey(a);
  const nb = titleKey(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const [short, long] = na.length <= nb.length ? [na, nb] : [nb, na];
  return short.length >= 8 && long.includes(short);
}

/** "Tokyo Revengers: Tenjiku Arc" -> "Tokyo Revengers". */
function animeBaseTitle(title: string): string {
  const cleaned = title
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(final\s+season|season\s*\d+|part\s*\d+|\d+(st|nd|rd|th)\s+season)\b/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const colon = cleaned.indexOf(':');
  return (colon > 0 ? cleaned.slice(0, colon) : cleaned).trim();
}

async function searchTmdbTitle(title: string, mediaType: 'tv' | 'movie', year?: number | string) {
  const cleanTitle = title.replace(/\([^)]*\)/g, '').replace(/Season\s*\d+/gi, '').trim();
  const wantedYear = Number(year) || 0;
  const data = await tmdb(`/search/${mediaType}`, { query: cleanTitle, include_adult: 'false' });
  const candidates: any[] = data?.results || [];
  const scored = candidates
    .map((item: any) => {
      const itemTitle = item.title || item.name || '';
      const original = item.original_title || item.original_name || '';
      if (!sameTitle(itemTitle, cleanTitle) && !sameTitle(original, cleanTitle)) return null;
      const itemYear = Number((item.release_date || item.first_air_date || '').slice(0, 4)) || 0;
      if (wantedYear && itemYear && Math.abs(itemYear - wantedYear) > 1) return null;
      const score =
        (titleKey(itemTitle) === titleKey(cleanTitle) ? 4 : 0) +
        (original && titleKey(original) === titleKey(cleanTitle) ? 2 : 0) +
        (wantedYear && itemYear === wantedYear ? 3 : 0) +
        (item.vote_count || 0) / 100000;
      return { item, score };
    })
    .filter(Boolean) as Array<{ item: any; score: number }>;
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.item || null;
}

async function resolveAnimeSeries(
  title: string,
  mediaType: 'tv' | 'movie',
  year?: number | string
): Promise<{ tmdbId: number; matchedTitle: string } | null> {
  const exact = await searchTmdbTitle(title, mediaType, year);
  if (exact?.id) return { tmdbId: exact.id, matchedTitle: exact.title || exact.name || title };

  const base = animeBaseTitle(title);
  if (!base || titleKey(base).length < 6) return null;

  const data = await tmdb(`/search/${mediaType}`, { query: base, include_adult: 'false' });
  const candidates: any[] = (data?.results || []).filter((item: any) => {
    const names = [item.title, item.name, item.original_title, item.original_name].filter(Boolean);
    if (!names.some((name: string) => sameTitle(name, base))) return false;
    if (mediaType === 'tv' && !(item.genre_ids || []).includes(16)) return false;
    return true;
  });
  candidates.sort((a: any, b: any) => (b.vote_count || 0) - (a.vote_count || 0));
  const best = candidates[0];
  if (!best) return null;
  return { tmdbId: best.id, matchedTitle: best.title || best.name || base };
}

/**
 * Where an anime arc really lives in TMDB: which season, and the episode
 * offset. Episode 1 of the arc is TMDB episode episodeBase + 1.
 */
export async function resolveAnimeTmdbMapping(
  title: string,
  mediaType: 'tv' | 'movie',
  year?: number | string,
  startDate?: { year?: number; month?: number; day?: number } | null,
  totalEpisodes?: number
): Promise<TmdbResolution | null> {
  const startYear = Number(year) || Number(startDate?.year) || 0;
  const series = await resolveAnimeSeries(title, mediaType, startYear || undefined);
  if (!series) return null;
  if (mediaType === 'movie') {
    return {
      tmdbId: series.tmdbId,
      matchedTitle: series.matchedTitle,
      tmdbSeason: 0,
      episodeBase: 0,
      episodeCount: 1,
    };
  }

  const show = await tmdb(`/tv/${series.tmdbId}`);
  const seasons: any[] = (show?.seasons || []).filter((s: any) => s.season_number > 0).slice(0, 8);
  let best: { season: number; first: any; score: number } | null = null;

  for (const season of seasons) {
    const epData = await tmdb(`/tv/${series.tmdbId}/season/${season.season_number}`);
    const episodes: any[] = epData?.episodes || [];
    const inYear = episodes.filter(
      (e: any) => startYear && Number((e.air_date || '').slice(0, 4)) === startYear
    );
    if (inYear.length === 0) continue;

    let first = inYear[0];
    if (startDate?.month) {
      const wanted = Date.UTC(startYear, startDate.month - 1, startDate.day || 1);
      const after = episodes.filter(
        (e: any) => e.air_date && Date.parse(e.air_date) >= wanted - 7 * 86400000
      );
      if (after.length > 0) first = after[0];
    }

    const score = Math.abs(inYear.length - (totalEpisodes || inYear.length));
    if (!best || score < best.score) best = { season: season.season_number, first, score };
  }

  return best
    ? {
        tmdbId: series.tmdbId,
        matchedTitle: series.matchedTitle,
        tmdbSeason: best.season,
        episodeBase: Math.max(0, (Number(best.first.episode_number) || 1) - 1),
        episodeCount: totalEpisodes || 12,
      }
    : {
        tmdbId: series.tmdbId,
        matchedTitle: series.matchedTitle,
        tmdbSeason: 1,
        episodeBase: 0,
        episodeCount: totalEpisodes || 12,
      };
}

/** Same call the player makes when a title has no TMDB id yet. */
export async function resolveTmdbId(
  title: string,
  type: 'tv' | 'movie' = 'tv',
  year?: string | number,
  episodes?: number
): Promise<TmdbResolution | null> {
  return resolveAnimeTmdbMapping(title, type, year, null, episodes);
}

async function fetchTmdbDetails(source: MediaSourceType, id: string): Promise<MediaItem> {
  const tmdbType = source === 'tmdb-movie' ? 'movie' : 'tv';
  const data = await tmdb(`/${tmdbType}/${encodeURIComponent(id)}`, {
    append_to_response: 'credits,videos,recommendations,reviews',
  });
  if (!data) throw new Error('Title not found');

  const base = normalizeTMDBItem(data, tmdbType === 'movie' ? 'movies' : undefined);
  const cast = (data.credits?.cast || []).slice(0, 14).map((c: any) => ({
    id: String(c.id),
    name: c.name,
    character: c.character || '',
    image: c.profile_path ? `${TMDB_IMG_W185}${c.profile_path}` : '',
    role: c.known_for_department || 'Acting',
  }));

  const directors = (data.credits?.crew || [])
    .filter((c: any) => c.job === 'Director' || c.job === 'Creator')
    .map((c: any) => c.name);
  const creators = (data.created_by || []).map((c: any) => c.name);

  const trailer = (data.videos?.results || []).find(
    (v: any) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')
  );

  const seasons = (data.seasons || [])
    .filter((s: any) => s.season_number > 0)
    .map((s: any) => ({
      seasonNumber: s.season_number,
      name: s.name || `Season ${s.season_number}`,
      episodeCount: s.episode_count || 1,
      airDate: s.air_date || '',
      poster: s.poster_path ? `${TMDB_IMG_W500}${s.poster_path}` : '',
    }));

  const recommendations = (data.recommendations?.results || [])
    .filter((r: any) => r.poster_path)
    .slice(0, 8)
    .map((r: any) => normalizeTMDBItem(r));

  // TMDB often leaves episode_run_time empty for a show, but the last aired
  // episode carries the real per-episode length. Without it every episode
  // would count as the 25 minute guess.
  const runtime =
    Number(data.runtime) ||
    Number(data.episode_run_time?.[0]) ||
    Number(data.last_episode_to_air?.runtime) ||
    undefined;

  const reviews = (data.reviews?.results || [])
    .map((r: any) => ({
      author: String(r.author || 'Guest').slice(0, 40),
      rating:
        typeof r.author_details?.rating === 'number' ? r.author_details.rating : undefined,
      content: stripHtml(String(r.content || '')).slice(0, 900),
      createdAt: String(r.created_at || '').slice(0, 10),
    }))
    .filter((r: any) => r.content.length > 80)
    .slice(0, 4);

  return {
    ...base,
    tagline: data.tagline || '',
    status: data.status || '',
    runtime,
    voteCount: data.vote_count || 0,
    directorOrCreator: [...new Set([...directors, ...creators])].slice(0, 3).join(', '),
    cast,
    seasons,
    trailerYoutubeId: trailer?.key || undefined,
    recommendations,
    reviews,
  };
}

async function fetchAniListDetails(id: string): Promise<MediaItem> {
  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        id idMal format status duration
        title { romaji english native }
        coverImage { extraLarge large }
        bannerImage
        description(asHtml: false)
        averageScore meanScore popularity
        genres season seasonYear
        startDate { year month day }
        episodes
        nextAiringEpisode { episode }
        studios(isMain: true) { nodes { name } }
        trailer { id site }
        characters(sort: [ROLE, RELEVANCE], perPage: 12) {
          edges {
            role
            node { id name { full } image { large medium } }
            voiceActors(language: JAPANESE, sort: RELEVANCE) {
              id
              name { full }
              image { large medium }
            }
          }
        }
        reviews(page: 1, perPage: 4, sort: RATING_DESC) {
          nodes { id summary score createdAt user { name } }
        }
        recommendations(perPage: 8, sort: RATING_DESC) {
          nodes {
            mediaRecommendation {
              id idMal format status
              title { romaji english native }
              coverImage { extraLarge large }
              bannerImage
              description(asHtml: false)
              averageScore genres seasonYear startDate { year }
              episodes popularity
              studios(isMain: true) { nodes { name } }
            }
          }
        }
      }
    }
  `;
  const data = await anilist(query, { id: Number(id) });
  const m = data?.data?.Media;
  if (!m) throw new Error('Anime not found');

  const base = normalizeAniListAnime(m);
  const mapping = await resolveAnimeTmdbMapping(
    m.title?.english || m.title?.romaji || base.title,
    m.format === 'MOVIE' ? 'movie' : 'tv',
    m.seasonYear || m.startDate?.year,
    m.startDate,
    base.totalEpisodes
  );

  const cast = (m.characters?.edges || []).map((edge: any) => {
    const va = edge.voiceActors?.[0];
    return {
      id: String(edge.node?.id || ''),
      name: va?.name?.full || edge.node?.name?.full || 'Unknown',
      character: edge.node?.name?.full || '',
      image: edge.node?.image?.large || edge.node?.image?.medium || '',
      vaImage: va?.image?.large || va?.image?.medium || '',
      role: edge.role === 'MAIN' ? 'Main' : 'Supporting',
    };
  });

  // AniList reviews score out of 100. The short summary reads better than a
  // 20,000 character body cut in the middle of a sentence.
  const reviews = (m.reviews?.nodes || [])
    .map((r: any) => ({
      author: String(r.user?.name || 'Guest').slice(0, 40),
      rating: typeof r.score === 'number' && r.score > 0 ? Math.round(r.score) / 10 : undefined,
      content: stripHtml(String(r.summary || '')).replace(/\s+/g, ' ').slice(0, 900),
      createdAt: Number(r.createdAt)
        ? new Date(Number(r.createdAt) * 1000).toISOString().slice(0, 10)
        : '',
    }))
    .filter((r: any) => r.content.length > 80)
    .slice(0, 4);

  const recommendations = (m.recommendations?.nodes || [])
    .map((n: any) => n.mediaRecommendation)
    .filter((r: any) => r && (r.coverImage?.extraLarge || r.coverImage?.large))
    .map(normalizeAniListAnime);

  return {
    ...base,
    tmdbId: mapping?.tmdbId,
    tmdbSeason: mapping?.tmdbSeason,
    episodeBase: mapping?.episodeBase,
    backdrop: base.backdrop || base.poster,
    runtime: Number(m.duration) > 0 ? Number(m.duration) : undefined,
    directorOrCreator: base.studio,
    cast,
    seasons: base.totalEpisodes
      ? [
          {
            seasonNumber: 1,
            name: 'Season 1',
            episodeCount: base.totalEpisodes,
            airDate: String(base.year),
          },
        ]
      : [],
    recommendations,
    reviews,
  };
}

async function fetchMangaDexDetails(
  id: string,
  kind: 'manhwa' | 'manga'
): Promise<MediaItem> {
  const [mangaRes, feedRes, statsRes] = await Promise.all([
    mangadex(`/manga/${encodeURIComponent(id)}?includes[]=cover_art&includes[]=author&includes[]=artist`),
    mangadex(
      `/manga/${encodeURIComponent(id)}/feed?limit=500&order[chapter]=asc` +
        `&includes[]=scanlation_group&contentRating[]=safe&contentRating[]=suggestive`
    ),
    mangadex(`/statistics/manga/${encodeURIComponent(id)}`),
  ]);

  const manga = mangaRes?.data;
  if (!manga) throw new Error('Manhwa not found');

  const base = normalizeMangaDexItem(manga, kind);
  const bayesian = statsRes?.statistics?.[id]?.rating?.bayesian;
  if (typeof bayesian === 'number' && bayesian > 0) {
    base.score = bayesian.toFixed(1);
  }

  // One chapter per number. A hosted chapter wins over an external link, then
  // English, so the reader stays in the page.
  const rawChapters: any[] = feedRes?.data || [];
  const languageRank = (lang: string) => {
    if (lang === 'en') return 0;
    if (['es', 'es-la', 'pt', 'pt-br'].includes(lang)) return 1;
    if (['fr', 'de', 'it', 'id', 'ru', 'tr', 'vi', 'ar', 'uk', 'pl'].includes(lang)) return 2;
    if (['la', 'eo', 'tl'].includes(lang)) return 4;
    return 3;
  };
  const chapterMap = new Map<string, any>();
  for (const ch of rawChapters) {
    const chNum = ch.attributes?.chapter || '0';
    const groupRel = (ch.relationships || []).find((r: any) => r.type === 'scanlation_group');
    const entry = {
      id: ch.id,
      chapter: chNum,
      title: ch.attributes?.title || `Chapter ${chNum}`,
      pages: ch.attributes?.pages || 0,
      externalUrl: ch.attributes?.externalUrl || null,
      language: (ch.attributes?.translatedLanguage || '').toUpperCase(),
      scanlationGroup: groupRel?.attributes?.name || 'Community',
      publishAt: ch.attributes?.publishAt || '',
    };
    const rank = (c: any) => (c.pages > 0 && !c.externalUrl ? 0 : 10) + languageRank(c.language.toLowerCase());
    const existing = chapterMap.get(chNum);
    if (!existing || rank(entry) < rank(existing)) chapterMap.set(chNum, entry);
  }

  const chapters = Array.from(chapterMap.values()).sort(
    (a, b) => (parseFloat(a.chapter) || 0) - (parseFloat(b.chapter) || 0)
  );
  const readable = chapters.filter((c) => c.pages > 0 && !c.externalUrl);

  // `lastChapter` is the author's final number and the honest total. The feed
  // can hold extras and duplicates, so its length is only a fallback.
  const lastChapter = Math.floor(Number(base.totalChapters) || 0);
  const fromFeed = chapters.length;

  return {
    ...base,
    chapters,
    hasInSitePages: readable.length > 0,
    pageSource: readable.length > 0 ? 'MangaDex' : '',
    totalChapters: Math.max(lastChapter, fromFeed) || undefined,
  };
}

export async function fetchMediaDetails(source: MediaSourceType, sourceId: string): Promise<MediaItem> {
  // A week-old cast list is fine, and this keeps one open from meaning one
  // more API call every time. It also keeps the shared free key under its rate.
  const cached = getCachedDetails(source, sourceId);
  if (cached) return cached;

  const item =
    source === 'tmdb-movie' || source === 'tmdb-tv'
      ? await fetchTmdbDetails(source, sourceId)
      : source === 'anilist-anime'
        ? await fetchAniListDetails(sourceId)
        : await fetchMangaDexDetails(sourceId, source === 'mangadex-manga' ? 'manga' : 'manhwa');

  setCachedDetails(source, sourceId, item);
  return item;
}

