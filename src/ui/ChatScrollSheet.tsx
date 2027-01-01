import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  BatteryCharging,
  BookOpenText,
  Check,
  Copy,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { STAFF_MAP } from '../data/staff';
import { ChatLogEntry, StaffBattery, StaffKey } from '../types/easing';

interface ChatScrollSheetProps {
  open: boolean;
  entries: ChatLogEntry[];
  activeSpeaker: StaffKey;
  battery?: StaffBattery;
  isDark: boolean;
  chatLoading: boolean;
  onClose: () => void;
  onStartBrief: () => void;
  showStartBrief?: boolean;
  onSendChat: (message: string) => void;
  onCheckBattery: () => void;
  onClearHistory: () => void;
}

function formatClock(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

/** Safe inline bold formatter (**teks**) without HTML injection */
function renderInlineText(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/** Safe structured reading renderer for multi-paragraph chat replies */
function renderFormattedContent(text: string): React.ReactNode {
  const blocks = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 0) return <p>{text}</p>;

  return (
    <div className="space-y-2.5">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trimEnd());
        const isList = lines.every((l) => /^(\s*[-*•]|\s*\d+[.)])\s+/.test(l));
        if (isList) {
          return (
            <ul key={bIdx} className="space-y-1.5 pl-4 list-disc">
              {lines.map((line, lIdx) => (
                <li key={lIdx} className="leading-relaxed">
                  {renderInlineText(line.replace(/^(\s*[-*•]|\s*\d+[.)])\s+/, ''))}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} className="leading-relaxed whitespace-pre-wrap">
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInlineText(line)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

export const ChatScrollSheet: React.FC<ChatScrollSheetProps> = ({
  open,
  entries,
  activeSpeaker,
  battery,
  isDark,
  chatLoading,
  onClose,
  onStartBrief,
  showStartBrief = true,
  onSendChat,
  onCheckBattery,
  onClearHistory,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'staff'>('all');
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showJumpBottom, setShowJumpBottom] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const speaker = STAFF_MAP[activeSpeaker];
  const remainingTokens = battery
    ? Math.max(0, battery.creditLimitTokens - battery.creditUsedTokens)
    : 0;
  const batteryPct = battery
    ? Math.round((remainingTokens / Math.max(1, battery.creditLimitTokens)) * 100)
    : 100;

  const visibleEntries = useMemo(() => {
    if (filterMode === 'all') return entries;
    return entries.filter((entry) => entry.staffKey === activeSpeaker);
  }, [activeSpeaker, entries, filterMode]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    setShowJumpBottom(false);
  }, [open, visibleEntries.length, chatLoading]);

  if (!open) return null;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowJumpBottom(distanceFromBottom > 120);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || chatLoading) return;
    setDraft('');
    onSendChat(text);
  };

  const handleCopyOne = async (entry: ChatLogEntry) => {
    try {
      await navigator.clipboard.writeText(entry.text);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard failures on restricted iframes
    }
  };

  const handleCopyAll = async () => {
    const transcript = visibleEntries
      .map((entry) => {
        const who =
          entry.sender === 'user'
            ? 'Kamu'
            : entry.staffKey
              ? `${STAFF_MAP[entry.staffKey].name} (${STAFF_MAP[entry.staffKey].role})`
              : 'Kantor';
        return `[${formatClock(entry.timestamp)}] ${who}:\n${entry.text}`;
      })
      .join('\n\n---\n\n');
    try {
      await navigator.clipboard.writeText(transcript);
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Ignore clipboard failures on restricted iframes
    }
  };

  return (
    <aside
      aria-label="Lembaran percakapan"
      className={`fixed z-30 flex flex-col overflow-hidden rounded-2xl transition-all duration-200 inset-x-2 top-[60px] bottom-[10px] sm:inset-x-4 lg:left-auto lg:right-4 lg:top-[68px] lg:bottom-[16px] lg:w-[410px] xl:w-[440px] ${
        isDark ? 'vn-paper-dusk' : 'vn-paper'
      }`}
    >
      {/* Sticky Header */}
      <div
        className={`flex items-center justify-between gap-2 px-4 py-3 border-b shrink-0 ${
          isDark ? 'border-white/15 bg-[#111827]/45' : 'border-[#24293d]/15 bg-[#f3ecdd]/75'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BookOpenText className="w-4 h-4 text-[#0f766e] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold leading-tight truncate">
              Lembaran Percakapan
            </h2>
            <p className={`text-[11px] truncate ${isDark ? 'text-[#c2bdb2]' : 'text-[#555e70]'}`}>
              {visibleEntries.length} catatan · fokus {speaker.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCopyAll}
            title="Salin seluruh percakapan"
            aria-label="Salin seluruh percakapan"
            className={`inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-xl transition-colors cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-[#e9eef4]' : 'hover:bg-[#1d2230]/10 text-[#24293d]'
            }`}
          >
            {copiedAll ? <Check className="w-4 h-4 text-[#0f766e]" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClearHistory}
            title="Bersihkan lembaran"
            aria-label="Bersihkan lembaran"
            className={`inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-xl transition-colors cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-[#c2bdb2]' : 'hover:bg-[#1d2230]/10 text-[#555e70]'
            }`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Tutup lembaran"
            aria-label="Tutup lembaran"
            className={`inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl transition-colors cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-[#f3ede0]' : 'hover:bg-[#1d2230]/10 text-[#24293d]'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter Strip */}
      <div
        className={`flex items-center justify-between gap-2 px-4 py-2 border-b shrink-0 ${
          isDark ? 'border-white/10' : 'border-[#24293d]/10'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`min-h-[32px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#0f766e] text-white'
                : isDark
                  ? 'bg-white/8 text-[#d4cfc4] hover:bg-white/14'
                  : 'bg-[#1d2230]/8 text-[#3e4659] hover:bg-[#1d2230]/14'
            }`}
          >
            Semua ({entries.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('staff')}
            className={`min-h-[32px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              filterMode === 'staff'
                ? 'text-white'
                : isDark
                  ? 'bg-white/8 text-[#d4cfc4] hover:bg-white/14'
                  : 'bg-[#1d2230]/8 text-[#3e4659] hover:bg-[#1d2230]/14'
            }`}
            style={filterMode === 'staff' ? { backgroundColor: speaker.accentColor } : undefined}
          >
            {speaker.name}
          </button>
        </div>

        {battery && (
          <button
            type="button"
            onClick={onCheckBattery}
            disabled={chatLoading}
            className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg text-[11px] font-mono tabular-nums transition-colors cursor-pointer disabled:opacity-55 ${
              batteryPct < 20
                ? 'text-[#c2410c] bg-[#c2410c]/10'
                : isDark
                  ? 'text-[#d4cfc4] hover:bg-white/10'
                  : 'text-[#475166] hover:bg-[#1d2230]/8'
            }`}
            title="Cek kondisi daya staf ini"
          >
            <BatteryCharging className="w-3.5 h-3.5" />
            <span>{batteryPct}%</span>
          </button>
        )}
      </div>

      {/* Scrollable Reading Sheet Body */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="relative flex-1 min-h-0 overflow-y-auto eq-scroll px-4 py-4 space-y-4 select-text"
      >
        {visibleEntries.length === 0 ? (
          <div
            className={`py-10 text-center text-xs sm:text-sm ${
              isDark ? 'text-[#c2bdb2]' : 'text-[#555e70]'
            }`}
          >
            Belum ada catatan obrolan bersama {speaker.name}. Tulis pesan di bawah untuk memulai!
          </div>
        ) : (
          visibleEntries.map((entry) => {
            const isUser = entry.sender === 'user';
            const entryStaff = entry.staffKey ? STAFF_MAP[entry.staffKey] : undefined;

            return (
              <article
                key={entry.id}
                className={`rounded-2xl px-3.5 py-3 border text-[13.5px] sm:text-[14px] ${
                  isUser
                    ? isDark
                      ? 'ml-6 bg-[#0f766e]/28 border-[#14b8a6]/35 text-[#f3ede0]'
                      : 'ml-6 bg-[#0f766e]/10 border-[#0f766e]/28 text-[#1d2230]'
                    : isDark
                      ? 'mr-2 bg-[#0f172a]/55 border-white/14 text-[#f0ebe0]'
                      : 'mr-2 bg-white/80 border-[#24293d]/18 text-[#24293d]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {!isUser && entryStaff && (
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: entryStaff.accentColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="font-display text-xs sm:text-[13px] font-semibold truncate">
                      {isUser ? 'Kamu' : entryStaff ? entryStaff.name : 'Kantor'}
                    </span>
                    {!isUser && entry.tag && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ${
                          isDark
                            ? 'bg-white/10 text-[#d4cfc4]'
                            : 'bg-[#24293d]/8 text-[#555e70]'
                        }`}
                      >
                        {entry.tag}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        isDark ? 'text-[#9aa3b5]' : 'text-[#737d91]'
                      }`}
                    >
                      {formatClock(entry.timestamp)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyOne(entry)}
                      title="Salin pesan"
                      aria-label="Salin pesan"
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-md transition-colors cursor-pointer ${
                        isDark
                          ? 'hover:bg-white/10 text-[#9aa3b5]'
                          : 'hover:bg-[#1d2230]/10 text-[#737d91]'
                      }`}
                    >
                      {copiedId === entry.id ? (
                        <Check className="w-3.5 h-3.5 text-[#0f766e]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {renderFormattedContent(entry.text)}

                {!isUser && showStartBrief && /mulai proyek/i.test(entry.text) && (
                  <div className="mt-2.5 pt-2 border-t border-current/10">
                    <button
                      type="button"
                      onClick={onStartBrief}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#0f766e] text-white hover:bg-[#0d625b] active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <span>Mulai Proyek</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}

        {chatLoading && (
          <div
            className={`mr-2 rounded-2xl px-3.5 py-3 border text-xs sm:text-sm italic ${
              isDark
                ? 'bg-[#0f172a]/45 border-white/12 text-[#c2bdb2]'
                : 'bg-white/65 border-[#24293d]/15 text-[#555e70]'
            }`}
          >
            {speaker.name} sedang menyusun balasan...
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Jump to newest floating button when scrolled up */}
      {showJumpBottom && (
        <button
          type="button"
          onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })}
          className="absolute right-5 bottom-[122px] inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-medium bg-[#0f766e] text-white shadow-md hover:bg-[#0d625b] cursor-pointer"
        >
          <ArrowDown className="w-3.5 h-3.5" />
          Terbaru
        </button>
      )}

      {/* Persistent quick action bar so Mulai Proyek is never hidden by the reading sheet */}
      {showStartBrief && (
        <div
          className={`flex items-center justify-between gap-2 px-3.5 py-2 border-t shrink-0 ${
            isDark ? 'border-white/10 bg-[#0f766e]/16' : 'border-[#0f766e]/18 bg-[#ecfdf5]/90'
          }`}
        >
          <span className={`text-[11px] truncate ${isDark ? 'text-[#d5f0ea]' : 'text-[#115e59]'}`}>
            Brief sudah cukup? Langsung lanjut buat proyek.
          </span>
          <button
            type="button"
            onClick={onStartBrief}
            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg text-xs font-medium bg-[#0f766e] text-white hover:bg-[#0d625b] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Mulai Proyek</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sticky Composer Footer */}
      <form
        onSubmit={handleSubmit}
        className={`flex items-center gap-2 px-3.5 py-3 border-t shrink-0 ${
          isDark ? 'border-white/15 bg-[#111827]/55' : 'border-[#24293d]/15 bg-[#f3ecdd]/80'
        }`}
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={chatLoading}
          placeholder={`Balas ${speaker.name}...`}
          aria-label={`Tulis balasan ke ${speaker.name}`}
          className={`flex-1 min-w-0 min-h-[42px] rounded-xl border px-3 text-xs sm:text-sm outline-none transition-colors ${
            isDark
              ? 'bg-[#0f1421]/90 border-white/15 text-[#f3efe6] placeholder:text-[#8b93a5] focus:border-[#14b8a6]'
              : 'bg-white/90 border-[#1d2230]/20 text-[#1d2230] placeholder:text-[#7c8599] focus:border-[#0f766e]'
          }`}
        />
        <button
          type="submit"
          disabled={!draft.trim() || chatLoading}
          aria-label="Kirim pesan"
          className="inline-flex items-center justify-center min-w-[44px] min-h-[42px] rounded-xl bg-[#0f766e] text-white hover:bg-[#0d625b] disabled:opacity-45 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
};
