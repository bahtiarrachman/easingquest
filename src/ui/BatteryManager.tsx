import React, { useState } from 'react';
import {
  BatteryCharging,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { formatIdr, formatUsd, STAFF_MAP, STAFF_MEMBERS } from '../data/staff';
import {
  ProviderConfigView,
  StaffBattery,
  StaffKey,
  StaffRouteConfig,
  UsageLogEntry,
} from '../types/easing';

interface BatteryManagerProps {
  batteries: StaffBattery[];
  routes: StaffRouteConfig[];
  providers: ProviderConfigView[];
  usageLog: UsageLogEntry[];
  isDark: boolean;
  onUpdateBatteries: (batteries: StaffBattery[]) => void;
  onUpdateRoutes: (routes: StaffRouteConfig[]) => void;
  onSaveProvider: (payload: {
    provider: 'gemini' | 'openai' | 'anthropic' | 'custom';
    label: string;
    apiKey: string;
    baseUrl?: string;
    defaultModel?: string;
  }) => Promise<void>;
  onDeleteProvider: (id: string) => Promise<void>;
  onClose: () => void;
  isAuthenticated?: boolean;
  onRequestAuth?: () => void;
}

export const BatteryManager: React.FC<BatteryManagerProps> = ({
  batteries,
  routes,
  providers,
  usageLog,
  isDark,
  onUpdateBatteries,
  onUpdateRoutes,
  onSaveProvider,
  onDeleteProvider,
  onClose,
  isAuthenticated = false,
  onRequestAuth,
}) => {
  const [tab, setTab] = useState<'baterai' | 'byok' | 'riwayat'>('baterai');
  const [providerType, setProviderType] = useState<'gemini' | 'openai' | 'anthropic' | 'custom'>('gemini');
  const [label, setLabel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [defaultModel, setDefaultModel] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSwapBattery = (staffKey: StaffKey) => {
    const now = new Date().toISOString();
    const hasSpare = batteries.find((b) => b.staffKey === staffKey && b.state === 'spare');
    let nextBats: StaffBattery[] = [];
    let newActiveId = '';

    if (hasSpare) {
      newActiveId = hasSpare.id;
      nextBats = batteries.map((b) => {
        if (b.staffKey !== staffKey) return b;
        if (b.state === 'installed') return { ...b, state: 'retired', retiredAt: now };
        if (b.id === hasSpare.id) return { ...b, state: 'installed' };
        return b;
      });
    } else {
      newActiveId = `bat-${staffKey}-${Date.now()}`;
      nextBats = batteries.map((b) =>
        b.staffKey === staffKey && b.state === 'installed'
          ? { ...b, state: 'retired', retiredAt: now }
          : b,
      );
      nextBats.push({
        id: newActiveId,
        staffKey,
        label: `Baterai Baru ${STAFF_MAP[staffKey].name}`,
        creditLimitTokens: 25000,
        creditUsedTokens: 0,
        state: 'installed',
        providerId: 'builtin-gemini',
        createdAt: now,
      });
    }

    onUpdateBatteries(nextBats);
    onUpdateRoutes(
      routes.map((r) => (r.staffKey === staffKey ? { ...r, activeBatteryId: newActiveId } : r)),
    );
  };

  const handleRouteProviderChange = (staffKey: StaffKey, providerId: string) => {
    onUpdateRoutes(
      routes.map((r) => (r.staffKey === staffKey ? { ...r, nyawaProviderId: providerId } : r)),
    );
  };

  const handleAddKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !apiKey.trim()) {
      setFeedback('Label dan kunci API wajib diisi.');
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveProvider({
        provider: providerType,
        label: label.trim(),
        apiKey: apiKey.trim(),
        baseUrl: baseUrl.trim() || undefined,
        defaultModel: defaultModel.trim() || undefined,
      });
      setLabel('');
      setApiKey('');
      setBaseUrl('');
      setDefaultModel('');
      setFeedback('Kunci BYOK tersimpan terenkripsi di server sesi ini.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menyimpan kunci.');
    } finally {
      setSaving(false);
    }
  };

  const totalTokens = usageLog.reduce((s, e) => s + e.tokensUsed, 0);
  const totalUsd = usageLog.reduce((s, e) => s + e.estCostUsd, 0);

  const inputCls = `w-full rounded-lg border px-3 py-2 text-sm outline-none ${
    isDark
      ? 'bg-[#0e1422] border-white/15 text-[#f3efe6] placeholder:text-[#8b93a5] focus:border-[#14b8a6]'
      : 'bg-white border-[#1d2230]/16 text-[#1d2230] placeholder:text-[#7c8599] focus:border-[#0f766e]'
  }`;

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-5 bg-black/50">
      <div
        className={`w-full sm:max-w-4xl max-h-[92dvh] sm:max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden pb-safe ${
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
          className={`flex items-center justify-between gap-4 px-5 py-3.5 sm:py-4 border-b ${
            isDark ? 'border-white/10' : 'border-[#1d2230]/10'
          }`}
        >
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold">Baterai, Model & BYOK</h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-[#c9c3b8]' : 'text-[#555e70]'}`}>
              Dua kunci per staf: Nyawa (rute identitas AI) dan Baterai (batas token kerja).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl shrink-0 cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-[#1d2230]/8'
            }`}
            aria-label="Tutup panel baterai"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className={`flex items-center gap-1 px-5 py-2 border-b ${
            isDark ? 'border-white/10 bg-white/3' : 'border-[#1d2230]/10 bg-[#f4efe4]'
          }`}
        >
          {[
            { id: 'baterai' as const, label: 'Baterai & Nyawa Staf' },
            { id: 'byok' as const, label: 'Kunci API Sendiri (BYOK)' },
            { id: 'riwayat' as const, label: 'Riwayat Pemakaian' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? isDark
                    ? 'bg-white text-[#1d2230]'
                    : 'bg-[#1d2230] text-white'
                  : isDark
                    ? 'text-[#d4cfc4] hover:bg-white/10'
                    : 'text-[#434c60] hover:bg-[#1d2230]/8'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto eq-scroll p-5">
          {tab === 'baterai' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {STAFF_MEMBERS.map((s) => {
                const bat = batteries.find((b) => b.staffKey === s.key && b.state === 'installed');
                const route = routes.find((r) => r.staffKey === s.key);
                const spareCount = batteries.filter((b) => b.staffKey === s.key && b.state === 'spare').length;
                const rem = bat ? Math.max(0, bat.creditLimitTokens - bat.creditUsedTokens) : 0;
                const pct = bat ? Math.round((rem / Math.max(1, bat.creditLimitTokens)) * 100) : 0;

                return (
                  <div
                    key={s.key}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      isDark ? 'border-white/12 bg-white/4' : 'border-[#1d2230]/12 bg-white/75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display font-semibold text-sm flex items-center gap-1.5">
                          <span
                            className="inline-block w-2 h-2 rounded-full"
                            style={{ backgroundColor: s.accentColor }}
                          />
                          {s.name}
                        </div>
                        <div className="text-[11px] opacity-70 truncate">{s.role}</div>
                      </div>
                      <span
                        className={`text-xs font-mono tabular-nums font-medium ${
                          pct < 20 ? 'text-[#c2410c]' : 'text-[#0f766e]'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>

                    <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-[#1d2230]/10'}`}>
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct < 20 ? '#c2410c' : s.accentColor,
                        }}
                      />
                    </div>

                    <div className="text-[11px] font-mono tabular-nums opacity-75">
                      Sisa {rem.toLocaleString('id-ID')} / {(bat?.creditLimitTokens || 25000).toLocaleString('id-ID')} tok · {spareCount} cadangan
                    </div>

                    <div>
                      <label className="block text-[11px] opacity-70 mb-1">Nyawa (Rute API)</label>
                      <select
                        value={route?.nyawaProviderId || 'builtin-gemini'}
                        onChange={(e) => handleRouteProviderChange(s.key, e.target.value)}
                        className={`w-full rounded-md border px-2 py-1 text-xs outline-none ${
                          isDark
                            ? 'bg-[#0e1422] border-white/15 text-[#f3efe6]'
                            : 'bg-white border-[#1d2230]/15 text-[#1d2230]'
                        }`}
                      >
                        {providers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSwapBattery(s.key)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                        isDark ? 'bg-white/10 hover:bg-white/16' : 'bg-[#1d2230]/8 hover:bg-[#1d2230]/14'
                      }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Ganti Baterai Baru
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'byok' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-semibold">Penyedia Terdaftar</h3>
                {providers.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                      isDark ? 'border-white/12 bg-white/4' : 'border-[#1d2230]/12 bg-white/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-[#0f766e] shrink-0" />
                        <span className="truncate">{p.label}</span>
                      </div>
                      <div className="text-xs font-mono opacity-70 mt-0.5">
                        {p.provider} · {p.defaultModel} · {p.maskedKey}
                      </div>
                    </div>
                    {p.source === 'byok' && (
                      <button
                        type="button"
                        onClick={() => onDeleteProvider(p.id)}
                        className="p-2 rounded-lg text-[#b91c1c] hover:bg-[#fee2e2]/40 cursor-pointer"
                        title="Hapus kunci BYOK"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {!isAuthenticated && onRequestAuth && (
                <div
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isDark
                      ? 'bg-[#0f766e]/16 border-[#14b8a6]/35 text-[#e6f7f5]'
                      : 'bg-[#0f766e]/8 border-[#0f766e]/25 text-[#134e4a]'
                  }`}
                >
                  <div className="space-y-0.5 text-xs">
                    <div className="font-semibold">Brankas BYOK dilindungi akun sementara</div>
                    <p className="opacity-85">
                      Masuk atau daftar akun dulu supaya kunci API pribadimu hanya terhubung ke sesimu sendiri.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onRequestAuth}
                    className="min-h-[40px] px-4 rounded-xl bg-[#0f766e] text-white text-xs font-medium hover:bg-[#0d625b] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Masuk / Daftar
                  </button>
                </div>
              )}

              <form
                onSubmit={handleAddKey}
                className={`rounded-xl border p-4 space-y-3 ${
                  isDark ? 'border-white/12 bg-white/4' : 'border-[#1d2230]/12 bg-[#f5f1e8]'
                }`}
              >
                <div className="text-sm font-semibold">Tambah Kunci API Sendiri (BYOK)</div>
                <p className="text-xs opacity-75 leading-relaxed">
                  Kunci dienkripsi di memori server (AES-256-GCM), terikat ke akun sesimu, dan tidak pernah dikirim balik ke browser atau disimpan di localStorage.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs mb-1 opacity-80">Penyedia</label>
                    <select
                      value={providerType}
                      onChange={(e) =>
                        setProviderType(e.target.value as 'gemini' | 'openai' | 'anthropic' | 'custom')
                      }
                      className={inputCls}
                    >
                      <option value="gemini">Google Gemini</option>
                      <option value="openai">OpenAI (atau kompatibel)</option>
                      <option value="anthropic">Anthropic Claude</option>
                      <option value="custom">Endpoint Kustom (HTTPS)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs mb-1 opacity-80">Label Rute</label>
                    <input
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="Misal: Kunci Pribadi Studio"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs mb-1 opacity-80">API Key</label>
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="Disimpan terenkripsi di server"
                      autoComplete="off"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1 opacity-80">Model Default (opsional)</label>
                    <input
                      type="text"
                      value={defaultModel}
                      onChange={(e) => setDefaultModel(e.target.value)}
                      placeholder="Misal: gemini-helium / gpt-4o-mini"
                      className={inputCls}
                    />
                  </div>
                </div>

                {(providerType === 'custom' || providerType === 'openai') && (
                  <div>
                    <label className="block text-xs mb-1 opacity-80">Base URL HTTPS (opsional)</label>
                    <input
                      type="url"
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      placeholder="https://api.openai.com/v1"
                      className={inputCls}
                    />
                  </div>
                )}

                {feedback && <div className="text-xs font-medium text-[#0f766e]">{feedback}</div>}

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#0f766e] text-white hover:bg-[#0d625b] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {saving ? 'Menyimpan...' : 'Simpan Kunci Terenkripsi'}
                </button>
              </form>
            </div>
          )}

          {tab === 'riwayat' && (
            <div className="space-y-4">
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-mono tabular-nums ${
                  isDark ? 'bg-white/6' : 'bg-[#f3efe6]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-sans">
                  <BatteryCharging className="w-4 h-4 text-[#0f766e]" />
                  Total pemakaian sesi & riwayat
                </span>
                <span>
                  {totalTokens.toLocaleString('id-ID')} token · {formatUsd(totalUsd)} ({formatIdr(totalUsd)})
                </span>
              </div>

              {usageLog.length === 0 ? (
                <p className="text-sm opacity-70 text-center py-8">
                  Belum ada catatan pemakaian token.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className={`border-b ${isDark ? 'border-white/10' : 'border-[#1d2230]/10'}`}>
                        <th className="py-2 pr-3 font-medium">Proyek & Tugas</th>
                        <th className="py-2 pr-3 font-medium">Staf</th>
                        <th className="py-2 pr-3 font-medium">Model</th>
                        <th className="py-2 pr-3 font-medium text-right">Token</th>
                        <th className="py-2 font-medium text-right">Biaya</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usageLog.map((e) => (
                        <tr
                          key={e.id}
                          className={`border-b ${isDark ? 'border-white/6' : 'border-[#1d2230]/6'}`}
                        >
                          <td className="py-2 pr-3">
                            <div className="font-medium truncate max-w-[200px]">{e.projectTitle}</div>
                            <div className="opacity-70 truncate max-w-[200px]">{e.taskTitle}</div>
                          </td>
                          <td className="py-2 pr-3">{STAFF_MAP[e.staffKey].name}</td>
                          <td className="py-2 pr-3 font-mono">{e.model}</td>
                          <td className="py-2 pr-3 font-mono tabular-nums text-right">
                            {e.tokensUsed.toLocaleString('id-ID')}
                          </td>
                          <td className="py-2 font-mono tabular-nums text-right">
                            {formatUsd(e.estCostUsd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
