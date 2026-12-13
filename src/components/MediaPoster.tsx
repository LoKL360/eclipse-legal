import React, { useState } from 'react';
import { Film } from 'lucide-react';

interface MediaPosterProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const MediaPoster: React.FC<MediaPosterProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
}) => {
  const [errored, setErrored] = useState(false);

  if (!src || errored) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-zinc-100 dark:bg-zinc-900 text-zinc-400 dark:text-zinc-600 p-4 text-center select-none ${className}`}
      >
        <Film className="w-6 h-6 mb-2 opacity-50" />
        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 line-clamp-2">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};
