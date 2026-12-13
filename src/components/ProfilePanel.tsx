import React from 'react';
import { WatchlistItem, UserStats } from '../types/media';
import {
  X,
  Flame,
  Clock,
  PlayCircle,
  BookOpen,
  Layers,
  CheckCircle2,
  Trophy,
  Zap,
  Crown,
  Sparkles,
  TrendingUp,
  LogOut,
} from 'lucide-react';

interface ProfilePanelProps {
  isOpen: boolean;
  onClose: () => void;
  name: string;
  handle: string;
  stats: UserStats;
  watchlist: WatchlistItem[];
  onLogout?: () => void;
}

function rankFor(hours: number) {
  if (hours >= 200) return { label: 'Eclipse Legend', color: 'from-amber-400 to-orange-500' };
  if (hours >= 100) return { label: 'Marathoner', color: 'from-fuchsia-500 to-purple-600' };
  if (hours >= 50) return { label: 'Binge Master', color: 'from-rose-500 to-red-600' };
  if (hours >= 20) return { label: 'Regular Viewer', color: 'from-sky-500 to-blue-600' };
  if (hours >= 5) return { label: 'Rising Fan', color: 'from-emerald-500 to-teal-600' };
  return { label: 'Newcomer', color: 'from-zinc-500 to-zinc-700' };
}

const CATEGORY_META: Record<string, { label: string; color: string }> = {
  movies: { label: 'Movies', color: 'bg-rose-500' },
  series: { label: 'Series', color: 'bg-sky-500' },
  anime: { label: 'Anime', color: 'bg-fuchsia-500' },
  manga: { label: 'Manga', color: 'bg-amber-500' },
  manhwa: { label: 'Manhwa', color: 'bg-emerald-500' },
  kdrama: { label: 'Asian Drama', color: 'bg-indigo-500' },
};

