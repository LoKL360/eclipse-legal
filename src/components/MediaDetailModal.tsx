import React, { useState, useEffect } from 'react';
import { MediaItem, WatchlistItem, WatchStatus } from '../types/media';
import { fetchMediaDetails } from '../services/api';
import { getKnownTotal } from '../services/storage';
import { MediaPoster } from './MediaPoster';
import {
  X,
  Bookmark,
  BookmarkCheck,
  Trash2,
  Plus,
  Minus,
  Loader2,
  User,
  Check,
} from 'lucide-react';

interface MediaDetailModalProps {
  media: MediaItem | null;
  watchlistItem?: WatchlistItem;
  onClose: () => void;
  onSelectMedia: (media: MediaItem) => void;
  onPlayMedia: (media: MediaItem, season?: number, episode?: number, chapterId?: string) => void;
  onSaveWatchlist: (item: WatchlistItem) => void;
  onRemoveFromWatchlist: (mediaId: string) => void;
}

export const MediaDetailModal: React.FC<MediaDetailModalProps> = ({
  media,
  watchlistItem,
  onClose,
  onSelectMedia,
  onPlayMedia,
  onSaveWatchlist,
  onRemoveFromWatchlist,
}) => {
  const [fullMedia, setFullMedia] = useState<MediaItem | null>(media);
  const [loading, setLoading] = useState<boolean>(false);

  const [status, setStatus] = useState<WatchStatus>(watchlistItem?.status || 'watching');
  const [progress, setProgress] = useState<number>(watchlistItem?.progress ?? 0);
  const [userScore, setUserScore] = useState<number>(watchlistItem?.score ?? 0);
  const [notes, setNotes] = useState<string>(watchlistItem?.notes || '');
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (e.altKey && e.key === 'ArrowLeft') || e.key === 'BrowserBack') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  // Sync tracker fields when switching media
  useEffect(() => {
    setStatus(watchlistItem?.status || 'watching');
    setProgress(watchlistItem?.progress ?? 0);
    setUserScore(watchlistItem?.score ?? 0);
    setNotes(watchlistItem?.notes || '');
  }, [media?.id, watchlistItem]);

  // Fetch live full details + real cast photos + seasons/chapters + recommendations
  useEffect(() => {
    if (!media) return;
    let cancelled = false;
    setFullMedia(media);
    setLoading(true);

    fetchMediaDetails(media.source, media.sourceId)
      .then((detailed) => {
        if (!cancelled) setFullMedia(detailed);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [media?.id, media?.source, media?.sourceId]);

  if (!fullMedia) return null;

  const isManhwa = fullMedia.category === 'manhwa' || fullMedia.type === 'manga';
  // 0 means the source did not say the total. The counter then has no limit.
  const knownTotal = getKnownTotal(fullMedia);
  const total = knownTotal > 0 ? knownTotal : Math.max(progress, 1);

  const handleSave = () => {
    onSaveWatchlist({
      mediaId: fullMedia.id,
      media: fullMedia,
      status,
      progress,
      total,
      score: userScore > 0 ? userScore : undefined,
      notes: notes.trim(),
      lastWatched: new Date().toISOString(),
      completedAt: status === 'completed' ? new Date().toISOString() : watchlistItem?.completedAt,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleMarkDone = () => {
    const finalProgress = knownTotal > 0 ? knownTotal : Math.max(progress, 1);
    setStatus('completed');
    setProgress(finalProgress);
    onSaveWatchlist({
      mediaId: fullMedia.id,
      media: fullMedia,
      status: 'completed',
      progress: finalProgress,
      total: finalProgress,
      score: userScore > 0 ? userScore : undefined,
      notes: notes.trim(),
      lastWatched: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });
  };

  const categoryLabel =
    fullMedia.category === 'kdrama'
      ? 'Asian Drama'
      : fullMedia.category.charAt(0).toUpperCase() + fullMedia.category.slice(1);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Cinematic Banner Header */}
        <div className="relative h-56 sm:h-72 w-full shrink-0 bg-zinc-900 overflow-hidden">
          <MediaPoster
            src={fullMedia.backdrop || fullMedia.poster}
            alt={fullMedia.title}
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />

          <button
            onClick={onClose}
            aria-label="Close details"
            className="absolute top-4 right-4 w-9 h-9 rounded-lg bg-black/60 hover:bg-black/80 text-white inline-flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-5 left-5 right-5 flex items-end gap-5">
            <div className="w-24 sm:w-32 aspect-[2/3] rounded-xl overflow-hidden border border-white/25 shadow-xl shrink-0 bg-zinc-900">
              <MediaPoster
                src={fullMedia.poster}
                alt={fullMedia.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="min-w-0 pb-0.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300 mb-1.5">
                <span className="text-white font-semibold">{categoryLabel}</span>
                {fullMedia.year && fullMedia.year !== '—' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{fullMedia.year}</span>
                  </>
                )}
                {fullMedia.score && fullMedia.score !== 'NR' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-white">★ {fullMedia.score}</span>
                  </>
                )}
                {fullMedia.runtime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{fullMedia.runtime} min</span>
                  </>
                )}
                {fullMedia.status && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{fullMedia.status}</span>
                  </>
                )}
              </div>

              <h2 className="font-heading text-xl sm:text-3xl font-bold text-white tracking-tight truncate">
                {fullMedia.title}
              </h2>
              {fullMedia.tagline && (
                <p className="text-xs sm:text-sm text-zinc-300 mt-1 line-clamp-1 italic">
                  {fullMedia.tagline}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-8 bg-white dark:bg-zinc-950">
          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleMarkDone}
              data-tour="mark-done"
              className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                status === 'completed'
                  ? 'border-emerald-500/60 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10'
                  : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white'
              }`}
            >
              <Check className="w-4 h-4" />
              {status === 'completed' ? 'Finished' : 'Mark as done'}
            </button>

            <button
              onClick={handleSave}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {watchlistItem || savedNotice ? (
                <BookmarkCheck className="w-4 h-4" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
              {savedNotice ? 'Saved to Library' : watchlistItem ? 'Update Library' : 'Add to Library'}
            </button>

            {watchlistItem && (
              <button
                onClick={() => {
                  onRemoveFromWatchlist(fullMedia.id);
                  onClose();
                }}
                aria-label="Remove from library"
                className="h-10 w-10 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-900 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Overview & Credits */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">Synopsis</h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-3xl whitespace-pre-line">
              {fullMedia.description || 'No synopsis available for this title.'}
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-zinc-500 dark:text-zinc-400">
              {fullMedia.genres?.length > 0 && (
                <div>
                  <span className="text-zinc-400 dark:text-zinc-500 mr-1.5">Genres:</span>
                  <span className="text-zinc-800 dark:text-zinc-200 font-medium">
                    {fullMedia.genres.join(', ')}
                  </span>
                </div>
              )}
              {fullMedia.directorOrCreator && (
                <div>
                  <span className="text-zinc-400 dark:text-zinc-500 mr-1.5">
                    {isManhwa ? 'Author / Artist:' : fullMedia.category === 'anime' ? 'Studio:' : 'Creator:'}
                  </span>
                  <span className="text-zinc-800 dark:text-zinc-200 font-medium">
                    {fullMedia.directorOrCreator}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Real Cast & Voice Actors with Real Photos */}
          <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                {fullMedia.category === 'anime'
                  ? 'Characters & Voice Cast'
                  : isManhwa
                  ? 'Characters'
                  : 'Cast'}
              </h3>
              {loading && (
                <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Loading credits...
                </span>
              )}
            </div>

            {fullMedia.cast && fullMedia.cast.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {fullMedia.cast.slice(0, 12).map((person, idx) => (
                  <div
                    key={`${person.name}-${idx}`}
                    className="flex items-center gap-3 p-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/50"
                  >
                    {person.image ? (
                      <img
                        src={person.image}
                        alt={person.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-cover object-top shrink-0 bg-zinc-200 dark:bg-zinc-800"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {person.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {person.character || person.role}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : !loading ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Cast details are not listed for this title.
              </p>
            ) : null}
          </div>

          {/* Real Seasons (TV/Anime) OR Real Chapters (Manhwa) */}
          {!isManhwa && fullMedia.seasons && fullMedia.seasons.length > 0 && (
            <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white mb-4">
                Seasons
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {fullMedia.seasons.map((s) => (
                  <button
                    key={s.seasonNumber}
                    onClick={() => {
                      onPlayMedia(fullMedia, s.seasonNumber, 1);
                      onClose();
                    }}
                    className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 bg-zinc-50/70 dark:bg-zinc-900/50 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {s.name}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-1">
                      {s.episodeCount} episodes
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Library Tracking Controls */}
          <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Your Library & Progress
            </h3>

            <div className="flex flex-wrap gap-1.5">
              {(['watching', 'plan_to_watch', 'completed', 'on_hold', 'dropped'] as WatchStatus[]).map(
                (st) => (
                  <button
                    key={st}
                    onClick={() => {
                      setStatus(st);
                      if (st === 'completed') setProgress(total);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                      status === st
                        ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                        : 'border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    {st.replace(/_/g, ' ')}
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {isManhwa ? 'Chapters Read' : 'Episodes Watched'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setProgress((p) => Math.max(0, p - 1))}
                    className="w-7 h-7 rounded-md border border-zinc-200 dark:border-zinc-700 inline-flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-xs font-semibold text-zinc-950 dark:text-white min-w-[48px] text-center">
                    {progress}
                    {knownTotal > 0 ? ` / ${knownTotal}` : ''}
                  </span>
                  <button
                    onClick={() =>
                      setProgress((p) => (knownTotal > 0 ? Math.min(knownTotal, p + 1) : p + 1))
                    }
                    className="w-7 h-7 rounded-md border border-zinc-200 dark:border-zinc-700 inline-flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Your Score
                </span>
                <select
                  aria-label="Your rating"
                  value={userScore}
                  onChange={(e) => setUserScore(Number(e.target.value))}
                  className="bg-transparent text-xs font-mono font-semibold text-zinc-950 dark:text-white focus:outline-none cursor-pointer"
                >
                  <option value={0} className="bg-white dark:bg-zinc-900">Unrated</option>
                  {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n} className="bg-white dark:bg-zinc-900">
                      {n} / 10
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Personal notes..."
              rows={2}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
            />
          </div>

          {/* Similar / Recommended Titles */}
          {fullMedia.recommendations && fullMedia.recommendations.length > 0 && (
            <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white mb-4">
                Similar Titles
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {fullMedia.recommendations.slice(0, 4).map((rec) => (
                  <button
                    key={rec.id}
                    onClick={() => onSelectMedia(rec)}
                    className="group text-left cursor-pointer"
                  >
                    <div className="aspect-[2/3] rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                      <MediaPoster
                        src={rec.poster}
                        alt={rec.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    </div>
                    <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate mt-2">
                      {rec.title}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                      {rec.year} {rec.score && rec.score !== 'NR' ? `· ★ ${rec.score}` : ''}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
