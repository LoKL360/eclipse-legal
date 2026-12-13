import React from 'react';
import { UserStats, WatchlistItem, MediaItem } from '../types/media';
import {
  Clock,
  PlayCircle,
  BookOpen,
  Layers,
  CheckCircle2,
  Flame,
  Trophy,
  Zap,
  Star,
  LogOut,
  LogIn,
} from 'lucide-react';

interface Props {
  name: string;
  handle: string;
  stats: UserStats;
  watchlist: WatchlistItem[];
  friends?: { name: string; hours: number }[];
  signedIn: boolean;
  onOpenTitle: (media: MediaItem) => void;
  onLogin: () => void;
  onLogout: () => void;
}

function rank(hours: number) {
  if (hours >= 200) return 'Eclipse Legend';
  if (hours >= 100) return 'Marathoner';
  if (hours >= 50) return 'Binge Master';
  if (hours >= 20) return 'Regular';
  if (hours >= 5) return 'Rising Fan';
  return 'Newcomer';
}

export const ProfilePage: React.FC<Props> = ({
  name,
  handle,
  stats,
  watchlist,
  friends = [],
  signedIn,
  onOpenTitle,
  onLogin,
  onLogout,
}) => {
  const seasons = watchlist.reduce((sum, w) => {
    const book = w.media.category === 'manga' || w.media.category === 'manhwa';
    if (book || w.media.type === 'movie') return sum;
    return sum + (w.season || 1);
  }, 0);

  const completion = watchlist.length
    ? Math.min(100, Math.round((stats.completedCount / watchlist.length) * 100))
    : 0;

  const laneTotal = Object.values(stats.categoryBreakdown).reduce((a, b) => a + b, 0) || 1;
  const topLane =
    Object.entries(stats.categoryBreakdown).sort((a, b) => b[1] - a[1])[0]?.[0] || 'movies';

  const badges = [
    { name: 'First Step', goal: 1, value: watchlist.length, icon: Zap },
    { name: 'Binge Bhai', goal: 100, value: stats.episodesWatched, icon: PlayCircle },
    { name: 'Chapter Cheetah', goal: 50, value: stats.chaptersRead, icon: BookOpen },
    { name: 'Marathon', goal: 24, value: stats.totalHoursWatched, icon: Clock },
    { name: 'Finisher', goal: 10, value: stats.completedCount, icon: CheckCircle2 },
    { name: 'Streak Star', goal: 7, value: stats.streakDays, icon: Flame },
    { name: 'Explorer', goal: 4, value: Object.values(stats.categoryBreakdown).filter(Boolean).length, icon: Layers },
    { name: 'Collector', goal: 50, value: watchlist.length, icon: Trophy },
  ];
  const unlocked = badges.filter((b) => b.value >= b.goal).length;

  const circleRows = [
    ...friends.map((f) => ({ name: f.name || 'Friend', hours: Number(f.hours) || 0, you: false })),
    { name: name || 'You', hours: stats.totalHoursWatched, you: true },
  ].sort((a, b) => b.hours - a.hours);
  const myPlace = circleRows.findIndex((r) => r.you) + 1;
  const circleMax = Math.max(...circleRows.map((r) => r.hours), 1);
  const circleTop = circleRows.slice(0, 5);

  const tiles = [
    { label: 'Hours', value: stats.totalHoursWatched, icon: Clock },
    { label: 'Episodes', value: stats.episodesWatched, icon: PlayCircle },
    { label: 'Chapters', value: stats.chaptersRead, icon: BookOpen },
    { label: 'Seasons', value: seasons, icon: Layers },
    { label: 'Finished', value: stats.completedCount, icon: CheckCircle2 },
    { label: 'Streak', value: `${stats.streakDays}d`, icon: Flame },
  ];

  return (
    <div className="animate-rise">
      {/* Header card */}
      <div className="relative overflow-hidden rounded-2xl border border-line bg-panel">
        <div className="absolute inset-0 grid-noise opacity-30" />
        <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-violet/25 blur-[90px]" />
        <div className="relative p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-flare to-rose-700 p-[2px] shrink-0">
            <div className="w-full h-full rounded-2xl bg-ink grid place-items-center text-3xl font-display font-bold">
              {(name || 'G').charAt(0).toUpperCase()}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-display font-bold truncate">{name || 'Guest'}</h1>
              <span className="px-2 py-0.5 rounded-full bg-flare/15 text-flare text-[10px] font-bold uppercase tracking-widest">
                {rank(stats.totalHoursWatched)}
              </span>
            </div>
            <p className="mt-1 text-xs text-mist font-mono">{handle || 'local profile'}</p>
            <p className="mt-2 text-xs text-mist">
              {unlocked}/{badges.length} badges · top lane{' '}
              <span className="text-white capitalize">{topLane}</span>
            </p>
          </div>
          {signedIn ? (
            <button
              onClick={onLogout}
              className="h-9 px-3 rounded-lg border border-line text-xs text-mist hover:text-white inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" /> Log out
            </button>
          ) : (
            <button
              onClick={onLogin}
              className="h-9 px-4 rounded-lg bg-flare text-ink text-xs font-bold inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" /> Log in to sync
            </button>
          )}
        </div>
      </div>

      {friends.length > 0 && (
        <div className="mt-4 rounded-2xl border border-line bg-panel p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] uppercase tracking-widest text-mist">Your circle</p>
            <span className="text-[11px] text-mist">
              {myPlace === 1
                ? 'Top of your circle'
                : `${myPlace}${myPlace === 2 ? 'nd' : myPlace === 3 ? 'rd' : 'th'} of ${circleRows.length} by hours`}
            </span>
          </div>
          <div className="mt-4 space-y-2.5">
            {circleTop.map((r, i) => (
              <div key={`${r.name}-${i}`} className="flex items-center gap-3">
                <span className={`w-1.5 h-1.5 rounded-full ${r.you ? 'bg-flare' : 'bg-mist/40'}`} />
                <span
                  className={`w-24 truncate text-xs ${r.you ? 'text-white font-semibold' : 'text-mist'}`}
                >
                  {r.you ? 'You' : r.name}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-ink overflow-hidden">
                  <div
                    className={`h-full ${r.you ? 'bg-flare' : 'bg-mist/40'}`}
                    style={{ width: `${Math.max(4, (r.hours / circleMax) * 100)}%` }}
                  />
                </div>
                <span className="w-14 text-right text-[11px] font-mono text-mist">
                  {Math.round(r.hours)}h
                </span>
              </div>
            ))}
          </div>
          {circleRows.length > circleTop.length && (
            <p className="mt-3 text-[11px] text-mist">
              and {circleRows.length - circleTop.length} more in your circle
            </p>
          )}
        </div>
      )}

      <div className="mt-4 grid lg:grid-cols-3 gap-4">
        {/* Ring + tiles */}
        <div className="lg:col-span-2 rounded-2xl border border-line bg-panel p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div
              className="relative w-32 h-32 rounded-full shrink-0"
              style={{
                background: `conic-gradient(#c6ff4a ${completion * 3.6}deg, #1b1b27 0deg)`,
              }}
            >
              <div className="absolute inset-[10px] rounded-full bg-panel grid place-items-center">
                <div className="text-center">
                  <div className="text-2xl font-display font-bold">{completion}%</div>
                  <div className="text-[10px] uppercase tracking-widest text-mist">finished</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 flex-1 w-full">
              {tiles.map((t) => (
                <div key={t.label} className="rounded-xl bg-panel2 border border-line p-3">
                  <t.icon className="w-4 h-4 text-flare" />
                  <div className="mt-2 text-lg font-display font-bold leading-none">{t.value}</div>
                  <div className="mt-1 text-[10px] uppercase tracking-wide text-mist">{t.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <p className="text-[11px] uppercase tracking-widest text-mist">Momentum</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="px-3 py-1.5 rounded-lg bg-panel2 border border-line text-xs">
                {stats.streakDays}-day streak
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-panel2 border border-line text-xs">
                {stats.inProgressCount} in progress
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-panel2 border border-line text-xs">
                {seasons} seasons started
              </span>
            </div>
          </div>
        </div>

        {/* Lanes */}
        <div className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
          <p className="text-[11px] uppercase tracking-widest text-mist">Your lanes</p>
          <div className="mt-4 space-y-3">
            {Object.entries(stats.categoryBreakdown).map(([key, count]) => {
              if (!count) return null;
              const pct = Math.round((count / laneTotal) * 100);
              return (
                <div key={key}>
                  <div className="flex justify-between text-[11px] text-mist capitalize">
                    <span>{key}</span>
                    <span className="font-mono">{count}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-ink overflow-hidden">
                    <div className="h-full bg-flare" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Badges */}
      <div className="mt-4 rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase tracking-widest text-mist">Badges</p>
          <span className="text-[11px] text-mist">{unlocked} unlocked</span>
        </div>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {badges.map((b) => {
            const done = b.value >= b.goal;
            const pct = Math.min(100, Math.round((b.value / b.goal) * 100));
            return (
              <div
                key={b.name}
                className={`rounded-xl border p-3 ${
                  done ? 'border-flare/40 bg-flare/5' : 'border-line bg-panel2'
                }`}
              >
                <b.icon className={`w-4 h-4 ${done ? 'text-flare' : 'text-mist'}`} />
                <div className="mt-2 text-xs font-semibold">{b.name}</div>
                <div className="mt-1 h-1 rounded-full bg-ink overflow-hidden">
                  <div className={`h-full ${done ? 'bg-flare' : 'bg-mist/40'}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent */}
      <div className="mt-4 rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <p className="text-[11px] uppercase tracking-widest text-mist">Recently tracked</p>
        {watchlist.length === 0 ? (
          <p className="mt-3 text-sm text-mist">Nothing yet. Add a title from Discover.</p>
        ) : (
          <div className="mt-3 divide-y divide-line">
            {watchlist.slice(0, 6).map((w) => (
              <button
                key={w.mediaId}
                onClick={() => onOpenTitle(w.media)}
                className="w-full flex items-center gap-3 py-2.5 text-left cursor-pointer group"
              >
                <div className="w-9 h-12 rounded-md overflow-hidden bg-panel2 shrink-0">
                  {w.media.poster ? (
                    <img src={w.media.poster} alt="" className="w-full h-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate group-hover:text-flare">{w.media.title}</div>
                  <div className="text-[10px] text-mist capitalize">
                    {w.status.replace(/_/g, ' ')} · {w.progress}
                    {w.total ? `/${w.total}` : ''}
                  </div>
                </div>
                {w.score ? (
                  <span className="text-[10px] font-mono text-flare inline-flex items-center gap-1">
                    <Star className="w-3 h-3 fill-current" /> {w.score}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
