import React, { useEffect, useState } from 'react';
import { X, ArrowRight, ArrowLeft, MousePointerClick } from 'lucide-react';

interface TutorialProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Step {
  selector: string;
  title: string;
  body: string;
  below?: boolean;
}

const STEPS: Step[] = [
  {
    selector: '[data-tour="categories"]',
    title: 'Pick what you want to track',
    body: 'These tabs switch the catalog: Movies, Series, Anime, Asian Drama and India. The India tab also has a language list.',
  },
  {
    selector: '[data-tour="first-card"]',
    title: 'Open a title',
    body: 'Click a card to see the story, cast, seasons and chapters. The bookmark on a card saves it to your Library. The play button starts the player.',
  },
  {
    selector: '[data-tour="library"]',
    title: 'Your Library',
    body: 'Open it here. Each title has Watch, Read, a minus and plus counter, and a tick to mark it done. Your hours, streak and finished count show at the top.',
  },
  {
    selector: '[data-tour="account"]',
    title: 'Log in to save your work',
    body: 'Without a login your list stays in this browser only. Log in and your library follows you to every device.',
  },
  {
    selector: '[data-tour="friends"]',
    title: 'Add a friend with a user ID',
    body: 'Log in, open Friends, and copy your ID. Send it to a friend. They paste it in their Friends window and press Add. One side is enough, and you both see hours and finished titles.',
  },
];

/** A short walkthrough that points at the real buttons on the page. */
export const Tutorial: React.FC<TutorialProps> = ({ isOpen, onClose }) => {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const step = STEPS[index];

  useEffect(() => {
    if (!isOpen) return;
    setIndex(0);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !step) return;
    const measure = () => {
      const el = document.querySelector(step.selector);
      if (!el) {
        setRect(null);
        return;
      }
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setRect(el.getBoundingClientRect());
    };
    measure();
    const timer = window.setTimeout(measure, 350);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isOpen, index, step]);

  if (!isOpen || !step) return null;

  const pad = 6;
  const box = rect
    ? {
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      }
    : null;

  const below = box ? box.top + box.height < window.innerHeight * 0.55 : true;
  const cardTop = box
    ? below
      ? Math.min(box.top + box.height + 14, window.innerHeight - 190)
      : Math.max(box.top - 190, 16)
    : window.innerHeight / 2 - 90;
  const cardLeft = box
    ? Math.min(Math.max(box.left, 16), window.innerWidth - 336)
    : Math.min(16, window.innerWidth - 336);

  const next = () => {
    if (index >= STEPS.length - 1) onClose();
    else setIndex(index + 1);
  };

  return (
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />

      {box && (
        <div
          className="absolute rounded-xl border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.0)] transition-all duration-200 pointer-events-none"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
        />
      )}

      <div
        className="absolute w-[320px] max-w-[calc(100vw-32px)] rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-2xl p-4 space-y-2"
        style={{ top: cardTop, left: cardLeft }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            <MousePointerClick className="w-3 h-3" />
            Step {index + 1} of {STEPS.length}
          </span>
          <button
            onClick={onClose}
            aria-label="Close tour"
            className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{step.title}</h3>
        <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">{step.body}</p>

        <div className="flex items-center justify-between pt-1">
          <button
            onClick={() => setIndex(Math.max(0, index - 1))}
            disabled={index === 0}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 disabled:opacity-30 cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3" />
            Back
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              Skip
            </button>
            <button
              onClick={next}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold cursor-pointer"
            >
              {index >= STEPS.length - 1 ? 'Start using it' : 'Next'}
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
