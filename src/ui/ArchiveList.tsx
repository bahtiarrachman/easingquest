import React from 'react';
import { AlertTriangle, FileText, FolderOpen, HardDrive, Lock, LogIn, Plus, Trash2, X } from 'lucide-react';
import { formatIdr, formatUsd } from '../data/staff';
import { ProjectRecord } from '../types/easing';

interface ArchiveListProps {
  archive: ProjectRecord[];
  isDark: boolean;
  isAuthenticated: boolean;
  ownerName?: string;
  onRequestAuth: () => void;
  onDownloadPdf: (project: ProjectRecord) => void;
  onOpen: (project: ProjectRecord) => void;
  onNextEpisode: (project: ProjectRecord) => void;
  onDelete: (projectId: string) => void;
  onClose: () => void;
}

export const ArchiveList: React.FC<ArchiveListProps> = ({
  archive,
  isDark,
  isAuthenticated,
  ownerName,
  onRequestAuth,
  onDownloadPdf,
  onOpen,
  onNextEpisode,
  onDelete,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 bg-black/45">
      <div
        className={`w-full sm:max-w-3xl max-h-[88dvh] sm:max-h-[82vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden pb-safe ${
          isDark ? 'vn-paper-dusk' : 'vn-paper'
        }`}
      >
        <div
          aria-hidden="true"
          className={`sm:hidden w-10 h-1.5 rounded-full mx-auto mt-2.5 shrink-0 ${
            isDark ? 'bg-white/25' : 'bg-[#1d2230]/20'
          }`}
        />
        <div
          className={`flex items-center justify-between gap-4 px-5 py-3.5 sm:py-4 border-b ${
            isDark ? 'border-white/10' : 'border-[#1d2230]/10'
          }`}
        >
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold">Arsip Proyek & Seri</h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-[#c9c3b8]' : 'text-[#555e70]'}`}>
              {isAuthenticated
                ? `Tersimpan privat khusus untuk akun ${ownerName || 'kamu'}.`
                : 'Belum masuk — proyek hanya di cache perangkat dan dapat terhapus kapan saja.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl shrink-0 cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-[#1d2230]/8'
            }`}
            aria-label="Tutup arsip"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Device Cache Warning vs Private Account Notice Banner */}
        <div
          className={`px-5 py-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
            isAuthenticated
              ? isDark
                ? 'border-white/10 bg-[#0f766e]/16 text-[#d5f0ea]'
                : 'border-[#0f766e]/20 bg-[#ecfdf5] text-[#115e59]'
              : isDark
                ? 'border-amber-400/30 bg-amber-500/15 text-amber-100'
                : 'border-amber-400/60 bg-amber-50 text-amber-950'
          }`}
        >
          {isAuthenticated ? (
            <div className="flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Arsip Akun Privat:</strong> Hasil proyekmu hanya dapat dilihat, diunduh PDF,
                dan dihapus oleh akun <strong>{ownerName}</strong>.
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-300" />
                <span>
                  <strong>Peringatan:</strong> Proyek ini bisa <strong>terhapus kapan saja</strong>{' '}
                  selama kamu belum daftar dan masuk (misalnya jika cache browser dibersihkan atau
                  pindah perangkat). Arsip saat ini hanya ada di perangkatmu dan akan otomatis pindah
                  ke akunmu begitu kamu daftar &amp; login.
                </span>
              </div>
              <button
                type="button"
                onClick={onRequestAuth}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 rounded-lg text-xs font-medium bg-[#b45309] text-white hover:bg-[#92400e] cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Daftar / Masuk
              </button>
            </>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto eq-scroll p-5 space-y-3">
          {archive.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <p className="font-display text-lg">Arsip masih kosong</p>
              <p className="text-xs opacity-70 max-w-md mx-auto">
                {isAuthenticated
                  ? 'Simpan hasil proyekmu untuk menyimpannya secara privat di akun ini dan mengunduh ulang Laporan PDF dari Arif kapan saja.'
                  : 'Setelah menyelesaikan proyek, simpan ke cache perangkat ini atau langsung unduh Laporan PDF gabungan dari Arif. Saat nanti daftar & masuk, arsip otomatis dipindahkan ke akunmu.'}
              </p>
            </div>
          ) : (
            archive.map((item) => {
              const isLocalDevice = item.storageScope !== 'account';
              return (
                <div
                  key={item.brief.id}
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isDark ? 'border-white/12 bg-white/4' : 'border-[#1d2230]/12 bg-white/80'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-semibold truncate">{item.brief.title}</h3>
                      {isLocalDevice ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            isDark
                              ? 'bg-sky-500/20 text-sky-200'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          <HardDrive className="w-3 h-3" />
                          Cache Perangkat
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            isDark
                              ? 'bg-[#0f766e]/28 text-[#b4ece2]'
                              : 'bg-[#d1fae5] text-[#065f46]'
                          }`}
                        >
                          <Lock className="w-3 h-3" />
                          Privat Akun
                        </span>
                      )}
                    </div>
                    <div className="text-xs opacity-75 font-mono tabular-nums">
                      Ep {item.brief.episodeNumber} · {item.results.length} hasil ·{' '}
                      {item.totalTokensUsed.toLocaleString('id-ID')} token ·{' '}
                      {formatUsd(item.totalEstCostUsd)} ({formatIdr(item.totalEstCostUsd)})
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(item)}
                      disabled={item.results.length === 0}
                      className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1d2230] text-white hover:bg-[#111520] disabled:opacity-45 cursor-pointer"
                      title="Unduh Laporan PDF gabungan dari Arif"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpen(item)}
                      className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                        isDark ? 'bg-white/10 hover:bg-white/16' : 'bg-[#1d2230]/8 hover:bg-[#1d2230]/14'
                      }`}
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Buka
                    </button>
                    <button
                      type="button"
                      onClick={() => onNextEpisode(item)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0f766e] text-white hover:bg-[#0d625b] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Ep {item.brief.episodeNumber + 1}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.brief.id)}
                      className="min-w-[38px] min-h-[38px] sm:min-w-[32px] sm:min-h-[32px] inline-flex items-center justify-center rounded-lg text-[#b91c1c] hover:bg-[#fee2e2]/40 cursor-pointer"
                      title="Hapus arsip"
                      aria-label="Hapus arsip"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
