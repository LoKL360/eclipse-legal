import React from 'react';
import { Check } from 'lucide-react';

interface CheckToggleProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  className?: string;
}

/** A clean checkbox: square box plus label, no extra border noise. */
export const CheckToggle: React.FC<CheckToggleProps> = ({ checked, onChange, label, className = '' }) => {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`inline-flex items-center gap-2 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
        checked
          ? 'border-emerald-500/50 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`w-4 h-4 rounded-[5px] border inline-flex items-center justify-center transition-colors ${
          checked
            ? 'bg-emerald-500 border-emerald-500 text-white'
            : 'border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-950'
        }`}
      >
        {checked && <Check className="w-3 h-3" strokeWidth={3} />}
      </span>
      {label}
    </button>
  );
};
