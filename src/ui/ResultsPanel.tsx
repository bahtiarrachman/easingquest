import React, { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Film,
  Loader2,
  LogIn,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  DELIVERABLE_META,
  formatIdr,
  formatUsd,
  STAFF_MAP,
} from '../data/staff';
import { DeliverableResult, ProjectRecord } from '../types/easing';

interface ResultsPanelProps {
  project: ProjectRecord;
  activeTabId: string | null;
  isDark: boolean;
  revisingId: string | null;
  isAuthenticated: boolean;
  ownerName?: string;
  onRequestAuth?: () => void;
  onChangeTab: (tabId: string) => void;
  onRevise: (result: DeliverableResult, feedback: string) => Promise<void>;
  onDownloadPdf: () => void;
  onArchive: () => void;
  onNextEpisode: () => void;
  onClose: () => void;
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  project,
  activeTabId,
  isDark,
  revisingId,
  isAuthenticated,
  ownerName,
  onRequestAuth,
  onChangeTab,
  onRevise,
  onDownloadPdf,
  onArchive,
  onNextEpisode,
  onClose,
}) => {
  const [feedback, setFeedback] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showHtmlPreview, setShowHtmlPreview] = useState(true);

  const activeResult =
    project.results.find((r) => r.id === activeTabId) || project.results[0] || null;

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownload = (result: DeliverableResult, mode: 'md' | 'html') => {
    const isHtml = mode === 'html' && Boolean(result.htmlPreview);
    const content = isHtml ? result.htmlPreview! : result.content;
    const ext = isHtml ? 'html' : 'md';
    const blob = new Blob([content], {
      type: isHtml ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeTitle = `${project.brief.title}-${result.deliverable}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    a.download = `${safeTitle || 'easingquest'}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAll = () => {
    const payload = JSON.stringify(project, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `easingquest-ep${project.brief.episodeNumber}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReviseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeResult || !feedback.trim()) return;
    await onRevise(activeResult, feedback.trim());
    setFeedback('');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-5 bg-black/45">
      <div
        className={`w-full sm:max-w-5xl h-[92dvh] sm:h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden pb-safe ${
          isDark ? 'vn-paper-dusk' : 'vn-paper'
        }`}
      >
        <div
          aria-hidden="true"
          className={`sm:hidden w-10 h-1.5 rounded-full mx-auto mt-2.5 shrink-0 ${
            isDark ? 'bg-white/25' : 'bg-[#1d2230]/20'
          }`}
        />
        {/* Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-5 py-3 border-b ${
            isDark ? 'border-white/10' : 'border-[#1d2230]/10'
          }`}
        >
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base sm:text-xl font-semibold truncate">
              {project.brief.title}
            </h2>
            <p
              className={`text-[11px] sm:text-xs font-mono tabular-nums mt-0.5 truncate ${
                isDark ? 'text-[#c9c3b8]' : 'text-[#555e70]'
              }`}
            >
              Ep {project.brief.episodeNumber} · {project.totalTokensUsed.toLocaleString('id-ID')} tok ·{' '}
              {formatIdr(project.totalEstCostUsd)}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onNextEpisode}
              className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap ${
                isDark ? 'bg-white/10 hover:bg-white/16' : 'bg-[#1d2230]/8 hover:bg-[#1d2230]/14'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ep Berikutnya</span>
              <span className="sm:hidden">Ep+1</span>
            </button>
            <button
              type="button"
              onClick={handleExportAll}
              className={`hidden sm:inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap ${
                isDark ? 'bg-white/10 hover:bg-white/16' : 'bg-[#1d2230]/8 hover:bg-[#1d2230]/14'
              }`}
              title="Unduh paket JSON lengkap"
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={onDownloadPdf}
              disabled={project.results.length === 0}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 sm:px-3.5 rounded-xl text-xs font-medium bg-[#1d2230] text-white hover:bg-[#111520] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              title="Unduh 1 file Laporan PDF gabungan semua hasil staf oleh Arif"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Laporan PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
            <button
              type="button"
              onClick={onArchive}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 sm:px-3.5 rounded-xl text-xs font-medium bg-[#0f766e] text-white hover:bg-[#0d625b] cursor-pointer whitespace-nowrap"
              title={
                isAuthenticated
                  ? 'Simpan privat di akunmu'
                  : 'Simpan di cache perangkat ini (pindah otomatis ke akun saat login)'
              }
            >
              <Archive className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAuthenticated ? 'Simpan Privat' : 'Simpan Arsip'}</span>
              <span className="sm:hidden">Arsip</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center rounded-xl cursor-pointer ${
                isDark ? 'hover:bg-white/10' : 'hover:bg-[#1d2230]/8'
              }`}
              aria-label="Kembali ke kantor"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Arif PDF bundle & guest deletion warning strip */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2 border-b text-[11px] sm:text-xs ${
            isAuthenticated
              ? isDark
                ? 'border-white/8 bg-[#0f766e]/14 text-[#d7ece8]'
                : 'border-[#0f766e]/18 bg-[#ecfdf5] text-[#115e59]'
              : isDark
                ? 'border-amber-400/25 bg-amber-500/14 text-amber-100'
                : 'border-amber-300/70 bg-amber-50 text-amber-950'
          }`}
        >
          {isAuthenticated ? (
            <>
              <span className="flex items-center gap-1.5 min-w-0">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  <strong>Arif</strong> menggabungkan seluruh {project.results.length} hasil staf ke
                  satu <strong>Laporan PDF</strong> siap unduh.
                </span>
              </span>
              <span className="opacity-85 shrink-0">
                Arsip akun privat ({ownerName || 'Aktif'})
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5 min-w-0">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                <span>
                  <strong>Belum daftar/masuk:</strong> proyek ini bisa{' '}
                  <strong>terhapus kapan saja</strong>. PDF tetap bisa langsung diunduh.
                </span>
              </span>
              {onRequestAuth && (
                <button
                  type="button"
                  onClick={onRequestAuth}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#b45309] text-white hover:bg-[#92400e] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3 h-3" />
                  Daftar / Masuk
                </button>
              )}
            </>
          )}
        </div>

        {/* Deliverable tabs */}
        <div
          className={`flex items-center gap-1 px-5 py-2 overflow-x-auto border-b ${
            isDark ? 'border-white/10 bg-white/3' : 'border-[#1d2230]/10 bg-[#f4efe4]'
          }`}
        >
          {project.results.map((r) => {
            const active = activeResult?.id === r.id;
            const staff = STAFF_MAP[r.staffKey];
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onChangeTab(r.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-white text-[#1d2230]'
                      : 'bg-[#1d2230] text-white'
                    : isDark
                      ? 'text-[#d4cfc4] hover:bg-white/10'
                      : 'text-[#434c60] hover:bg-[#1d2230]/8'
                }`}
              >
                {DELIVERABLE_META[r.deliverable].label} · {staff.name}
              </button>
            );
          })}
        </div>

        {/* Main content area */}
        {activeResult ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div
              className={`flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b text-xs ${
                isDark ? 'border-white/8 text-[#c9c3b8]' : 'border-[#1d2230]/8 text-[#525c70]'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium" style={{ color: STAFF_MAP[activeResult.staffKey].accentColor }}>
                  {STAFF_MAP[activeResult.staffKey].name}
                </span>
                <span>·</span>
                <span className="font-mono tabular-nums">{activeResult.modelUsed}</span>
                <span>·</span>
                <span className="font-mono tabular-nums">
                  {activeResult.tokensUsed.toLocaleString('id-ID')} token
                </span>
                {activeResult.revisionCount > 0 && (
                  <>
                    <span>·</span>
                    <span>Revisi ke-{activeResult.revisionCount}</span>
                  </>
                )}
                {activeResult.aiLabelApplied && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#0f766e] font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Berlabel Buatan AI
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {activeResult.htmlPreview && (
                  <button
                    type="button"
                    onClick={() => setShowHtmlPreview((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      isDark ? 'bg-white/10 hover:bg-white/15' : 'bg-[#1d2230]/8 hover:bg-[#1d2230]/14'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {showHtmlPreview ? 'Lihat Kode' : 'Pratinjau Web'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(activeResult.content, activeResult.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    isDark ? 'bg-white/10 hover:bg-white/15' : 'bg-[#1d2230]/8 hover:bg-[#1d2230]/14'
                  }`}
                >
                  {copiedId === activeResult.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Salin
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownload(activeResult, activeResult.htmlPreview ? 'html' : 'md')
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    isDark ? 'bg-white/10 hover:bg-white/15' : 'bg-[#1d2230]/8 hover:bg-[#1d2230]/14'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh {activeResult.htmlPreview ? 'HTML' : 'MD'}
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto eq-scroll p-5">
              {activeResult.htmlPreview && showHtmlPreview ? (
                <div className="h-full min-h-[380px] rounded-xl overflow-hidden border border-[#1d2230]/15 bg-white">
                  <iframe
                    title={activeResult.title}
                    sandbox="allow-scripts"
                    srcDoc={activeResult.htmlPreview}
                    className="w-full h-full border-0"
                  />
                </div>
              ) : (
                <pre
                  className={`whitespace-pre-wrap font-sans text-sm leading-relaxed max-w-none ${
                    isDark ? 'text-[#f0ebe0]' : 'text-[#222836]'
                  }`}
                >
                  {activeResult.content}
                </pre>
              )}
            </div>

            {/* Revision bar */}
            <form
              onSubmit={handleReviseSubmit}
              className={`flex items-center gap-2.5 px-5 py-3 border-t ${
                isDark ? 'border-white/10 bg-[#111725]' : 'border-[#1d2230]/10 bg-[#f6f2e8]'
              }`}
            >
              <input
                type="text"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder={`Minta revisi ke ${STAFF_MAP[activeResult.staffKey].name} (misal: buat dialog lebih santai / tambah tombol kontak)...`}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm outline-none ${
                  isDark
                    ? 'bg-[#0b101b] border-white/15 text-[#f3efe6] placeholder:text-[#8b93a5] focus:border-[#14b8a6]'
                    : 'bg-white border-[#1d2230]/16 text-[#1d2230] placeholder:text-[#7a8396] focus:border-[#0f766e]'
                }`}
              />
              <button
                type="submit"
                disabled={revisingId === activeResult.id || !feedback.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#0f766e] text-white hover:bg-[#0d625b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {revisingId === activeResult.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                Revisi
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-sm opacity-75">
            Belum ada hasil yang siap ditinjau.
          </div>
        )}
      </div>
    </div>
  );
};
