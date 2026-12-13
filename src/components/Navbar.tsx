import React from 'react';
import { MediaCategory } from '../types/media';
import { Search, Bookmark, Sun, Moon, Users, UserRound, HelpCircle } from 'lucide-react';
import { INDIA_LANGUAGES } from '../data/languages';

interface NavbarProps {
  activeCategory: MediaCategory;
  onSelectCategory: (cat: MediaCategory) => void;
  onOpenSearch: () => void;
  onOpenLibrary: () => void;
  watchlistCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  indiaLanguage: string;
  onSelectIndiaLanguage: (code: string) => void;
  onOpenFriends: () => void;
  hasFriends: boolean;
  onOpenAuth: () => void;
  accountEmail: string;
  onOpenHelp: () => void;
}

const NAV_ITEMS: { id: MediaCategory; label: string }[] = [
  { id: 'all', label: 'Discover' },
  { id: 'movies', label: 'Movies' },
  { id: 'series', label: 'Series' },
  { id: 'anime', label: 'Anime' },
  { id: 'kdrama', label: 'Asian Drama' },
  { id: 'india', label: 'India' },
];

const iconBtn =
  'inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer shrink-0';

export const Navbar: React.FC<NavbarProps> = ({
  activeCategory,
  onSelectCategory,
  onOpenSearch,
  onOpenLibrary,
  watchlistCount,
  theme,
  onToggleTheme,
  indiaLanguage,
  onSelectIndiaLanguage,
  onOpenFriends,
  hasFriends,
  onOpenAuth,
  accountEmail,
  onOpenHelp,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800/90 transition-colors">
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-x-2 sm:gap-x-8">
        {/* Brand + actions share the first row on a phone */}
        <button
          onClick={() => onSelectCategory('all')}
          className="inline-flex items-center gap-2 h-14 sm:h-16 font-heading text-lg sm:text-xl font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
        >
          <img
            src={`${import.meta.env.BASE_URL}icon-192.png`}
            alt=""
            className="w-7 h-7 rounded-lg object-cover shrink-0 shadow-xs"
          />
          <span>Eclipse</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 h-14 sm:h-16 shrink-0">
          <button onClick={onOpenSearch} aria-label="Search titles" className={`${iconBtn} md:w-auto md:px-3 md:gap-2`}>
            <Search className="w-4 h-4" />
            <span className="hidden md:inline text-xs font-medium">Search</span>
            <kbd className="hidden lg:inline font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
              ⌘K
            </kbd>
          </button>

          <button
            onClick={onOpenFriends}
            data-tour="friends"
            aria-label="Friends"
            title={hasFriends ? 'Your friends' : 'Add friends with a user ID'}
            className={`relative ${iconBtn} ${
              hasFriends ? 'border-emerald-500/60 text-emerald-600 dark:text-emerald-400' : ''
            }`}
          >
            <Users className="w-4 h-4" />
            {hasFriends && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </button>

          <button
            onClick={onOpenAuth}
            data-tour="account"
            aria-label={accountEmail ? `Account ${accountEmail}` : 'Log in'}
            title={accountEmail ? accountEmail : 'Log in to save your library'}
            className={`inline-flex items-center justify-center h-8 sm:h-9 rounded-lg border transition-colors cursor-pointer shrink-0 ${
              accountEmail
                ? 'px-2 gap-1 border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold'
                : 'w-8 sm:w-9 border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:border-zinc-300 dark:hover:border-zinc-700'
            }`}
          >
            <UserRound className="w-4 h-4" />
            {accountEmail && (
              <span className="hidden sm:inline max-w-[110px] truncate">
                {accountEmail.split('@')[0]}
              </span>
            )}
          </button>

          <button
            onClick={onOpenHelp}
            aria-label="How to use this app"
            title="How to use this app"
            className={iconBtn}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className={iconBtn}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenLibrary}
            data-tour="library"
            className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Library</span>
            {watchlistCount > 0 && (
              <span className="font-mono opacity-75">{watchlistCount}</span>
            )}
          </button>
        </div>

        {/* Categories get their own scrollable row on a phone */}
        <nav
          aria-label="Primary categories"
          data-tour="categories"
          className="order-last sm:order-none w-full sm:w-auto sm:flex-1 -mx-3 px-3 sm:mx-0 sm:px-0 h-11 sm:h-16 border-t border-zinc-100 dark:border-zinc-900 sm:border-0 flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeCategory === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectCategory(item.id)}
                className={`relative h-full inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-zinc-950 dark:bg-white" />
                )}
              </button>
            );
          })}

          {activeCategory === 'india' && (
            <select
              aria-label="Select Indian language"
              value={indiaLanguage}
              onChange={(e) => onSelectIndiaLanguage(e.target.value)}
              className="h-8 shrink-0 px-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              {INDIA_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          )}
        </nav>
      </div>
    </header>
  );
};
