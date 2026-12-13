import React, { useState } from 'react';
import { X, Copy, Check, Search, UserPlus, Users, Trophy, RefreshCw, Trash2 } from 'lucide-react';
import { Profile } from '../services/friends';
import { formatHours } from '../services/storage';

interface FriendsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  profile: Profile | null;
  friends: Profile[];
  busy: boolean;
  message: string;
  error: string;
  onAdd: (handle: string) => void;
  onRemove: (userId: string) => void;
  onRefresh: () => void;
  onSaveName: (name: string) => void;
}

/** Find a person by user ID and add them. One side is enough. */
export const FriendsPanel: React.FC<FriendsPanelProps> = ({
  isOpen,
  onClose,
  profile,
  friends,
  busy,
  message,
  error,
  onAdd,
  onRemove,
  onRefresh,
  onSaveName,
}) => {
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile?.name || '');

  React.useEffect(() => {
    setNameDraft(profile?.name || '');
  }, [profile?.name, profile?.handle]);

  if (!isOpen) return null;

  const copyId = async () => {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(profile.handle);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || busy) return;
    onAdd(query);
    setQuery('');
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md my-8 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 h-14 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            <h2 className="font-heading text-sm font-bold text-zinc-950 dark:text-white">
              Friends
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close friends"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!profile ? (
            <p className="text-xs text-zinc-600 dark:text-zinc-300">
              Log in first. Then this window shows your user ID and your friends.
            </p>
          ) : (
            <>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Your user ID</div>
                    <div className="font-mono text-base font-bold text-zinc-950 dark:text-white tracking-wide">
                      {profile.handle}
                    </div>
                  </div>
                  <button
                    onClick={copyId}
                    className="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-2">
                  Send this ID to a friend. They type it in their app to add you.
                </p>

                <label className="block mt-3 space-y-1">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Your name in their list
                  </span>
                  <input
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onBlur={() =>
                      onSaveName(nameDraft.trim().slice(0, 24) || profile.name)
                    }
                    maxLength={24}
                    className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                  />
                </label>
              </div>

              <form onSubmit={submit} className="space-y-1.5">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Add a friend
                </span>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="ECL-XXXXXX"
                      spellCheck={false}
                      className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm font-mono uppercase text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !query.trim()}
                    className="h-10 px-3 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
                <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                  Adding works one way. Your friend does not have to accept.
                </p>
              </form>

              {error && <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}
              {message && <p className="text-[11px] text-emerald-600 dark:text-emerald-400">{message}</p>}

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="px-3 h-10 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                    <span className="text-xs font-semibold text-zinc-950 dark:text-white">
                      Your friends
                    </span>
                  </div>
                  <button
                    onClick={onRefresh}
                    aria-label="Refresh friends"
                    className="p-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {friends.length === 0 ? (
                  <div className="px-3 py-4 text-[11px] text-zinc-500 dark:text-zinc-400">
                    No friends yet. Add one with their user ID.
                  </div>
                ) : (
                  <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
                    {friends.map((friend, index) => (
                      <li key={friend.userId} className="px-3 py-2.5 flex items-center gap-3">
                        <span className="font-mono text-xs font-bold text-zinc-400 dark:text-zinc-500 w-5 text-right">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                            {friend.name}
                          </div>
                          <div className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                            {friend.handle} · {friend.episodes} ep · {friend.completed} done
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-zinc-950 dark:text-white shrink-0">
                          {formatHours(friend.hours)}
                        </span>
                        <button
                          onClick={() => onRemove(friend.userId)}
                          aria-label={`Remove ${friend.name}`}
                          className="p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
