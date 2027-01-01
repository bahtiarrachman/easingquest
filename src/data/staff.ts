import {
  ChoiceOption,
  DeliverableType,
  ModelOption,
  StaffBattery,
  StaffMember,
  StaffRouteConfig,
} from '../types/easing';

export const USD_TO_IDR = 16000;

export const DELIVERABLE_META: Record<
  DeliverableType,
  { label: string; staffKey: StaffMember['key']; shortDesc: string; estTokens: number }
> = {
  naskah: {
    label: 'Naskah & Dialog',
    staffKey: 'script',
    shortDesc: 'Struktur cerita, dialog, hook pembuka, dan alur episode.',
    estTokens: 1400,
  },
  karakter: {
    label: 'Desain Karakter & Persona',
    staffKey: 'character',
    shortDesc: 'Lembar karakter konsisten, ciri visual, sifat, dan suara khas.',
    estTokens: 1100,
  },
  storyboard: {
    label: 'Storyboard',
    staffKey: 'storyboard',
    shortDesc: 'Daftar adegan panel-demi-panel, sudut kamera, dan durasi.',
    estTokens: 1200,
  },
  animasi_video: {
    label: 'Arah Animasi & Video',
    staffKey: 'animator',
    shortDesc: 'Shot list, gerakan kamera, prompt visual/video, dan sinkronisasi suara.',
    estTokens: 1300,
  },
  desain_ux: {
    label: 'Rancangan Visual & UX',
    staffKey: 'ux',
    shortDesc: 'Palet warna, tipografi, tata letak, dan alur pengalaman pengguna.',
    estTokens: 1100,
  },
  copywriting: {
    label: 'Copywriting & Kampanye',
    staffKey: 'copy',
    shortDesc: 'Judul memikat, caption media sosial, deskripsi UMKM, dan CTA.',
    estTokens: 900,
  },
  web_app: {
    label: 'Prototipe Situs / Web App',
    staffKey: 'dev',
    shortDesc: 'Halaman web HTML interaktif siap pratinjau dan diunduh.',
    estTokens: 2100,
  },
};

