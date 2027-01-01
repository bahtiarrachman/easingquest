import React, { useEffect, useMemo, useState } from 'react';
import { BatteryCharging, CheckCircle2, RefreshCw, ShieldAlert, Zap } from 'lucide-react';
import {
  DELIVERABLE_META,
  estimateCostUsd,
  formatIdr,
  formatUsd,
  STAFF_MAP,
} from '../data/staff';
import { CapabilityItem, checkCapabilities, sendStaffChat } from '../game/api';
import { ProjectBrief, StaffBattery, StaffKey, StaffRouteConfig } from '../types/easing';

export type OutputFormatKey = 'teks' | 'gambar' | 'video' | 'audio' | '3d';

const FORMAT_OPTIONS: Array<{ key: OutputFormatKey; label: string }> = [
  { key: 'teks', label: 'Teks' },
  { key: 'gambar', label: 'Gambar' },
  { key: 'video', label: 'Video' },
  { key: 'audio', label: 'Audio' },
  { key: '3d', label: '3D' },
];

interface BatteryConfirmModalProps {
  brief: ProjectBrief;
  batteries: StaffBattery[];
  routes: StaffRouteConfig[];
  preferredFormats: OutputFormatKey[];
  isDark: boolean;
  onFormatsChange: (formats: OutputFormatKey[]) => void;
  onUseExisting: () => void;
  onSwapNewAndProceed: () => void;
  onCancel: () => void;
}

