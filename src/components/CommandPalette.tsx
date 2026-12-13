import React, { useState, useEffect, useRef } from 'react';
import { MediaCategory, MediaItem } from '../types/media';
import { searchMedia } from '../services/api';
import { MediaPoster } from './MediaPoster';
import { Search, X, Play, BookOpen, Loader2 } from 'lucide-react';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onPlayMedia: (media: MediaItem) => void;
  onOpenDetails: (media: MediaItem) => void;
  onSelectCategory: (cat: MediaCategory) => void;
}

const SEARCH_CATS: { id: MediaCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'movies', label: 'Movies' },
  { id: 'series', label: 'Series' },
  { id: 'anime', label: 'Anime' },
  { id: 'kdrama', label: 'Asian Drama' },
  { id: 'india', label: 'India' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onPlayMedia,
  onOpenDetails,
  onSelectCategory,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MediaCategory>('all');
  const [results, setResults] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    const clean = query.trim();
    if (!clean) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const items = await searchMedia(clean, category);
        if (!cancelled) setResults(items);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, category]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-3 sm:px-4 bg-black/65 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
      >
        {/* Input */}
        <div className="flex items-center gap-3 px-4 h-14 border-b border-zinc-200 dark:border-zinc-800">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, series, anime, K-drama..."
            className="w-full bg-transparent text-sm text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[10px] font-mono text-zinc-500">
            ESC
          </kbd>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-zinc-100 dark:border-zinc-900 overflow-x-auto no-scrollbar">
          {SEARCH_CATS.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                category === cat.id
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Searching live databases...
            </div>
          ) : results.length > 0 ? (
            results.map((item) => {
              const isManhwa = item.category === 'manhwa' || item.type === 'manga';
              const catLabel =
                item.category === 'kdrama'
                  ? 'Asian Drama'
                  : item.category.charAt(0).toUpperCase() + item.category.slice(1);

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors"
                >
                  <button
                    onClick={() => {
                      onOpenDetails(item);
                      onClose();
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="w-10 h-14 rounded-md overflow-hidden bg-zinc-100 dark:bg-zinc-900 shrink-0">
                      <MediaPoster
                        src={item.poster}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                        {item.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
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
                            <span className="font-mono">★ {item.score}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      onPlayMedia(item);
                      onClose();
                    }}
                    className="h-8 px-3 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                  >
                    {isManhwa ? (
                      <>
                        <BookOpen className="w-3.5 h-3.5" />
                        Read
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Watch
                      </>
                    )}
                  </button>
                </div>
              );
            })
          ) : query.trim() ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No titles found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="p-5 space-y-3">
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Browse categories
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SEARCH_CATS.filter((c) => c.id !== 'all').map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => {
                      onSelectCategory(cat.id);
                      onClose();
                    }}
                    className="px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-left text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
                  >
                    {cat.label}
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
