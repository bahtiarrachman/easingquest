import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { INITIAL_CHOICES, STAFF_MAP } from '../data/staff';
import { computeScatter } from '../hooks/useScatter';
import { ChoiceOption } from '../types/easing';

interface ChoiceButtonsProps {
  isDark: boolean;
  onSelect: (choice: ChoiceOption) => void;
  onClose: () => void;
}

export const ChoiceButtons: React.FC<ChoiceButtonsProps> = ({ isDark, onSelect, onClose }) => {
  return (
    <div className="w-full max-w-4xl mx-auto mb-2">
      <div className="flex items-center justify-between mb-2 px-1">
        <span
          className={`text-xs font-medium ${isDark ? 'text-[#f3efe6]' : 'text-[#1d2230]'}`}
          style={{
            textShadow: isDark
              ? '0 1px 4px rgba(0,0,0,0.65)'
              : '0 1px 4px rgba(255,255,255,0.85)',
          }}
        >
          Mau mulai proyek yang seperti apa?
        </span>
        <button
          type="button"
          onClick={onClose}
          className={`inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] text-xs px-3 rounded-xl cursor-pointer ${
            isDark ? 'vn-paper-dusk' : 'vn-paper'
          }`}
          aria-label="Tutup pilihan"
        >
          <X className="w-3.5 h-3.5" />
          Tutup
        </button>
      </div>
      <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 overflow-x-auto sm:overflow-visible no-scrollbar pb-1 -mx-1 px-1 snap-x">
        {INITIAL_CHOICES.map((c) => {
          const staff = STAFF_MAP[c.recommendedStaff];
          const scatter = computeScatter(`choice-${c.id}`, {
            maxJitterPx: 2,
            maxScaleDelta: 0.015,
            maxRotateDeg: 0.5,
          });
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(c)}
              style={{ transform: `rotate(${scatter.rotate}deg)` }}
              className={`group text-left shrink-0 w-[78vw] sm:w-auto snap-start min-h-[88px] rounded-2xl px-4 py-3 transition-transform duration-150 active:scale-[0.98] sm:hover:-translate-y-0.5 cursor-pointer ${
                isDark
                  ? 'vn-paper-dusk hover:border-white/30'
                  : 'vn-paper hover:border-[#0f766e]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[15px] font-semibold leading-snug">
                  {c.label}
                </span>
                <ArrowRight className="w-4 h-4 opacity-60 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>
              <p
                className={`text-xs mt-1 leading-relaxed ${
                  isDark ? 'text-[#cbc6bb]' : 'text-[#545e72]'
                }`}
              >
                {c.subtitle}
              </p>
              <div className="text-[11px] mt-1.5 font-medium" style={{ color: staff.accentColor }}>
                Dibantu {staff.name} · {staff.roomLabel}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
