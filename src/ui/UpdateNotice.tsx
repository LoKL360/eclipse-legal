import React from 'react';
import { Sparkles, ArrowUpRight, X, RefreshCw } from 'lucide-react';
import { UpdateInfo } from '../services/update';
import { APP_VERSION } from '../version';

interface Props {
  info: UpdateInfo;
  onLater: () => void;
}

function go(info: UpdateInfo) {
  if (info.url) window.location.href = info.url;
  else window.location.reload();
}

/** Shows once per load while the file on GitHub asks for a newer version. */
export const UpdateNotice: React.FC<Props> = ({ info, onLater }) => (
  <div className="fixed inset-0 z-[85] grid place-items-center p-4 bg-black/70 backdrop-blur-sm">
    <div className="w-full max-w-sm rounded-2xl border border-line bg-panel p-6 animate-rise">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-flare">
          <Sparkles className="w-4 h-4" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.25em]">New version</span>
        </div>
        <button
          onClick={onLater}
          aria-label="Close"
          className="p-1 text-mist hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <h2 className="mt-3 text-xl font-display font-bold">{info.versionName} is here</h2>
      <p className="mt-2 text-sm text-mist leading-relaxed">{info.message}</p>

      {info.notes.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-xs text-mist">
          {info.notes.map((n) => (
            <li key={n} className="flex gap-2">
              <span className="text-flare">•</span>
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}

      <button
        onClick={() => go(info)}
        className="mt-5 w-full h-10 rounded-xl bg-flare text-ink text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
      >
        <RefreshCw className="w-4 h-4" />
        Update now
      </button>
      <button
        onClick={onLater}
        className="mt-2 w-full h-9 rounded-xl border border-line text-xs font-semibold text-mist hover:text-white cursor-pointer"
      >
        Later
      </button>
      <p className="mt-3 text-center text-[10px] text-mist font-mono">
        you have {APP_VERSION} · new is {info.version}
      </p>
    </div>
  </div>
);

/** The small pill that stays after "Later", so the link is always one tap away. */
export const UpdateBubble: React.FC<{ info: UpdateInfo; onOpen: () => void }> = ({ info, onOpen }) => (
  <div className="fixed left-4 bottom-20 lg:bottom-5 z-[60] flex items-center gap-1 rounded-full border border-flare/40 bg-panel/95 shadow-xl pl-3 pr-1 py-1">
    <button onClick={onOpen} className="text-[11px] font-semibold text-flare cursor-pointer">
      Update {info.version}
    </button>
    <a
      href={info.url || '#'}
      target="_blank"
      rel="noopener noreferrer"
      className="w-7 h-7 rounded-full grid place-items-center text-flare hover:bg-flare/10 cursor-pointer"
      aria-label="Open the update link"
    >
      <ArrowUpRight className="w-3.5 h-3.5" />
    </a>
  </div>
);
