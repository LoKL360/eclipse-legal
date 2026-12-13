import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { MediaCategory, MediaItem, WatchlistItem, WatchStatus, UserStats } from './types/media';
import { fetchCatalog } from './services/api';
import {
  getStoredTheme,
  setStoredTheme,
  getStoredWatchlist,
  setStoredWatchlist,
  checkAndUpdateStreak,
  calculateUserStats,
  getKnownTotal,
  normaliseWatchItem,
  mergeWatchlists,
} from './services/storage';
import {
  AccountUser,
  getCurrentAccount,
  watchAccount,
  signOutAccount,
  emailToUsername,
} from './services/auth';
import { pullCloudLibrary, pushCloudLibrary, pullCloudStamp } from './services/cloud';
import {
  Profile,
  ensureProfile,
  pushProfileStats,
  searchProfiles,
  addFriend,
  removeFriend,
  listFriends,
} from './services/friends';
import { AuthModal } from './components/AuthModal';
import { Tutorial } from './components/Tutorial';
import { Navbar } from './components/Navbar';
import { HeroZone } from './components/HeroZone';
import { InfinityMatrix } from './components/InfinityMatrix';
import { ConsentModal } from './components/ConsentModal';
import { ProfilePanel } from './components/ProfilePanel';
import { MediaDetailModal } from './components/MediaDetailModal';
import { CommandPalette } from './components/CommandPalette';
import { WatchlistDrawer } from './components/WatchlistDrawer';
import { FriendsPanel } from './components/FriendsPanel';
import { ToastContainer, ToastMessage } from './components/Toast';

const TOUR_KEY = 'eclipse_tour_v1';
const CONSENT_KEY = 'eclipse_legal_consent_v1';

/** Short, plain words instead of a database error. */
function friendlyError(err: any): string {
  const text = String(err?.message || err || '');
  if (/foreign key|violates|row-level|permission|jwt|refresh token|not authenticated/i.test(text)) {
    return 'Please log in again, then try once more.';
  }
  if (/duplicate|already exists/i.test(text)) return 'That person is already in your list.';
  if (/network|fetch|failed to fetch|timeout/i.test(text)) {
    return 'No connection. Check your network and try again.';
  }
  return text || 'Something went wrong. Please try again.';
}

