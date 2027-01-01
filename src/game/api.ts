import {
  OrchestratedTask,
  ProjectBrief,
  ProjectRecord,
  ProviderConfigView,
} from '../types/easing';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

// Session token lives strictly in JS memory (never written to localStorage/sessionStorage)
let activeAuthToken: string | null = null;

export function setAuthToken(token: string | null) {
  activeAuthToken = token;
}

async function jsonRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (activeAuthToken) {
    headers.Authorization = `Bearer ${activeAuthToken}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Permintaan gagal (${res.status})`);
  }
  return data;
}

export function registerAccount(payload: { name: string; email: string; password: string }) {
  return jsonRequest<{ user: AuthUser; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginAccount(payload: { email: string; password: string }) {
  return jsonRequest<{ user: AuthUser; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutAccount() {
  return jsonRequest<{ ok: boolean }>('/api/auth/logout', {
    method: 'POST',
  });
}

export function fetchCurrentUser() {
  return jsonRequest<{ user: AuthUser }>('/api/auth/me');
}

export function fetchAccountArchives() {
  return jsonRequest<{ archives: ProjectRecord[] }>('/api/archives');
}

export function saveAccountArchive(project: ProjectRecord) {
  return jsonRequest<{ archive: ProjectRecord; archives: ProjectRecord[] }>('/api/archives', {
    method: 'POST',
    body: JSON.stringify({ project }),
  });
}

export function claimGuestArchives(projects: ProjectRecord[]) {
  return jsonRequest<{ archives: ProjectRecord[]; claimedCount: number }>('/api/archives/claim', {
    method: 'POST',
    body: JSON.stringify({ projects }),
  });
}

export function deleteAccountArchive(projectId: string) {
  return jsonRequest<{ ok: boolean; archives: ProjectRecord[] }>(
    `/api/archives/${encodeURIComponent(projectId)}`,
    { method: 'DELETE' },
  );
}

export function fetchProviders() {
  return jsonRequest<{ providers: ProviderConfigView[] }>('/api/providers');
}

export function saveByokProvider(payload: {
  provider: 'gemini' | 'openai' | 'anthropic' | 'custom';
  label: string;
  apiKey: string;
  baseUrl?: string;
  defaultModel?: string;
}) {
  return jsonRequest<{ provider: ProviderConfigView }>('/api/providers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteByokProvider(id: string) {
  return jsonRequest<{ ok: boolean }>(`/api/providers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function orchestrateProject(brief: ProjectBrief, providerId?: string) {
  return jsonRequest<{
    planSummary: string;
    tasks: OrchestratedTask[];
    tokensUsed: number;
    modelUsed: string;
  }>('/api/orchestrate', {
    method: 'POST',
    body: JSON.stringify({ brief, providerId }),
  });
}

export function executeStaffTask(payload: {
  brief: ProjectBrief;
  task: OrchestratedTask;
  providerId?: string;
  model?: string;
  previousContext?: string;
}) {
  return jsonRequest<{
    content: string;
    htmlPreview?: string;
    tokensUsed: number;
    modelUsed: string;
    aiLabelApplied?: boolean;
  }>('/api/execute', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function reviseDeliverable(payload: {
  currentContent: string;
  feedback: string;
  deliverable: string;
  tokenSaver: boolean;
  providerId?: string;
  model?: string;
  aiInfluencerMode?: boolean;
  aiDisclosureLabel?: string;
}) {
  return jsonRequest<{
    content: string;
    htmlPreview?: string;
    tokensUsed: number;
    modelUsed: string;
  }>('/api/revise', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface CapabilityItem {
  format: string;
  label: string;
  requested: boolean;
  ready: boolean;
  mode: 'api' | 'byok-media' | 'prompt-only';
  providerLabel: string;
  note: string;
}

export function checkCapabilities(payload: {
  formats: string[];
  routes: Array<{ staffKey: string; nyawaProviderId: string }>;
}) {
  return jsonRequest<{
    capabilities: CapabilityItem[];
    hasAnyKey: boolean;
    fallbackMode: boolean;
    recommendation: string;
  }>('/api/capabilities', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function sendStaffChat(payload: {
  staffKey: string;
  phase: 'dialogue' | 'choice' | 'form' | 'working' | 'review' | 'revision' | 'battery';
  userMessage?: string;
  context?: string;
  providerId?: string;
  batteryPct?: number;
  history?: Array<{ sender: 'user' | 'staff'; text: string }>;
}) {
  return jsonRequest<{
    reply: string;
    tokensUsed: number;
    modelUsed: string;
  }>('/api/staff-chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface ExtractedBriefDraft {
  title: string;
  episodeNumber: number;
  description: string;
  audience: string;
  finalOutputMode: 'laporan_pdf' | 'gambar' | 'video' | 'audio' | 'web_app';
  targetFormat: string;
  category?: ProjectBrief['category'];
  selectedDeliverables?: ProjectBrief['selectedDeliverables'];
  characterNotes?: string;
  voiceTone?: string;
  visualStyle?: string;
  storyArc?: string;
  aiInfluencerMode?: boolean;
}

export function extractBriefFromChat(payload: {
  history: Array<{ sender: 'user' | 'staff' | 'system'; text: string }>;
  providerId?: string;
}) {
  return jsonRequest<{
    hasDraft: boolean;
    draft: ExtractedBriefDraft | null;
  }>('/api/extract-brief', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