export const STAFF_MEMBERS: StaffMember[] = [
  {
    key: 'supervisor',
    name: 'Arif',
    role: 'Supervisor & Orkestrator',
    roomLabel: 'Meja Komando',
    gender: 'male',
    attire: 'mens_formal',
    accentColor: '#0f766e',
    hairColor: '#4a5f85',
    hairStyle: 'parted',
    outfitColor: '#0f766e',
    skinTone: '#f6d5be',
    hasGlasses: true,
    isLead: true,
    deskPos: [0, 0, -2.4],
    chairRotY: 0,
    camDialogueOffset: [0.35, 1.55, 2.35],
    camWorkOffset: [1.4, 2.2, 3.3],
    greeting:
      'Halo, aku Arif. Mau bikin proyek apa hari ini, dan hasil akhirnya mau dalam bentuk apa—video, audio, gambar, web, atau default Laporan PDF gabungan tim?',
    lowBatteryLine:
      'Baterai koordinasiku menipis. Pakai sisa daya yang ada atau ganti baterai cadangan?',
    doneLine:
      'Semua hasil staf sudah kugabungkan ke satu Laporan PDF siap unduh. Kamu bisa tinjau, minta revisi, atau langsung simpan ke arsip.',
    specialty: [],
  },
  {
    key: 'script',
    name: 'Raka',
    role: 'Penulis Naskah',
    roomLabel: 'Ruang Naskah',
    gender: 'male',
    attire: 'mens_formal',
    accentColor: '#e0764f',
    hairColor: '#8c4b30',
    hairStyle: 'spiky',
    outfitColor: '#e0764f',
    skinTone: '#f1c7aa',
    deskPos: [-5.8, 0, -2.1],
    chairRotY: 0.35,
    camDialogueOffset: [0.45, 1.52, 2.25],
    camWorkOffset: [1.6, 2.1, 3.0],
    greeting:
      'Hai! Aku Raka. Dari ide kasar pun bisa kita olah jadi naskah hangat, alur yang rapi, dan dialog yang tetap konsisten dari episode ke episode.',
    lowBatteryLine:
      'Duh, baterai penulisan naskahku hampir kosong. Tetap lanjut pakai baterai terpasang atau pasang yang baru biar alur ceritanya tetap utuh?',
    doneLine: 'Draf naskahnya sudah selesai! Cek hook pembuka dan ritme dialognya ya.',
    specialty: ['naskah'],
  },
  {
    key: 'character',
    name: 'Nadia',
    role: 'Desainer Karakter',
    roomLabel: 'Studio Karakter',
    gender: 'female',
    attire: 'hijab_syari',
    hijabColor: '#c9b6ec',
    accentColor: '#8e6ccf',
    hairColor: '#7556ad',
    hairStyle: 'bob',
    outfitColor: '#7152ab',
    skinTone: '#fae0ce',
    deskPos: [-5.8, 0, 2.2],
    chairRotY: 0.85,
    camDialogueOffset: [0.75, 1.5, 2.15],
    camWorkOffset: [1.9, 2.0, 2.8],
    greeting:
      'Halo, aku Nadia. Aku jaga supaya wajah, kostum, sifat, dan gaya bicara karaktermu—termasuk AI influencer orisinal—selalu konsisten dan berlabel buatan AI.',
    lowBatteryLine:
      'Baterai sketsaku tinggal sedikit nih. Mau lanjut hemat token pakai yang sekarang atau tukar ke baterai cadangan?',
    doneLine: 'Lembar konsistensi karakter sudah siap! Lengkap dengan panduan visual dan nada suaranya.',
    specialty: ['karakter'],
  },
  {
    key: 'storyboard',
    name: 'Bimo',
    role: 'Storyboard Artist',
    roomLabel: 'Papan Cerita',
    gender: 'male',
    attire: 'mens_formal',
    accentColor: '#2a9d8f',
    hairColor: '#327570',
    hairStyle: 'messy',
    outfitColor: '#2a9d8f',
    skinTone: '#e8b997',
    hasGlasses: true,
    deskPos: [-2.9, 0, 2.4],
    chairRotY: 0.25,
    camDialogueOffset: [0.35, 1.52, 2.2],
    camWorkOffset: [1.4, 2.05, 2.95],
    greeting:
      'Yo, aku Bimo! Aku terjemahkan naskah menjadi panel storyboard lengkap dengan komposisi kamera, transisi, dan timing tiap adegan.',
    lowBatteryLine:
      'Baterai papan ceritaku sudah di zona merah. Pakai sisanya atau ganti baterai baru dulu?',
    doneLine: 'Panel storyboard-nya sudah kutata berurutan dari adegan pembuka sampai penutup!',
    specialty: ['storyboard'],
  },
  {
    key: 'animator',
    name: 'Sari',
    role: 'Pengarah Animasi & Video',
    roomLabel: 'Ruang Animasi',
    gender: 'female',
    attire: 'hijab_syari',
    hijabColor: '#f5dfb3',
    accentColor: '#e9c46a',
    hairColor: '#9c6838',
    hairStyle: 'ponytail',
    outfitColor: '#c99632',
    skinTone: '#f6d5be',
    deskPos: [0, 0, 2.6],
    chairRotY: 0,
    camDialogueOffset: [0.3, 1.5, 2.25],
    camWorkOffset: [1.45, 2.1, 3.05],
    greeting:
      'Hai! Aku Sari. Aku susun arahan animasi, gerakan kamera, pencahayaan, dan prompt video/suara agar siap kamu produksi dengan konsisten.',
    lowBatteryLine:
      'Baterai studio animasiku sudah lemah. Mau lanjut mode hemat atau ganti baterai cadangan?',
    doneLine: 'Shot list dan arahan gerak animasinya sudah beres—siap diproduksi!',
    specialty: ['animasi_video'],
  },
  {
    key: 'designer',
    name: 'Dimas',
    role: 'Desainer Visual',
    roomLabel: 'Studio Desain',
    gender: 'male',
    attire: 'mens_formal',
    accentColor: '#457b9d',
    hairColor: '#41638d',
    hairStyle: 'slick',
    outfitColor: '#457b9d',
    skinTone: '#ecc2a3',
    deskPos: [2.9, 0, 2.4],
    chairRotY: -0.25,
    camDialogueOffset: [-0.35, 1.52, 2.2],
    camWorkOffset: [-1.4, 2.05, 2.95],
    greeting:
      'Halo, aku Dimas. Aku bantu memilih arah warna, tipografi, dan bahasa visual supaya seluruh konten atau situsmu terasa satu kesatuan.',
    lowBatteryLine:
      'Baterai meja desainku hampir habis. Mau lanjut sisa daya atau pasang baterai baru?',
    doneLine: 'Panduan visualnya sudah siap digunakan di seluruh asetmu.',
    specialty: ['desain_ux'],
  },
  {
    key: 'copy',
    name: 'Lala',
    role: 'Copywriter',
    roomLabel: 'Sudut Copy',
    gender: 'female',
    attire: 'hijab_syari',
    hijabColor: '#f2c1c8',
    accentColor: '#d1495b',
    hairColor: '#a34054',
    hairStyle: 'wavy',
    outfitColor: '#c94c5e',
    skinTone: '#fae0ce',
    deskPos: [5.8, 0, 2.2],
    chairRotY: -0.85,
    camDialogueOffset: [-0.75, 1.5, 2.15],
    camWorkOffset: [-1.9, 2.0, 2.8],
    greeting:
      'Hai! Aku Lala. Butuh headline yang nempel, caption promosi UMKM, atau CTA yang sopan tapi menjual? Ceritakan saja gayamu!',
    lowBatteryLine:
      'Baterai copywritingku sudah hampir nol. Lanjut pakai sisa daya atau ganti baterai biar tetap tajam?',
    doneLine: 'Copywriting sudah siap! Ada variasi hook, caption, dan ajakan bertindak.',
    specialty: ['copywriting'],
  },
  {
    key: 'ux',
    name: 'Fajar',
    role: 'Perancang UX',
    roomLabel: 'Lab UX',
    gender: 'male',
    attire: 'mens_formal',
    accentColor: '#6a994e',
    hairColor: '#547846',
    hairStyle: 'short',
    outfitColor: '#56803d',
    skinTone: '#e8b997',
    hasGlasses: true,
    deskPos: [3.2, 0, -2.1],
    chairRotY: -0.2,
    camDialogueOffset: [-0.35, 1.52, 2.25],
    camWorkOffset: [-1.5, 2.1, 3.0],
    greeting:
      'Halo, aku Fajar. Aku rapikan struktur layar, alur pengguna, dan hierarki informasi supaya produkmu mudah dipakai siapa saja tanpa bingung.',
    lowBatteryLine:
      'Baterai riset UX-ku menipis. Mau pakai sisanya atau tukar baterai baru?',
    doneLine: 'Rancangan UX dan tata letaknya sudah siap untuk dilanjutkan ke Putri.',
    specialty: ['desain_ux'],
  },
  {
    key: 'dev',
    name: 'Putri',
    role: 'Developer Web & App',
    roomLabel: 'Ruang Dev',
    gender: 'female',
    attire: 'casual_long_hair',
    accentColor: '#3d5a80',
    hairColor: '#546b9e',
    hairStyle: 'long',
    outfitColor: '#496e9e',
    skinTone: '#f6d5be',
    deskPos: [5.8, 0, -2.1],
    chairRotY: -0.35,
    camDialogueOffset: [-0.45, 1.52, 2.25],
    camWorkOffset: [-1.6, 2.1, 3.0],
    greeting:
      'Hai! Aku Putri di meja dual-monitor. Aku siap menyusun situs web atau web app interaktif yang bisa langsung kamu pratinjau dan unduh sebagai HTML.',
    lowBatteryLine:
      'Baterai kompilasiku sudah menipis nih. Lanjut pakai baterai sekarang atau ganti ke baterai cadangan?',
    doneLine: 'Prototipe web interaktifnya sudah jadi! Kamu bisa pratinjau langsung atau unduh filenya.',
    specialty: ['web_app'],
  },
];

