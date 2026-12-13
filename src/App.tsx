import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MediaCategory, MediaItem, WatchlistItem, UserStats } from './types/media';
import { fetchCatalog, searchMedia } from './services/api';
import {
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
  listFriends,
  addFriend,
  removeFriend,
  searchProfiles,
  pushProfileStats,
} from './services/friends';
import { Onboarding } from './ui/Onboarding';
import { AuthSheet } from './ui/AuthSheet';
import { DetailDrawer } from './ui/DetailDrawer';
import { ProfilePage } from './ui/ProfilePage';
import {
  Compass,
  Library,
  UserRound,
  Users,
  Search,
  Plus,
  Check,
  Star,
  Flame,
  X,
  Loader2,
  LogOut,
  ArrowRight,
} from 'lucide-react';

type Tab = 'discover' | 'library' | 'profile' | 'friends';

const CONSENT_KEY = 'eclipse_legal_consent_v1';

const CATEGORIES: { id: MediaCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'movies', label: 'Movies' },
  { id: 'series', label: 'Series' },
  { id: 'anime', label: 'Anime' },
  { id: 'kdrama', label: 'Asian Drama' },
  { id: 'india', label: 'India' },
];

function useDebounced(value: string, ms = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function App() {
  const [consent, setConsent] = useState(() => {
    try {
      return localStorage.getItem(CONSENT_KEY) === 'yes';
    } catch {
      return false;
    }
  });

  const [tab, setTab] = useState<Tab>('discover');
  const [category, setCategory] = useState<MediaCategory>('all');
  const [catalog, setCatalog] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() =>
    getStoredWatchlist().map(normaliseWatchItem)
  );
  const [streak] = useState(() => checkAndUpdateStreak());
  const stats = useMemo<UserStats>(
    () => calculateUserStats(watchlist, streak),
    [watchlist, streak]
  );

  const [query, setQuery] = useState('');
  const debounced = useDebounced(query);
  const [results, setResults] = useState<MediaItem[]>([]);
  const [searching, setSearching] = useState(false);

  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [account, setAccount] = useState<AccountUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [friends, setFriends] = useState<Profile[]>([]);
  const [friendCode, setFriendCode] = useState('');
  const [friendMsg, setFriendMsg] = useState('');
  const [toast, setToast] = useState('');

  const lastPush = useRef('');
  const lastStamp = useRef<string | null>(null);

  const flash = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2600);
  }, []);

  // Catalog
  useEffect(() => {
    let dead = false;
    setLoading(true);
    setError('');
    fetchCatalog(category, 1, 'all')
      .then((r) => !dead && setCatalog(r.items || []))
      .catch(() => !dead && setError('Could not reach the catalog. Try again.'))
      .finally(() => !dead && setLoading(false));
    return () => {
      dead = true;
    };
  }, [category]);

  // Search
  useEffect(() => {
    if (!debounced.trim()) {
      setResults([]);
      return;
    }
    let dead = false;
    setSearching(true);
    searchMedia(debounced.trim(), category)
      .then((r) => !dead && setResults(r))
      .catch(() => !dead && setResults([]))
      .finally(() => !dead && setSearching(false));
    return () => {
      dead = true;
    };
  }, [debounced, category]);

  // Account
  useEffect(() => {
    let alive = true;
    getCurrentAccount().then((u) => alive && setAccount(u));
    const stop = watchAccount((u) => setAccount(u));
    return () => {
      alive = false;
      stop();
    };
  }, []);

  // Cloud merge
  useEffect(() => {
    if (!account) return;
    (async () => {
      try {
        const stamp = await pullCloudStamp(account.id);
        if (stamp && stamp === lastStamp.current) return;
        const cloud = await pullCloudLibrary(account.id);
        lastStamp.current = stamp;
        setWatchlist((local) => {
          const merged = mergeWatchlists(local, cloud);
          setStoredWatchlist(merged);
          lastPush.current = JSON.stringify(merged);
          return merged;
        });
      } catch {
        flash('Could not load the saved library.');
      }
    })();
  }, [account, flash]);

  // Cloud push
  useEffect(() => {
    if (!account) return;
    const json = JSON.stringify(watchlist);
    if (json === lastPush.current) return;
    const t = setTimeout(() => {
      pushCloudLibrary(account.id, watchlist)
        .then(() => {
          lastPush.current = json;
        })
        .catch(() => flash('Could not save. Check your network.'));
    }, 1200);
    return () => clearTimeout(t);
  }, [watchlist, account, flash]);

  // Profile + friends
  useEffect(() => {
    if (!account) {
      setProfile(null);
      setFriends([]);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const made = await ensureProfile(account.id, emailToUsername(account.email) || 'Viewer');
        if (!alive) return;
        setProfile(made);
        setFriends(await listFriends(account.id));
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
    };
  }, [account]);

  useEffect(() => {
    if (!account || !profile) return;
    pushProfileStats(account.id, {
      name: profile.name,
      hours: stats.totalHoursWatched,
      episodes: stats.episodesWatched,
      chapters: stats.chaptersRead,
      completed: stats.completedCount,
    }).catch(() => {});
  }, [account, profile, stats]);

  const persist = (list: WatchlistItem[]) => {
    setWatchlist(list);
    setStoredWatchlist(list);
  };

  const addOrUpdate = (item: WatchlistItem) => {
    const next = [item, ...watchlist.filter((w) => w.mediaId !== item.mediaId)];
    persist(next);
    flash('Library updated');
  };

  const remove = (id: string) => {
    persist(watchlist.filter((w) => w.mediaId !== id));
    flash('Removed');
  };

  const toggleAdd = (media: MediaItem) => {
    const found = watchlist.find((w) => w.mediaId === media.id);
    if (found) {
      remove(media.id);
      return;
    }
    addOrUpdate({
      mediaId: media.id,
      media,
      status: 'watching',
      progress: 0,
      total: getKnownTotal(media) || 1,
      lastWatched: new Date().toISOString(),
    });
  };

  const bump = (mediaId: string, delta: number, fallback: MediaItem) => {
    const existing = watchlist.find((w) => w.mediaId === mediaId);
    const media = existing?.media || fallback;
    const total = getKnownTotal(media);
    const progress = Math.max(0, (existing?.progress || 0) + delta);
    const done = total > 0 && progress >= total;
    addOrUpdate({
      mediaId,
      media,
      status: done ? 'completed' : progress > 0 ? 'watching' : existing?.status || 'watching',
      progress: total > 0 ? Math.min(total, progress) : progress,
      total: total || Math.max(progress, 1),
      score: existing?.score,
      lastWatched: new Date().toISOString(),
      completedAt: done ? new Date().toISOString() : undefined,
    });
  };

  const logout = async () => {
    await signOutAccount();
    lastPush.current = '';
    lastStamp.current = null;
    flash('Logged out. This device keeps the library.');
  };

  const addFriendByCode = async () => {
    if (!account) {
      setAuthOpen(true);
      return;
    }
    setFriendMsg('');
    try {
      const found = await searchProfiles(friendCode);
      if (!found.length) {
        setFriendMsg('No user with that ID.');
        return;
      }
      if (found[0].userId === account.id) {
        setFriendMsg('That is your own ID.');
        return;
      }
      await addFriend(account.id, found[0].userId);
      setFriends(await listFriends(account.id));
      setFriendCode('');
      setFriendMsg('Friend added.');
    } catch (e: any) {
      setFriendMsg(String(e?.message || 'Could not add.'));
    }
  };

  const featured = useMemo(
    () => catalog.find((m) => m.backdrop && m.description) || catalog[0],
    [catalog]
  );

  const shown = query.trim() ? results : catalog;

  const accept = () => {
    setConsent(true);
    try {
      localStorage.setItem(CONSENT_KEY, 'yes');
    } catch {}
  };

  const navItems = [
    { id: 'discover' as Tab, label: 'Discover', icon: Compass },
    { id: 'library' as Tab, label: 'Library', icon: Library },
    { id: 'profile' as Tab, label: 'Profile', icon: UserRound },
    { id: 'friends' as Tab, label: 'Friends', icon: Users },
  ];

  return (
    <div className="min-h-screen bg-ink text-white">
      {!consent && <Onboarding onAccept={accept} />}

      <div className="flex">
        {/* Desktop rail */}
        <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-20 flex-col items-center py-6 border-r border-line bg-panel/60 z-30">
          <div className="w-10 h-10 rounded-xl bg-lime text-ink grid place-items-center font-display font-black text-lg">
            E
          </div>
          <nav className="mt-10 flex flex-col gap-2">
            {navItems.map((n) => (
              <button
                key={n.id}
                onClick={() => setTab(n.id)}
                title={n.label}
                className={`w-11 h-11 rounded-xl grid place-items-center cursor-pointer transition ${
                  tab === n.id ? 'bg-lime text-ink' : 'text-mist hover:text-white hover:bg-panel2'
                }`}
              >
                <n.icon className="w-5 h-5" />
              </button>
            ))}
          </nav>
          <div className="mt-auto">
            <button
              onClick={() => (account ? logout() : setAuthOpen(true))}
              title={account ? 'Log out' : 'Log in'}
              className="w-11 h-11 rounded-xl grid place-items-center text-mist hover:text-white hover:bg-panel2 cursor-pointer"
            >
              {account ? <LogOut className="w-5 h-5" /> : <UserRound className="w-5 h-5" />}
            </button>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 lg:pl-20 pb-20 lg:pb-0">
          {/* Top bar */}
          <header className="sticky top-0 z-20 glass border-b border-line">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
              <div className="lg:hidden w-8 h-8 rounded-lg bg-lime text-ink grid place-items-center font-display font-black">
                E
              </div>
              <div className="flex-1 max-w-md relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-mist" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search movies, series, anime..."
                  className="w-full h-10 pl-9 pr-9 rounded-xl bg-panel border border-line text-sm outline-none focus:border-lime/50"
                />
                {searching && (
                  <Loader2 className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-mist" />
                )}
                {query && !searching && (
                  <button
                    onClick={() => setQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-mist cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs text-mist">
                <Flame className="w-4 h-4 text-lime" />
                {stats.streakDays}-day streak
              </div>
            </div>
          </header>

          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
            {/* Category chips */}
            {(tab === 'discover' || tab === 'library') && (
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCategory(c.id)}
                    className={`shrink-0 h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                      category === c.id
                        ? 'bg-white text-ink'
                        : 'bg-panel border border-line text-mist hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}

            {tab === 'discover' && (
              <div className="mt-4 animate-rise">
                {error && (
                  <div className="mb-4 rounded-xl border border-line bg-panel p-4 text-sm text-mist">{error}</div>
                )}

                {featured && !query && (
                  <section className="relative overflow-hidden rounded-2xl border border-line">
                    <div className="absolute inset-0">
                      {featured.backdrop ? (
                        <img src={featured.backdrop} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-violet/40 to-panel" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/80 to-transparent" />
                      <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />
                    </div>
                    <div className="relative p-6 sm:p-10 max-w-xl">
                      <p className="text-[10px] uppercase tracking-[0.3em] text-lime">Spotlight</p>
                      <h1 className="mt-3 text-3xl sm:text-5xl font-display font-bold leading-[1.02]">
                        {featured.title}
                      </h1>
                      <div className="mt-3 flex items-center gap-3 text-xs text-mist font-mono">
                        <span>{featured.year}</span>
                        {featured.score && featured.score !== 'NR' && (
                          <span className="inline-flex items-center gap-1 text-lime">
                            <Star className="w-3 h-3 fill-current" /> {featured.score}
                          </span>
                        )}
                        <span className="capitalize">{featured.category}</span>
                      </div>
                      <p className="mt-3 text-sm text-mist leading-relaxed line-clamp-3">
                        {featured.description}
                      </p>
                      <div className="mt-5 flex gap-2">
                        <button
                          onClick={() => setSelected(featured)}
                          className="h-10 px-5 rounded-xl bg-lime text-ink text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                        >
                          View details <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => toggleAdd(featured)}
                          className="h-10 px-4 rounded-xl border border-line bg-panel/70 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                        >
                          {watchlist.some((w) => w.mediaId === featured.id) ? (
                            <>
                              <Check className="w-4 h-4 text-lime" /> In library
                            </>
                          ) : (
                            <>
                              <Plus className="w-4 h-4" /> Add
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                <div className="mt-6 flex items-center justify-between">
                  <h2 className="text-sm font-semibold">
                    {query ? `Results for “${query}”` : 'Trending now'}
                  </h2>
                  <span className="text-[11px] text-mist">{shown.length} titles</span>
                </div>

                {loading ? (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div key={i} className="aspect-[2/3] rounded-xl bg-panel animate-pulse" />
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {shown.map((m) => (
                      <MediaCard
                        key={m.id}
                        media={m}
                        inLibrary={watchlist.some((w) => w.mediaId === m.id)}
                        onOpen={() => setSelected(m)}
                        onAdd={() => toggleAdd(m)}
                      />
                    ))}
                  </div>
                )}

                {!loading && shown.length === 0 && (
                  <p className="mt-10 text-center text-sm text-mist">Nothing found.</p>
                )}
              </div>
            )}

            {tab === 'library' && (
              <div className="mt-4 animate-rise">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Your library</h2>
                  <span className="text-[11px] text-mist">{watchlist.length} titles</span>
                </div>
                {watchlist.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-dashed border-line p-10 text-center">
                    <p className="text-sm text-mist">Your library is empty.</p>
                    <button
                      onClick={() => setTab('discover')}
                      className="mt-3 h-9 px-4 rounded-lg bg-lime text-ink text-xs font-bold cursor-pointer"
                    >
                      Find something
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {watchlist.map((w) => (
                      <div
                        key={w.mediaId}
                        className="rounded-xl border border-line bg-panel p-3 flex items-center gap-3"
                      >
                        <button
                          onClick={() => setSelected(w.media)}
                          className="w-12 h-16 rounded-lg overflow-hidden bg-panel2 shrink-0 cursor-pointer"
                        >
                          {w.media.poster && (
                            <img src={w.media.poster} alt="" className="w-full h-full object-cover" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            onClick={() => setSelected(w.media)}
                            className="text-sm font-semibold truncate block text-left hover:text-lime cursor-pointer"
                          >
                            {w.media.title}
                          </button>
                          <p className="text-[11px] text-mist capitalize mt-0.5">
                            {w.status.replace(/_/g, ' ')} · {w.progress}
                            {w.total ? `/${w.total}` : ''}
                          </p>
                          <div className="mt-2 flex gap-1.5">
                            <button
                              onClick={() => bump(w.mediaId, -1, w.media)}
                              className="w-7 h-7 rounded-md border border-line grid place-items-center text-xs cursor-pointer"
                            >
                              −
                            </button>
                            <button
                              onClick={() => bump(w.mediaId, 1, w.media)}
                              className="w-7 h-7 rounded-md border border-line grid place-items-center text-xs cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                        {w.score ? (
                          <span className="text-[11px] font-mono text-lime inline-flex items-center gap-1">
                            <Star className="w-3 h-3 fill-current" /> {w.score}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'profile' && (
              <ProfilePage
                name={profile?.name || (account ? emailToUsername(account.email) : 'Guest')}
                handle={profile?.handle || ''}
                stats={stats}
                watchlist={watchlist}
                signedIn={Boolean(account)}
                onOpenTitle={setSelected}
                onLogin={() => setAuthOpen(true)}
                onLogout={logout}
              />
            )}

            {tab === 'friends' && (
              <div className="mt-2 animate-rise">
                <h2 className="text-sm font-semibold">Friends</h2>
                <p className="text-xs text-mist mt-1">Add a person with their public ID.</p>

                {account && profile && (
                  <div className="mt-4 rounded-xl border border-line bg-panel p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-mist">Your ID</p>
                      <p className="font-mono text-sm mt-1">{profile.handle}</p>
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(profile.handle);
                        flash('ID copied');
                      }}
                      className="h-9 px-3 rounded-lg bg-lime text-ink text-xs font-bold cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <input
                    value={friendCode}
                    onChange={(e) => setFriendCode(e.target.value)}
                    placeholder="ECL-XXXXXX"
                    className="flex-1 h-10 px-3 rounded-xl bg-panel border border-line text-sm font-mono outline-none focus:border-lime/50"
                  />
                  <button
                    onClick={addFriendByCode}
                    className="h-10 px-4 rounded-xl bg-lime text-ink text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                {friendMsg && <p className="mt-2 text-xs text-mist">{friendMsg}</p>}

                <div className="mt-5 space-y-2">
                  {friends.length === 0 && (
                    <p className="text-sm text-mist">No friends yet.</p>
                  )}
                  {friends.map((f) => (
                    <div
                      key={f.userId}
                      className="rounded-xl border border-line bg-panel p-3 flex items-center gap-3"
                    >
                      <div className="w-9 h-9 rounded-lg bg-panel2 grid place-items-center text-sm font-bold">
                        {f.name.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{f.name}</p>
                        <p className="text-[10px] text-mist font-mono">{f.handle}</p>
                      </div>
                      <div className="text-right text-[10px] text-mist font-mono">
                        {f.hours}h · {f.episodes} ep
                      </div>
                      <button
                        onClick={async () => {
                          if (!account) return;
                          await removeFriend(account.id, f.userId);
                          setFriends(await listFriends(account.id));
                        }}
                        className="text-mist hover:text-rose-400 cursor-pointer"
                        aria-label="Remove friend"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 glass border-t border-line">
        <div className="grid grid-cols-4">
          {navItems.map((n) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              className={`h-16 flex flex-col items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
                tab === n.id ? 'text-lime' : 'text-mist'
              }`}
            >
              <n.icon className="w-5 h-5" />
              {n.label}
            </button>
          ))}
        </div>
      </nav>

      {selected && (
        <DetailDrawer
          media={selected}
          item={watchlist.find((w) => w.mediaId === selected.id)}
          onClose={() => setSelected(null)}
          onSave={(item) => {
            addOrUpdate(item);
            setSelected(null);
          }}
          onRemove={remove}
          onProgress={bump}
        />
      )}

      {authOpen && (
        <AuthSheet
          onClose={() => setAuthOpen(false)}
          onDone={() => {
            setAuthOpen(false);
            flash('Logged in');
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[80] px-4 py-2.5 rounded-xl bg-panel border border-line text-xs shadow-xl animate-rise">
          {toast}
        </div>
      )}
    </div>
  );
}

const MediaCard: React.FC<{
  media: MediaItem;
  inLibrary: boolean;
  onOpen: () => void;
  onAdd: () => void;
}> = ({ media, inLibrary, onOpen, onAdd }) => (
  <div className="group relative">
    <button
      onClick={onOpen}
      className="w-full aspect-[2/3] rounded-xl overflow-hidden border border-line bg-panel cursor-pointer"
    >
      {media.poster ? (
        <img
          src={media.poster}
          alt={media.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
      ) : (
        <div className="w-full h-full grid place-items-center text-3xl font-display font-bold text-mist bg-gradient-to-br from-violet/20 to-panel">
          {media.title.charAt(0)}
        </div>
      )}
    </button>
    <button
      onClick={(e) => {
        e.stopPropagation();
        onAdd();
      }}
      aria-label={inLibrary ? 'Remove from library' : 'Add to library'}
      className={`absolute top-2 right-2 w-7 h-7 rounded-lg grid place-items-center backdrop-blur-sm cursor-pointer ${
        inLibrary ? 'bg-lime text-ink' : 'bg-black/50 text-white hover:bg-lime hover:text-ink'
      }`}
    >
      {inLibrary ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
    </button>
    <button onClick={onOpen} className="block w-full text-left mt-2 cursor-pointer">
      <p className="text-xs font-semibold truncate group-hover:text-lime">{media.title}</p>
      <p className="text-[10px] text-mist font-mono">
        {media.year} {media.score && media.score !== 'NR' ? `· ★ ${media.score}` : ''}
      </p>
    </button>
  </div>
);
