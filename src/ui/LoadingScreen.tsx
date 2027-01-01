import React, { useEffect, useState } from 'react';
import { PAPER_GRAIN_DATA_URL } from '../theme/watercolorTokens';

interface LoadingScreenProps {
  visible: boolean;
  isDark: boolean;
  caption?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  visible,
  isDark,
  caption = 'Menyiapkan kantor komik & tim AI...',
}) => {
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setMounted(false), 240);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!mounted) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      style={{
        backgroundColor: isDark ? '#161d2e' : '#e4dfd4',
        backgroundImage: `radial-gradient(circle at 22% 28%, ${
          isDark ? 'rgba(15, 118, 110, 0.22)' : 'rgba(255, 250, 240, 0.85)'
        } 0%, transparent 56%), radial-gradient(circle at 78% 76%, ${
          isDark ? 'rgba(99, 102, 241, 0.14)' : 'rgba(208, 192, 162, 0.45)'
        } 0%, transparent 54%), url("${PAPER_GRAIN_DATA_URL}")`,
        backgroundSize: 'auto, auto, 220px 220px',
      }}
    >
      <div className="w-full max-w-xs space-y-5">
        <div className="space-y-1.5">
          <h1
            className={`font-display text-3xl sm:text-4xl font-bold tracking-tight ${
              isDark ? 'text-[#f3ede0]' : 'text-[#24293d]'
            }`}
          >
            EasingQuest
          </h1>
          <p
            className={`text-xs sm:text-sm ${
              isDark ? 'text-[#c2bdb2]' : 'text-[#555e70]'
            }`}
          >
            {caption}
          </p>
        </div>

        <div
          className={`h-1.5 w-full rounded-full overflow-hidden ${
            isDark ? 'bg-white/12' : 'bg-[#24293d]/12'
          }`}
        >
          <div className="h-full w-2/3 rounded-full bg-[#0f766e] animate-pulse" />
        </div>

        <p
          className={`text-[11px] font-mono tabular-nums ${
            isDark ? 'text-[#a5aec0]' : 'text-[#6c7588]'
          }`}
        >
          9 Staf AI · BYOK Aman · Hemat Token
        </p>
      </div>
    </div>
  );
};
