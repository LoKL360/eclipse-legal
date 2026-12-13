import React, { useState } from 'react';
import { X, User, Lock, Loader2, LogIn, UserPlus, LogOut, Cloud } from 'lucide-react';
import {
  signInWithName,
  signUpWithName,
  USERNAME_PATTERN,
} from '../services/auth';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  accountName?: string;
  onLogout: () => void;
}

/** Username + password login. The library is saved to the account. */
export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  accountName = '',
  onLogout,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (!isOpen) return null;

  const close = () => {
    setError('');
    setNotice('');
    setBusy(false);
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const clean = name.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(clean)) {
      setError('Name: 3-20 letters, numbers, _ or -. Start with a letter.');
      return;
    }
    if (password.length < 6) {
      setError('The password needs at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const res = await signUpWithName(clean, password);
        if (res.needsEmail) {
          setNotice('Account created. You can now log in.');
        } else {
          close();
        }
      } else {
        await signInWithName(clean, password);
        close();
      }
    } catch (err: any) {
      const msg = String(err?.message || err);
      setError(
        /invalid login/i.test(msg)
          ? 'Wrong name or password.'
          : /already registered|already exists/i.test(msg)
          ? 'That name is taken. Try another.'
          : msg
      );
    } finally {
      setBusy(false);
    }
  };

  if (accountName) {
    return (
      <div
        onClick={close}
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
        >
          <div className="px-5 h-14 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold text-zinc-950 dark:text-white">
              Your account
            </h2>
            <button
              onClick={close}
              aria-label="Close account"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 space-y-1">
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Logged in as</div>
              <div className="text-sm font-semibold text-zinc-950 dark:text-white break-all">
                {accountName}
              </div>
            </div>

            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 inline-flex items-start gap-1.5">
              <Cloud className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              Your library is saved to this account and loads on every device you log in to.
            </p>

            <button
              onClick={() => {
                onLogout();
                close();
              }}
              className="w-full h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-red-300 dark:hover:border-red-900 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log out
            </button>

            <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
              After you log out, this device keeps its copy of the library.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={close}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 h-14 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="font-heading text-sm font-bold text-zinc-950 dark:text-white">
            {mode === 'signin' ? 'Log in' : 'Create an account'}
          </h2>
          <button
            onClick={close}
            aria-label="Close login"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-3">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Your library and progress are saved on this device. Log in to keep them on every
            device and after a browser clear.
          </p>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Username</span>
            <div className="relative">
              <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="yourname"
                autoComplete="username"
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
              />
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Password</span>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="at least 6 characters"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
              />
            </div>
          </label>

          {error && <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}
          {notice && <p className="text-[11px] text-emerald-600 dark:text-emerald-400">{notice}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-10 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : mode === 'signin' ? (
              <LogIn className="w-3.5 h-3.5" />
            ) : (
              <UserPlus className="w-3.5 h-3.5" />
            )}
            {mode === 'signin' ? 'Log in' : 'Sign up'}
          </button>

          <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 pt-1">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError('');
                setNotice('');
              }}
              className="font-medium text-zinc-800 dark:text-zinc-200 hover:underline cursor-pointer"
            >
              {mode === 'signin' ? 'New here? Create an account' : 'I already have an account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
