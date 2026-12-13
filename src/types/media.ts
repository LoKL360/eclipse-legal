export type MediaCategory = 'all' | 'anime' | 'manga' | 'manhwa' | 'series' | 'movies' | 'kdrama' | 'india';

export type WatchStatus = 'watching' | 'plan_to_watch' | 'completed' | 'on_hold' | 'dropped';

export type MediaSourceType = 'tmdb-movie' | 'tmdb-tv' | 'anilist-anime' | 'mangadex-manhwa' | 'mangadex-manga';

export interface CastMember {
  id?: string;
  name: string;
  character: string;
  image?: string;
  vaImage?: string;
  role?: string;
}

export interface SeasonInfo {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airDate?: string;
  poster?: string;
}

export interface ManhwaChapter {
  id: string;
  chapter: string;
  title: string;
  pages: number;
  externalUrl: string | null;
  language?: string;
  scanlationGroup: string;
  publishAt?: string;
}

export interface Review {
  author: string;
  rating?: number;
  content: string;
  createdAt?: string;
}

export interface MediaItem {
  id: string;
  source: MediaSourceType;
  sourceId: string;
  title: string;
  originalTitle?: string;
  category: 'anime' | 'manga' | 'manhwa' | 'series' | 'movies' | 'kdrama';
  poster: string;
  backdrop?: string;
  description: string;
  score: number | string;
  genres: string[];
  year: string | number;
  totalEpisodes?: number;
  totalSeasons?: number;
  totalChapters?: number;
  type: 'movie' | 'tv' | 'manga';
  tmdbId?: string | number;
  /** TMDB season that holds this anime arc. */
  tmdbSeason?: number;
  /** Episodes to add: this title's episode 1 is TMDB episode episodeBase + 1. */
  episodeBase?: number;
  malId?: string | number;
  mangadexId?: string;
  status?: string;
  studio?: string;
  author?: string;
  artist?: string;
  directorOrCreator?: string;
  tagline?: string;
  runtime?: number;
  voteCount?: number;
  trailerYoutubeId?: string;
  cast?: CastMember[];
  seasons?: SeasonInfo[];
  chapters?: ManhwaChapter[];
  hasInSitePages?: boolean;
  pageSource?: string;
  recommendations?: MediaItem[];
  reviews?: Review[];
}

export interface WatchlistItem {
  mediaId: string;
  media: MediaItem;
  status: WatchStatus;
  progress: number;
  season?: number;
  total: number;
  score?: number;
  notes?: string;
  lastWatched: string;
  completedAt?: string;
}

export interface UserStats {
  totalHoursWatched: number;
  totalDaysWatched: number;
  completedCount: number;
  inProgressCount: number;
  episodesWatched: number;
  chaptersRead: number;
  streakDays: number;
  categoryBreakdown: Record<string, number>;
}
