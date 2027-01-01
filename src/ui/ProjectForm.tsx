import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Cpu,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Loader2,
  Mic,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  DELIVERABLE_META,
  estimateCostUsd,
  formatIdr,
  formatUsd,
  MODEL_CATALOG,
} from '../data/staff';
import { extractBriefFromChat } from '../game/api';
import {
  ChatLogEntry,
  DeliverableType,
  FinalOutputMode,
  ModalityKey,
  ProjectBrief,
  SeriesBible,
} from '../types/easing';

const FINAL_OUTPUT_OPTIONS: Array<{
  key: FinalOutputMode;
  label: string;
  desc: string;
  defaultTarget: string;
  icon: React.ReactNode;
}> = [
  {
    key: 'laporan_pdf',
    label: 'Laporan PDF Tim',
    desc: 'Default · semua staf jadi 1 PDF',
    defaultTarget: 'Laporan PDF Terpadu (Gabungan Semua Staf)',
    icon: <FileText className="w-4 h-4" />,
  },
  {
    key: 'gambar',
    label: 'Gambar / Visual',
    desc: 'Aset visual + PDF ringkas',
    defaultTarget: 'Gambar & Key Visual (+ Laporan PDF)',
    icon: <ImageIcon className="w-4 h-4" />,
  },
  {
    key: 'video',
    label: 'Video / Animasi',
    desc: 'Konsep & shot list + PDF',
    defaultTarget: 'Video Vertikal 9:16 (+ Laporan PDF)',
    icon: <Film className="w-4 h-4" />,
  },
  {
    key: 'audio',
    label: 'Audio / Suara',
    desc: 'Naskah & arahan suara + PDF',
    defaultTarget: 'Audio & Voice Over (+ Laporan PDF)',
    icon: <Mic className="w-4 h-4" />,
  },
  {
    key: 'web_app',
    label: 'Situs Web / App',
    desc: 'HTML interaktif + PDF',
    defaultTarget: 'Situs Web Responsif (+ Laporan PDF)',
    icon: <Globe className="w-4 h-4" />,
  },
];

interface ProjectFormProps {
  initialCategory: ProjectBrief['category'];
  initialDeliverables?: DeliverableType[];
  seedBible?: Partial<SeriesBible> & { episodeNumber?: number };
  chatHistory?: ChatLogEntry[];
  staffProviderId?: string;
  isDark: boolean;
  onCancel: () => void;
  onSubmit: (brief: ProjectBrief) => void;
}

const ALL_DELIVERABLES: DeliverableType[] = [
  'naskah',
  'karakter',
  'storyboard',
  'animasi_video',
  'desain_ux',
  'copywriting',
  'web_app',
];

const CATEGORY_PRESETS: Record<
  ProjectBrief['category'],
  {
    label: string;
    placeholder: string;
    format: string;
    deliverables: DeliverableType[];
    defaultTitle: string;
    defaultDescription: string;
    defaultAudience: string;
  }
