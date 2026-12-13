import React, { useState } from 'react';
import { Check, ShieldCheck, Sparkles } from 'lucide-react';

export const Onboarding: React.FC<{ onAccept: () => void }> = ({ onAccept }) => {
  const [checked, setChecked] = useState(false);

  return (
    <div className="fixed inset-0 z-[70] grid lg:grid-cols-2 bg-ink">
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden p-12 border-r border-line">
        <div className="absolute inset-0 grid-noise opacity-40" />
        <div className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-violet/25 blur-[100px]" />
        <div className="absolute bottom-0 right-0 w-[360px] h-[360px] rounded-full bg-lime/10 blur-[90px]" />

        <div className="relative flex items-center gap-2 font-display text-xl font-bold">
          <span className="w-8 h-8 rounded-lg bg-lime text-ink grid place-items-center font-black">E</span>
          Eclipse
        </div>

        <div className="relative">
          <p className="text-xs uppercase tracking-[0.3em] text-lime">Your watch life</p>
          <h1 className="mt-4 text-5xl xl:text-6xl font-display font-bold leading-[0.95]">
            One screen.
            <br />
            Every story
            <br />
            you finish.
          </h1>
          <p className="mt-5 max-w-sm text-sm text-mist leading-relaxed">
            Track movies, series and anime. See your hours, streaks and badges grow.
            No video is hosted or played here.
          </p>
        </div>

        <div className="relative flex items-center gap-3 text-xs text-mist">
          <Sparkles className="w-4 h-4 text-violet" />
          Built for people who love the count.
        </div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md rounded-2xl border border-line bg-panel p-7 animate-rise">
          <div className="flex items-center gap-2 text-lime">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-widest">Before you start</span>
          </div>

          <h2 className="mt-4 text-2xl font-display font-bold">A tracker, not a player.</h2>
          <ul className="mt-4 space-y-3 text-sm text-mist">
            {[
              'No films, series or manga are streamed.',
              'No downloads and no hidden players.',
              'Only your library, stats and badges.',
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <span className="mt-0.5 w-4 h-4 rounded-full bg-lime/15 text-lime grid place-items-center">
                  <Check className="w-3 h-3" />
                </span>
                {line}
              </li>
            ))}
          </ul>

          <label className="mt-6 flex items-start gap-3 p-3 rounded-xl border border-line bg-panel2 cursor-pointer">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-lime cursor-pointer"
            />
            <span className="text-xs text-mist leading-relaxed">
              I understand this app does not provide video, and I will use official sources.
            </span>
          </label>

          <button
            onClick={onAccept}
            disabled={!checked}
            className="mt-5 w-full h-11 rounded-xl bg-lime text-ink text-sm font-bold disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer hover:brightness-105 transition"
          >
            Enter Eclipse
          </button>
        </div>
      </div>
    </div>
  );
};
