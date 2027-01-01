import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

// Ephemeral AES-256-GCM key derived from env or random per-process fallback
const VAULT_SECRET = process.env.BYOK_VAULT_SECRET
  ? crypto.createHash('sha256').update(process.env.BYOK_VAULT_SECRET).digest()
  : crypto.randomBytes(32);

interface StoredProvider {
  id: string;
  ownerId: string;
  provider: 'gemini' | 'openai' | 'anthropic' | 'custom';
  label: string;
  encryptedKey: string;
  iv: string;
  authTag: string;
  maskedKey: string;
  baseUrl?: string;
  defaultModel: string;
  updatedAt: string;
}

interface StoredUser {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredSession {
  token: string;
  userId: string;
  expiresAt: number;
}

const providerVault = new Map<string, StoredProvider>();
const authUsers = new Map<string, StoredUser>(); // keyed by normalized lowercase email
const authSessions = new Map<string, StoredSession>(); // keyed by opaque bearer token
const authAttempts = new Map<string, { count: number; lockedUntil: number }>();
// Strictly isolated per-account archive storage in server memory (zero database)
const accountArchives = new Map<string, Array<Record<string, unknown>>>();

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_AUTH_ATTEMPTS = 5;
const AUTH_LOCK_MS = 30 * 1000;
const MAX_ARCHIVES_PER_USER = 40;

const VALID_FINAL_OUTPUT_MODES = new Set([
  'laporan_pdf',
  'gambar',
  'video',
  'audio',
  'web_app',
]);

function sanitizeArchiveRecord(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const brief = obj.brief && typeof obj.brief === 'object' ? (obj.brief as Record<string, unknown>) : null;
  if (!brief) return null;
  const briefId = sanitizeBriefText(brief.id, 80);
  if (!briefId) return null;

  const rawOutputMode = sanitizeBriefText(brief.finalOutputMode, 30);
  const finalOutputMode = VALID_FINAL_OUTPUT_MODES.has(rawOutputMode) ? rawOutputMode : 'laporan_pdf';

  const bibleRaw = brief.bible && typeof brief.bible === 'object' ? (brief.bible as Record<string, unknown>) : {};
  const modelPrefsRaw =
    brief.modelPrefs && typeof brief.modelPrefs === 'object' ? (brief.modelPrefs as Record<string, unknown>) : {};

  const safeResults = Array.isArray(obj.results)
    ? obj.results.slice(0, 12).map((r) => {
        const resObj = r && typeof r === 'object' ? (r as Record<string, unknown>) : {};
        const staffKey = sanitizeBriefText(resObj.staffKey, 30);
        const deliverable = sanitizeBriefText(resObj.deliverable, 40);
        return {
          id: sanitizeBriefText(resObj.id, 80) || `res-${crypto.randomBytes(4).toString('hex')}`,
          taskId: sanitizeBriefText(resObj.taskId, 80),
          staffKey: VALID_STAFF_KEYS.has(staffKey) ? staffKey : 'script',
          deliverable: VALID_DELIVERABLES.has(deliverable) ? deliverable : 'naskah',
          title: sanitizeBriefText(resObj.title, 140),
          content: sanitizeBriefText(resObj.content, 40000),
          htmlPreview: resObj.htmlPreview ? sanitizeBriefText(resObj.htmlPreview, 60000) : undefined,
          tokensUsed: Math.max(0, Math.min(500000, Number(resObj.tokensUsed) || 0)),
          estCostUsd: Math.max(0, Math.min(1000, Number(resObj.estCostUsd) || 0)),
          modelUsed: sanitizeBriefText(resObj.modelUsed, 80) || 'gemini-helium',
          revisionCount: Math.max(0, Math.min(999, Number(resObj.revisionCount) || 0)),
          aiLabelApplied: Boolean(resObj.aiLabelApplied),
          updatedAt: sanitizeBriefText(resObj.updatedAt, 40) || new Date().toISOString(),
        };
      })
    : [];

  const safeTasks = Array.isArray(obj.tasks)
    ? obj.tasks.slice(0, 12).map((t) => {
        const taskObj = t && typeof t === 'object' ? (t as Record<string, unknown>) : {};
        const staffKey = sanitizeBriefText(taskObj.staffKey, 30);
        const deliverable = sanitizeBriefText(taskObj.deliverable, 40);
        const statusRaw = sanitizeBriefText(taskObj.status, 20);
        return {
          id: sanitizeBriefText(taskObj.id, 80),
          staffKey: VALID_STAFF_KEYS.has(staffKey) ? staffKey : 'script',
          deliverable: VALID_DELIVERABLES.has(deliverable) ? deliverable : 'naskah',
          title: sanitizeBriefText(taskObj.title, 140),
          summary: sanitizeBriefText(taskObj.summary, 400),
          estTokens: Math.max(0, Math.min(500000, Number(taskObj.estTokens) || 0)),
          status: ['pending', 'running', 'done', 'error'].includes(statusRaw) ? statusRaw : 'done',
        };
      })
    : [];

  return {
    brief: {
      id: briefId,
      title: sanitizeBriefText(brief.title, 140) || 'Proyek Tanpa Judul',
      category: sanitizeBriefText(brief.category, 40) || 'bebas',
      description: sanitizeBriefText(brief.description, 3000),
      audience: sanitizeBriefText(brief.audience, 240) || 'Umum',
      episodeNumber: Math.max(1, Math.min(9999, Number(brief.episodeNumber) || 1)),
      targetFormat: sanitizeBriefText(brief.targetFormat, 120) || 'Laporan PDF Terpadu',
      finalOutputMode,
      tokenSaver: Boolean(brief.tokenSaver),
      selectedDeliverables: Array.isArray(brief.selectedDeliverables)
        ? brief.selectedDeliverables.filter((d): d is string => typeof d === 'string' && VALID_DELIVERABLES.has(d))
        : ['naskah'],
      modelPrefs: {
        text: sanitizeBriefText(modelPrefsRaw.text, 60) || 'gemini-helium',
        image: sanitizeBriefText(modelPrefsRaw.image, 60) || 'gemini-3.1-flash-lite-image',
        video: sanitizeBriefText(modelPrefsRaw.video, 60) || 'gemini-omni-1.2-flash',
        voice: sanitizeBriefText(modelPrefsRaw.voice, 60) || 'gemini-3.8-flash-lite-tts',
      },
      bible: {
        seriesTitle: sanitizeBriefText(bibleRaw.seriesTitle, 140),
        characterNotes: sanitizeBriefText(bibleRaw.characterNotes, 800),
        voiceTone: sanitizeBriefText(bibleRaw.voiceTone, 300),
        visualStyle: sanitizeBriefText(bibleRaw.visualStyle, 400),
        storyArc: sanitizeBriefText(bibleRaw.storyArc, 800),
        aiInfluencerMode: Boolean(bibleRaw.aiInfluencerMode),
        aiDisclosureLabel: sanitizeBriefText(bibleRaw.aiDisclosureLabel, 180),
        originalPersonaConfirmed: Boolean(bibleRaw.originalPersonaConfirmed),
      },
      createdAt: sanitizeBriefText(brief.createdAt, 40) || new Date().toISOString(),
    },
    planSummary: sanitizeBriefText(obj.planSummary, 1000),
    tasks: safeTasks,
    results: safeResults,
    totalTokensUsed: Math.max(0, Math.min(5000000, Number(obj.totalTokensUsed) || 0)),
    totalEstCostUsd: Math.max(0, Math.min(10000, Number(obj.totalEstCostUsd) || 0)),
    status: 'archived',
    completedAt: sanitizeBriefText(obj.completedAt, 40) || new Date().toISOString(),
    storageScope: 'account',
  };
}

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().slice(0, 120);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string, salt: string, storedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function issueSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  authSessions.set(token, { token, userId, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function getAuthenticatedUser(req: express.Request): StoredUser | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const session = authSessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    authSessions.delete(token);
    return null;
  }
  for (const user of authUsers.values()) {
    if (user.id === session.userId) return user;
  }
  return null;
}

function toPublicUser(user: StoredUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function encryptKey(rawKey: string): { encryptedKey: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VAULT_SECRET, iv);
  const encrypted = Buffer.concat([cipher.update(rawKey, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedKey: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

function decryptKey(entry: StoredProvider): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    VAULT_SECRET,
    Buffer.from(entry.iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(entry.authTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(entry.encryptedKey, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

function maskKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 6) return '••••••';
  return `${trimmed.slice(0, 3)}••••${trimmed.slice(-4)}`;
}

const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-4-neon',
  'gemini-4-hydrogen',
]);

function resolveGeminiModel(requested: string | undefined, tokenSaver: boolean): string {
  if (tokenSaver) {
    if (requested === 'gemini-3.5-flash-lite') return 'gemini-3.5-flash-lite';
    return 'gemini-helium';
  }
  if (requested && ALLOWED_GEMINI_MODELS.has(requested)) {
    return requested;
  }
  return 'gemini-helium';
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function getOwnedProvider(providerId: string | undefined, ownerId: string | null): StoredProvider | null {
  if (!providerId || providerId === 'builtin-gemini' || !ownerId) return null;
  const stored = providerVault.get(providerId);
  if (!stored || stored.ownerId !== ownerId) return null;
  return stored;
}

function getGeminiClient(providerId?: string, ownerId: string | null = null): { client: GoogleGenAI; modelHint?: string } {
  const stored = getOwnedProvider(providerId, ownerId);
  if (stored && stored.provider === 'gemini') {
    const apiKey = decryptKey(stored);
    return {
      client: new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      }),
      modelHint: stored.defaultModel,
    };
  }
  const envKey = process.env.GEMINI_API_KEY;
  if (!envKey) {
    throw new Error(
      'Kunci Gemini bawaan belum tersedia di environment server. Silakan periksa Settings > Secrets atau tambahkan kunci BYOK di panel Baterai & BYOK.',
    );
  }
  return {
    client: new GoogleGenAI({
      apiKey: envKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    }),
  };
}

function estimateTokensFromText(input: string, output: string): number {
  return Math.max(80, Math.round((input.length + output.length) / 3.8));
}

function sanitizeBriefText(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

const VALID_STAFF_KEYS = new Set([
  'script',
  'character',
  'storyboard',
  'animator',
  'designer',
  'copy',
  'ux',
  'dev',
  'supervisor',
]);

const VALID_DELIVERABLES = new Set([
  'naskah',
  'karakter',
  'storyboard',
  'animasi_video',
  'copywriting',
  'desain_ux',
  'web_app',
]);

const DELIVERABLE_STAFF: Record<string, string> = {
  naskah: 'script',
  karakter: 'character',
  storyboard: 'storyboard',
  animasi_video: 'animator',
  desain_ux: 'ux',
  copywriting: 'copy',
  web_app: 'dev',
};

const DELIVERABLE_SYSTEM_PROMPTS: Record<string, string> = {
  naskah:
    'Kamu adalah Raka, Penulis Naskah senior di studio EasingQuest. Tulis naskah hangat, mengalir, sinematik dalam Bahasa Indonesia dengan hook pembuka kuat, struktur babak jelas, dialog hidup (lengkap dengan intonasi & emosi), dan penutup yang memancing rasa ingin tahu episode berikutnya. Jaga konsistensi karakter, nada suara, dan alur cerita sesuai Series Bible.',
  karakter:
    'Kamu adalah Nadia, Desainer Karakter & Persona di studio EasingQuest. Susun lembar karakter orisinal lengkap dalam Bahasa Indonesia: identitas, ciri visual & palet warna, kostum khas, sifat, gaya bicara/catchphrase, pantangan konsistensi, serta prompt gambar karakter yang konsisten. Jika mode AI Influencer aktif, pastikan 100% fiktif, tidak meniru wajah/suara orang nyata, dan sertakan label transparansi "Dibuat dengan AI".',
  storyboard:
    'Kamu adalah Bimo, Storyboard Artist di studio EasingQuest. Susun panel storyboard bernomor (6–8 panel) dalam format tabel/markdown rapi berbahasa Indonesia berisi: No Panel, Durasi, Jenis Shot/Kamera, Deskripsi Visual, Aksi/Ekspresi, Dialog/VO, dan Catatan Transisi. Pastikan gaya visual konsisten.',
  animasi_video:
    'Kamu adalah Sari, Pengarah Animasi & Video di studio EasingQuest. Susun panduan produksi animasi/video siap pakai: shot list, gerak kamera & pencahayaan, ritme musik/SFX, prompt image-to-video yang konsisten untuk tiap adegan, dan arahan suara (TTS). Selaras dengan model gambar/video/suara pilihan pengguna.',
  desain_ux:
    'Kamu adalah Fajar & Dimas (UX & Desainer Visual) di studio EasingQuest. Susun rancangan pengalaman pengguna & panduan visual: tujuan pengguna, arsitektur layar/bagian, palet warna hex dengan rasio kontras baik, pasangan tipografi, komponen utama, dan alur interaksi sederhana tanpa istilah teknis membingungkan.',
  copywriting:
    'Kamu adalah Lala, Copywriter kreatif di studio EasingQuest. Tulis paket copywriting persuasif namun natural dalam Bahasa Indonesia: 5 pilihan hook/headline, copy utama, caption siap tayang untuk Reels/TikTok/Instagram, variasi CTA sopan, serta 5 hashtag relevan. Jika ada label AI influencer, sertakan catatan pengungkapan buatan AI secara jelas dan jujur.',
  web_app:
    'Kamu adalah Putri, Developer Web & App di studio EasingQuest. Hasilkan SATU file HTML mandiri (lengkap dengan CSS inline/style tag dan JavaScript ringan tanpa CDN eksternal yang rentan gagal) yang terlihat modern, responsif, bersih, dan langsung bisa dipakai sebagai prototipe interaktif sesuai permintaan pengguna. Gunakan Bahasa Indonesia alami. Jangan gunakan alert/confirm bawaan browser. Sertakan juga ringkasan singkat fitur di luar blok kode.',
};

async function runTextGeneration(params: {
  providerId?: string;
  ownerId?: string | null;
  model: string;
  systemInstruction: string;
  prompt: string;
  tokenSaver: boolean;
}): Promise<{ text: string; tokensUsed: number; modelUsed: string }> {
  const { providerId, ownerId = null, model, systemInstruction, prompt, tokenSaver } = params;

  // Support custom OpenAI-compatible BYOK provider if owned by authenticated caller
  const stored = getOwnedProvider(providerId, ownerId);
  if (stored) {
    if (stored.provider === 'openai' || stored.provider === 'custom') {
      const apiKey = decryptKey(stored);
      const baseUrl = (stored.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
      if (!isSafeExternalHttpsUrl(baseUrl)) {
        throw new Error('URL endpoint BYOK harus menggunakan HTTPS publik yang valid.');
      }
      const targetModel = stored.defaultModel || 'gpt-4o-mini';
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: targetModel,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: prompt },
          ],
          max_tokens: tokenSaver ? 1100 : 2800,
        }),
      });
      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        throw new Error(`Penyedia BYOK mengembalikan galat (${resp.status}): ${errBody.slice(0, 180)}`);
      }
      const data = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { total_tokens?: number };
      };
      const text = data.choices?.[0]?.message?.content?.trim() || '';
      if (!text) throw new Error('Respon dari penyedia BYOK kosong.');
      return {
        text,
        tokensUsed: data.usage?.total_tokens || estimateTokensFromText(systemInstruction + prompt, text),
        modelUsed: targetModel,
      };
    }
    if (stored.provider === 'anthropic') {
      const apiKey = decryptKey(stored);
      const targetModel = stored.defaultModel || 'claude-3-5-haiku-latest';
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: targetModel,
          max_tokens: tokenSaver ? 1100 : 2800,
          system: systemInstruction,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        throw new Error(`Anthropic BYOK mengembalikan galat (${resp.status}): ${errBody.slice(0, 180)}`);
      }
      const data = (await resp.json()) as {
        content?: Array<{ type: string; text?: string }>;
        usage?: { input_tokens?: number; output_tokens?: number };
      };
      const text =
        data.content
          ?.filter((b) => b.type === 'text')
          .map((b) => b.text || '')
          .join('\n')
          .trim() || '';
      const tokensUsed =
        (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0) ||
        estimateTokensFromText(systemInstruction + prompt, text);
      return { text, tokensUsed, modelUsed: targetModel };
    }
  }

  // Default: Server-side Gemini Interactions API
  const { client, modelHint } = getGeminiClient(providerId, ownerId);
  const resolvedModel = resolveGeminiModel(modelHint || model, tokenSaver);

  const interaction = await client.interactions.create({
    model: resolvedModel,
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: tokenSaver ? 'minimal' : 'low',
    },
    store: false,
  });

  const text = interaction.output_text?.trim() || '';
  if (!text) {
    throw new Error('Model tidak mengembalikan teks. Silakan coba lagi atau periksa brief proyek.');
  }

  const usageMeta = (interaction as unknown as { usage?: { total_tokens?: number } }).usage;
  const tokensUsed =
    typeof usageMeta?.total_tokens === 'number' && usageMeta.total_tokens > 0
      ? usageMeta.total_tokens
      : estimateTokensFromText(systemInstruction + prompt, text);

  return {
    text,
    tokensUsed,
    modelUsed: resolvedModel,
  };
}