> = {
  video_berseri: {
    label: 'Video Berseri & Animasi',
    placeholder:
      'Contoh: Seri animasi pendek 60 detik tentang barisan kedai kopi sudut kota yang menenangkan pengunjungnya setiap malam hujan.',
    format: 'Video Vertikal 9:16 (60 detik)',
    deliverables: ['naskah', 'karakter', 'storyboard', 'animasi_video'],
    defaultTitle: 'Kedai Kopi Hujan Malam',
    defaultDescription:
      'Buat konsep seri pendek 60 detik tentang kedai kopi kecil sudut kota yang hangat dan menenangkan bagi pengunjungnya setiap malam hujan, lengkap dengan alur cerita dan storyboard.',
    defaultAudience: 'Pelajar, pekerja muda, dan penikmat cerita hangat (18–30 tahun)',
  },
  ai_influencer: {
    label: 'AI Influencer Orisinal',
    placeholder:
      'Contoh: Buat persona kreator fiktif bernama Sora yang suka berbagi tips belajar hemat & fotografi ponsel untuk mahasiswa.',
    format: 'Konten Seri Reels / TikTok',
    deliverables: ['karakter', 'naskah', 'copywriting', 'animasi_video'],
    defaultTitle: 'Sora · Tips Belajar & Foto HP',
    defaultDescription:
      'Rancang persona AI influencer fiktif orisinal bernama Sora yang ramah dan berbagi tips belajar hemat serta trik fotografi ponsel untuk mahasiswa. Sertakan label transparansi buatan AI.',
    defaultAudience: 'Mahasiswa dan kreator pemula Indonesia (18–25 tahun)',
  },
  web_app: {
    label: 'Situs Web / Web App',
    placeholder:
      'Contoh: Web app kalkulator HPP dan pencatat pesanan sederhana untuk usaha kue rumahan agar mudah menghitung untung.',
    format: 'Situs Web Responsif (HTML)',
    deliverables: ['desain_ux', 'copywriting', 'web_app'],
    defaultTitle: 'Kalkulator HPP Kue Rumahan',
    defaultDescription:
      'Buat web app sederhana yang membantu pemilik usaha kue rumahan menghitung modal bahan, harga jual, dan estimasi untung per pesanan dengan tampilan bersih dan mudah dipakai.',
    defaultAudience: 'Pelaku UMKM kuliner rumahan dan penjual kue online',
  },
  copy_umkm: {
    label: 'Promosi & Copywriting UMKM',
    placeholder:
      'Contoh: Kampanye peluncuran sambal bawang buatan rumah kemasan botol kaca untuk menarik pembeli kantoran.',
    format: 'Caption Sosial & Skrip Pendek',
    deliverables: ['copywriting', 'naskah', 'storyboard'],
    defaultTitle: 'Promo Sambal Bawang Rumahan',
    defaultDescription:
      'Susun materi promosi dan copywriting peluncuran sambal bawang buatan rumah dalam botol kaca agar menarik pembeli kantoran untuk pesan ulang tiap minggu.',
    defaultAudience: 'Pekerja kantoran dan keluarga muda penyuka makanan praktis',
  },
  naskah_storyboard: {
    label: 'Naskah & Storyboard',
    placeholder:
      'Contoh: Naskah video edukasi ramah pemula tentang cara menabung dana darurat dengan gaji pertama.',
    format: 'Naskah & 6 Panel Storyboard',
    deliverables: ['naskah', 'storyboard'],
    defaultTitle: 'Cara Menabung Dana Darurat',
    defaultDescription:
      'Buat naskah edukasi ringan dan storyboard 6 panel tentang langkah mudah menyisihkan dana darurat dari gaji pertama tanpa terasa berat.',
    defaultAudience: 'Lulusan baru dan pekerja muda usia 20–27 tahun',
  },
  desain_karakter: {
    label: 'Desain Karakter',
    placeholder:
      'Contoh: Maskot rubah kecil memakai celemek barista untuk kedai teh artisan dan merchandise stiker.',
    format: 'Lembar Konsistensi Karakter',
    deliverables: ['karakter', 'desain_ux'],
    defaultTitle: 'Maskot Rubah Barista Teh',
    defaultDescription:
      'Rancang maskot rubah kecil ceria memakai celemek barista untuk identitas kedai teh artisan, lengkap dengan palet warna, ekspresi, dan gaya stiker.',
    defaultAudience: 'Pelanggan kedai teh artisan dan pembeli merchandise',
  },
  bebas: {
    label: 'Kebutuhan Bebas',
    placeholder:
      'Ceritakan bebas apa pun yang ingin kamu wujudkan hari ini. Tim akan menyusun rencana kerjanya untukmu.',
    format: 'Laporan PDF Terpadu (Gabungan Semua Staf)',
    deliverables: ['naskah', 'copywriting'],
    defaultTitle: 'Ide Kampanye & Konten Baru',
    defaultDescription:
      'Bantu menyusun rencana konten dan ringkasan eksekusi lengkap untuk memperkenalkan produk/kegiatan baru ke audiens yang tepat dalam satu Laporan PDF siap pakai.',
    defaultAudience: 'Pelajar, kreator, dan audiens umum Indonesia',
  },
};

