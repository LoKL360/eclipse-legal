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
}

const STEPS: Step[] = [
  {
    selector: '[data-tour="categories"]',
    title: 'Pick what you want to track',
    body: 'These tabs switch the catalog: Movies, Series, Anime, Asian Drama and India.',
  },
  {
    selector: '[data-tour="first-card"]',
    title: 'Open a title',
    body: 'Tap a card to see the story, cast, seasons and chapters. The + button saves it to your Library.',
  },
  {
    selector: '[data-tour="library"]',
    title: 'Your Library',
    body: 'Your saved titles live here. Use − and + to count episodes, chapters or seasons. The totals feed your Profile.',
  },
  {
    selector: '[data-tour="account"]',
    title: 'Log in to keep your list',
    body: 'Without a login your list stays in this browser only. Log in and your library follows you to every device.',
  },
  {
    selector: '[data-tour="friends"]',
    title: 'Add a friend with an ID',
    body: 'Open Friends and copy your ID. Send it to a friend. They paste it and press Add. You then see each other’s hours and finished titles.',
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
      // The same control exists on desktop and mobile; use the visible one.
      const nodes = Array.from(document.querySelectorAll(step.selector));
      const el =
        nodes.find((n) => {
          const r = n.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        }) || null;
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
      ? Math.min(box.top + box.height + 14, window.innerHeight - 210)
      : Math.max(box.top - 210, 16)
    : window.innerHeight / 2 - 100;
  const cardLeft = box
    ? Math.min(Math.max(box.left, 16), window.innerWidth - 336)
    : Math.max(16, window.innerWidth / 2 - 160);

  const next = () => {
    if (index >= STEPS.length - 1) onClose();
    else setIndex(index + 1);
  };

  return (
    <div className="fixed inset-0 z-[80]">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      {box && (
        <div
          className="absolute rounded-xl border-2 border-flare transition-all duration-200 pointer-events-none"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
        />
      )}

      <div
        className="absolute w-[320px] max-w-[calc(100vw-32px)] rounded-xl bg-panel border border-line shadow-2xl p-4 space-y-2 animate-rise"
        style={{ top: cardTop, left: cardLeft }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-flare">
            <MousePointerClick className="w-3 h-3" />
            Step {index + 1} of {STEPS.length}
          </span>
          <button
            onClick={onClose}
            aria-label="Close tour"
            className="p-1 text-mist hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <h3 className="text-sm font-bold">{step.title}</h3>
        <p className="text-xs leading-relaxed text-mist">{step.body}</p>

        <div className="flex items-center justify-between pt-1">
          <button
            onClick={() => setIndex(Math.max(0, index - 1))}
            disabled={index === 0}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-mist disabled:opacity-30 cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3" />
            Back
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="text-[11px] font-medium text-mist hover:text-white cursor-pointer"
            >
              Skip
            </button>
            <button
              onClick={next}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-flare text-ink text-[11px] font-bold cursor-pointer"
            >
              {index >= STEPS.length - 1 ? 'Start' : 'Next'}
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