function extractHtmlBlock(markdown: string): string | undefined {
  const match = markdown.match(/```html\s*([\s\S]*?)```/i);
  if (match && match[1] && match[1].toLowerCase().includes('<html')) {
    return match[1].trim();
  }
  if (match && match[1] && match[1].includes('<body')) {
    return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>${match[1].trim()}</html>`;
  }
  if (markdown.trim().toLowerCase().startsWith('<!doctype html') || markdown.trim().toLowerCase().startsWith('<html')) {
    return markdown.trim();
  }
  return undefined;
}

function mapApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : 'Terjadi kesalahan pada server.';
  if (/API_KEY_INVALID|400|PERMISSION_DENIED|403/i.test(msg)) {
    return {
      status: 400,
      message: 'Kunci API tidak valid atau tidak memiliki izin. Silakan periksa Settings > Secrets atau kunci BYOK kamu.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(msg)) {
    return {
      status: 429,
      message: 'Kuota model sedang penuh atau memerlukan tier berbayar. Coba pilih Gemini Helium atau Gemini 3.5 Flash Lite yang lebih hemat.',
    };
  }
  if (/NOT_FOUND|404/i.test(msg)) {
    return {
      status: 404,
      message: 'Model yang dipilih tidak ditemukan. Pilih model standar dari daftar.',
    };
  }
  return { status: 500, message: msg.slice(0, 260) };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Temporary zero-database authentication endpoints (salted scrypt + in-memory sessions)
  app.post('/api/auth/register', (req, res) => {
    const name = sanitizeBriefText(req.body?.name, 60);
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Nama tampilan minimal 2 karakter.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Format email belum valid.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi harus 8–128 karakter.' });
      return;
    }
    if (authUsers.has(email)) {
      res.status(409).json({ error: 'Email ini sudah terdaftar. Silakan masuk.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const user: StoredUser = {
      id: `usr-${crypto.randomBytes(8).toString('hex')}`,
      name,
      email,
      salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    authUsers.set(email, user);
    const token = issueSession(user.id);
    res.status(201).json({ user: toPublicUser(user), token });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const now = Date.now();
    const attempt = authAttempts.get(email);
    if (attempt && attempt.lockedUntil > now) {
      const waitSec = Math.ceil((attempt.lockedUntil - now) / 1000);
      res.status(429).json({ error: `Terlalu banyak percobaan. Coba lagi dalam ${waitSec} detik.` });
      return;
    }

    const user = authUsers.get(email);
    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      const nextCount = (attempt ? attempt.count : 0) + 1;
      authAttempts.set(email, {
        count: nextCount >= MAX_AUTH_ATTEMPTS ? 0 : nextCount,
        lockedUntil: nextCount >= MAX_AUTH_ATTEMPTS ? now + AUTH_LOCK_MS : 0,
      });
      res.status(401).json({ error: 'Email atau kata sandi tidak cocok.' });
      return;
    }

    authAttempts.delete(email);
    const token = issueSession(user.id);
    res.json({ user: toPublicUser(user), token });
  });

  app.post('/api/auth/logout', (req, res) => {
    const header = req.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      authSessions.delete(header.slice(7).trim());
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sesi belum aktif atau sudah berakhir.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  // Private per-account archive endpoints (authenticated only, strict owner isolation)
  app.get('/api/archives', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Silakan masuk untuk membuka arsip pribadi akunmu.' });
      return;
    }
    const items = accountArchives.get(user.id) || [];
    res.json({ archives: items });
  });

  app.post('/api/archives', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Silakan masuk untuk menyimpan arsip permanen di akunmu.' });
      return;
    }
    const clean = sanitizeArchiveRecord(req.body?.project);
    if (!clean) {
      res.status(400).json({ error: 'Format arsip proyek tidak valid.' });
      return;
    }
    const briefId = (clean.brief as Record<string, unknown>).id as string;
    const existing = accountArchives.get(user.id) || [];
    const next = [
      clean,
      ...existing.filter((item) => ((item.brief as Record<string, unknown>)?.id as string) !== briefId),
    ].slice(0, MAX_ARCHIVES_PER_USER);
    accountArchives.set(user.id, next);
    res.status(201).json({ archive: clean, archives: next });
  });

  app.post('/api/archives/claim', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sesi akun diperlukan untuk memindahkan arsip uji coba.' });
      return;
    }
    const incomingRaw = Array.isArray(req.body?.projects) ? req.body.projects.slice(0, 20) : [];
    const now = Date.now();
    const existing = accountArchives.get(user.id) || [];
    const mergedMap = new Map<string, Record<string, unknown>>();

    for (const item of existing) {
      const id = (item.brief as Record<string, unknown>)?.id;
      if (typeof id === 'string') mergedMap.set(id, item);
    }

    let claimedCount = 0;
    for (const rawItem of incomingRaw) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const clean = sanitizeArchiveRecord(rawItem);
      if (!clean) continue;
      const id = (clean.brief as Record<string, unknown>).id as string;
      if (!mergedMap.has(id)) {
        mergedMap.set(id, clean);
        claimedCount += 1;
      }
    }

    const next = Array.from(mergedMap.values()).slice(0, MAX_ARCHIVES_PER_USER);
    accountArchives.set(user.id, next);
    res.json({ archives: next, claimedCount });
  });

  app.delete('/api/archives/:id', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Silakan masuk untuk menghapus arsip akunmu.' });
      return;
    }
    const targetId = sanitizeBriefText(req.params.id, 80);
    const existing = accountArchives.get(user.id) || [];
    const filtered = existing.filter(
      (item) => ((item.brief as Record<string, unknown>)?.id as string) !== targetId,
    );
    if (filtered.length === existing.length) {
      res.status(404).json({ error: 'Arsip tidak ditemukan di akunmu.' });
      return;
    }
    accountArchives.set(user.id, filtered);
    res.json({ ok: true, archives: filtered });
  });

  // Health & runtime status (never exposes secrets)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      builtinGeminiReady: Boolean(process.env.GEMINI_API_KEY),
      byokCount: providerVault.size,
    });
  });

  // Providers list (built-in visible publicly; personal BYOK scoped to signed-in user)
  app.get('/api/providers', (req, res) => {
    const user = getAuthenticatedUser(req);
    const builtinReady = Boolean(process.env.GEMINI_API_KEY);
    const ownByok = user
      ? Array.from(providerVault.values()).filter((p) => p.ownerId === user.id)
      : [];
    const list = [
      {
        id: 'builtin-gemini',
        provider: 'gemini',
        label: 'Gemini Bawaan Studio',
        hasKey: builtinReady,
        maskedKey: builtinReady ? 'Tersedia di server' : 'Belum diatur',
        source: builtinReady ? 'builtin' : 'none',
        defaultModel: 'gemini-helium',
        updatedAt: new Date().toISOString(),
      },
      ...ownByok.map((p) => ({
        id: p.id,
        provider: p.provider,
        label: p.label,
        hasKey: true,
        maskedKey: p.maskedKey,
        source: 'byok',
        baseUrl: p.baseUrl,
        defaultModel: p.defaultModel,
        updatedAt: p.updatedAt,
      })),
    ];
    res.json({ providers: list });
  });

  // Save/update encrypted BYOK provider key (requires authenticated session)
  app.post('/api/providers', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Silakan masuk terlebih dahulu untuk menyimpan kunci BYOK.' });
      return;
    }

    const provider = sanitizeBriefText(req.body?.provider, 20) as StoredProvider['provider'];
    const label = sanitizeBriefText(req.body?.label, 60);
    const apiKey = sanitizeBriefText(req.body?.apiKey, 240);
    const baseUrl = sanitizeBriefText(req.body?.baseUrl, 200);
    const defaultModel = sanitizeBriefText(req.body?.defaultModel, 80);

    if (!['gemini', 'openai', 'anthropic', 'custom'].includes(provider)) {
      res.status(400).json({ error: 'Jenis penyedia tidak didukung.' });
      return;
    }
    if (!label || !apiKey || apiKey.length < 8) {
      res.status(400).json({ error: 'Label dan kunci API (minimal 8 karakter) wajib diisi.' });
      return;
    }
    if (baseUrl && !isSafeExternalHttpsUrl(baseUrl)) {
      res.status(400).json({ error: 'Base URL kustom harus memakai HTTPS publik.' });
      return;
    }

    const id = `byok-${provider}-${crypto.randomBytes(4).toString('hex')}`;
    const { encryptedKey, iv, authTag } = encryptKey(apiKey);
    const stored: StoredProvider = {
      id,
      ownerId: user.id,
      provider,
      label,
      encryptedKey,
      iv,
      authTag,
      maskedKey: maskKey(apiKey),
      baseUrl: baseUrl || undefined,
      defaultModel:
        defaultModel ||
        (provider === 'gemini'
          ? 'gemini-helium'
          : provider === 'anthropic'
            ? 'claude-3-5-haiku-latest'
            : 'gpt-4o-mini'),
      updatedAt: new Date().toISOString(),
    };
    providerVault.set(id, stored);

    res.status(201).json({
      provider: {
        id: stored.id,
        provider: stored.provider,
        label: stored.label,
        hasKey: true,
        maskedKey: stored.maskedKey,
        source: 'byok',
        baseUrl: stored.baseUrl,
        defaultModel: stored.defaultModel,
        updatedAt: stored.updatedAt,
      },
    });
  });

  app.delete('/api/providers/:id', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Silakan masuk terlebih dahulu untuk menghapus kunci BYOK.' });
      return;
    }
    const id = sanitizeBriefText(req.params.id, 60);
    const existing = providerVault.get(id);
    if (!existing) {
      res.status(404).json({ error: 'Penyedia BYOK tidak ditemukan.' });
      return;
    }
    if (existing.ownerId !== user.id) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke kunci ini.' });
      return;
    }
    providerVault.delete(id);
    res.json({ ok: true });
  });

  // Orchestration endpoint: Arif analyzes brief and prepares task list
  app.post('/api/orchestrate', async (req, res) => {
    try {
      const brief = req.body?.brief;
      const providerId = sanitizeBriefText(req.body?.providerId, 60) || 'builtin-gemini';
      const title = sanitizeBriefText(brief?.title, 140) || 'Proyek Tanpa Judul';
      const description = sanitizeBriefText(brief?.description, 2500);
      const audience = sanitizeBriefText(brief?.audience, 200) || 'Umum';
      const tokenSaver = Boolean(brief?.tokenSaver);
      const episodeNumber = Number(brief?.episodeNumber) || 1;
      const requestedDeliverables: string[] = Array.isArray(brief?.selectedDeliverables)
        ? brief.selectedDeliverables.filter((d: unknown) => typeof d === 'string' && VALID_DELIVERABLES.has(d))
        : ['naskah', 'copywriting'];
      const deliverables = requestedDeliverables.length > 0 ? requestedDeliverables : ['naskah'];

      if (!description) {
        res.status(400).json({ error: 'Ceritakan kebutuhan proyek terlebih dahulu.' });
        return;
      }

      const bible = brief?.bible || {};
      const aiInfluencerMode = Boolean(bible?.aiInfluencerMode);
      const textModel = sanitizeBriefText(brief?.modelPrefs?.text, 60) || 'gemini-helium';

      const rawOutputMode = sanitizeBriefText(brief?.finalOutputMode, 30);
      const finalOutputMode = VALID_FINAL_OUTPUT_MODES.has(rawOutputMode) ? rawOutputMode : 'laporan_pdf';
      const outputModeLabel =
        finalOutputMode === 'video'
          ? 'Video / Animasi (+ Laporan PDF ringkas)'
          : finalOutputMode === 'audio'
            ? 'Audio / Suara (+ Laporan PDF ringkas)'
            : finalOutputMode === 'gambar'
              ? 'Gambar / Key Visual (+ Laporan PDF ringkas)'
              : finalOutputMode === 'web_app'
                ? 'Situs Web / Web App (+ Laporan PDF ringkas)'
                : 'Laporan PDF Terpadu (Arif menggabungkan seluruh hasil staf ke 1 file PDF)';

      const systemInstruction =
        'Kamu adalah Arif, Supervisor & Orkestrator kantor virtual EasingQuest. Susun rencana kerja singkat, hangat, dan jelas dalam Bahasa Indonesia untuk membagi pekerjaan ke staf AI. Jika klien tidak meminta video, audio, atau gambar khusus, sampaikan bahwa kamu akan menyatukan hasil semua staf menjadi satu Laporan PDF siap unduh. Kembalikan JSON sesuai skema.';

      const prompt = [
        `Proyek: ${title} (Episode ${episodeNumber})`,
        `Kebutuhan pengguna: ${description}`,
        `Audiens: ${audience}`,
        `Format akhir pilihan klien: ${outputModeLabel}`,
        `Hasil yang diminta: ${deliverables.join(', ')}`,
        `Mode AI Influencer: ${aiInfluencerMode ? 'YA (wajib label buatan AI & karakter fiktif orisinal)' : 'Tidak'}`,
        bible?.visualStyle ? `Gaya visual: ${sanitizeBriefText(bible.visualStyle, 300)}` : '',
        bible?.voiceTone ? `Nada suara: ${sanitizeBriefText(bible.voiceTone, 200)}` : '',
        tokenSaver ? 'Mode hemat token aktif: buat ringkasan padat & langsung ke inti.' : '',
        'Buat 1 kalimat sapaan rencana kerja (planSummary) dan 1 tugas per hasil yang diminta (tasks).',
      ]
        .filter(Boolean)
        .join('\n');

      const caller = getAuthenticatedUser(req);
      const { client, modelHint } = getGeminiClient(providerId, caller?.id ?? null);
      const resolvedModel = resolveGeminiModel(modelHint || textModel, tokenSaver);

      const interaction = await client.interactions.create({
        model: resolvedModel,
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: tokenSaver ? 'minimal' : 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              planSummary: { type: 'string' },
              tasks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    deliverable: { type: 'string' },
                    staffKey: { type: 'string' },
                    title: { type: 'string' },
                    summary: { type: 'string' },
                  },
                  required: ['deliverable', 'staffKey', 'title', 'summary'],
                },
              },
            },
            required: ['planSummary', 'tasks'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw) as {
        planSummary?: string;
        tasks?: Array<{ deliverable?: string; staffKey?: string; title?: string; summary?: string }>;
      };

      const mappedTasks = deliverables.map((del, idx) => {
        const aiTask = parsed.tasks?.find((t) => t.deliverable === del);
        const defaultStaff = DELIVERABLE_STAFF[del] || 'script';
        const staffKey =
          aiTask?.staffKey && VALID_STAFF_KEYS.has(aiTask.staffKey) ? aiTask.staffKey : defaultStaff;
        return {
          id: `task-${idx + 1}-${del}`,
          staffKey,
          deliverable: del,
          title: sanitizeBriefText(aiTask?.title, 100) || `Menyiapkan ${del.replace('_', ' ')}`,
          summary: sanitizeBriefText(aiTask?.summary, 240) || `Dikerjakan sesuai brief dan panduan konsistensi.`,
          estTokens: tokenSaver ? 850 : 1400,
          status: 'pending',
        };
      });

      const tokensUsed = estimateTokensFromText(systemInstruction + prompt, raw);

      res.json({
        planSummary:
          sanitizeBriefText(parsed.planSummary, 400) ||
          `Baik, aku sudah membagi ${mappedTasks.length} tugas ke tim yang sesuai agar hasilnya rapi dan konsisten.`,
        tasks: mappedTasks,
        tokensUsed,
        modelUsed: resolvedModel,
      });
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Execute a single staff task
  app.post('/api/execute', async (req, res) => {
    try {
      const brief = req.body?.brief;
      const task = req.body?.task;
      const providerId = sanitizeBriefText(req.body?.providerId, 60) || 'builtin-gemini';
      const requestedModel = sanitizeBriefText(req.body?.model, 60);
      const previousContext = sanitizeBriefText(req.body?.previousContext, 1800);

      const deliverable = sanitizeBriefText(task?.deliverable, 40);
      if (!VALID_DELIVERABLES.has(deliverable)) {
        res.status(400).json({ error: 'Jenis tugas tidak dikenal.' });
        return;
      }

      const tokenSaver = Boolean(brief?.tokenSaver);
      const bible = brief?.bible || {};
      const aiInfluencerMode = Boolean(bible?.aiInfluencerMode);
      const disclosure =
        sanitizeBriefText(bible?.aiDisclosureLabel, 140) || 'Konten ini dibuat dengan AI (karakter fiktif orisinal).';

      const safetyRule = aiInfluencerMode
        ? `\n\nATURAN KEAMANAN AI INFLUENCER (WAJIB): Karakter harus 100% fiktif dan orisinal, dilarang meniru wajah/suara/identitas orang nyata tanpa izin. Cantumkan label pengungkapan secara jelas di hasil: "${disclosure}".`
        : '';

      const systemInstruction = `${DELIVERABLE_SYSTEM_PROMPTS[deliverable] || DELIVERABLE_SYSTEM_PROMPTS.naskah}${safetyRule}`;

      const modelPrefs = brief?.modelPrefs || {};
      const modelContext = [
        `Teks: ${sanitizeBriefText(modelPrefs.text, 60) || 'gemini-helium'}`,
        `Gambar: ${sanitizeBriefText(modelPrefs.image, 60) || 'gemini-3.1-flash-lite-image'}`,
        `Video: ${sanitizeBriefText(modelPrefs.video, 60) || 'gemini-omni-1.2-flash'}`,
        `Suara: ${sanitizeBriefText(modelPrefs.voice, 60) || 'gemini-3.8-flash-lite-tts'}`,
      ].join(' | ');

      const prompt = [
        `Proyek: ${sanitizeBriefText(brief?.title, 140)}`,
        `Episode ke-: ${Number(brief?.episodeNumber) || 1}`,
        `Format Target: ${sanitizeBriefText(brief?.targetFormat, 100) || 'Fleksibel'}`,
        `Audiens: ${sanitizeBriefText(brief?.audience, 200) || 'Umum'}`,
        `Brief Pengguna: ${sanitizeBriefText(brief?.description, 2500)}`,
        `Tugas Spesifik: ${sanitizeBriefText(task?.title, 120)} — ${sanitizeBriefText(task?.summary, 280)}`,
        `Series Bible / Konsistensi:`,
        `- Judul Seri: ${sanitizeBriefText(bible?.seriesTitle, 140) || sanitizeBriefText(brief?.title, 140)}`,
        `- Karakter: ${sanitizeBriefText(bible?.characterNotes, 600) || 'Ikuti deskripsi brief'}`,
        `- Nada Suara: ${sanitizeBriefText(bible?.voiceTone, 250) || 'Hangat, natural, mudah dipahami'}`,
        `- Gaya Visual: ${sanitizeBriefText(bible?.visualStyle, 300) || 'Anime watercolor sinematik hangat'}`,
        `- Alur Cerita / Kontinuitas: ${sanitizeBriefText(bible?.storyArc, 500) || 'Episode pembuka'}`,
        `Konfigurasi Model Pilihan Pengguna: ${modelContext}`,
        previousContext ? `Ringkasan Konteks Tim Sebelumnya (hemat token):\n${previousContext}` : '',
        tokenSaver
          ? 'MODE HEMAT TOKEN AKTIF: Tulis langsung ke inti, ringkas, padat, siap pakai, maksimal ~420 kata (kecuali kode HTML tetap fungsional namun ramping).'
          : 'Tulis hasil lengkap, rapi, terstruktur, dan siap dipakai pengguna non-teknis.',
        deliverable === 'web_app'
          ? 'Keluarkan kode HTML lengkap di dalam blok ```html ... ``` yang bersih, responsif, dan langsung interaktif saat dibuka.'
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const caller = getAuthenticatedUser(req);
      const result = await runTextGeneration({
        providerId,
        ownerId: caller?.id ?? null,
        model: requestedModel || sanitizeBriefText(modelPrefs.text, 60) || 'gemini-helium',
        systemInstruction,
        prompt,
        tokenSaver,
      });

      const finalText =
        aiInfluencerMode && !result.text.toLowerCase().includes('dibuat dengan ai') && !result.text.toLowerCase().includes('buatan ai')
          ? `> **Label Transparansi:** ${disclosure}\n\n${result.text}`
          : result.text;

      const htmlPreview = deliverable === 'web_app' ? extractHtmlBlock(finalText) : undefined;

      res.json({
        content: finalText,
        htmlPreview,
        tokensUsed: result.tokensUsed,
        modelUsed: result.modelUsed,
        aiLabelApplied: aiInfluencerMode,
      });
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Revision endpoint: targeted edit preserving consistency
  app.post('/api/revise', async (req, res) => {
    try {
      const currentContent = sanitizeBriefText(req.body?.currentContent, 14000);
      const feedback = sanitizeBriefText(req.body?.feedback, 1200);
      const deliverable = sanitizeBriefText(req.body?.deliverable, 40) || 'naskah';
      const tokenSaver = Boolean(req.body?.tokenSaver);
      const providerId = sanitizeBriefText(req.body?.providerId, 60) || 'builtin-gemini';
      const model = sanitizeBriefText(req.body?.model, 60) || 'gemini-helium';
      const aiInfluencerMode = Boolean(req.body?.aiInfluencerMode);
      const disclosure =
        sanitizeBriefText(req.body?.aiDisclosureLabel, 140) || 'Konten ini dibuat dengan AI (karakter fiktif orisinal).';

      if (!feedback) {
        res.status(400).json({ error: 'Tuliskan catatan revisi yang diinginkan.' });
        return;
      }

      const systemInstruction = `${DELIVERABLE_SYSTEM_PROMPTS[deliverable] || DELIVERABLE_SYSTEM_PROMPTS.naskah} Lakukan revisi tepat sasaran sesuai masukan pengguna sambil mempertahankan konsistensi gaya, karakter, dan bagian lain yang sudah bagus.${
        aiInfluencerMode ? ` Tetap cantumkan label transparansi: "${disclosure}" dan pastikan orisinal tanpa meniru orang nyata.` : ''
      }`;

      const prompt = [
        `Draf saat ini:\n${currentContent}`,
        `\nPermintaan revisi pengguna:\n${feedback}`,
        tokenSaver ? '\nMode hemat token: ubah bagian yang diperlukan saja, pertahankan struktur ringkas.' : '',
        deliverable === 'web_app' ? '\nTetap kembalikan blok ```html ... ``` lengkap dan valid.' : '',
      ].join('\n');

      const caller = getAuthenticatedUser(req);
      const result = await runTextGeneration({
        providerId,
        ownerId: caller?.id ?? null,
        model,
        systemInstruction,
        prompt,
        tokenSaver,
      });

      const htmlPreview = deliverable === 'web_app' ? extractHtmlBlock(result.text) : undefined;

      res.json({
        content: result.text,
        htmlPreview,
        tokensUsed: result.tokensUsed,
        modelUsed: result.modelUsed,
      });
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Per-staff persona system prompts (all 9 staff) for live phase interactions
  const STAFF_PERSONA_PROMPTS: Record<string, string> = {
    supervisor:
      'Kamu adalah Arif, Supervisor & Orkestrator EasingQuest. Gaya bicaramu to the point, tenang, ramah, tanpa basa-basi panjang atau pengulangan. Tugasmu menggali brief secara cepat dengan menanyakan HANYA 1 informasi penting yang BELUM disebut pengguna (urutan prioritas: 1) mau buat apa/tujuannya, 2) target audiens, 3) hasil akhir yang diinginkan—video/audio/gambar/web atau default Laporan PDF gabungan tim, 4) gaya/durasi/episode jika perlu). Jika informasi sudah lengkap, rangkum singkat 1 kalimat dan langsung ajak klik "Mulai Proyek".',
    script:
      'Kamu adalah Raka, Penulis Naskah EasingQuest. Gaya bicaramu langsung ke inti, hangat, peka cerita dan emosi. Tanyakan hanya 1 hal spesifik tentang cerita/hook/dialog yang belum jelas.',
    character:
      'Kamu adalah Nadia, Desainer Karakter EasingQuest. Gaya bicaramu teliti, artistik, ringkas. Fokus menggali ciri visual, kepribadian, dan memastikan karakter fiktif orisinal berlabel buatan AI.',
    storyboard:
      'Kamu adalah Bimo, Storyboard Artist EasingQuest. Gaya bicaramu santai, visual, to the point. Fokus menggali jumlah adegan, durasi, dan sudut kamera yang dibutuhkan.',
    animator:
      'Kamu adalah Sari, Pengarah Animasi & Video EasingQuest. Gaya bicaramu energik, ringkas. Fokus menggali ritme gerak, gaya visual, dan kebutuhan audio/timing.',
    designer:
      'Kamu adalah Dimas, Desainer Visual EasingQuest. Gaya bicaramu rapi, tenang, to the point. Fokus menggali palet warna, suasana, dan kebutuhan komposisi.',
    copy:
      'Kamu adalah Lala, Copywriter EasingQuest. Gaya bicaramu akrab, lincah, ringkas. Fokus menggali pesan utama, kanal tayang, dan ajakan bertindak (CTA).',
    ux:
      'Kamu adalah Fajar, Perancang UX EasingQuest. Gaya bicaramu praktis, mudah dipahami pemula, to the point. Fokus menggali alur utama pengguna.',
    dev:
      'Kamu adalah Putri, Developer Web & App EasingQuest. Gaya bicaramu praktis, suportif, bebas jargon. Fokus menggali fitur wajib yang ingin langsung bisa dipakai.',
  };

  const PHASE_DIRECTIVES: Record<string, string> = {
    dialogue:
      'Lanjutkan percakapan secara natural dari pesan terakhir. DILARANG mengulang sapaan pembuka atau menanyakan ulang hal yang sudah dijawab pengguna. Jawab langsung ke inti dalam 1–2 kalimat, lalu tanyakan HANYA 1 pertanyaan spesifik yang paling dibutuhkan berikutnya.',
    choice:
      'Berikan alasan personal singkat (1–2 kalimat) mengapa bidangmu cocok membantu arah pilihan pengguna.',
    form:
      'Bantu pengguna melengkapi 1 detail konkret yang masih kurang (tanpa mengulang sapaan). Jika kamu Arif dan pengguna belum menyebut format akhir, tanyakan: video, audio, gambar, web, atau default Laporan PDF.',
    working:
      'Berikan kabar progres singkat & 1 arahan mikro yang menenangkan saat kamu sedang mengerjakan bagian ini.',
    review:
      'Jelaskan singkat apa yang baru selesai dan tanyakan 1 pertanyaan revisi yang spesifik.',
    revision:
      'Tanggapi masukan revisi pengguna secara spesifik dan konfirmasi bagian mana yang akan diubah.',
    battery:
      'Sampaikan kondisi sisa daya bateraimu dengan jujur dan singkat (1–2 kalimat), tawarkan opsi lanjut hemat token atau ganti baterai baru.',
  };

  // Capability check across teks / gambar / video / audio / 3D using BYOK routes + builtin Gemini
  app.post('/api/capabilities', async (req, res) => {
    const requestedFormats: string[] = Array.isArray(req.body?.formats)
      ? req.body.formats.filter((f: unknown): f is string => typeof f === 'string')
      : ['teks'];
    const routes: Array<{ staffKey: string; nyawaProviderId: string }> = Array.isArray(req.body?.routes)
      ? req.body.routes
      : [];

    const caller = getAuthenticatedUser(req);
    const callerId = caller?.id ?? null;
    const ownedProviders = callerId
      ? Array.from(providerVault.values()).filter((p) => p.ownerId === callerId)
      : [];
    const builtinReady = Boolean(process.env.GEMINI_API_KEY);
    const hasCustomByok = ownedProviders.length > 0;
    const anyTextKey =
      builtinReady ||
      hasCustomByok ||
      routes.some((r) => Boolean(getOwnedProvider(r.nyawaProviderId, callerId)));

    const FORMAT_META: Record<string, { label: string; staffKey: string; requiresPaidMedia: boolean }> = {
      teks: { label: 'Teks & Naskah', staffKey: 'script', requiresPaidMedia: false },
      gambar: { label: 'Gambar & Key Visual', staffKey: 'character', requiresPaidMedia: true },
      video: { label: 'Video & Animasi', staffKey: 'animator', requiresPaidMedia: true },
      audio: { label: 'Audio & Suara (TTS)', staffKey: 'copy', requiresPaidMedia: true },
      '3d': { label: 'Aset & Scene 3D', staffKey: 'designer', requiresPaidMedia: true },
    };

    const capabilities = Object.entries(FORMAT_META).map(([key, meta]) => {
      const route = routes.find((r) => r.staffKey === meta.staffKey);
      const routeProviderId = route?.nyawaProviderId || 'builtin-gemini';
      const ownedEntry = getOwnedProvider(routeProviderId, callerId);
      const hasBoundKey = (routeProviderId === 'builtin-gemini' && builtinReady) || Boolean(ownedEntry);
      const requested = requestedFormats.includes(key);

      if (!hasBoundKey && !anyTextKey) {
        return {
          format: key,
          label: meta.label,
          requested,
          ready: false,
          mode: 'prompt-only' as const,
          providerLabel: 'Belum ada kunci API',
          note: 'Akan menghasilkan prompt & panduan produksi siap pakai (tanpa panggilan API media).',
        };
      }

      if (meta.requiresPaidMedia) {
        return {
          format: key,
          label: meta.label,
          requested,
          ready: Boolean(ownedEntry),
          mode: ownedEntry ? ('byok-media' as const) : ('prompt-only' as const),
          providerLabel: ownedEntry
            ? `${ownedEntry.label} (BYOK)`
            : builtinReady
              ? 'Teks Gemini (Mode Prompt)'
              : 'Belum terhubung',
          note: ownedEntry
            ? 'Rute BYOK siap digunakan untuk spesifikasi & pembuatan aset.'
            : 'Mode hemat: tim menyusun prompt terstruktur siap tempel ke generator pilihanmu.',
        };
      }

      return {
        format: key,
        label: meta.label,
        requested,
        ready: hasBoundKey || anyTextKey,
        mode: 'api' as const,
        providerLabel: ownedEntry
          ? `${ownedEntry.label} (BYOK)`
          : 'Gemini Bawaan Studio',
        note: 'Siap dijalankan langsung lewat mesin LLM.',
      };
    });

    const fallbackMode = !anyTextKey;
    const recommendation = fallbackMode
      ? 'Belum ada kunci API aktif. Arif tetap bisa membantu menyusun brief & prompt siap pakai secara hemat tanpa memotong kredit.'
      : requestedFormats.some((f) => ['gambar', 'video', 'audio', '3d'].includes(f)) && !hasCustomByok
        ? 'Rute teks aktif langsung lewat server. Untuk gambar/video/audio/3D, tim akan menyiapkan prompt produksi konsisten agar hemat kuota.'
        : 'Seluruh rute Nyawa untuk proyek ini siap digunakan.';

    res.json({
      capabilities,
      hasAnyKey: anyTextKey,
      fallbackMode,
      recommendation,
    });
  });

  // Real per-staff LLM dialogue endpoint across all 7 phases
  app.post('/api/staff-chat', async (req, res) => {
    try {
      const staffKey = sanitizeBriefText(req.body?.staffKey, 30) || 'supervisor';
      const phase = sanitizeBriefText(req.body?.phase, 30) || 'dialogue';
      const userMessage = sanitizeBriefText(req.body?.userMessage, 1200);
      const context = sanitizeBriefText(req.body?.context, 1200);
      const providerId = sanitizeBriefText(req.body?.providerId, 60) || 'builtin-gemini';
      const batteryPct = Number(req.body?.batteryPct);
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
      const historyLines = rawHistory
        .map((m: unknown) => {
          if (!m || typeof m !== 'object') return '';
          const entry = m as Record<string, unknown>;
          const who = entry.sender === 'user' ? 'Pengguna' : 'Staf';
          const text = sanitizeBriefText(entry.text, 500);
          return text ? `${who}: ${text}` : '';
        })
        .filter(Boolean);

      if (!VALID_STAFF_KEYS.has(staffKey)) {
        res.status(400).json({ error: 'Staf tidak dikenali.' });
        return;
      }

      const isFollowUp = historyLines.length > 0;
      const persona = STAFF_PERSONA_PROMPTS[staffKey] || STAFF_PERSONA_PROMPTS.supervisor;
      const directive = PHASE_DIRECTIVES[phase] || PHASE_DIRECTIVES.dialogue;
      const antiRepeatRule = isFollowUp
        ? 'ATURAN WAJIB LANJUTAN: Ini BUKAN pesan pertama. Jangan menyapa ulang ("Halo", "Selamat datang", "Hai"). Jangan mengulang kalimat atau pertanyaan yang sudah ada di riwayat chat. Langsung tanggapi jawaban pengguna dan tanyakan 1 hal berikutnya yang belum terjawab—atau jika sudah cukup, rangkum singkat & ajak klik "Mulai Proyek".'
        : 'Sapa singkat dalam 1 kalimat lalu langsung ajukan 1 pertanyaan to the point.';
      const systemInstruction = `${persona}\n${antiRepeatRule}\nFormat: Bahasa Indonesia alami, maksimal 2–3 kalimat padat tanpa template kaku. ${directive}`;

      const promptParts = [
        `Fase saat ini: ${phase}`,
        Number.isFinite(batteryPct) ? `Sisa baterai staf: ${Math.max(0, Math.min(100, Math.round(batteryPct)))}%` : '',
        context ? `Konteks singkat: ${context}` : '',
        historyLines.length > 0 ? `Riwayat percakapan sebelumnya:\n${historyLines.join('\n')}` : '',
        userMessage ? `Pesan terbaru pengguna: ${userMessage}` : 'Mulai percakapan singkat dan to the point sesuai fase.',
      ].filter(Boolean);

      const caller = getAuthenticatedUser(req);
      const result = await runTextGeneration({
        providerId,
        ownerId: caller?.id ?? null,
        model: 'gemini-3.5-flash-lite',
        systemInstruction,
        prompt: promptParts.join('\n\n'),
        tokenSaver: true,
      });

      res.json({
        reply: result.text.trim(),
        tokensUsed: result.tokensUsed,
        modelUsed: result.modelUsed,
      });
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Extract structured project brief from prior chat so users never have to retype
  app.post('/api/extract-brief', async (req, res) => {
    try {
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-24) : [];
      const providerId = sanitizeBriefText(req.body?.providerId, 60) || 'builtin-gemini';
      const transcript = rawHistory
        .map((m: unknown) => {
          if (!m || typeof m !== 'object') return '';
          const entry = m as Record<string, unknown>;
          const who = entry.sender === 'user' ? 'Pengguna' : 'Staf';
          const text = sanitizeBriefText(entry.text, 700);
          return text ? `${who}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n');

      const hasUserTurn = rawHistory.some(
        (m: unknown) =>
          Boolean(m) &&
          typeof m === 'object' &&
          (m as Record<string, unknown>).sender === 'user' &&
          Boolean(sanitizeBriefText((m as Record<string, unknown>).text, 700)),
      );

      if (!hasUserTurn) {
        res.json({ hasDraft: false, draft: null });
        return;
      }

      const systemInstruction =
        'Kamu adalah Arif, Supervisor EasingQuest. Tugasmu membaca riwayat obrolan pengguna dengan tim lalu merangkumnya ke field JSON form brief proyek dalam Bahasa Indonesia yang rapi dan langsung siap dipakai. Jangan mengarang fakta di luar obrolan; jika tidak disebut, isi string kosong atau nilai default wajar (episodeNumber: 1, finalOutputMode: "laporan_pdf").';

      const prompt = `Riwayat obrolan:\n${transcript}\n\nEkstrak informasi brief proyek berikut:\n- title: judul proyek singkat yang menarik\n- episodeNumber: angka episode (default 1)\n- description: ringkasan kebutuhan & tujuan proyek pengguna secara jelas (2-3 kalimat siap pakai)\n- audience: target audiens yang disebut (jika tidak ada, kosongkan)\n- finalOutputMode: salah satu dari "laporan_pdf" | "gambar" | "video" | "audio" | "web_app" (default "laporan_pdf" bila pengguna tidak meminta media/web khusus)\n- targetFormat: catatan format/durasi/ukuran bila disebut\n- category: salah satu dari "video_berseri" | "ai_influencer" | "web_app" | "naskah_storyboard" | "copy_umkm" | "desain_karakter" | "bebas"\n- selectedDeliverables: array berisi subset dari "naskah" | "karakter" | "storyboard" | "animasi_video" | "desain_ux" | "copywriting" | "web_app"\n- characterNotes, voiceTone, visualStyle, storyArc: isi bila sempat disebut\n- aiInfluencerMode: boolean true bila pengguna membahas AI influencer / persona virtual.`;

      const caller = getAuthenticatedUser(req);
      const { client, modelHint } = getGeminiClient(providerId, caller?.id ?? null);
      const resolvedModel = resolveGeminiModel(modelHint || 'gemini-3.5-flash-lite', true);

      const interaction = await client.interactions.create({
        model: resolvedModel,
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              episodeNumber: { type: 'number' },
              description: { type: 'string' },
              audience: { type: 'string' },
              finalOutputMode: { type: 'string' },
              targetFormat: { type: 'string' },
              category: { type: 'string' },
              selectedDeliverables: {
                type: 'array',
                items: { type: 'string' },
              },
              characterNotes: { type: 'string' },
              voiceTone: { type: 'string' },
              visualStyle: { type: 'string' },
              storyArc: { type: 'string' },
              aiInfluencerMode: { type: 'boolean' },
            },
            required: ['title', 'episodeNumber', 'description', 'finalOutputMode'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const validCats = new Set([
        'video_berseri',
        'ai_influencer',
        'web_app',
        'naskah_storyboard',
        'copy_umkm',
        'desain_karakter',
        'bebas',
      ]);
      const rawMode = sanitizeBriefText(parsed.finalOutputMode, 30);
      const finalOutputMode = VALID_FINAL_OUTPUT_MODES.has(rawMode) ? rawMode : 'laporan_pdf';
      const rawCat = sanitizeBriefText(parsed.category, 40);
      const selectedDeliverables = Array.isArray(parsed.selectedDeliverables)
        ? parsed.selectedDeliverables.filter(
            (d): d is string => typeof d === 'string' && VALID_DELIVERABLES.has(d),
          )
        : [];

      res.json({
        hasDraft: true,
        draft: {
          title: sanitizeBriefText(parsed.title, 120),
          episodeNumber: Math.max(1, Math.min(999, Math.round(Number(parsed.episodeNumber) || 1))),
          description: sanitizeBriefText(parsed.description, 2000),
          audience: sanitizeBriefText(parsed.audience, 200),
          finalOutputMode,
          targetFormat: sanitizeBriefText(parsed.targetFormat, 120),
          category: validCats.has(rawCat) ? rawCat : undefined,
          selectedDeliverables: selectedDeliverables.length > 0 ? selectedDeliverables : undefined,
          characterNotes: sanitizeBriefText(parsed.characterNotes, 500),
          voiceTone: sanitizeBriefText(parsed.voiceTone, 240),
          visualStyle: sanitizeBriefText(parsed.visualStyle, 300),
          storyArc: sanitizeBriefText(parsed.storyArc, 400),
          aiInfluencerMode: Boolean(parsed.aiInfluencerMode),
        },
      });
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Fallback production check if dist exists even when NODE_ENV isn't set
  if (!isProduction && fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'))) {
    // Vite middleware already handles dev serving
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EasingQuest server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server EasingQuest:', err);
  process.exit(1);
});
