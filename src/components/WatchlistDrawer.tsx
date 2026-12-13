import React, { useState, useEffect } from 'react';
import { WatchlistItem, UserStats, MediaItem, WatchStatus } from '../types/media';
import { getKnownTotal, formatHours } from '../services/storage';
import { MediaPoster } from './MediaPoster';
import { X, Play, BookOpen, Plus, Minus, Trash2, Check } from 'lucide-react';

interface WatchlistDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  watchlist: WatchlistItem[];
  stats: UserStats;
  onPlayMedia: (media: MediaItem, season?: number, episode?: number) => void;
  onOpenDetails: (media: MediaItem) => void;
  onUpdateProgress: (mediaId: string, delta: number) => void;
  onMarkCompleted: (mediaId: string) => void;
  onRemoveItem: (mediaId: string) => void;
}

export const WatchlistDrawer: React.FC<WatchlistDrawerProps> = ({
  isOpen,
  onClose,
  watchlist,
  stats,
  onPlayMedia,
  onOpenDetails,
  onUpdateProgress,
  onMarkCompleted,
  onRemoveItem,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | WatchStatus>('all');

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered =
    statusFilter === 'all'
      ? watchlist
      : watchlist.filter((item) => item.status === statusFilter);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-6 h-16 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-heading text-lg font-bold text-zinc-950 dark:text-white">
              Library & Activity
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close library"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 4-Metric Row (Tabular Numerals, Hairline Dividers) */}
        <div className="grid grid-cols-4 divide-x divide-zinc-200 dark:divide-zinc-800 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="py-4 px-3 text-center">
            <div className="font-mono text-lg font-bold text-zinc-950 dark:text-white">
              {formatHours(stats.totalHoursWatched)}
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Hours</div>
          </div>
          <div className="py-4 px-3 text-center">
            <div className="font-mono text-lg font-bold text-zinc-950 dark:text-white">
              {stats.inProgressCount}
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Watching</div>
          </div>
          <div className="py-4 px-3 text-center">
            <div className="font-mono text-lg font-bold text-zinc-950 dark:text-white">
              {stats.completedCount}
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Done</div>
          </div>
          <div className="py-4 px-3 text-center">
            <div className="font-mono text-lg font-bold text-zinc-950 dark:text-white">
              {stats.episodesWatched + stats.chaptersRead}
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Logged</div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="px-6 py-3 border-b border-zinc-100 dark:border-zinc-900 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'watching', label: 'Watching' },
              { id: 'completed', label: 'Completed' },
              { id: 'plan_to_watch', label: 'Plan to Watch' },
              { id: 'on_hold', label: 'On Hold' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900">
          {filtered.length > 0 ? (
            filtered.map((item) => {
              const isManhwa = item.media.category === 'manhwa' || item.media.type === 'manga';
              // 0 means the source did not say the total, so show the count only.
              const knownTotal = getKnownTotal(item.media);
              const unit = isManhwa ? 'ch' : 'ep';
              return (
                <div
                  key={item.mediaId}
                  className="px-6 py-4 flex items-center gap-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors"
                >
                  <button
                    onClick={() => {
                      onOpenDetails(item.media);
                      onClose();
                    }}
                    className="w-12 h-[72px] rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900 shrink-0 cursor-pointer"
                  >
                    <MediaPoster
                      src={item.media.poster}
                      alt={item.media.title}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <div className="min-w-0 flex-1">
                    <button
                      onClick={() => {
                        onOpenDetails(item.media);
                        onClose();
                      }}
                      className="text-sm font-semibold text-zinc-950 dark:text-white truncate block max-w-full hover:underline cursor-pointer"
                    >
                      {item.media.title}
                    </button>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 capitalize">
                      {item.status.replace(/_/g, ' ')} ·{' '}
                      <span className="font-mono">
                        {item.progress}
                        {knownTotal > 0 ? `/${knownTotal}` : ''} {unit}
                      </span>
                      {item.score ? ` · ★ ${item.score}` : ''}
                    </div>

                    <div className="flex items-center gap-2 mt-2.5">
                      <button
                        onClick={() => {
                          onPlayMedia(item.media, item.season || 1, Math.max(1, item.progress));
                          onClose();
                        }}
                        className="h-7 px-2.5 rounded-md bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {isManhwa ? (
                          <>
                            <BookOpen className="w-3 h-3" />
                            Read
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            Watch
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => onMarkCompleted(item.mediaId)}
                        disabled={item.status === 'completed'}
                        title={item.status === 'completed' ? 'Already done' : 'Mark as done'}
                        aria-label="Mark as done"
                        className={`h-7 px-2 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 ${
                          item.status === 'completed'
                            ? 'border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                            : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        Done
                      </button>

                      <div className="inline-flex items-center h-7 rounded-md border border-zinc-200 dark:border-zinc-800">
                        <button
                          onClick={() => onUpdateProgress(item.mediaId, -1)}
                          disabled={item.progress <= 0}
                          aria-label="Decrease progress"
                          className="h-full px-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onUpdateProgress(item.mediaId, 1)}
                          disabled={knownTotal > 0 && item.progress >= knownTotal}
                          aria-label="Increase progress"
                          className="h-full px-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 cursor-pointer border-l border-zinc-200 dark:border-zinc-800"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        onClick={() => onRemoveItem(item.mediaId)}
                        aria-label="Remove item"
                        className="ml-auto p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-16 px-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No titles saved in this view yet. Bookmark any movie, series, anime, or manhwa to track your progress.
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
