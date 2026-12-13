import React, { useState } from 'react';
import { ShieldCheck, ShieldOff, KeyRound, Copy, Check, Loader2 } from 'lucide-react';
import { WatchlistItem } from '../types/media';
import { disableVault, enableVault, hasVault, lastCode, resetPassphrase } from '../services/vault';

interface Props {
  list: WatchlistItem[];
  onFlash: (text: string) => void;
}

/**
 * "Lock this phone" on the profile tab. Turning it on asks for a passphrase and
 * shows a recovery code once. Nothing else in the app changes.
 */
export const VaultCard: React.FC<Props> = ({ list, onFlash }) => {
  const [open, setOpen] = useState<false | 'enable' | 'reset' | 'remove'>(false);
  const [pass1, setPass1] = useState('');
  const [pass2, setPass2] = useState('');
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const locked = hasVault();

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

  const save = () =>
    run(async () => {
      if (pass1.length < 8) throw new Error('Use at least 8 characters.');
      if (pass1 !== pass2) throw new Error('The two passphrases differ.');
      const made = locked ? await resetPassphrase(pass1) : await enableVault(pass1, list);
      setCode(made.code);
      setPass1('');
      setPass2('');
      setOpen(false);
      onFlash(locked ? 'New passphrase saved' : 'This phone is now locked');
    });

  const fields = (
    <>
      <input
        type="password"
        value={pass1}
        onChange={(e) => setPass1(e.target.value)}
        placeholder="Passphrase (8 or more)"
        autoComplete="new-password"
        className="w-full h-10 px-3 rounded-lg bg-ink border border-line text-sm outline-none focus:border-flare/50"
      />
      <input
        type="password"
        value={pass2}
        onChange={(e) => setPass2(e.target.value)}
        placeholder="Type it again"
        autoComplete="new-password"
        className="mt-2 w-full h-10 px-3 rounded-lg bg-ink border border-line text-sm outline-none focus:border-flare/50"
      />
      <div className="mt-3 flex gap-2">
        <button
          onClick={save}
          disabled={busy}
          className="flex-1 h-9 rounded-lg bg-flare text-ink text-xs font-bold disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-1.5"
        >
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Save
        </button>
        <button
          onClick={() => {
            setOpen(false);
            setPass1('');
            setPass2('');
            setError('');
          }}
          className="h-9 px-3 rounded-lg border border-line text-xs font-semibold text-mist cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </>
  );

  return (
    <div className="mt-4 rounded-2xl border border-line bg-panel p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${
            locked ? 'bg-flare/15 text-flare' : 'bg-panel2 text-mist'
          }`}
        >
          {locked ? <ShieldCheck className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            {locked ? 'This phone is locked' : 'Lock this phone'}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-mist">
            {locked
              ? 'Your list is encrypted on this phone. You need the passphrase or the recovery code to open it.'
              : 'Encrypt the list on this phone with a passphrase. You get a recovery code for the day you forget it.'}
          </p>
        </div>
      </div>

      {code && (
        <div className="mt-4 rounded-xl border border-flare/30 bg-flare/5 p-3">
          <p className="text-[11px] uppercase tracking-widest text-flare">Recovery code</p>
          <p className="mt-1 font-mono text-lg tracking-[0.18em] break-all">{code}</p>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(code);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            }}
            className="mt-2 h-8 px-2.5 rounded-lg border border-line text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-flare" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <p className="mt-2 text-[11px] text-mist">
            Write it down now. It is not shown again, and it is the only way back.
          </p>
        </div>
      )}

      {open === 'enable' || open === 'reset' ? (
        <div className="mt-4">{fields}</div>
      ) : open === 'remove' ? (
        <div className="mt-4">
          <p className="text-xs text-mist">
            The list stays on this phone, but as plain text. Continue?
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => {
                disableVault(list);
                setOpen(false);
                setCode('');
                onFlash('The lock is off');
              }}
              className="h-9 px-3 rounded-lg bg-flare text-ink text-xs font-bold cursor-pointer"
            >
              Remove the lock
            </button>
            <button
              onClick={() => setOpen(false)}
              className="h-9 px-3 rounded-lg border border-line text-xs font-semibold text-mist cursor-pointer"
            >
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => setOpen(locked ? 'reset' : 'enable')}
            className="h-9 px-3 rounded-lg bg-flare text-ink text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {locked ? 'New passphrase' : 'Turn on the lock'}
          </button>
          {locked && (
            <button
              onClick={() => setOpen('remove')}
              className="h-9 px-3 rounded-lg border border-line text-xs font-semibold text-mist hover:text-white cursor-pointer"
            >
              Remove the lock
            </button>
          )}
          {locked && lastCode() && (
            <span className="h-9 px-2 inline-flex items-center text-[11px] text-mist">
              code saved this session
            </span>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-xs text-rose-400">{error}</p>}
    </div>
  );
};