export const STAFF_MAP: Record<StaffMember['key'], StaffMember> = STAFF_MEMBERS.reduce(
  (acc, s) => {
    acc[s.key] = s;
    return acc;
  },
  {} as Record<StaffMember['key'], StaffMember>,
);

export const MODEL_CATALOG: ModelOption[] = [
  // TEXT
  {
    id: 'gemini-helium',
    label: 'Gemini Helium (Standar Cepat)',
    provider: 'gemini',
    modality: 'text',
    tier: 'Seimbang',
    speed: 'Sangat Cepat',
    estUsdPer1k: 0.0005,
    note: 'Direkomendasikan untuk orkestrasi, naskah, dan web app hemat biaya.',
    serverBacked: true,
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite (Ultra Hemat)',
    provider: 'gemini',
    modality: 'text',
    tier: 'Hemat',
    speed: 'Sangat Cepat',
    estUsdPer1k: 0.0002,
    note: 'Paling ringan untuk revisi cepat, caption, dan mode hemat token.',
    serverBacked: true,
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon (Kualitas Tinggi)',
    provider: 'gemini',
    modality: 'text',
    tier: 'Kualitas Tinggi',
    speed: 'Menengah',
    estUsdPer1k: 0.003,
    note: 'Cocok untuk alur cerita kompleks dan aplikasi web kaya fitur (perlu kuota berbayar).',
    serverBacked: true,
  },
  {
    id: 'byok-custom-text',
    label: 'BYOK OpenAI / Anthropic / Kustom',
    provider: 'openai',
    modality: 'text',
    tier: 'Seimbang',
    speed: 'Cepat',
    estUsdPer1k: 0.002,
    note: 'Gunakan rute kunci API sendiri dari panel BYOK & Baterai.',
    serverBacked: false,
  },
  // IMAGE
  {
    id: 'gemini-3.1-flash-lite-image',
    label: 'Nano Banana Lite (Gambar Cepat)',
    provider: 'gemini',
    modality: 'image',
    tier: 'Hemat',
    speed: 'Sangat Cepat',
    estUsdPer1k: 0.008,
    note: 'Arah prompt gambar efisien untuk storyboard & aset konten.',
    serverBacked: true,
  },
  {
    id: 'gemini-nano-banana-3',
    label: 'Nano Banana 3 (HD / 4K)',
    provider: 'gemini',
    modality: 'image',
    tier: 'Kualitas Tinggi',
    speed: 'Menengah',
    estUsdPer1k: 0.02,
    note: 'Detail tajam untuk lembar karakter & key visual episode.',
    serverBacked: true,
  },
  // VIDEO
  {
    id: 'gemini-omni-1.2-flash',
    label: 'Gemini Omni 1.2 Flash (Video)',
    provider: 'gemini',
    modality: 'video',
    tier: 'Seimbang',
    speed: 'Menengah',
    estUsdPer1k: 0.05,
    note: 'Target arahan shot list & prompt video berseri.',
    serverBacked: true,
  },
  // VOICE
  {
    id: 'gemini-3.8-flash-lite-tts',
    label: 'Gemini 3.8 Flash Lite TTS',
    provider: 'gemini',
    modality: 'voice',
    tier: 'Hemat',
    speed: 'Sangat Cepat',
    estUsdPer1k: 0.001,
    note: 'Pengisi suara cepat untuk narasi & pratinjau dialog.',
    serverBacked: true,
  },
  {
    id: 'gemini-3.8-flash-tts',
    label: 'Gemini 3.8 Flash TTS (Ekspresif)',
    provider: 'gemini',
    modality: 'voice',
    tier: 'Kualitas Tinggi',
    speed: 'Cepat',
    estUsdPer1k: 0.003,
    note: 'Gaya suara karakter dengan jeda napas dan emosi.',
    serverBacked: true,
  },
  {
    id: 'browser-tts',
    label: 'Suara Browser (Gratis / Lokal)',
    provider: 'custom',
    modality: 'voice',
    tier: 'Hemat',
    speed: 'Sangat Cepat',
    estUsdPer1k: 0,
    note: 'Gunakan SpeechSynthesis bawaan perangkat tanpa biaya token.',
    serverBacked: false,
  },
];