export default function App() {
  // Theme state (clean Light / Dark)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getStoredTheme());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    setStoredTheme(theme);
  }, [theme]);

  // Catalog state (100% live from TMDB / AniList / MangaDex)
  const [activeCategory, setActiveCategory] = useState<MediaCategory>('all');
  // Indian regional language for the India tab (TMDB original-language code).
  const [indiaLanguage, setIndiaLanguage] = useState<string>('all');
  const [catalogItems, setCatalogItems] = useState<MediaItem[]>([]);
  const [page, setPage] = useState<number>(1);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Watchlist & Stats
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() =>
    getStoredWatchlist().map(normaliseWatchItem)
  );
  const [streakDays] = useState<number>(() => checkAndUpdateStreak());
  const stats = useMemo<UserStats>(
    () => calculateUserStats(watchlist, streakDays),
    [watchlist, streakDays]
  );

  // Modals & Drawers
  const [detailMedia, setDetailMedia] = useState<MediaItem | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Account (Supabase login) and the saved copy of the library
  const [account, setAccount] = useState<AccountUser | null>(null);
  const [accountKnown, setAccountKnown] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [cloudState, setCloudState] = useState<string>('');
  const lastPushRef = React.useRef<string>('');
  const lastCloudStampRef = React.useRef<string | null>(null);
  const cloudFlashRef = React.useRef<number | null>(null);

  // Friends (public user ID, one-sided add)
  const [profile, setProfile] = useState<Profile | null>(null);
  const [friends, setFriends] = useState<Profile[]>([]);
  const [isFriendsOpen, setIsFriendsOpen] = useState<boolean>(false);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [friendsBusy, setFriendsBusy] = useState<boolean>(false);
  const [friendsMessage, setFriendsMessage] = useState<string>('');
  const [friendsError, setFriendsError] = useState<string>('');
  const statsPushRef = React.useRef<string>('');

  // Guided tour, shown once, openable from the help button
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);

  // First-launch acknowledgement. This is not a key to hidden streams.
  const [hasConsent, setHasConsent] = useState<boolean>(() => {
    try {
      return localStorage.getItem(CONSENT_KEY) === 'yes';
    } catch {
      return false;
    }
  });

  const acceptConsent = useCallback(() => {
    setHasConsent(true);
    try {
      localStorage.setItem(CONSENT_KEY, 'yes');
    } catch {}
  }, []);

  // Global Cmd+K / Ctrl+K search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Fetch catalog whenever activeCategory changes
  useEffect(() => {
    let cancelled = false;
    setLoadingCatalog(true);
    setCatalogError(null);
    setPage(1);

    fetchCatalog(activeCategory, 1, indiaLanguage)
      .then((res) => {
        if (!cancelled) {
          setCatalogItems(res.items || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCatalogError('Unable to reach media sources right now. Please try refreshing.');
          setCatalogItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCategory, indiaLanguage]);

  const handleLoadMore = useCallback(async () => {
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await fetchCatalog(activeCategory, nextPage, indiaLanguage);
      setCatalogItems((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        const additions = (res.items || []).filter((i) => !seen.has(i.id));
        return [...prev, ...additions];
      });
      setPage(nextPage);
    } catch {
      // ignore transient pagination errors
    } finally {
      setLoadingMore(false);
    }
  }, [activeCategory, page, indiaLanguage]);

  const showToast = useCallback((title: string, description?: string) => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev.slice(-2), { id, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Keep multiple open windows/tabs on the same device instantly aligned
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'eclipse_watchlist_v3') {
        setWatchlist(getStoredWatchlist().map(normaliseWatchItem));
      } else if (e.key === 'eclipse_theme' && (e.newValue === 'light' || e.newValue === 'dark')) {
        setTheme(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // One short status line, then it goes away. No repeated messages.
  const flashCloud = useCallback((message: string) => {
    setCloudState(message);
    if (cloudFlashRef.current) window.clearTimeout(cloudFlashRef.current);
    cloudFlashRef.current = window.setTimeout(() => setCloudState(''), 4000);
  }, []);

  // Log in / log out, then merge this device's library with the saved one.
  // A cheap timestamp read happens first, so the big row loads only when it changed.
  const mergeCloud = useCallback(
    async (user: AccountUser, force = false) => {
      try {
        const stamp = await pullCloudStamp(user.id);
        if (!force && stamp && stamp === lastCloudStampRef.current) return;
        if (!stamp) {
          lastCloudStampRef.current = null;
          return;
        }
        const cloud = await pullCloudLibrary(user.id);
        lastCloudStampRef.current = stamp;
        setWatchlist((local) => {
          const merged = mergeWatchlists(local, cloud);
          if (JSON.stringify(merged) === JSON.stringify(local)) return local;
          setStoredWatchlist(merged);
          lastPushRef.current = JSON.stringify(merged);
          if (JSON.stringify(merged) !== JSON.stringify(cloud)) {
            pushCloudLibrary(user.id, merged).catch(() => {});
          }
          return merged;
        });
      } catch (err: any) {
        flashCloud(String(err?.message || 'Could not load your saved library.'));
      }
    },
    [flashCloud]
  );

  useEffect(() => {
    let active = true;
    getCurrentAccount().then((user) => {
      if (!active) return;
      setAccount(user);
      setAccountKnown(true);
      if (user) mergeCloud(user, true);
    });
    const stop = watchAccount((user) => {
      setAccount(user);
      setAccountKnown(true);
      lastPushRef.current = '';
      lastCloudStampRef.current = null;
      if (user) mergeCloud(user, true);
      else setCloudState('');
    });
    return () => {
      active = false;
      stop();
    };
  }, [mergeCloud]);

  // Save only when the list really changed, once per pause.
  useEffect(() => {
    if (!account) return;
    const json = JSON.stringify(watchlist);
    if (json === lastPushRef.current) return;
    const timer = window.setTimeout(() => {
      pushCloudLibrary(account.id, watchlist)
        .then(() => {
          lastPushRef.current = json;
          flashCloud('Saved');
        })
        .catch(() => flashCloud('Could not save. Check your connection.'));
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [watchlist, account, flashCloud]);

  // Pick up changes from another device. Cheap check on focus and every minute.
  useEffect(() => {
    if (!account) return;
    const check = () => {
      if (document.visibilityState === 'visible') mergeCloud(account);
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, 60000);
    return () => {
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
      window.clearInterval(timer);
    };
  }, [account, mergeCloud]);

  // Make the public user ID once, then load the friend list.
  useEffect(() => {
    if (!account) {
      setProfile(null);
      setFriends([]);
      return;
    }
    let active = true;
    (async () => {
      try {
        const name = emailToUsername(account.email) || 'Reader';
        const made = await ensureProfile(account.id, name);
        if (!active) return;
        setProfile(made);
        setFriends(await listFriends(account.id));
      } catch (err: any) {
        if (active) setFriendsError(friendlyError(err));
      }
    })();
    return () => {
      active = false;
    };
  }, [account]);

  // Send my numbers to my profile, only when they change.
  useEffect(() => {
    if (!account || !profile) return;
    const payload = {
      name: profile.name,
      hours: stats.totalHoursWatched,
      episodes: stats.episodesWatched,
      chapters: stats.chaptersRead,
      completed: stats.completedCount,
    };
    const json = JSON.stringify(payload);
    if (json === statsPushRef.current) return;
    const timer = window.setTimeout(() => {
      pushProfileStats(account.id, payload)
        .then(() => {
          statsPushRef.current = json;
        })
        .catch(() => {});
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [account, profile, stats]);

  // Show the guided tour on the first visit, after the notice is accepted.
  useEffect(() => {
    if (!hasConsent) return;
    let seen = true;
    try {
      seen = localStorage.getItem(TOUR_KEY) === 'done';
    } catch {}
    if (seen) return;
    const timer = window.setTimeout(() => setIsTourOpen(true), 1200);
    return () => window.clearTimeout(timer);
  }, [hasConsent]);

  const closeTour = useCallback(() => {
    setIsTourOpen(false);
    try {
      localStorage.setItem(TOUR_KEY, 'done');
    } catch {}
  }, []);

  const handleLogout = useCallback(async () => {
    await signOutAccount();
    lastPushRef.current = '';
    lastCloudStampRef.current = null;
    statsPushRef.current = '';
    flashCloud('Logged out. This device keeps your library.');
  }, [flashCloud]);

  const handleAddFriend = useCallback(
    async (query: string) => {
      if (!account) {
        setFriendsError('Log in first.');
        return;
      }
      setFriendsBusy(true);
      setFriendsError('');
      setFriendsMessage('');
      try {
        const found = await searchProfiles(query);
        if (found.length === 0) {
          setFriendsError('No person with that ID. Check the letters and try again.');
          return;
        }
        const typed = query.trim().toUpperCase();
        const target =
          found.find((p) => p.handle.toUpperCase() === typed) ||
          found.find((p) => p.handle.toUpperCase().replace('-', '') === typed.replace('-', '')) ||
          found[0];
        if (target.userId === account.id) {
          setFriendsError('That is your own user ID.');
          return;
        }
        await addFriend(account.id, target.userId);
        setFriends(await listFriends(account.id));
        setFriendsMessage(`${target.name} added.`);
      } catch (err: any) {
        setFriendsError(friendlyError(err));
      } finally {
        setFriendsBusy(false);
      }
    },
    [account]
  );

  const handleRemoveFriend = useCallback(
    async (userId: string) => {
      if (!account) return;
      setFriendsBusy(true);
      setFriendsError('');
      try {
        await removeFriend(account.id, userId);
        setFriends(await listFriends(account.id));
        setFriendsMessage('Friend removed.');
      } catch (err: any) {
        setFriendsError(friendlyError(err));
      } finally {
        setFriendsBusy(false);
      }
    },
    [account]
  );

  const handleSaveProfileName = useCallback(
    async (name: string) => {
      if (!account || !profile) return;
      const clean = name.trim().slice(0, 24) || profile.name;
      if (clean === profile.name) return;
      setProfile({ ...profile, name: clean });
      statsPushRef.current = '';
      await pushProfileStats(account.id, {
        name: clean,
        hours: stats.totalHoursWatched,
        episodes: stats.episodesWatched,
        chapters: stats.chaptersRead,
        completed: stats.completedCount,
      }).catch(() => {});
    },
    [account, profile, stats]
  );

  const refreshFriends = useCallback(async () => {
    if (!account) return;
    setFriendsBusy(true);
    setFriendsError('');
    try {
      setFriends(await listFriends(account.id));
    } catch (err: any) {
      setFriendsError(friendlyError(err));
    } finally {
      setFriendsBusy(false);
    }
  }, [account]);

  const handleSaveWatchlist = useCallback(
    (item: WatchlistItem) => {
      setWatchlist((prev) => {
        const idx = prev.findIndex((w) => w.mediaId === item.mediaId);
        const updated =
          idx !== -1
            ? [item, ...prev.filter((_, i) => i !== idx)]
            : [item, ...prev];
        setStoredWatchlist(updated);
        return updated;
      });
      showToast('Saved to Library', item.media.title);
    },
    [showToast]
  );

  const handleRemoveFromWatchlist = useCallback(
    (mediaId: string) => {
      setWatchlist((prev) => {
        const found = prev.find((w) => w.mediaId === mediaId);
        const updated = prev.filter((w) => w.mediaId !== mediaId);
        setStoredWatchlist(updated);
        if (found) showToast('Removed from Library', found.media.title);
        return updated;
      });
    },
    [showToast]
  );

  const handleToggleWatchlist = useCallback(
    (media: MediaItem, forceStatus?: WatchStatus) => {
      setWatchlist((prev) => {
        const existing = prev.find((w) => w.mediaId === media.id);
        if (existing && !forceStatus) {
          const updated = prev.filter((w) => w.mediaId !== media.id);
          setStoredWatchlist(updated);
          showToast('Removed from Library', media.title);
          return updated;
        }
        const total = getKnownTotal(media);
        const entry: WatchlistItem = {
          mediaId: media.id,
          media,
          status: forceStatus || 'watching',
          progress: existing?.progress ?? 0,
          season: existing?.season ?? 1,
          total: total || Math.max(existing?.progress ?? 0, 1),
          lastWatched: new Date().toISOString(),
        };
        const updated = [entry, ...prev.filter((w) => w.mediaId !== media.id)];
        setStoredWatchlist(updated);
        showToast('Added to Library', media.title);
        return updated;
      });
    },
    [showToast]
  );

  const handleUpdateProgress = useCallback(
    (mediaId: string, delta: number, absoluteProgress?: number, season?: number, fallbackMedia?: MediaItem) => {
      setWatchlist((prev) => {
        const idx = prev.findIndex((w) => w.mediaId === mediaId);
        const existing = idx !== -1 ? prev[idx] : null;
        const media = existing?.media || fallbackMedia || catalogItems.find((m) => m.id === mediaId);
        if (!media) return prev;

        // 0 here means the source did not say how many episodes there are. Then
        // the counter must not stop at 1 and fake a completion.
        const knownTotal = getKnownTotal(media);
        let nextProgress =
          typeof absoluteProgress === 'number'
            ? Math.max(0, Math.floor(absoluteProgress))
            : Math.max(0, (existing?.progress ?? 0) + delta);
        if (knownTotal > 0) nextProgress = Math.min(knownTotal, nextProgress);

        const isCompleted = knownTotal > 0 && nextProgress >= knownTotal;
        const updatedItem: WatchlistItem = {
          mediaId,
          media,
          status: isCompleted
            ? 'completed'
            : nextProgress > 0
            ? 'watching'
            : existing?.status || 'watching',
          progress: nextProgress,
          season: season ?? existing?.season ?? 1,
          total: knownTotal > 0 ? knownTotal : Math.max(nextProgress, 1),
          score: existing?.score,
          notes: existing?.notes,
          lastWatched: new Date().toISOString(),
          completedAt: isCompleted ? new Date().toISOString() : existing?.completedAt,
        };

        const updated = [updatedItem, ...prev.filter((w) => w.mediaId !== mediaId)];
        setStoredWatchlist(updated);
        return updated;
      });
    },
    [catalogItems]
  );

  /** Finish a title in one click, even when the source does not give a total. */
  const handleMarkCompleted = useCallback(
    (mediaId: string) => {
      setWatchlist((prev) => {
        const existing = prev.find((w) => w.mediaId === mediaId);
        if (!existing) return prev;
        const known = getKnownTotal(existing.media);
        const finalProgress = known > 0 ? known : Math.max(existing.progress, 1);
        if (existing.status === 'completed' && existing.progress === finalProgress) {
          showToast('Already finished', existing.media.title);
          return prev;
        }
        const updatedItem: WatchlistItem = {
          ...existing,
          status: 'completed',
          progress: finalProgress,
          total: finalProgress,
          lastWatched: new Date().toISOString(),
          completedAt: new Date().toISOString(),
        };
        const updated = [updatedItem, ...prev.filter((w) => w.mediaId !== mediaId)];
        setStoredWatchlist(updated);
        showToast('Marked as finished', existing.media.title);
        return updated;
      });
    },
    [showToast]
  );

  // No player and no streams. A play click opens the title details.
  const handlePlayMedia = useCallback((media: MediaItem) => {
    setDetailMedia(media);
  }, []);

  // Pick a clean hero spotlight with a real backdrop
  const featuredItem = useMemo(() => {
    return (
      catalogItems.find((item) => Boolean(item.backdrop && item.description)) ||
      catalogItems[0] ||
      null
    );
  }, [catalogItems]);

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 flex flex-col transition-colors">
      <Navbar
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenLibrary={() => setIsLibraryOpen(true)}
        watchlistCount={watchlist.length}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        indiaLanguage={indiaLanguage}
        onSelectIndiaLanguage={setIndiaLanguage}
        onOpenFriends={() => setIsFriendsOpen(true)}
        hasFriends={friends.length > 0}
        onOpenAuth={() => setIsProfileOpen(true)}
        accountEmail={account?.email || ''}
        onOpenHelp={() => setIsTourOpen(true)}
      />

      {accountKnown && !account && (
        <div className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-3 text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-300">
            <span>
              Your library is saved in this browser only. Log in to keep it on every device.
            </span>
            <button
              onClick={() => setIsAuthOpen(true)}
              className="shrink-0 h-7 px-3 rounded-md bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold cursor-pointer"
            >
              Log in
            </button>
          </div>
        </div>
      )}

      {account && cloudState && (
        <div className="border-b border-zinc-200 dark:border-zinc-800 bg-emerald-50/60 dark:bg-emerald-500/5">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
            {cloudState}
          </div>
        </div>
      )}

      <main className="flex-1 pb-16">
        <HeroZone
          activeCategory={activeCategory}
          watchlist={watchlist}
          featuredItem={featuredItem}
          loading={loadingCatalog}
          onPlayMedia={handlePlayMedia}
          onOpenDetails={setDetailMedia}
          onUpdateProgress={(id, delta) => handleUpdateProgress(id, delta)}
        />

        {catalogError && (
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-600 dark:text-zinc-300">
              {catalogError}
            </div>
          </div>
        )}

        <InfinityMatrix
          items={catalogItems}
          watchlist={watchlist}
          activeCategory={activeCategory}
          loading={loadingCatalog}
          loadingMore={loadingMore}
          onLoadMore={handleLoadMore}
          onPlayMedia={handlePlayMedia}
          onOpenDetails={setDetailMedia}
          onToggleWatchlist={handleToggleWatchlist}
        />
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
            Eclipse Stream
            {account && <span className="font-normal opacity-70">· {emailToUsername(account.email)}</span>}
          </div>
          <div className="flex items-center gap-6">
            <button
              onClick={() => setIsTourOpen(true)}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              How to use
            </button>
            <button
              onClick={() => setIsFriendsOpen(true)}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Friends
            </button>
            <button
              onClick={() => setIsSearchOpen(true)}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Search
            </button>
            <button
              onClick={() => setIsLibraryOpen(true)}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Library
            </button>
            <button
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
            </button>
          </div>
        </div>
      </footer>

      {detailMedia && (
        <MediaDetailModal
          media={detailMedia}
          watchlistItem={watchlist.find((w) => w.mediaId === detailMedia.id)}
          onClose={() => setDetailMedia(null)}
          onSelectMedia={setDetailMedia}
          onPlayMedia={handlePlayMedia}
          onSaveWatchlist={handleSaveWatchlist}
          onRemoveFromWatchlist={handleRemoveFromWatchlist}
        />
      )}

      <CommandPalette
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onPlayMedia={handlePlayMedia}
        onOpenDetails={setDetailMedia}
        onSelectCategory={setActiveCategory}
      />

      <WatchlistDrawer
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        watchlist={watchlist}
        stats={stats}
        onPlayMedia={handlePlayMedia}
        onOpenDetails={setDetailMedia}
        onUpdateProgress={(id, delta) => handleUpdateProgress(id, delta)}
        onMarkCompleted={handleMarkCompleted}
        onRemoveItem={handleRemoveFromWatchlist}
      />

      <FriendsPanel
        isOpen={isFriendsOpen}
        onClose={() => setIsFriendsOpen(false)}
        profile={profile}
        friends={friends}
        busy={friendsBusy}
        message={friendsMessage}
        error={friendsError}
        onAdd={handleAddFriend}
        onRemove={handleRemoveFriend}
        onRefresh={refreshFriends}
        onSaveName={handleSaveProfileName}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        accountName={account ? emailToUsername(account.email) : ''}
        onLogout={handleLogout}
      />

      <Tutorial isOpen={isTourOpen} onClose={closeTour} />

      <ProfilePanel
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        name={profile?.name || (account ? emailToUsername(account.email) : 'Guest')}
        handle={profile?.handle || ''}
        stats={stats}
        watchlist={watchlist}
        onLogout={account ? handleLogout : undefined}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {!hasConsent && <ConsentModal onAccept={acceptConsent} />}
    </div>
  );
}
