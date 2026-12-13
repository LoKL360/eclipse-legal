import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

interface ConsentModalProps {
  onAccept: () => void;
}

/** First-launch notice. It is an acknowledgement, not a key to hidden streams. */
export const ConsentModal: React.FC<ConsentModalProps> = ({ onAccept }) => {
  const [checked, setChecked] = useState(false);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-6">
        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
          <ShieldCheck className="w-5 h-5" />
          <h2 className="font-heading text-lg font-bold">Before you start</h2>
        </div>

        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          This app is a catalog and tracker. It does not host, stream, or download
          films, series, or manga. It only opens official pages such as JustWatch,
          TMDB, Netflix, Prime Video, and Crunchyroll.
        </p>

        <label className="mt-4 flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-emerald-600 cursor-pointer"
          />
          <span className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
            I understand that this app does not provide video, and I will use
            official sources.
          </span>
        </label>

        <button
          onClick={onAccept}
          disabled={!checked}
          className="mt-5 w-full h-10 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
