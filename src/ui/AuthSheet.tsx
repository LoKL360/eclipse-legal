import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { signInWithName, signUpWithName, USERNAME_PATTERN } from '../services/auth';

export const AuthSheet: React.FC<{ onClose: () => void; onDone: () => void }> = ({ onClose, onDone }) => {
  const [mode, setMode] = useState<'login' | 'create'>('login');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const clean = name.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(clean)) {
      setError('Name: 3 to 20 characters, start with a letter. Letters, numbers, - and _ only.');
      return;
    }
    if (password.length < 6) {
      setError('Password needs at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'create') {
        const res = await signUpWithName(clean, password);
        if (res.needsEmail) {
          setError('This project asks for email confirmation. Turn it off in Supabase.');
          return;
        }
      } else {
        await signInWithName(clean, password);
      }
      onDone();
    } catch (err: any) {
      const text = String(err?.message || err);
      setError(/invalid login/i.test(text) ? 'Wrong name or password.' : text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-[60] grid place-items-center bg-black/70 backdrop-blur-sm p-4">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-line bg-panel p-6 animate-rise"
      >
        <div className="flex items-center justify-between">
          <div className="flex gap-1 rounded-lg bg-panel2 p-1">
            <button
              onClick={() => setMode('login')}
              className={`px-3 h-7 rounded-md text-xs font-semibold cursor-pointer ${
                mode === 'login' ? 'bg-flare text-ink' : 'text-mist'
              }`}
            >
              Log in
            </button>
            <button
              onClick={() => setMode('create')}
              className={`px-3 h-7 rounded-md text-xs font-semibold cursor-pointer ${
                mode === 'create' ? 'bg-flare text-ink' : 'text-mist'
              }`}
            >
              Create
            </button>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-mist hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2 className="mt-5 text-xl font-display font-bold">
          {mode === 'login' ? 'Welcome back' : 'Make your account'}
        </h2>
        <p className="mt-1 text-xs text-mist">
          {mode === 'login' ? 'Your library follows you to every device.' : 'No email. Just a name and a password.'}
        </p>

        <form onSubmit={submit} className="mt-5 space-y-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="username"
            autoCapitalize="none"
            autoCorrect="off"
            className="w-full h-11 px-3 rounded-xl border border-line bg-panel2 text-sm outline-none focus:border-flare/60"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="password"
            className="w-full h-11 px-3 rounded-xl border border-line bg-panel2 text-sm outline-none focus:border-flare/60"
          />
          {error && <p className="text-xs text-rose-400 leading-relaxed">{error}</p>}
          <button
            disabled={busy}
            className="w-full h-11 rounded-xl bg-flare text-ink text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        <p className="mt-4 text-[11px] text-mist text-center">
          There is no password reset. Choose a password you remember.
        </p>
      </div>
    </div>
  );
};
