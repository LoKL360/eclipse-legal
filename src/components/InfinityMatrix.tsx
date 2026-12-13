import React, { useMemo, useState } from 'react';
import { MediaCategory, MediaItem, WatchlistItem, WatchStatus } from '../types/media';
import { Play, Bookmark, BookmarkCheck, BookOpen, Loader2 } from 'lucide-react';
import { MediaPoster } from './MediaPoster';

interface InfinityMatrixProps {
  items: MediaItem[];
  watchlist: WatchlistItem[];
  activeCategory: MediaCategory;
  loading: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onPlayMedia: (media: MediaItem) => void;
  onOpenDetails: (media: MediaItem) => void;
  onToggleWatchlist: (media: MediaItem, status?: WatchStatus) => void;
}

const CATEGORY_TITLES: Record<MediaCategory, string> = {
  all: 'Trending Across All Media',
  movies: 'Popular Movies',
  series: 'Trending TV Series',
  anime: 'Top Airing & Popular Anime',
  manga: 'Popular Manga',
  manhwa: 'Popular Korean Manhwa',
  kdrama: 'Trending Asian Dramas',
  india: 'Trending Indian Movies & Series',
};

export const InfinityMatrix: React.FC<InfinityMatrixProps> = ({
  items,
  watchlist,
  activeCategory,
  loading,
  loadingMore,
  onLoadMore,
  onPlayMedia,
  onOpenDetails,
  onToggleWatchlist,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'library'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'score' | 'year'>('default');

  const watchlistMap = useMemo(() => {
    const map = new Map<string, WatchlistItem>();
    for (const w of watchlist) map.set(w.mediaId, w);
    return map;
  }, [watchlist]);

  const displayedItems = useMemo(() => {
    let list =
      filterMode === 'library'
        ? watchlist
            .filter((w) => activeCategory === 'all' || w.media.category === activeCategory)
            .map((w) => w.media)
        : [...items];

    if (sortBy === 'score') {
      list.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
    } else if (sortBy === 'year') {
      list.sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
    }
    return list;
  }, [items, watchlist, activeCategory, filterMode, sortBy]);

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Section Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
            {CATEGORY_TITLES[activeCategory]}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Live catalog · {displayedItems.length} titles loaded
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Segmented Filter */}
          <div className="inline-flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              Catalog
            </button>
            <button
              onClick={() => setFilterMode('library')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filterMode === 'library'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              In Library
            </button>
          </div>

          {/* Sort Dropdown */}
          <select
            aria-label="Sort titles"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'default' | 'score' | 'year')}
            className="h-9 px-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
          >
            <option value="default">Trending Order</option>
            <option value="score">Highest Rated</option>
            <option value="year">Release Year</option>
          </select>
        </div>
      </div>

      {/* Loading Skeleton Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
          {Array.from({ length: 18 }).map((_, i) => (
            <div key={i} className="space-y-2.5">
              <div className="aspect-[2/3] w-full rounded-xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
              <div className="h-3.5 w-4/5 rounded bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
            </div>
          ))}
        </div>
      ) : displayedItems.length > 0 ? (
        <>
          {/* Poster Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
            {displayedItems.map((item, index) => {
              const saved = watchlistMap.get(item.id);
              const isManhwa = item.category === 'manhwa' || item.type === 'manga';
              const catLabel =
                item.category === 'kdrama'
                  ? 'Asian Drama'
                  : item.category.charAt(0).toUpperCase() + item.category.slice(1);

              return (
                <article
                  key={item.id}
                  data-tour={index === 0 ? 'first-card' : undefined}
                  className="group flex flex-col"
                >
                  {/* Clean Poster Frame (No badge sandwiches) */}
                  <div
                    onClick={() => onOpenDetails(item)}
                    className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/80 cursor-pointer"
                  >
                    <MediaPoster
                      src={item.poster}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                    />

                    {/* Subtle Hover Action Scrim */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-3 gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlayMedia(item);
                          }}
                          className="flex-1 h-9 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {isManhwa ? (
                            <>
                              <BookOpen className="w-3.5 h-3.5" />
                              Read
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-zinc-950" />
                              Watch
                            </>
                          )}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWatchlist(item, saved ? undefined : 'watching');
                          }}
                          aria-label={saved ? 'Remove from library' : 'Add to library'}
                          className={`w-9 h-9 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                            saved
                              ? 'bg-zinc-900/90 text-white border border-white/30'
                              : 'bg-black/60 text-white hover:bg-black/80 border border-white/20'
                          }`}
                        >
                          {saved ? (
                            <BookmarkCheck className="w-4 h-4" />
                          ) : (
                            <Bookmark className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Clean Unboxed Metadata */}
                  <div className="pt-2.5">
                    <h3
                      onClick={() => onOpenDetails(item)}
                      className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 truncate cursor-pointer hover:underline underline-offset-2"
                      title={item.title}
                    >
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      <span>{catLabel}</span>
                      {item.year && item.year !== '—' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{item.year}</span>
                        </>
                      )}
                      {item.score && item.score !== 'NR' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-zinc-700 dark:text-zinc-300">
                            ★ {item.score}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Load More Pagination */}
          {filterMode === 'all' && (
            <div className="mt-10 flex justify-center">
              <button
                onClick={onLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 h-10 px-6 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                {loadingMore ? 'Loading more titles...' : 'Load More'}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="py-20 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {filterMode === 'library'
              ? 'Your library is empty for this category.'
              : 'No titles available right now.'}
          </p>
          {filterMode === 'library' && (
            <button
              onClick={() => setFilterMode('all')}
              className="mt-3 text-xs font-semibold text-zinc-950 dark:text-white underline underline-offset-4 cursor-pointer"
            >
              Browse Catalog
            </button>
          )}
        </div>
      )}
    </section>
  );
};
