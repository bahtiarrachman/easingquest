import React, { useState } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  BookOpenText,
  MessageSquareText,
  Send,
} from 'lucide-react';
import { STAFF_MAP } from '../data/staff';
import { useScatter } from '../hooks/useScatter';
import { DialogueMessage, StaffBattery } from '../types/easing';

interface DialogueBoxProps {
  dialogue: DialogueMessage;
  battery?: StaffBattery;
  isDark: boolean;
  onStartBrief: () => void;
  onShowChoices: () => void;
  onOpenSheet: () => void;
  chatCount: number;
  onSendChat?: (message: string) => void;
  onCheckBattery?: () => void;
  chatLoading?: boolean;
  showPrimaryActions: boolean;
  workingText?: string | null;
}

export const DialogueBox: React.FC<DialogueBoxProps> = ({
  dialogue,
  battery,
  isDark,
  onStartBrief,
  onShowChoices,
  onOpenSheet,
  chatCount,
  onSendChat,
  onCheckBattery,
  chatLoading = false,
  showPrimaryActions,
  workingText,
}) => {
  const [draft, setDraft] = useState('');
  const speaker = STAFF_MAP[dialogue.speaker];
  const remainingTokens = battery
    ? Math.max(0, battery.creditLimitTokens - battery.creditUsedTokens)
    : 0;
  const batteryPct = battery
    ? Math.round((remainingTokens / Math.max(1, battery.creditLimitTokens)) * 100)
    : 100;
  const scatter = useScatter(`dlg-${speaker.key}`, {
    maxJitterPx: 1,
    maxScaleDelta: 0.004,
    maxRotateDeg: 0.16,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !onSendChat || chatLoading) return;
    setDraft('');
    onSendChat(text);
  };

  return (
    <div
      className={`w-full max-w-4xl mx-auto rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 transition-colors duration-200 ${
        isDark ? 'vn-paper-dusk' : 'vn-paper'
      }`}
      style={{ transform: `rotate(${scatter.rotate}deg)` }}
    >
      {/* Slim Header Row */}
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-baseline gap-2 min-w-0">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full shrink-0 translate-y-[0.5px]"
            style={{ backgroundColor: speaker.accentColor }}
            aria-hidden="true"
          />
          <span className="font-display text-sm sm:text-base font-semibold leading-none whitespace-nowrap">
            {speaker.name}
          </span>
          <span
            className={`text-[11px] truncate ${
              isDark ? 'text-[#c9c3b8]' : 'text-[#555e70]'
            }`}
          >
            {speaker.role}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenSheet}
            className={`inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[28px] px-2.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
              isDark
                ? 'bg-white/10 text-[#f3ede0] hover:bg-white/18'
                : 'bg-[#0f766e]/10 text-[#0f766e] hover:bg-[#0f766e]/18'
            }`}
            title="Buka lembaran percakapan penuh"
          >
            <BookOpenText className="w-3.5 h-3.5 shrink-0" />
            <span>Lembaran ({chatCount})</span>
          </button>

          {battery && (
            <button
              type="button"
              onClick={onCheckBattery}
              disabled={!onCheckBattery || chatLoading}
              className={`inline-flex items-center gap-1 min-h-[34px] sm:min-h-[28px] px-2 rounded-lg text-[11px] font-mono tabular-nums transition-colors cursor-pointer disabled:opacity-60 ${
                batteryPct < 20
                  ? 'text-[#c2410c]'
                  : isDark
                    ? 'text-[#d4cfc4] hover:bg-white/10'
                    : 'text-[#475166] hover:bg-[#1d2230]/8'
              }`}
              title="Tanya kondisi daya baterai staf ini"
              aria-label="Cek daya baterai staf ini"
            >
              <BatteryCharging className="w-3.5 h-3.5 shrink-0" />
              <span>{batteryPct}%</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable active text preview (never silently truncated) */}
      <div
        className={`max-h-[64px] sm:max-h-[72px] overflow-y-auto eq-scroll pr-1 text-[13px] sm:text-[13.5px] leading-snug sm:leading-relaxed whitespace-pre-wrap select-text ${
          isDark ? 'text-[#f0ebe0]' : 'text-[#252b3b]'
        }`}
      >
        {chatLoading
          ? `${speaker.name} sedang memikirkan jawaban...`
          : workingText || dialogue.text}
      </div>

      {/* Compact single-row composer + actions on tablet/desktop */}
      <div className="mt-2 flex flex-col sm:flex-row sm:items-center gap-2">
        {onSendChat && (
          <form onSubmit={handleSubmit} className="flex-1 flex items-center gap-1.5 min-w-0">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={chatLoading}
              placeholder={`Ngobrol dengan ${speaker.name}...`}
              aria-label={`Kirim pesan ke ${speaker.name}`}
              className={`flex-1 min-w-0 min-h-[40px] sm:min-h-[34px] rounded-xl border px-3 text-xs sm:text-[13px] outline-none transition-colors ${
                isDark
                  ? 'bg-[#0f1421]/85 border-white/15 text-[#f3efe6] placeholder:text-[#8b93a5] focus:border-[#14b8a6]'
                  : 'bg-white/85 border-[#1d2230]/18 text-[#1d2230] placeholder:text-[#7c8599] focus:border-[#0f766e]'
              }`}
            />
            <button
              type="submit"
              disabled={!draft.trim() || chatLoading}
              aria-label="Kirim pesan"
              className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[34px] rounded-xl bg-[#0f766e] text-white hover:bg-[#0d625b] disabled:opacity-45 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          </form>
        )}

        {showPrimaryActions && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onStartBrief}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 min-h-[40px] sm:min-h-[34px] px-3 rounded-xl text-xs font-medium bg-[#0f766e] text-white hover:bg-[#0d625b] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mulai Proyek
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onShowChoices}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 min-h-[40px] sm:min-h-[34px] px-2.5 rounded-xl text-xs font-medium active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isDark
                  ? 'bg-white/10 text-[#f3efe6] hover:bg-white/15'
                  : 'bg-[#1d2230]/8 text-[#1d2230] hover:bg-[#1d2230]/14'
              }`}
            >
              <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
              <span>Pilih Arah</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