export const INITIAL_CHOICES: ChoiceOption[] = [
  {
    id: 'video_berseri',
    label: 'Video Berseri & Animasi',
    subtitle: 'Naskah, karakter konsisten, storyboard, dan arahan adegan per episode.',
    category: 'video_berseri',
    recommendedStaff: 'script',
    defaultDeliverables: ['naskah', 'karakter', 'storyboard', 'animasi_video'],
  },
  {
    id: 'ai_influencer',
    label: 'AI Influencer Orisinal',
    subtitle: 'Persona fiktif berlabel buatan AI tanpa meniru orang nyata.',
    category: 'ai_influencer',
    recommendedStaff: 'character',
    defaultDeliverables: ['karakter', 'naskah', 'copywriting', 'animasi_video'],
  },
  {
    id: 'web_app',
    label: 'Situs Web / Web App',
    subtitle: 'Rancangan UX, copy halaman, dan prototipe HTML interaktif.',
    category: 'web_app',
    recommendedStaff: 'dev',
    defaultDeliverables: ['desain_ux', 'copywriting', 'web_app'],
  },
  {
    id: 'copy_umkm',
    label: 'Promosi & Copywriting UMKM',
    subtitle: 'Headline, caption siap tayang, dan skrip video pendek untuk produkmu.',
    category: 'copy_umkm',
    recommendedStaff: 'copy',
    defaultDeliverables: ['copywriting', 'naskah', 'storyboard'],
  },
  {
    id: 'naskah_storyboard',
    label: 'Naskah & Storyboard',
    subtitle: 'Mulai cepat dari ide cerita ke dialog dan panel visual.',
    category: 'naskah_storyboard',
    recommendedStaff: 'storyboard',
    defaultDeliverables: ['naskah', 'storyboard'],
  },
  {
    id: 'bebas',
    label: 'Ceritakan Kebutuhan Bebas',
    subtitle: 'Tulis bebas idemu—Arif akan menyusun tim dan rencananya.',
    category: 'bebas',
    recommendedStaff: 'supervisor',
    defaultDeliverables: ['naskah', 'copywriting'],
  },
];