export const BatteryConfirmModal: React.FC<BatteryConfirmModalProps> = ({
  brief,
  batteries,
  routes,
  preferredFormats,
  isDark,
  onFormatsChange,
  onUseExisting,
  onSwapNewAndProceed,
  onCancel,
}) => {
  const [selectedFormats, setSelectedFormats] = useState<OutputFormatKey[]>(
    preferredFormats.length > 0 ? preferredFormats : ['teks'],
  );
  const [capabilities, setCapabilities] = useState<CapabilityItem[]>([]);
  const [recommendation, setRecommendation] = useState<string>('');
  const [fallbackMode, setFallbackMode] = useState(false);
  const [checkingCaps, setCheckingCaps] = useState(false);
  const [arifLine, setArifLine] = useState<string | null>(null);
  const [arifLoading, setArifLoading] = useState(false);

  const involvedStaffKeys: StaffKey[] = useMemo(
    () =>
      Array.from(
        new Set([
          'supervisor',
          ...brief.selectedDeliverables.map((d) => DELIVERABLE_META[d].staffKey),
        ]),
      ),
    [brief.selectedDeliverables],
  );

  const estTokens =
    (brief.tokenSaver ? 320 : 520) +
    brief.selectedDeliverables.reduce(
      (sum, d) => sum + Math.round(DELIVERABLE_META[d].estTokens * (brief.tokenSaver ? 0.62 : 1)),
      0,
    );
  const estCost = estimateCostUsd(brief.modelPrefs.text, estTokens);

  const lowOrEmptyStaff = involvedStaffKeys.filter((k) => {
    const installed = batteries.find((b) => b.staffKey === k && b.state === 'installed');
    if (!installed) return true;
    const rem = installed.creditLimitTokens - installed.creditUsedTokens;
    return rem < 2500;
  });

  const leadLow = lowOrEmptyStaff[0] ? STAFF_MAP[lowOrEmptyStaff[0]] : STAFF_MAP.supervisor;

  const supBattery = batteries.find((b) => b.staffKey === 'supervisor' && b.state === 'installed');
  const supBatteryPct = supBattery
    ? Math.round(
        (Math.max(0, supBattery.creditLimitTokens - supBattery.creditUsedTokens) /
          Math.max(1, supBattery.creditLimitTokens)) *
          100,
      )
    : 0;

  // Check BYOK capability per output format whenever format preference changes
  useEffect(() => {
    let active = true;
    setCheckingCaps(true);
    const routePayload = routes.map((r) => ({
      staffKey: r.staffKey,
      nyawaProviderId: r.nyawaProviderId,
    }));
    checkCapabilities({ formats: selectedFormats, routes: routePayload })
      .then((res) => {
        if (!active) return;
        setCapabilities(res.capabilities);
        setFallbackMode(res.fallbackMode);
        setRecommendation(res.recommendation);
      })
      .catch(() => {
        if (!active) return;
        setCapabilities([]);
        setFallbackMode(true);
        setRecommendation('Kunci media belum terpasang—hasil visual/audio memakai mode prompt-only.');
      })
      .finally(() => {
        if (active) setCheckingCaps(false);
      });
    return () => {
      active = false;
    };
  }, [selectedFormats, routes]);

  // Ask Arif (LLM persona via BYOK Nyawa) for live battery & format briefing
  useEffect(() => {
    let active = true;
    const supRoute = routes.find((r) => r.staffKey === 'supervisor');
    const summaryText = `Proyek: ${brief.title}. Format output: ${selectedFormats.join(', ')}. Staf terlibat: ${involvedStaffKeys.map((k) => STAFF_MAP[k].name).join(', ')}. Baterai menipis: ${lowOrEmptyStaff.length > 0 ? lowOrEmptyStaff.map((k) => STAFF_MAP[k].name).join(', ') : 'tidak ada'}. Estimasi ~${estTokens} token.`;
    setArifLoading(true);
    sendStaffChat({
      staffKey: 'supervisor',
      phase: 'battery',
      userMessage: 'Beri ringkasan singkat kesiapan baterai, format output, dan saran pakai terpasang atau ganti baru.',
      context: summaryText,
      providerId: supRoute?.nyawaProviderId,
      batteryPct: supBatteryPct,
    })
      .then((res) => {
        if (active && res.reply) setArifLine(res.reply);
      })
      .catch(() => {
        if (active) setArifLine(null);
      })
      .finally(() => {
        if (active) setArifLoading(false);
      });
    return () => {
      active = false;
    };
    // Run once when modal opens or selected formats change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brief.id, selectedFormats.join(',')]);

  const toggleFormat = (fmt: OutputFormatKey) => {
    setSelectedFormats((prev) => {
      const next = prev.includes(fmt)
        ? prev.length > 1
          ? prev.filter((f) => f !== fmt)
          : prev
        : [...prev, fmt];
      onFormatsChange(next);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 bg-black/50">
      <div
        className={`w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden pb-safe ${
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
          className={`px-5 py-3.5 sm:py-4 border-b shrink-0 ${
            isDark ? 'border-white/10' : 'border-[#1d2230]/10'
          }`}
        >
          <div className="flex items-center gap-2 text-[#0f766e] text-xs font-medium mb-1">
            <BatteryCharging className="w-4 h-4" />
            Konfirmasi Baterai & Kesiapan Format (Arif)
          </div>
          <h3 className="font-display text-lg font-semibold leading-snug">
            {lowOrEmptyStaff.length > 0
              ? 'Baterai staf menipis—pakai terpasang atau ganti baru?'
              : 'Siap memulai kerja tim?'}
          </h3>
        </div>

        <div className="overflow-y-auto eq-scroll px-5 py-4 space-y-4">
          {/* Arif LLM briefing */}
          <p className={`text-sm leading-relaxed ${isDark ? 'text-[#e8e3d8]' : 'text-[#2b3242]'}`}>
            <span className="font-semibold" style={{ color: STAFF_MAP.supervisor.accentColor }}>
              Arif:
            </span>{' '}
            “
            {arifLoading
              ? 'Sebentar ya, aku cek kesiapan baterai dan kunci API format pilihanmu...'
              : arifLine ||
                (lowOrEmptyStaff.length > 0
                  ? leadLow.lowBatteryLine
                  : `Aku sudah menyiapkan rencana untuk "${brief.title}". Mau langsung jalan pakai baterai terpasang atau ganti baru yang penuh?`)}
            ”
          </p>

          {/* Format output selector saved to user preferences */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium opacity-85">Format output yang dicek BYOK:</span>
              {checkingCaps && <span className="opacity-60 font-mono">cek API...</span>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FORMAT_OPTIONS.map((opt) => {
                const active = selectedFormats.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleFormat(opt.key)}
                    className={`min-h-[40px] sm:min-h-[32px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0f766e] text-white border-[#0f766e]'
                        : isDark
                          ? 'bg-white/5 border-white/15 text-[#d4cfc4] hover:bg-white/10'
                          : 'bg-white/75 border-[#1d2230]/15 text-[#374151] hover:bg-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {capabilities.length > 0 && (
              <div
                className={`rounded-xl p-3 space-y-1.5 text-xs ${
                  isDark ? 'bg-white/5' : 'bg-[#f6f1e6]'
                }`}
              >
                {capabilities
                  .filter((c) => c.requested)
                  .map((cap) => (
                    <div key={cap.format} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 min-w-0 truncate">
                        {cap.mode === 'prompt-only' ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-[#c2410c] shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#0f766e] shrink-0" />
                        )}
                        <span className="font-medium truncate">{cap.label}</span>
                      </span>
                      <span className="text-[11px] font-mono opacity-80 shrink-0">
                        {cap.mode === 'api'
                          ? 'API Siap'
                          : cap.mode === 'byok-media'
                            ? 'BYOK Media'
                            : 'Prompt-only'}
                      </span>
                    </div>
                  ))}
                {fallbackMode && recommendation && (
                  <p className="pt-1 text-[11px] opacity-75 leading-snug">{recommendation}</p>
                )}
              </div>
            )}
          </div>

          {/* Token & Cost Estimate */}
          <div
            className={`rounded-xl p-3.5 text-xs space-y-1.5 font-mono tabular-nums ${
              isDark ? 'bg-white/6' : 'bg-[#f3efe6]'
            }`}
          >
            <div className="flex justify-between">
              <span className="opacity-75 font-sans">Estimasi token</span>
              <span>~{estTokens.toLocaleString('id-ID')} token</span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75 font-sans">Perkiraan biaya</span>
              <span>
                {formatUsd(estCost)} · {formatIdr(estCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75 font-sans">Hasil akhir</span>
              <span className="font-sans font-medium text-[#0f766e] text-right">
                {brief.finalOutputMode === 'video'
                  ? 'Video / Animasi + PDF'
                  : brief.finalOutputMode === 'audio'
                    ? 'Audio / Suara + PDF'
                    : brief.finalOutputMode === 'gambar'
                      ? 'Gambar / Visual + PDF'
                      : brief.finalOutputMode === 'web_app'
                        ? 'Web App HTML + PDF'
                        : 'Laporan PDF Tim (Arif)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75 font-sans">Mode kerja</span>
              <span className="font-sans inline-flex items-center gap-1">
                {brief.tokenSaver && <Zap className="w-3 h-3 text-[#0f766e]" />}
                {brief.tokenSaver ? 'Hemat Token' : 'Standar Lengkap'}
              </span>
            </div>
          </div>

          {/* Involved staff battery %, remaining tokens, and spare count */}
          <div className="space-y-1.5 max-h-36 overflow-y-auto eq-scroll pr-1">
            {involvedStaffKeys.map((k) => {
              const s = STAFF_MAP[k];
              const bat = batteries.find((b) => b.staffKey === k && b.state === 'installed');
              const spareCount = batteries.filter(
                (b) => b.staffKey === k && b.state === 'spare',
              ).length;
              const rem = bat ? Math.max(0, bat.creditLimitTokens - bat.creditUsedTokens) : 0;
              const pct = bat ? Math.round((rem / Math.max(1, bat.creditLimitTokens)) * 100) : 0;
              return (
                <div
                  key={k}
                  className="flex items-center justify-between text-xs gap-2 py-1"
                >
                  <span className="truncate">
                    <span className="font-medium" style={{ color: s.accentColor }}>
                      {s.name}
                    </span>{' '}
                    <span className="opacity-70">· {s.role}</span>
                  </span>
                  <span
                    className={`font-mono tabular-nums shrink-0 ${
                      pct < 20 ? 'text-[#c2410c]' : 'opacity-80'
                    }`}
                  >
                    {pct}% · {spareCount} cadangan
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className={`flex flex-wrap items-center justify-end gap-2 px-5 py-3.5 border-t shrink-0 ${
            isDark ? 'border-white/10' : 'border-[#1d2230]/10'
          }`}
        >
          <button
            type="button"
            onClick={onCancel}
            className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-[#1d2230]/8'
            }`}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onSwapNewAndProceed}
            className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer ${
              isDark ? 'bg-white/12 hover:bg-white/18' : 'bg-[#1d2230]/10 hover:bg-[#1d2230]/16'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Ganti Baru & Lanjutkan
          </button>
          <button
            type="button"
            onClick={onUseExisting}
            className="min-h-[44px] sm:min-h-[36px] px-4 py-2 rounded-xl text-xs font-medium bg-[#0f766e] text-white hover:bg-[#0d625b] cursor-pointer"
          >
            Pakai Terpasang
          </button>
        </div>
      </div>
    </div>
  );
};
