import React, { useEffect, useState } from 'react';
import { PAPER_GRAIN_DATA_URL, WATERCOLOR_TOKENS } from '../theme/watercolorTokens';
import { TimeMood } from '../types/easing';

interface TransitionOverlayProps {
  triggerKey: string | number;
  mood: TimeMood;
}

export const TransitionOverlay: React.FC<TransitionOverlayProps> = ({
  triggerKey,
  mood,
}) => {
  const [activeKey, setActiveKey] = useState<string | number | null>(null);

  useEffect(() => {
    if (!triggerKey) return;
    setActiveKey(triggerKey);
    const timer = window.setTimeout(() => setActiveKey(null), 680);
    return () => window.clearTimeout(timer);
  }, [triggerKey]);

  if (activeKey === null) return null;

  const tokens = WATERCOLOR_TOKENS[mood];

  return (
    <div
      key={activeKey}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 eq-transition-wash"
      style={{
        backgroundColor: tokens.isDark ? '#161d2e' : '#f3ecdd',
        backgroundImage: `radial-gradient(ellipse at 50% 50%, transparent 15%, ${tokens.washEdge} 100%), url("${PAPER_GRAIN_DATA_URL}")`,
        backgroundSize: 'auto, 220px 220px',
      }}
    />
  );
};
