import React, { useEffect, useState } from 'react';
import { MediaItem, WatchlistItem, WatchStatus } from '../types/media';
import { fetchMediaDetails } from '../services/api';
import { getKnownTotal } from '../services/storage';
import { X, Plus, Minus, Check, Bookmark, Trash2, Loader2, Star } from 'lucide-react';

interface Props {
  media: MediaItem;
  item?: WatchlistItem;
  onClose: () => void;
  onSave: (item: WatchlistItem) => void;
  onRemove: (id: string) => void;
  onProgress: (mediaId: string, delta: number, fallback: MediaItem) => void;
  onOpenTitle?: (media: MediaItem) => void;
}

const STATUSES: { id: WatchStatus; label: string }[] = [
  { id: 'watching', label: 'Watching' },
  { id: 'plan_to_watch', label: 'Plan' },
  { id: 'completed', label: 'Done' },
  { id: 'on_hold', label: 'Hold' },
  { id: 'dropped', label: 'Dropped' },
];

export const DetailDrawer: React.FC<Props> = ({
  media,
  item,
  onClose,
  onSave,
  onRemove,
  onProgress,
  onOpenTitle,
}) => {
  const [full, setFull] = useState<MediaItem>(media);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<WatchStatus>(item?.status || 'watching');
  const [score, setScore] = useState(item?.score || 0);

  useEffect(() => {
    setFull(media);
    setStatus(item?.status || 'watching');
    setScore(item?.score || 0);
    let cancelled = false;
    setLoading(true);
    fetchMediaDetails(media.source, media.sourceId)
      .then((d) => !cancelled && setFull(d))
      .catch(() => {})
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [media.id, item?.status, item?.score]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const total = getKnownTotal(full);
  const progress = item?.progress || 0;
  const isBook = full.category === 'manga' || full.category === 'manhwa';
  const label = isBook ? 'chapters' : full.type === 'movie' ? 'film' : 'episodes';

  // Sources are often wrong about a total. The number on screen can be edited,
  // and the edit is written into the title so it survives a reload.
  const [totalEdit, setTotalEdit] = useState<number>(total);
  useEffect(() => {
    setTotalEdit(getKnownTotal(full));
  }, [full.id, full.totalEpisodes, full.totalChapters]);

  const withTotal = (media: MediaItem): MediaItem => {
    const value = Math.max(0, Math.floor(Number(totalEdit) || 0));
    return isBook
      ? { ...media, totalChapters: value || undefined }
      : { ...media, totalEpisodes: value || undefined };
  };

  /** One tap: done, at the full count. */
  const markDone = () => {
    const media = withTotal(full);
    const done = Math.max(getKnownTotal(media) || 0, progress, 1);
    const now = new Date().toISOString();
    onSave({
      mediaId: media.id,
      media,
      status: 'completed',
      progress: done,
      total: done,
      score: score || undefined,
      lastWatched: now,
      completedAt: now,
    });
    onClose();
  };

  const save = () => {
    const media = withTotal(full);
    const known = getKnownTotal(media);
    onSave({
      mediaId: media.id,
      media,
      status,
      progress: known > 0 ? Math.min(progress, known) : progress,
      total: known || Math.max(progress, 1),
      score: score || undefined,
      lastWatched: new Date().toISOString(),
      completedAt: status === 'completed' ? new Date().toISOString() : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50">
      <div onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <aside className="absolute right-0 top-0 h-full w-full sm:w-[480px] bg-panel border-l border-line overflow-y-auto animate-rise">
        <div className="relative h-64">
          {full.backdrop || full.poster ? (
            <img src={full.backdrop || full.poster} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-violet/40 to-flare/10" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/30 to-transparent" />
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 w-9 h-9 rounded-lg glass border border-white/10 grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="-mt-20 relative px-6 pb-10">
          <div className="flex items-end gap-4">
            <div className="w-24 h-32 rounded-xl overflow-hidden border border-line bg-panel2 shrink-0">
              {full.poster ? (
                <img src={full.poster} alt={full.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full grid place-items-center text-2xl font-display font-bold text-mist">
                  {full.title.charAt(0)}
                </div>
              )}
            </div>
            <div className="min-w-0 pb-1">
              <p className="text-[10px] uppercase tracking-[0.22em] text-flare">
                {full.category === 'kdrama' ? 'Asian Drama' : full.category}
              </p>
              <h2 className="text-2xl font-display font-bold leading-tight">{full.title}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-mist font-mono">
                {full.year && <span>{full.year}</span>}
                {full.score && full.score !== 'NR' && (
                  <span className="inline-flex items-center gap-1 text-flare">
                    <Star className="w-3 h-3 fill-current" /> {full.score}
                  </span>
                )}
                {loading && <Loader2 className="w-3 h-3 animate-spin" />}
              </div>
            </div>
          </div>

          <p className="mt-5 text-sm text-mist leading-relaxed">{full.description || 'No synopsis yet.'}</p>

          {full.genres?.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {full.genres.slice(0, 5).map((g) => (
                <span key={g} className="px-2 py-1 rounded-md bg-panel2 border border-line text-[10px] text-mist">
                  {g}
                </span>
              ))}
            </div>
          )}

          {full.seasons && full.seasons.length > 0 && (
            <div className="mt-5">
              <p className="text-[11px] uppercase tracking-widest text-mist">Seasons</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {full.seasons.map((s) => (
                  <span
                    key={s.seasonNumber}
                    className="px-2 py-1 rounded-md bg-panel2 border border-line text-[10px] text-mist"
                  >
                    S{s.seasonNumber} · {s.episodeCount} ep
                  </span>
                ))}
              </div>
            </div>
          )}

          {full.cast && full.cast.length > 0 && (
            <div className="mt-5">
              <p className="text-[11px] uppercase tracking-widest text-mist">Cast</p>
              <div className="mt-2 flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {full.cast.slice(0, 12).map((c) => (
                  <div key={`${c.name}-${c.character}`} className="w-16 shrink-0 text-center">
                    <div className="w-16 h-16 rounded-full overflow-hidden bg-panel2 grid place-items-center text-sm text-mist">
                      {c.image ? (
                        <img src={c.image} alt="" loading="lazy" className="w-full h-full object-cover" />
                      ) : (
                        (c.name || '?').charAt(0)
                      )}
                    </div>
                    <p className="mt-1 text-[10px] leading-tight line-clamp-2">{c.name}</p>
                    {c.character && (
                      <p className="text-[9px] leading-tight text-mist line-clamp-2">{c.character}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {full.reviews && full.reviews.length > 0 && (
            <div className="mt-5">
              <p className="text-[11px] uppercase tracking-widest text-mist">Reviews</p>
              <div className="mt-2 space-y-2">
                {full.reviews.slice(0, 3).map((r, i) => (
                  <div key={`${r.author}-${i}`} className="rounded-xl border border-line bg-panel2 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{r.author}</span>
                      <span className="text-[10px] text-mist font-mono shrink-0">
                        {r.rating ? `${r.rating}/10` : r.createdAt || ''}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-mist line-clamp-5">
                      {r.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {full.recommendations && full.recommendations.length > 0 && (
            <div className="mt-5">
              <p className="text-[11px] uppercase tracking-widest text-mist">More like this</p>
              <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {full.recommendations.slice(0, 8).map((r) => (
                  <button
                    key={r.id}
                    onClick={() => onOpenTitle?.(r)}
                    className="w-20 shrink-0 text-left cursor-pointer"
                  >
                    <div className="w-20 h-28 rounded-lg overflow-hidden bg-panel2">
                      {r.poster ? (
                        <img src={r.poster} alt="" loading="lazy" className="w-full h-full object-cover" />
                      ) : null}
                    </div>
                    <p className="mt-1 text-[10px] leading-tight line-clamp-2">{r.title}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 rounded-xl border border-line bg-panel2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-mist">Your progress</span>
              <span className="text-xs font-mono">
                {progress}
                {total ? ` / ${total}` : ''} {label}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-[11px] text-mist">
                Source total is wrong? Type the real one.
              </span>
              <input
                type="number"
                min={0}
                max={9999}
                value={totalEdit || ''}
                onChange={(e) => setTotalEdit(Number(e.target.value))}
                aria-label={`Total ${label}`}
                className="w-20 h-8 rounded-md bg-ink border border-line px-2 text-xs font-mono text-right outline-none focus:border-flare/50"
              />
            </div>

            <div className="mt-3 flex gap-2">
              <button
                onClick={() => onProgress(full.id, 1, full)}
                className="flex-1 h-9 rounded-lg bg-flare text-ink text-xs font-bold cursor-pointer"
              >
                +1 {label.replace(/s$/, '')}
              </button>
              <button
                onClick={markDone}
                className="flex-1 h-9 rounded-lg border border-line text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:border-flare/50"
              >
                <Check className="w-3.5 h-3.5 text-flare" /> Mark finished
              </button>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <button
                onClick={() => onProgress(full.id, -1, full)}
                className="w-9 h-9 rounded-lg border border-line grid place-items-center hover:border-flare/50 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <div className="flex-1 h-2 rounded-full bg-ink overflow-hidden">
                <div
                  className="h-full bg-flare"
                  style={{ width: `${total ? Math.min(100, (progress / total) * 100) : 0}%` }}
                />
              </div>
              <button
                onClick={() => onProgress(full.id, 1, full)}
                className="w-9 h-9 rounded-lg border border-line grid place-items-center hover:border-flare/50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {STATUSES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStatus(s.id)}
                  className={`px-2.5 h-7 rounded-md text-[11px] font-semibold cursor-pointer ${
                    status === s.id ? 'bg-flare text-ink' : 'bg-ink text-mist border border-line'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs text-mist">Your score</span>
              <select
                value={score}
                onChange={(e) => setScore(Number(e.target.value))}
                className="bg-ink border border-line rounded-md h-8 px-2 text-xs font-mono cursor-pointer"
              >
                <option value={0}>—</option>
                {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n}/10</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={() => {
                save();
                onClose();
              }}
              className="flex-1 h-10 rounded-xl bg-flare text-ink text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {item ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              {item ? 'Update library' : 'Add to library'}
            </button>
            {item && (
              <button
                onClick={() => {
                  onRemove(full.id);
                  onClose();
                }}
                aria-label="Remove"
                className="w-10 h-10 rounded-xl border border-line grid place-items-center text-mist hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