export const ProfilePanel: React.FC<ProfilePanelProps> = ({
  isOpen,
  onClose,
  name,
  handle,
  stats,
  watchlist,
  onLogout,
}) => {
  if (!isOpen) return null;

  const seasons = watchlist.reduce((sum, item) => {
    const isBook = item.media.category === 'manga' || item.media.category === 'manhwa';
    if (isBook || item.media.type === 'movie') return sum;
    return sum + (item.season || 1);
  }, 0);

  const rank = rankFor(stats.totalHoursWatched);
  const completionRate = watchlist.length
    ? Math.min(100, Math.round((stats.completedCount / watchlist.length) * 100))
    : 0;

  const categoryTotal = Object.values(stats.categoryBreakdown).reduce((a, b) => a + b, 0) || 1;
  const topCategory =
    Object.entries(stats.categoryBreakdown).sort((a, b) => b[1] - a[1])[0]?.[0] || 'movies';

  const achievements = [
    { name: 'First Step', desc: 'Add your first title', value: watchlist.length, goal: 1, icon: Sparkles },
    { name: 'Binge Bhai', desc: 'Watch 100 episodes', value: stats.episodesWatched, goal: 100, icon: PlayCircle },
    { name: 'Chapter Cheetah', desc: 'Read 50 chapters', value: stats.chaptersRead, goal: 50, icon: BookOpen },
    { name: 'Marathon Master', desc: 'Watch 24 hours', value: stats.totalHoursWatched, goal: 24, icon: Clock },
    { name: 'Completionist', desc: 'Finish 10 titles', value: stats.completedCount, goal: 10, icon: CheckCircle2 },
    { name: 'Streak Star', desc: 'Keep a 7-day streak', value: stats.streakDays, goal: 7, icon: Flame },
    {
      name: 'Genre Guru',
      desc: 'Try 4 categories',
      value: Object.values(stats.categoryBreakdown).filter((n) => n > 0).length,
      goal: 4,
      icon: Layers,
    },
    { name: 'Library Legend', desc: 'Save 50 titles', value: watchlist.length, goal: 50, icon: Trophy },
  ];

  const unlocked = achievements.filter((a) => a.value >= a.goal).length;

  const statCards = [
    { label: 'Hours', value: stats.totalHoursWatched, icon: Clock, tint: 'text-sky-400' },
    { label: 'Episodes', value: stats.episodesWatched, icon: PlayCircle, tint: 'text-rose-400' },
    { label: 'Chapters', value: stats.chaptersRead, icon: BookOpen, tint: 'text-amber-400' },
    { label: 'Seasons', value: seasons, icon: Layers, tint: 'text-fuchsia-400' },
    { label: 'Completed', value: stats.completedCount, icon: CheckCircle2, tint: 'text-emerald-400' },
    { label: 'Streak', value: `${stats.streakDays}d`, icon: Flame, tint: 'text-orange-400' },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mx-auto w-full max-w-5xl rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-2xl"
      >
        {/* Banner */}
        <div className={`relative h-36 sm:h-44 bg-gradient-to-r ${rank.color}`}>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.25),transparent_45%)]" />
          <button
            onClick={onClose}
            aria-label="Close profile"
            className="absolute top-3 right-3 w-9 h-9 rounded-lg bg-black/40 hover:bg-black/60 text-white inline-flex items-center justify-center backdrop-blur-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute left-5 sm:left-8 bottom-0 translate-y-1/3 flex items-end gap-4">
            <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br ${rank.color} p-[3px] shadow-xl`}>
              <div className="w-full h-full rounded-2xl bg-zinc-950 flex items-center justify-center text-2xl sm:text-3xl font-heading font-bold">
                {(name || 'E').charAt(0).toUpperCase()}
              </div>
            </div>
          </div>
        </div>

        {/* Identity */}
        <div className="px-5 sm:px-8 pt-14 sm:pt-16 pb-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-heading text-xl sm:text-2xl font-bold">{name || 'Guest'}</h2>
              <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-gradient-to-r ${rank.color} text-white`}>
                <Crown className="w-3 h-3" /> {rank.label}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1 font-mono">{handle || '@guest'}</p>
            <p className="text-xs text-zinc-400 mt-2 max-w-lg">
              {unlocked} of {achievements.length} badges unlocked. Your library is your story.
            </p>
          </div>
          {onLogout && (
            <button
              onClick={onLogout}
              className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-zinc-700 hover:border-zinc-500 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Log out
            </button>
          )}
        </div>

        <div className="p-5 sm:p-8 space-y-8">
          {/* Stat grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {statCards.map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-zinc-800 bg-gradient-to-b from-zinc-900 to-zinc-950 p-3"
              >
                <s.icon className={`w-4 h-4 ${s.tint}`} />
                <div className="mt-2 font-heading text-xl font-bold">{s.value}</div>
                <div className="text-[10px] uppercase tracking-wide text-zinc-500">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Hype row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 rounded-xl border border-zinc-800 bg-gradient-to-r from-fuchsia-500/10 via-purple-500/10 to-transparent p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-fuchsia-300">
                <Zap className="w-4 h-4" /> Masala Hype
              </div>
              <p className="mt-2 text-sm text-zinc-200">
                Your top lane is <span className="font-semibold text-white">{CATEGORY_META[topCategory]?.label || topCategory}</span>.
                You finish {completionRate}% of what you start.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-full bg-zinc-800 text-[11px]">
                  {stats.streakDays}-day streak
                </span>
                <span className="px-2.5 py-1 rounded-full bg-zinc-800 text-[11px]">
                  {stats.inProgressCount} in progress
                </span>
                <span className="px-2.5 py-1 rounded-full bg-zinc-800 text-[11px]">
                  {seasons} seasons started
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <TrendingUp className="w-4 h-4" /> Completion
              </div>
              <div className="mt-3 font-heading text-3xl font-bold">{completionRate}%</div>
              <div className="mt-2 h-2 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500"
                  style={{ width: `${Math.min(100, completionRate)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Category bars */}
          <div>
            <h3 className="text-sm font-semibold text-zinc-200 mb-3">Your lanes</h3>
            <div className="space-y-2.5">
              {Object.entries(stats.categoryBreakdown).map(([key, count]) => {
                if (!count) return null;
                const meta = CATEGORY_META[key] || { label: key, color: 'bg-zinc-500' };
                const pct = Math.round((count / categoryTotal) * 100);
                return (
                  <div key={key} className="flex items-center gap-3">
                    <span className="w-24 text-xs text-zinc-400">{meta.label}</span>
                    <div className="flex-1 h-2 rounded-full bg-zinc-800 overflow-hidden">
                      <div className={`h-full rounded-full ${meta.color}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right text-xs font-mono text-zinc-400">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Achievements */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-zinc-200">Badges</h3>
              <span className="text-[11px] text-zinc-500">{unlocked} unlocked</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {achievements.map((a) => {
                const done = a.value >= a.goal;
                const pct = Math.min(100, Math.round((a.value / a.goal) * 100));
                return (
                  <div
                    key={a.name}
                    className={`rounded-xl border p-3 ${
                      done
                        ? 'border-amber-500/40 bg-amber-500/5'
                        : 'border-zinc-800 bg-zinc-900/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <a.icon className={`w-4 h-4 ${done ? 'text-amber-400' : 'text-zinc-500'}`} />
                      <span className={`text-xs font-semibold ${done ? 'text-amber-200' : 'text-zinc-300'}`}>
                        {a.name}
                      </span>
                      {done && <span className="ml-auto text-[10px] font-bold text-amber-400">DONE</span>}
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1">{a.desc}</p>
                    <div className="mt-2 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${done ? 'bg-amber-400' : 'bg-zinc-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
