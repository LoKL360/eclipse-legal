import React, { useState } from 'react';
import { MediaCategory, MediaItem, WatchlistItem } from '../types/media';
import { Play, Info, Plus, Minus, BookOpen } from 'lucide-react';
import { MediaPoster } from './MediaPoster';
import { getKnownTotal } from '../services/storage';

interface HeroZoneProps {
  activeCategory: MediaCategory;
  watchlist: WatchlistItem[];
  featuredItem: MediaItem | null;
  loading?: boolean;
  onPlayMedia: (media: MediaItem, season?: number, episode?: number) => void;
  onOpenDetails: (media: MediaItem) => void;
  onUpdateProgress: (mediaId: string, delta: number) => void;
}

export const HeroZone: React.FC<HeroZoneProps> = ({
  activeCategory,
  watchlist,
  featuredItem,
  loading = false,
  onPlayMedia,
  onOpenDetails,
  onUpdateProgress,
}) => {
  const inProgressList = watchlist.filter((item) => {
    const matchesStatus = item.status === 'watching';
    const matchesCat = activeCategory === 'all' || item.media.category === activeCategory;
    return matchesStatus && matchesCat;
  });

  const [queueIdx, setQueueIdx] = useState(0);
  const activeWatchItem = inProgressList[queueIdx] || inProgressList[0] || null;
  const displayMedia = activeWatchItem ? activeWatchItem.media : featuredItem;

  if (loading && !displayMedia) {
    return (
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4">
        <div className="w-full h-[380px] sm:h-[440px] rounded-2xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
      </section>
    );
  }

  if (!displayMedia) return null;

  const isManhwa = displayMedia.category === 'manhwa' || displayMedia.type === 'manga';
  const progress = activeWatchItem?.progress ?? 0;
  const knownTotal = getKnownTotal(displayMedia);
  const total = knownTotal > 0 ? knownTotal : activeWatchItem?.total || 1;
  const percent =
    knownTotal > 0 ? Math.min(100, Math.round((progress / knownTotal) * 100)) : 0;
  const categoryLabel =
    displayMedia.category === 'kdrama'
      ? 'Asian Drama'
      : displayMedia.category.charAt(0).toUpperCase() + displayMedia.category.slice(1);

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-6">
      <div className="relative rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-200 dark:border-zinc-800 min-h-[380px] sm:min-h-[440px] flex items-end">
        {/* Full-bleed real backdrop artwork */}
        <MediaPoster
          src={displayMedia.backdrop || displayMedia.poster}
          alt={displayMedia.title}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Measured cinematic contrast scrim ensuring >= 4.5:1 legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/15" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent" />

        {/* Content */}
        <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl">
            {/* Unboxed Metadata Line */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-300 mb-3">
              <span className="text-white font-semibold">
                {activeWatchItem ? 'Continue Watching' : 'Featured Now'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{categoryLabel}</span>
              {displayMedia.year && displayMedia.year !== '—' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{displayMedia.year}</span>
                </>
              )}
              {displayMedia.score && displayMedia.score !== 'NR' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-white">★ {displayMedia.score}</span>
                </>
              )}
              {displayMedia.genres?.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{displayMedia.genres.slice(0, 3).join(', ')}</span>
                </>
              )}
            </div>

            <h1 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08] mb-3">
              {displayMedia.title}
            </h1>

            {displayMedia.description && (
              <p className="text-sm sm:text-[15px] text-zinc-300 leading-relaxed line-clamp-2 sm:line-clamp-3 max-w-xl mb-6">
                {displayMedia.description}
              </p>
            )}

            {/* Progress Bar when continuing from watchlist */}
            {activeWatchItem && (
              <div className="max-w-sm mb-6">
                <div className="flex items-center justify-between text-xs text-zinc-300 mb-1.5">
                  <span>{isManhwa ? 'Reading progress' : 'Watch progress'}</span>
                  <span className="font-mono text-white">
                    {progress}
                    {knownTotal > 0 ? ` / ${total}` : ''} {isManhwa ? 'ch' : 'ep'}
                    {knownTotal > 0 ? ` (${percent}%)` : ''}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full bg-white rounded-full transition-all duration-300"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() =>
                  onPlayMedia(
                    displayMedia,
                    activeWatchItem?.season || 1,
                    Math.max(1, progress)
                  )
                }
                className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {isManhwa ? (
                  <>
                    <BookOpen className="w-4 h-4" />
                    {activeWatchItem ? `Read Ch. ${Math.max(1, progress)}` : 'Read Now'}
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-zinc-950" />
                    {activeWatchItem
                      ? displayMedia.type === 'movie'
                        ? 'Resume Film'
                        : `Resume Ep. ${Math.max(1, progress)}`
                      : 'View Details'}
                  </>
                )}
              </button>

              <button
                onClick={() => onOpenDetails(displayMedia)}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-white/15 hover:bg-white/25 text-white backdrop-blur-sm text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Info className="w-4 h-4" />
                Details & Cast
              </button>

              {activeWatchItem && (
                <div className="inline-flex items-center h-11 rounded-lg bg-white/10 backdrop-blur-sm border border-white/15">
                  <button
                    onClick={() => onUpdateProgress(displayMedia.id, -1)}
                    disabled={progress <= 0}
                    aria-label="Decrease progress"
                    className="h-full px-3 text-white hover:bg-white/15 disabled:opacity-30 transition-colors cursor-pointer rounded-l-lg"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-2.5 text-xs font-mono font-semibold text-white">
                    {progress}
                  </span>
                  <button
                    onClick={() => onUpdateProgress(displayMedia.id, 1)}
                    disabled={progress >= total}
                    aria-label="Increase progress"
                    className="h-full px-3 text-white hover:bg-white/15 disabled:opacity-30 transition-colors cursor-pointer rounded-r-lg"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Clean Queue Switcher */}
            {inProgressList.length > 1 && (
              <div className="mt-6 pt-4 border-t border-white/15 flex items-center gap-4 overflow-x-auto no-scrollbar text-xs">
                <span className="text-zinc-400 shrink-0">Up next:</span>
                {inProgressList.slice(0, 5).map((item, idx) => (
                  <button
                    key={item.mediaId}
                    onClick={() => setQueueIdx(idx)}
                    className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      idx === queueIdx
                        ? 'text-white font-semibold underline underline-offset-4'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {item.media.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Crisp Poster Anchor on Large Viewports */}
          <div
            onClick={() => onOpenDetails(displayMedia)}
            className="hidden lg:block w-36 xl:w-40 aspect-[2/3] rounded-xl overflow-hidden border border-white/20 shadow-2xl shrink-0 cursor-pointer transition-transform duration-200 hover:scale-[1.02]"
          >
            <MediaPoster
              src={displayMedia.poster}
              alt={displayMedia.title}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
