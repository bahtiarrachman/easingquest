export type StaffKey =
  | 'script'
  | 'character'
  | 'storyboard'
  | 'animator'
  | 'designer'
  | 'copy'
  | 'ux'
  | 'dev'
  | 'supervisor';

export type GamePhase =
  | 'loading'
  | 'idle'
  | 'dialogue'
  | 'choice'
  | 'form'
  | 'room-tour'
  | 'working'
  | 'review'
  | 'archive';

export type TimeMood = 'pagi' | 'sore' | 'hujan' | 'malam';

export type ModalityKey = 'text' | 'image' | 'video' | 'voice';

export type BatteryState = 'installed' | 'spare' | 'retired';

export type DeliverableType =
  | 'naskah'
  | 'storyboard'
  | 'karakter'
  | 'animasi_video'
  | 'copywriting'
  | 'desain_ux'
  | 'web_app';

export interface StaffMember {
  key: StaffKey;
  name: string;
  role: string;
  roomLabel: string;
  gender: 'male' | 'female';
  attire: 'mens_formal' | 'hijab_syari' | 'casual_long_hair';
  hijabColor?: string;
  accentColor: string;
  hairColor: string;
  hairStyle: 'spiky' | 'bob' | 'messy' | 'ponytail' | 'slick' | 'wavy' | 'short' | 'twin' | 'parted' | 'long';
  outfitColor: string;
  skinTone: string;
  hasGlasses?: boolean;
  isLead?: boolean;
  deskPos: [number, number, number];
  chairRotY: number;
  camDialogueOffset: [number, number, number];
  camWorkOffset: [number, number, number];
  greeting: string;
  lowBatteryLine: string;
  doneLine: string;
  specialty: DeliverableType[];
}

export interface StaffBattery {
  id: string;
  staffKey: StaffKey;
  label: string;
  creditLimitTokens: number;
  creditUsedTokens: number;
  state: BatteryState;
  providerId: string;
  createdAt: string;
  retiredAt?: string;
}

export interface ModelOption {
  id: string;
  label: string;
  provider: 'gemini' | 'openai' | 'anthropic' | 'custom';
  modality: ModalityKey;
  tier: 'Hemat' | 'Seimbang' | 'Kualitas Tinggi';
  speed: 'Sangat Cepat' | 'Cepat' | 'Menengah';
  estUsdPer1k: number;
  note: string;
  serverBacked?: boolean;
}

export interface ProviderConfigView {
  id: string;
  provider: 'gemini' | 'openai' | 'anthropic' | 'custom';
  label: string;
  hasKey: boolean;
  maskedKey: string;
  source: 'builtin' | 'byok' | 'none';
  baseUrl?: string;
  defaultModel: string;
  updatedAt: string;
}

export interface StaffRouteConfig {
  staffKey: StaffKey;
  nyawaProviderId: string; // Identity / persona routing key
  nyawaModel: string;
  activeBatteryId: string;
}

export interface SeriesBible {
  seriesTitle: string;
  characterNotes: string;
  voiceTone: string;
  visualStyle: string;
  storyArc: string;
  aiInfluencerMode: boolean;
  aiDisclosureLabel: string;
  originalPersonaConfirmed: boolean;
}

export type FinalOutputMode = 'laporan_pdf' | 'gambar' | 'video' | 'audio' | 'web_app';

export interface ProjectBrief {
  id: string;
  title: string;
  category:
    | 'video_berseri'
    | 'ai_influencer'
    | 'web_app'
    | 'naskah_storyboard'
    | 'copy_umkm'
    | 'desain_karakter'
    | 'bebas';
  description: string;
  audience: string;
  episodeNumber: number;
  targetFormat: string;
  finalOutputMode?: FinalOutputMode;
  tokenSaver: boolean;
  selectedDeliverables: DeliverableType[];
  modelPrefs: Record<ModalityKey, string>;
  bible: SeriesBible;
  createdAt: string;
}

export interface OrchestratedTask {
  id: string;
  staffKey: StaffKey;
  deliverable: DeliverableType;
  title: string;
  summary: string;
  estTokens: number;
  status: 'pending' | 'running' | 'done' | 'error';
}

export interface DeliverableResult {
  id: string;
  taskId: string;
  staffKey: StaffKey;
  deliverable: DeliverableType;
  title: string;
  content: string;
  htmlPreview?: string;
  tokensUsed: number;
  estCostUsd: number;
  modelUsed: string;
  revisionCount: number;
  aiLabelApplied?: boolean;
  updatedAt: string;
}

export interface ProjectRecord {
  brief: ProjectBrief;
  planSummary: string;
  tasks: OrchestratedTask[];
  results: DeliverableResult[];
  totalTokensUsed: number;
  totalEstCostUsd: number;
  status: 'active' | 'archived';
  completedAt?: string;
  storageScope?: 'trial' | 'account';
  expiresAt?: number;
}

export interface DialogueMessage {
  speaker: StaffKey;
  text: string;
  mood?: 'neutral' | 'happy' | 'thinking' | 'warning';
}

export interface ChatLogEntry {
  id: string;
  sender: 'user' | 'staff' | 'system';
  staffKey?: StaffKey;
  text: string;
  timestamp: string;
  mood?: 'neutral' | 'happy' | 'thinking' | 'warning';
  tag?: string;
}

export interface ChoiceOption {
  id: string;
  label: string;
  subtitle: string;
  category: ProjectBrief['category'];
  recommendedStaff: StaffKey;
  defaultDeliverables: DeliverableType[];
}

export interface UsageLogEntry {
  id: string;
  timestamp: string;
  projectTitle: string;
  staffKey: StaffKey;
  taskTitle: string;
  model: string;
  tokensUsed: number;
  estCostUsd: number;
  mode: 'hemat' | 'normal';
}
