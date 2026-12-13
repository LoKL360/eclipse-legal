import React, { useState } from 'react';
import { Lock, KeyRound, Loader2, ArrowLeft, ShieldCheck } from 'lucide-react';
import { WatchlistItem } from '../types/media';
import { unlockWithCode, unlockWithPassphrase, resetPassphrase } from '../services/vault';

interface Props {
  onUnlocked: (list: WatchlistItem[]) => void;
}

/**
 * Shown before the app when the vault is locked. The passphrase opens it, and a
 * lost passphrase can be replaced with the recovery code plus a new passphrase.
 */
export const LockScreen: React.FC<Props> = ({ onUnlocked }) => {
  const [mode, setMode] = useState<'pass' | 'code' | 'reset'>('pass');
  const [value, setValue] = useState('');
  const [pass1, setPass1] = useState('');
  const [pass2, setPass2] = useState('');
  const [pending, setPending] = useState<WatchlistItem[] | null>(null);
  const [newCode, setNewCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e: any) {
      setError(String(e?.message || 'That did not work.'));
    } finally {
      setBusy(false);
    }
  };

  const unlock = () =>
    run(async () => {
      const list =
        mode === 'code'
          ? await unlockWithCode(value)
          : await unlockWithPassphrase(value);
      if (mode === 'code') {
        setPending(list);
        setMode('reset');
        setValue('');
      } else {
        onUnlocked(list);
      }
    });

  const reset = () =>
    run(async () => {
      if (pass1.length < 8) throw new Error('Use at least 8 characters.');
      if (pass1 !== pass2) throw new Error('The two passphrases differ.');
      const { code } = await resetPassphrase(pass1);
      setNewCode(code);
    });

  if (newCode && pending) {
    return (
      <Shell title="New recovery code" icon={<ShieldCheck className="w-5 h-5" />}>
        <p className="text-sm text-mist">Write this down. It replaces the old code.</p>
        <p className="mt-3 rounded-xl border border-line bg-panel2 p-3 text-center font-mono text-lg tracking-[0.2em] text-flare">
          {newCode}
        </p>
        <button
          onClick={() => onUnlocked(pending)}
          className="mt-5 w-full h-11 rounded-xl bg-flare text-ink text-sm font-bold cursor-pointer"
        >
          I saved it, open Eclipse
        </button>
      </Shell>
    );
  }

  return (
    <Shell
      title={mode === 'reset' ? 'Set a new passphrase' : 'Eclipse is locked'}
      icon={<Lock className="w-5 h-5" />}
    >
      {mode === 'reset' ? (
        <>
          <p className="text-sm text-mist">The old one is gone. Pick a new passphrase.</p>
          <input
            type="password"
            value={pass1}
            onChange={(e) => setPass1(e.target.value)}
            placeholder="New passphrase"
            autoComplete="new-password"
            className="mt-4 w-full h-11 px-3 rounded-xl bg-panel2 border border-line text-sm outline-none focus:border-flare/50"
          />
          <input
            type="password"
            value={pass2}
            onChange={(e) => setPass2(e.target.value)}
            placeholder="Type it again"
            autoComplete="new-password"
            className="mt-2 w-full h-11 px-3 rounded-xl bg-panel2 border border-line text-sm outline-none focus:border-flare/50"
          />
          <button
            onClick={reset}
            disabled={busy}
            className="mt-4 w-full h-11 rounded-xl bg-flare text-ink text-sm font-bold disabled:opacity-40 cursor-pointer"
          >
            {busy ? 'Saving…' : 'Save the new passphrase'}
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-mist">
            {mode === 'code'
              ? 'Type the 16-letter recovery code you saved.'
              : 'Your library is sealed on this phone. Enter your passphrase.'}
          </p>
          <input
            type={mode === 'code' ? 'text' : 'password'}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && value && unlock()}
            placeholder={mode === 'code' ? 'ABCD-EFGH-JKMN-PQRS' : 'Passphrase'}
            autoComplete={mode === 'code' ? 'off' : 'current-password'}
            className="mt-4 w-full h-11 px-3 rounded-xl bg-panel2 border border-line text-sm font-mono outline-none focus:border-flare/50"
          />
          <button
            onClick={unlock}
            disabled={busy || !value}
            className="mt-3 w-full h-11 rounded-xl bg-flare text-ink text-sm font-bold disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-2"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Unlock
          </button>
          <button
            onClick={() => {
              setMode(mode === 'code' ? 'pass' : 'code');
              setValue('');
              setError('');
            }}
            className="mt-3 w-full h-9 rounded-xl border border-line text-xs font-semibold text-mist hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {mode === 'code' ? (
              <>
                <ArrowLeft className="w-3 h-3" /> Use the passphrase
              </>
            ) : (
              <>
                <KeyRound className="w-3 h-3" /> Use the recovery code
              </>
            )}
          </button>
        </>
      )}

      {error && <p className="mt-3 text-xs leading-relaxed text-rose-400">{error}</p>}
    </Shell>
  );
};

const Shell: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({
  title,
  icon,
  children,
}) => (
  <div className="fixed inset-0 z-[90] grid place-items-center bg-ink p-5">
    <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[420px] h-[420px] rounded-full bg-flare/10 blur-[110px]" />
    <div className="relative w-full max-w-sm rounded-2xl border border-line bg-panel p-6 animate-rise">
      <div className="flex items-center gap-2 text-flare">
        {icon}
        <span className="font-display text-lg font-bold text-white">{title}</span>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  </div>
);
