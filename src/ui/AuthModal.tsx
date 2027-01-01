import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, UserPlus, X } from 'lucide-react';
import { AuthUser, loginAccount, registerAccount } from '../game/api';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  isDark: boolean;
  reasonMessage?: string | null;
  onSuccess: (user: AuthUser, token: string) => void;
  onClose: () => void;
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'transparent' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: 'Lemah', color: '#dc2626' };
  if (score <= 2) return { score: 2, label: 'Cukup', color: '#d97706' };
  if (score === 3) return { score: 3, label: 'Baik', color: '#0f766e' };
  return { score: 4, label: 'Kuat', color: '#059669' };
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'login',
  isDark,
  reasonMessage,
  onSuccess,
  onClose,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  if (!open) return null;

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Nama tampilan minimal 2 karakter.');
        return;
      }
      if (password.length < 8) {
        setError('Kata sandi minimal 8 karakter.');
        return;
      }
    } else if (!password) {
      setError('Kata sandi wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const res =
        mode === 'register'
          ? await registerAccount({ name: name.trim(), email: cleanEmail, password })
          : await loginAccount({ email: cleanEmail, password });
      setPassword('');
      onSuccess(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses akun.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0d1220]/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-md rounded-2xl overflow-hidden ${
          isDark ? 'vn-paper-dusk' : 'vn-paper'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-3 px-5 py-4 border-b ${
            isDark ? 'border-white/15 bg-[#111827]/45' : 'border-[#24293d]/15 bg-[#f3ecdd]/75'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0f766e]/15 text-[#0f766e] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="auth-modal-title"
                className="font-display text-base sm:text-lg font-semibold leading-tight"
              >
                {mode === 'login' ? 'Masuk ke EasingQuest' : 'Daftar Akun Sementara'}
              </h2>
              <p className={`text-[11px] truncate ${isDark ? 'text-[#c2bdb2]' : 'text-[#555e70]'}`}>
                Akses brankas BYOK & sesi pribadi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela akun"
            className={`inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl cursor-pointer transition-colors ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-[#1d2230]/10'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-4">
          <div
            className={`grid grid-cols-2 p-1 rounded-xl ${
              isDark ? 'bg-white/8' : 'bg-[#24293d]/8'
            }`}
          >
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`min-h-[38px] rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#0f766e] text-white'
                  : isDark
                    ? 'text-[#d4cfc4] hover:text-white'
                    : 'text-[#475166] hover:text-[#1d2230]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Masuk</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`min-h-[38px] rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#0f766e] text-white'
                  : isDark
                    ? 'text-[#d4cfc4] hover:text-white'
                    : 'text-[#475166] hover:text-[#1d2230]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Daftar</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3.5">
          {reasonMessage && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                isDark
                  ? 'bg-[#0f766e]/18 border-[#14b8a6]/35 text-[#d7f3ef]'
                  : 'bg-[#0f766e]/8 border-[#0f766e]/25 text-[#0f5852]'
              }`}
            >
              {reasonMessage}
            </div>
          )}

          {error && (
            <div className="rounded-xl px-3.5 py-2.5 text-xs bg-[#fef2f2] border border-[#fecaca] text-[#991b1b]">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <label className="block space-y-1">
              <span className="text-xs font-medium">Nama Tampilan</span>
              <input
                type="text"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Rina Kartika"
                required
                className={`w-full min-h-[44px] rounded-xl border px-3.5 text-sm outline-none transition-colors ${
                  isDark
                    ? 'bg-[#0f1421]/85 border-white/15 text-[#f3efe6] placeholder:text-[#8b93a5] focus:border-[#14b8a6]'
                    : 'bg-white/90 border-[#24293d]/20 text-[#1d2230] placeholder:text-[#7c8599] focus:border-[#0f766e]'
                }`}
              />
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-medium">Email</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              required
              className={`w-full min-h-[44px] rounded-xl border px-3.5 text-sm outline-none transition-colors ${
                isDark
                  ? 'bg-[#0f1421]/85 border-white/15 text-[#f3efe6] placeholder:text-[#8b93a5] focus:border-[#14b8a6]'
                  : 'bg-white/90 border-[#24293d]/20 text-[#1d2230] placeholder:text-[#7c8599] focus:border-[#0f766e]'
              }`}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium">Kata Sandi</span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
                required
                className={`w-full min-h-[44px] rounded-xl border pl-3.5 pr-11 text-sm outline-none transition-colors ${
                  isDark
                    ? 'bg-[#0f1421]/85 border-white/15 text-[#f3efe6] placeholder:text-[#8b93a5] focus:border-[#14b8a6]'
                    : 'bg-white/90 border-[#24293d]/20 text-[#1d2230] placeholder:text-[#7c8599] focus:border-[#0f766e]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-9 h-9 rounded-lg cursor-pointer ${
                  isDark ? 'text-[#c2bdb2] hover:bg-white/10' : 'text-[#555e70] hover:bg-[#1d2230]/8'
                }`}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {mode === 'register' && password.length > 0 && (
              <div className="pt-1 flex items-center gap-2">
                <div className="flex-1 grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className="h-1 rounded-full transition-colors"
                      style={{
                        backgroundColor:
                          step <= strength.score
                            ? strength.color
                            : isDark
                              ? 'rgba(255,255,255,0.12)'
                              : 'rgba(36,41,61,0.12)',
                      }}
                    />
                  ))}
                </div>
                <span className="text-[10px] font-medium shrink-0" style={{ color: strength.color }}>
                  {strength.label}
                </span>
              </div>
            )}
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] rounded-xl bg-[#0f766e] text-white text-sm font-medium hover:bg-[#0d625b] active:scale-[0.99] disabled:opacity-55 transition-all cursor-pointer"
          >
            {loading
              ? 'Memproses...'
              : mode === 'login'
                ? 'Masuk ke Akun'
                : 'Buat Akun Sementara'}
          </button>

          <p
            className={`text-[11px] leading-relaxed text-center ${
              isDark ? 'text-[#a5aec0]' : 'text-[#6c7588]'
            }`}
          >
            Mode prototipe tanpa database: kata sandi di-hash di server sementara dan token sesi hanya disimpan di memori tab (otomatis terhapus saat keluar atau server dimuat ulang).
          </p>
        </form>
      </div>
    </div>
  );
};