export function createDefaultBatteries(): StaffBattery[] {
  const now = new Date().toISOString();
  const list: StaffBattery[] = [];
  for (const s of STAFF_MEMBERS) {
    list.push({
      id: `bat-${s.key}-1`,
      staffKey: s.key,
      label: `Baterai Utama ${s.name} #1`,
      creditLimitTokens: 25000,
      creditUsedTokens: 0,
      state: 'installed',
      providerId: 'builtin-gemini',
      createdAt: now,
    });
    list.push({
      id: `bat-${s.key}-2`,
      staffKey: s.key,
      label: `Baterai Cadangan ${s.name} #2`,
      creditLimitTokens: 25000,
      creditUsedTokens: 0,
      state: 'spare',
      providerId: 'builtin-gemini',
      createdAt: now,
    });
  }
  return list;
}

export function createDefaultRoutes(): StaffRouteConfig[] {
  return STAFF_MEMBERS.map((s) => ({
    staffKey: s.key,
    nyawaProviderId: 'builtin-gemini',
    nyawaModel: 'gemini-helium',
    activeBatteryId: `bat-${s.key}-1`,
  }));
}

export function estimateCostUsd(modelId: string, tokens: number): number {
  const model = MODEL_CATALOG.find((m) => m.id === modelId);
  const rate = model ? model.estUsdPer1k : 0.0005;
  return (tokens / 1000) * rate;
}

export function formatIdr(usd: number): string {
  const idr = usd * USD_TO_IDR;
  if (idr < 100) return `Rp ${Math.max(1, Math.round(idr))}`;
  return `Rp ${Math.round(idr).toLocaleString('id-ID')}`;
}

export function formatUsd(usd: number): string {
  if (usd < 0.001 && usd > 0) return '<$0.001';
  return `$${usd.toFixed(4)}`;
}
