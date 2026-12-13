import React from 'react';
import { Check, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto px-4 py-3 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 shadow-xl border border-zinc-800 dark:border-zinc-200 flex items-start gap-3"
        >
          <Check className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold truncate">{toast.title}</div>
            {toast.description && (
              <div className="text-[11px] opacity-75 mt-0.5 line-clamp-2">
                {toast.description}
              </div>
            )}
          </div>
          <button
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