export const ProjectForm: React.FC<ProjectFormProps> = ({
  initialCategory,
  initialDeliverables,
  seedBible,
  chatHistory = [],
  staffProviderId,
  isDark,
  onCancel,
  onSubmit,
}) => {
  const preset = CATEGORY_PRESETS[initialCategory] || CATEGORY_PRESETS.bebas;
  const hasUserChat = useMemo(
    () => chatHistory.some((entry) => entry.sender === 'user' && entry.text.trim().length > 0),
    [chatHistory],
  );
  const [title, setTitle] = useState(
    seedBible?.seriesTitle
      ? `${seedBible.seriesTitle} — Ep ${seedBible.episodeNumber || 2}`
      : preset.defaultTitle,
  );
  const [description, setDescription] = useState(
    seedBible?.seriesTitle ? '' : preset.defaultDescription,
  );
  const [audience, setAudience] = useState(preset.defaultAudience);
  const [episodeNumber, setEpisodeNumber] = useState(seedBible?.episodeNumber || 1);
  // Default final output is always Arif's unified PDF report unless client explicitly picks media/web
  const [finalOutputMode, setFinalOutputMode] = useState<FinalOutputMode>('laporan_pdf');
  const [targetFormat, setTargetFormat] = useState('Laporan PDF Terpadu (Gabungan Semua Staf)');
  const [tokenSaver, setTokenSaver] = useState(true);
  const [selectedDeliverables, setSelectedDeliverables] = useState<DeliverableType[]>(
    initialDeliverables && initialDeliverables.length > 0 ? initialDeliverables : preset.deliverables,
  );
  const [autoFillStatus, setAutoFillStatus] = useState<'idle' | 'loading' | 'chat' | 'example'>(
    hasUserChat && !seedBible?.seriesTitle ? 'loading' : 'example',
  );
  const [autoFillNote, setAutoFillNote] = useState<string | null>(null);
  const [showBible, setShowBible] = useState(
    initialCategory === 'video_berseri' || initialCategory === 'ai_influencer' || Boolean(seedBible?.seriesTitle),
  );
  const [showModels, setShowModels] = useState(false);

  const [bible, setBible] = useState<SeriesBible>({
    seriesTitle: seedBible?.seriesTitle || '',
    characterNotes: seedBible?.characterNotes || '',
    voiceTone: seedBible?.voiceTone || 'Hangat, natural, mudah dipahami',
    visualStyle: seedBible?.visualStyle || 'Anime watercolor sinematik, cahaya sore lembut',
    storyArc: seedBible?.storyArc || '',
    aiInfluencerMode:
      seedBible?.aiInfluencerMode ?? initialCategory === 'ai_influencer',
    aiDisclosureLabel:
      seedBible?.aiDisclosureLabel || 'Dibuat dengan AI · Karakter fiktif orisinal',
    originalPersonaConfirmed: seedBible?.originalPersonaConfirmed ?? true,
  });

  const [modelPrefs, setModelPrefs] = useState<Record<ModalityKey, string>>({
    text: 'gemini-helium',
    image: 'gemini-3.1-flash-lite-image',
    video: 'gemini-omni-1.2-flash',
    voice: 'gemini-3.8-flash-lite-tts',
  });

  const [validationError, setValidationError] = useState<string | null>(null);

  const applyDefaultExample = () => {
    setTitle(preset.defaultTitle);
    setDescription(preset.defaultDescription);
    setAudience(preset.defaultAudience);
    setEpisodeNumber(seedBible?.episodeNumber || 1);
    setSelectedDeliverables(preset.deliverables);
    setFinalOutputMode('laporan_pdf');
    setTargetFormat('Laporan PDF Terpadu (Gabungan Semua Staf)');
    setAutoFillStatus('example');
    setAutoFillNote('Contoh default siap pakai — silakan ubah sesuai kebutuhanmu.');
  };

  const fillFromChat = React.useCallback(async () => {
    if (!hasUserChat) {
      applyDefaultExample();
      return;
    }
    setAutoFillStatus('loading');
    setAutoFillNote(null);
    try {
      const res = await extractBriefFromChat({
        history: chatHistory.slice(-24).map((entry) => ({
          sender: entry.sender,
          text: entry.text,
        })),
        providerId: staffProviderId,
      });
      if (res.hasDraft && res.draft) {
        const d = res.draft;
        if (d.title) setTitle(d.title);
        if (d.episodeNumber) setEpisodeNumber(d.episodeNumber);
        if (d.description) setDescription(d.description);
        if (d.audience) setAudience(d.audience);
        if (d.finalOutputMode) {
          setFinalOutputMode(d.finalOutputMode);
          const matchedOpt = FINAL_OUTPUT_OPTIONS.find((o) => o.key === d.finalOutputMode);
          setTargetFormat(d.targetFormat || matchedOpt?.defaultTarget || 'Laporan PDF Terpadu (Gabungan Semua Staf)');
        } else if (d.targetFormat) {
          setTargetFormat(d.targetFormat);
        }
        if (d.selectedDeliverables && d.selectedDeliverables.length > 0) {
          setSelectedDeliverables(d.selectedDeliverables);
        }
        if (d.characterNotes || d.voiceTone || d.visualStyle || d.storyArc || d.aiInfluencerMode) {
          setBible((prev) => ({
            ...prev,
            seriesTitle: d.title || prev.seriesTitle,
            characterNotes: d.characterNotes || prev.characterNotes,
            voiceTone: d.voiceTone || prev.voiceTone,
            visualStyle: d.visualStyle || prev.visualStyle,
            storyArc: d.storyArc || prev.storyArc,
            aiInfluencerMode: d.aiInfluencerMode ?? prev.aiInfluencerMode,
          }));
          setShowBible(true);
        }
        setAutoFillStatus('chat');
        setAutoFillNote('Diisi otomatis oleh Arif dari obrolan sebelumnya — tinggal cek atau sesuaikan.');
      } else {
        setAutoFillStatus('example');
      }
    } catch {
      // Safe fallback: use the user's own latest chat lines so nothing they typed is lost
      const userLines = chatHistory
        .filter((e) => e.sender === 'user')
        .map((e) => e.text.trim())
        .filter(Boolean);
      if (userLines.length > 0) {
        setDescription(userLines.join(' '));
        setAutoFillStatus('chat');
        setAutoFillNote('Isi deskripsi diambil langsung dari pesanmu agar tidak perlu ketik ulang.');
      } else {
        setAutoFillStatus('example');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatHistory, hasUserChat, staffProviderId]);

  React.useEffect(() => {
    if (hasUserChat && !seedBible?.seriesTitle) {
      void fillFromChat();
    }
    // Run once when form opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleDeliverable = (key: DeliverableType) => {
    setSelectedDeliverables((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((k) => k !== key) : prev) : [...prev, key],
    );
  };

  const estSummary = useMemo(() => {
    const planTokens = tokenSaver ? 320 : 520;
    const taskTokens = selectedDeliverables.reduce((sum, d) => {
      const base = DELIVERABLE_META[d].estTokens;
      return sum + Math.round(base * (tokenSaver ? 0.62 : 1));
    }, 0);
    const totalTokens = planTokens + taskTokens;
    const costUsd = estimateCostUsd(modelPrefs.text, totalTokens);
    return { totalTokens, costUsd };
  }, [selectedDeliverables, tokenSaver, modelPrefs.text]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setValidationError('Ceritakan singkat apa yang ingin kamu buat terlebih dahulu.');
      return;
    }
    if (bible.aiInfluencerMode && !bible.originalPersonaConfirmed) {
      setValidationError(
        'Centang konfirmasi bahwa karakter AI influencer bersifat fiktif orisinal dan tidak meniru orang nyata tanpa izin.',
      );
      return;
    }
    setValidationError(null);
    const brief: ProjectBrief = {
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim() || preset.label,
      category: initialCategory,
      description: description.trim(),
      audience: audience.trim() || 'Umum',
      episodeNumber: Math.max(1, Number(episodeNumber) || 1),
      targetFormat: targetFormat.trim() || 'Laporan PDF Terpadu (Gabungan Semua Staf)',
      finalOutputMode,
      tokenSaver,
      selectedDeliverables,
      modelPrefs,
      bible: {
        ...bible,
        seriesTitle: bible.seriesTitle.trim() || title.trim() || preset.label,
      },
      createdAt: new Date().toISOString(),
    };
    onSubmit(brief);
  };

  const inputCls = `w-full rounded-lg border px-3 py-2 text-sm outline-none transition-colors ${
    isDark
      ? 'bg-[#0f1421] border-white/15 text-[#f3efe6] placeholder:text-[#8b93a5] focus:border-[#14b8a6]'
      : 'bg-white border-[#1d2230]/18 text-[#1d2230] placeholder:text-[#7c8599] focus:border-[#0f766e]'
  }`;

  const labelCls = `block text-xs font-medium mb-1 ${
    isDark ? 'text-[#d4cfc4]' : 'text-[#434c60]'
  }`;

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 bg-black/45">
      <div
        className={`w-full sm:max-w-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden pb-safe ${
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
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-semibold truncate">
              Brief Proyek · {preset.label}
            </h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-[#c2bdb2]' : 'text-[#5b6477]'}`}>
              Ceritakan dengan bahasa sehari-hari—Arif akan membagi tugas ke staf yang tepat.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl shrink-0 cursor-pointer ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-[#1d2230]/8'
            }`}
            aria-label="Tutup form brief"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto eq-scroll px-5 py-4 space-y-4">
          {/* Arif auto-fill / default example helper bar */}
          <div
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              autoFillStatus === 'chat'
                ? isDark
                  ? 'border-[#14b8a6]/35 bg-[#0f766e]/16 text-[#d5f0ea]'
                  : 'border-[#0f766e]/28 bg-[#ecfdf5] text-[#115e59]'
                : isDark
                  ? 'border-white/12 bg-white/5 text-[#d8d3c8]'
                  : 'border-[#1d2230]/12 bg-[#f6f1e6] text-[#3e4659]'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              {autoFillStatus === 'loading' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#0f766e] shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#0f766e] shrink-0" />
              )}
              <span className="leading-snug">
                {autoFillStatus === 'loading'
                  ? 'Arif sedang merangkum obrolanmu ke dalam form...'
                  : autoFillStatus === 'chat'
                    ? autoFillNote ||
                      'Diisi otomatis oleh Arif dari obrolan sebelumnya — tinggal cek atau sesuaikan.'
                    : autoFillNote ||
                      'Belum ada obrolan? Form ini sudah diisi contoh default agar tinggal ubah atau langsung jalan.'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {hasUserChat && (
                <button
                  type="button"
                  onClick={() => void fillFromChat()}
                  disabled={autoFillStatus === 'loading'}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                    isDark ? 'bg-white/10 hover:bg-white/16' : 'bg-white border border-[#0f766e]/25 text-[#0f766e] hover:bg-[#ecfdf5]'
                  }`}
                >
                  Isi dari Chat
                </button>
              )}
              <button
                type="button"
                onClick={applyDefaultExample}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  isDark ? 'bg-white/10 hover:bg-white/16' : 'bg-[#1d2230]/8 hover:bg-[#1d2230]/14'
                }`}
              >
                Isi Contoh
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Judul Proyek / Seri</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Kopi Hujan Episode 1"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Nomor Episode</label>
              <input
                type="number"
                min={1}
                value={episodeNumber}
                onChange={(e) => setEpisodeNumber(Number(e.target.value))}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Apa yang ingin kamu buat?</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={preset.placeholder}
              className={`${inputCls} resize-none`}
            />
          </div>

          {/* Arif always asks the client what final output format they want */}
          <div
            className={`rounded-xl border p-3.5 space-y-2.5 ${
              isDark ? 'border-[#14b8a6]/35 bg-[#0f766e]/12' : 'border-[#0f766e]/30 bg-[#ecfdf5]/75'
            }`}
          >
            <div>
              <div className="text-xs font-semibold text-[#0f766e] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Pertanyaan Arif: Hasil akhirnya mau dalam bentuk apa?
              </div>
              <p className={`text-[11px] mt-0.5 ${isDark ? 'text-[#d4cfc4]' : 'text-[#475569]'}`}>
                Kalau kamu tidak memilih video, audio, atau gambar khusus, Arif otomatis menyatukan
                hasil semua staf menjadi <strong>satu file Laporan PDF siap unduh</strong>.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {FINAL_OUTPUT_OPTIONS.map((opt) => {
                const active = finalOutputMode === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setFinalOutputMode(opt.key);
                      setTargetFormat(opt.defaultTarget);
                    }}
                    className={`min-h-[44px] flex flex-col items-start justify-center gap-0.5 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0f766e] text-white border-[#0f766e]'
                        : isDark
                          ? 'bg-white/5 text-[#e4dfd4] border-white/15 hover:bg-white/10'
                          : 'bg-white text-[#1d2230] border-[#1d2230]/15 hover:bg-[#f8f5ef]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium">
                      {opt.icon}
                      <span className="leading-tight">{opt.label}</span>
                    </div>
                    <div
                      className={`text-[10px] leading-tight ${
                        active ? 'text-white/85' : isDark ? 'text-[#b5bece]' : 'text-[#64748b]'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Audiens Target</label>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Catatan Format / Ukuran</label>
              <input
                type="text"
                value={targetFormat}
                onChange={(e) => setTargetFormat(e.target.value)}
                className={inputCls}
              />
              <p className={`text-[11px] mt-1 ${isDark ? 'text-[#c2bdb2]' : 'text-[#5b6477]'}`}>
                Bisa disesuaikan (misal: A4 siap cetak, Reels 9:16, atau 60 detik).
              </p>
            </div>
          </div>

          {/* Deliverables selection */}
          <div>
            <label className={labelCls}>Hasil yang disiapkan tim</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_DELIVERABLES.map((key) => {
                const active = selectedDeliverables.includes(key);
                const meta = DELIVERABLE_META[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleDeliverable(key)}
                    className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0f766e] text-white border-[#0f766e]'
                        : isDark
                          ? 'bg-white/5 text-[#e4dfd4] border-white/12 hover:bg-white/10'
                          : 'bg-white/70 text-[#262d3d] border-[#1d2230]/14 hover:bg-white'
                    }`}
                  >
                    <div className="font-medium truncate">{meta.label}</div>
                    <div
                      className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                        active ? 'text-white/85' : isDark ? 'text-[#a5aec0]' : 'text-[#646f85]'
                      }`}
                    >
                      ~{Math.round(meta.estTokens * (tokenSaver ? 0.62 : 1))} tok
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Series Consistency & AI Influencer Safety */}
          <div
            className={`rounded-xl border p-3.5 space-y-3 ${
              isDark ? 'border-white/12 bg-white/4' : 'border-[#1d2230]/12 bg-white/60'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowBible((v) => !v)}
                className="text-sm font-medium flex items-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#0f766e]" />
                Panduan Konsistensi Seri & Label AI
              </button>
              <button
                type="button"
                onClick={() => setShowBible((v) => !v)}
                className="text-xs underline underline-offset-2 opacity-80 cursor-pointer"
              >
                {showBible ? 'Sembunyikan' : 'Atur'}
              </button>
            </div>

            {showBible && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Ciri Karakter Utama</label>
                    <input
                      type="text"
                      value={bible.characterNotes}
                      onChange={(e) => setBible({ ...bible, characterNotes: e.target.value })}
                      placeholder="Usia, rambut, kostum khas, sifat"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Nada Suara & Bahasa</label>
                    <input
                      type="text"
                      value={bible.voiceTone}
                      onChange={(e) => setBible({ ...bible, voiceTone: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Gaya Visual Konsisten</label>
                    <input
                      type="text"
                      value={bible.visualStyle}
                      onChange={(e) => setBible({ ...bible, visualStyle: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Alur / Kontinuitas Cerita</label>
                    <input
                      type="text"
                      value={bible.storyArc}
                      onChange={(e) => setBible({ ...bible, storyArc: e.target.value })}
                      placeholder="Misal: lanjut dari pertemuan episode 1"
                      className={inputCls}
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bible.aiInfluencerMode}
                    onChange={(e) => setBible({ ...bible, aiInfluencerMode: e.target.checked })}
                    className="mt-0.5 accent-[#0f766e]"
                  />
                  <span>
                    <strong className="font-semibold">Mode AI Influencer / Konten Berlabel AI.</strong>{' '}
                    Otomatis menyertakan label buatan AI pada hasil.
                  </span>
                </label>

                {bible.aiInfluencerMode && (
                  <div className="space-y-2 pl-6">
                    <input
                      type="text"
                      value={bible.aiDisclosureLabel}
                      onChange={(e) => setBible({ ...bible, aiDisclosureLabel: e.target.value })}
                      className={inputCls}
                      placeholder="Label transparansi AI"
                    />
                    <label className="flex items-start gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bible.originalPersonaConfirmed}
                        onChange={(e) =>
                          setBible({ ...bible, originalPersonaConfirmed: e.target.checked })
                        }
                        className="mt-0.5 accent-[#0f766e]"
                      />
                      <span>
                        Saya memastikan karakter ini fiktif orisinal dan tidak meniru wajah atau
                        suara orang nyata tanpa izin.
                      </span>
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Per-modality model selector */}
          <div
            className={`rounded-xl border p-3.5 space-y-3 ${
              isDark ? 'border-white/12 bg-white/4' : 'border-[#1d2230]/12 bg-white/60'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowModels((v) => !v)}
                className="text-sm font-medium flex items-center gap-2 cursor-pointer"
              >
                <Cpu className="w-4 h-4 text-[#0f766e]" />
                Pilih Mesin AI (Teks, Gambar, Video, Suara)
              </button>
              <button
                type="button"
                onClick={() => setShowModels((v) => !v)}
                className="text-xs underline underline-offset-2 opacity-80 cursor-pointer"
              >
                {showModels ? 'Sembunyikan' : 'Atur Model'}
              </button>
            </div>

            {showModels && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {(['text', 'image', 'video', 'voice'] as ModalityKey[]).map((mod) => {
                  const labels: Record<ModalityKey, string> = {
                    text: 'Model Teks & Orkestrasi',
                    image: 'Arah Model Gambar',
                    video: 'Arah Model Video',
                    voice: 'Arah Model Suara',
                  };
                  const opts = MODEL_CATALOG.filter((m) => m.modality === mod);
                  return (
                    <div key={mod}>
                      <label className={labelCls}>{labels[mod]}</label>
                      <select
                        value={modelPrefs[mod]}
                        onChange={(e) => setModelPrefs({ ...modelPrefs, [mod]: e.target.value })}
                        className={inputCls}
                      >
                        {opts.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label} — {o.tier}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Token saver & clear cost estimate */}
          <div
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl px-4 py-3 border ${
              isDark ? 'border-white/12 bg-white/5' : 'border-[#1d2230]/12 bg-[#f3efe6]'
            }`}
          >
            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={tokenSaver}
                onChange={(e) => setTokenSaver(e.target.checked)}
                className="accent-[#0f766e]"
              />
              <Zap className="w-4 h-4 text-[#0f766e] shrink-0" />
              <span>
                Mode Hemat Token{' '}
                <span className="opacity-70 text-xs">(ringkas, lebih cepat & irit biaya)</span>
              </span>
            </label>
            <div className="text-xs font-mono tabular-nums sm:text-right">
              <div>Perkiraan: ~{estSummary.totalTokens.toLocaleString('id-ID')} token</div>
              <div className="opacity-75">
                {formatUsd(estSummary.costUsd)} · {formatIdr(estSummary.costUsd)}
              </div>
            </div>
          </div>

          {validationError && (
            <p className="text-xs font-medium text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-lg px-3 py-2">
              {validationError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                isDark ? 'hover:bg-white/10' : 'hover:bg-[#1d2230]/8'
              }`}
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium bg-[#0f766e] text-white hover:bg-[#0d625b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Susun Rencana Tim
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
