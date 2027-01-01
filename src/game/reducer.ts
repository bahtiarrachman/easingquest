import {
  ChatLogEntry,
  DeliverableResult,
  DialogueMessage,
  GamePhase,
  OrchestratedTask,
  ProjectBrief,
  ProjectRecord,
  StaffBattery,
  StaffKey,
  StaffRouteConfig,
  TimeMood,
  UsageLogEntry,
} from '../types/easing';
import { createDefaultBatteries, createDefaultRoutes, STAFF_MAP } from '../data/staff';

export interface GameState {
  phase: GamePhase;
  mood: TimeMood;
  activeSpeaker: StaffKey;
  workingStaff: StaffKey | null;
  dialogue: DialogueMessage;
  chatHistory: ChatLogEntry[];
  selectedCategory: ProjectBrief['category'];
  currentProject: ProjectRecord | null;
  activeResultTab: string | null;
  archive: ProjectRecord[];
  batteries: StaffBattery[];
  routes: StaffRouteConfig[];
  usageLog: UsageLogEntry[];
  hudCollapsed: boolean;
  errorMessage: string | null;
  pendingWorkBrief: ProjectBrief | null;
  shakeToken: number;
}

export type GameAction =
  | { type: 'SET_PHASE'; phase: GamePhase }
  | { type: 'SET_MOOD'; mood: TimeMood }
  | { type: 'FOCUS_STAFF'; staffKey: StaffKey; text?: string; mood?: DialogueMessage['mood'] }
  | { type: 'SET_DIALOGUE'; dialogue: DialogueMessage; phase?: GamePhase; recordInLog?: boolean; tag?: string }
  | { type: 'ADD_CHAT_ENTRY'; entry: ChatLogEntry }
  | { type: 'CLEAR_CHAT_HISTORY' }
  | { type: 'SELECT_CHOICE'; category: ProjectBrief['category']; staffKey: StaffKey; text: string }
  | { type: 'OPEN_WORK_CONFIRM'; brief: ProjectBrief }
  | { type: 'CANCEL_WORK_CONFIRM' }
  | { type: 'START_ORCHESTRATION'; brief: ProjectBrief; planSummary: string; tasks: OrchestratedTask[]; tokensUsed: number; costUsd: number }
  | { type: 'SET_TASK_STATUS'; taskId: string; status: OrchestratedTask['status']; staffKey?: StaffKey }
  | { type: 'WORK_COMPLETE'; result: DeliverableResult }
  | { type: 'CHANGE_RESULT_TAB'; tabId: string }
  | { type: 'UPDATE_RESULT'; result: DeliverableResult }
  | {
      type: 'ARCHIVE_CURRENT';
      storageScope?: 'trial' | 'account';
      expiresAt?: number;
      dialogueText?: string;
    }
  | { type: 'SET_ARCHIVE'; archive: ProjectRecord[] }
  | { type: 'PRUNE_EXPIRED_ARCHIVES' }
  | { type: 'OPEN_ARCHIVED'; project: ProjectRecord }
  | { type: 'DELETE_ARCHIVED'; projectId: string }
  | { type: 'UPDATE_BATTERIES'; batteries: StaffBattery[] }
  | { type: 'UPDATE_ROUTES'; routes: StaffRouteConfig[] }
  | { type: 'CONSUME_BATTERY'; staffKey: StaffKey; tokens: number; model: string; projectTitle: string; taskTitle: string; mode: 'hemat' | 'normal'; costUsd: number }
  | { type: 'TOGGLE_HUD' }
  | { type: 'SET_ERROR'; message: string | null }
  | { type: 'HYDRATE_PERSISTED'; payload: Partial<Pick<GameState, 'archive' | 'batteries' | 'routes' | 'usageLog' | 'mood' | 'chatHistory'>> }
  | { type: 'TRIGGER_SHAKE' };

export const GUEST_ARCHIVE_TTL_MS = 60 * 60 * 1000;

export function pruneExpiredTrialArchives(items: ProjectRecord[]): ProjectRecord[] {
  // Guest archives now stay safely cached on this user's own device until they sign in & claim them
  return items.filter((item) => Boolean(item?.brief?.id));
}

export const initialGameState: GameState = {
  phase: 'dialogue',
  mood: 'pagi',
  activeSpeaker: 'supervisor',
  workingStaff: null,
  dialogue: {
    speaker: 'supervisor',
    text: STAFF_MAP.supervisor.greeting,
    mood: 'happy',
  },
  chatHistory: [
    {
      id: 'chat-welcome-supervisor',
      sender: 'staff',
      staffKey: 'supervisor',
      text: STAFF_MAP.supervisor.greeting,
      timestamp: new Date().toISOString(),
      mood: 'happy',
      tag: 'Sapaan',
    },
  ],
  selectedCategory: 'video_berseri',
  currentProject: null,
  activeResultTab: null,
  archive: [],
  batteries: createDefaultBatteries(),
  routes: createDefaultRoutes(),
  usageLog: [],
  hudCollapsed: false,
  errorMessage: null,
  pendingWorkBrief: null,
  shakeToken: 0,
};

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'SET_PHASE':
      return { ...state, phase: action.phase, errorMessage: null };

    case 'SET_MOOD':
      return { ...state, mood: action.mood };

    case 'FOCUS_STAFF': {
      const staff = STAFF_MAP[action.staffKey];
      return {
        ...state,
        activeSpeaker: action.staffKey,
        phase: state.phase === 'working' ? 'working' : 'dialogue',
        dialogue: {
          speaker: action.staffKey,
          text: action.text ?? staff.greeting,
          mood: action.mood ?? 'neutral',
        },
        errorMessage: null,
      };
    }

    case 'SET_DIALOGUE': {
      const nextHistory = action.recordInLog
        ? [
            ...state.chatHistory,
            {
              id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              sender: 'staff' as const,
              staffKey: action.dialogue.speaker,
              text: action.dialogue.text,
              timestamp: new Date().toISOString(),
              mood: action.dialogue.mood,
              tag: action.tag,
            },
          ].slice(-60)
        : state.chatHistory;
      return {
        ...state,
        activeSpeaker: action.dialogue.speaker,
        dialogue: action.dialogue,
        chatHistory: nextHistory,
        phase: action.phase ?? 'dialogue',
      };
    }

    case 'ADD_CHAT_ENTRY':
      return {
        ...state,
        chatHistory: [...state.chatHistory, action.entry].slice(-60),
      };

    case 'CLEAR_CHAT_HISTORY': {
      const cur = STAFF_MAP[state.activeSpeaker];
      return {
        ...state,
        chatHistory: [
          {
            id: `chat-reset-${Date.now()}`,
            sender: 'staff',
            staffKey: cur.key,
            text: cur.greeting,
            timestamp: new Date().toISOString(),
            mood: 'neutral',
            tag: 'Awal Baru',
          },
        ],
      };
    }

    case 'SELECT_CHOICE':
      return {
        ...state,
        selectedCategory: action.category,
        activeSpeaker: action.staffKey,
        dialogue: {
          speaker: action.staffKey,
          text: action.text,
          mood: 'happy',
        },
        phase: 'form',
        shakeToken: state.shakeToken + 1,
      };

    case 'OPEN_WORK_CONFIRM':
      return { ...state, pendingWorkBrief: action.brief };

    case 'CANCEL_WORK_CONFIRM':
      return { ...state, pendingWorkBrief: null };

    case 'START_ORCHESTRATION':
      return {
        ...state,
        pendingWorkBrief: null,
        phase: 'working',
        activeSpeaker: 'supervisor',
        workingStaff: action.tasks[0]?.staffKey ?? 'supervisor',
        errorMessage: null,
        dialogue: {
          speaker: 'supervisor',
          text: action.planSummary,
          mood: 'happy',
        },
        chatHistory: [
          ...state.chatHistory,
          {
            id: `chat-plan-${Date.now()}`,
            sender: 'staff' as const,
            staffKey: 'supervisor' as const,
            text: action.planSummary,
            timestamp: new Date().toISOString(),
            mood: 'happy' as const,
            tag: 'Rencana Tim',
          },
        ].slice(-60),
        currentProject: {
          brief: action.brief,
          planSummary: action.planSummary,
          tasks: action.tasks,
          results: [],
          totalTokensUsed: action.tokensUsed,
          totalEstCostUsd: action.costUsd,
          status: 'active',
        },
        activeResultTab: null,
      };

    case 'SET_TASK_STATUS': {
      if (!state.currentProject) return state;
      const tasks = state.currentProject.tasks.map((t) =>
        t.id === action.taskId ? { ...t, status: action.status } : t,
      );
      const nextWorker = action.staffKey ?? state.workingStaff;
      const nextSpeaker = action.staffKey ?? state.activeSpeaker;
      return {
        ...state,
        workingStaff: nextWorker,
        activeSpeaker: nextSpeaker,
        currentProject: { ...state.currentProject, tasks },
      };
    }

    case 'WORK_COMPLETE': {
      // Null-check guard as required in implementation notes
      if (!state.currentProject) return state;
      const results = [...state.currentProject.results, action.result];
      const tasks = state.currentProject.tasks.map((t) =>
        t.id === action.result.taskId ? { ...t, status: 'done' as const } : t,
      );
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          tasks,
          results,
          totalTokensUsed: state.currentProject.totalTokensUsed + action.result.tokensUsed,
          totalEstCostUsd: state.currentProject.totalEstCostUsd + action.result.estCostUsd,
        },
        activeResultTab: state.activeResultTab ?? action.result.id,
      };
    }

    case 'CHANGE_RESULT_TAB': {
      // Null-check guard as required in implementation notes
      if (!state.currentProject) return state;
      return { ...state, activeResultTab: action.tabId };
    }

    case 'UPDATE_RESULT': {
      if (!state.currentProject) return state;
      const prev = state.currentProject.results.find((r) => r.id === action.result.id);
      const deltaTokens = prev ? Math.max(0, action.result.tokensUsed - prev.tokensUsed) : 0;
      const deltaCost = prev ? Math.max(0, action.result.estCostUsd - prev.estCostUsd) : 0;
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          results: state.currentProject.results.map((r) =>
            r.id === action.result.id ? action.result : r,
          ),
          totalTokensUsed: state.currentProject.totalTokensUsed + deltaTokens,
          totalEstCostUsd: state.currentProject.totalEstCostUsd + deltaCost,
        },
      };
    }

    case 'ARCHIVE_CURRENT': {
      if (!state.currentProject) return state;
      const scope = action.storageScope ?? 'trial';
      const now = Date.now();
      const archived: ProjectRecord = {
        ...state.currentProject,
        status: 'archived',
        completedAt: new Date(now).toISOString(),
        storageScope: scope,
        expiresAt: scope === 'trial' ? action.expiresAt ?? now + GUEST_ARCHIVE_TTL_MS : undefined,
      };
      const existing = state.archive.filter((a) => a.brief.id !== archived.brief.id);
      const defaultMsg =
        scope === 'account'
          ? `"${archived.brief.title}" tersimpan privat di akunmu dan aman dari pengguna lain.`
          : `"${archived.brief.title}" tersimpan aman di cache perangkat ini (tidak bisa dilihat orang lain). Begitu kamu daftar dan masuk, arsip ini otomatis dipindahkan ke akunmu.`;
      return {
        ...state,
        archive: [archived, ...existing].slice(0, 40),
        phase: 'archive',
        dialogue: {
          speaker: 'supervisor',
          text: action.dialogueText ?? defaultMsg,
          mood: 'happy',
        },
      };
    }

    case 'SET_ARCHIVE':
      return {
        ...state,
        archive: action.archive,
      };

    case 'PRUNE_EXPIRED_ARCHIVES': {
      const next = pruneExpiredTrialArchives(state.archive);
      if (next.length === state.archive.length) return state;
      return {
        ...state,
        archive: next,
      };
    }

    case 'OPEN_ARCHIVED':
      return {
        ...state,
        currentProject: action.project,
        activeResultTab: action.project.results[0]?.id ?? null,
        phase: 'review',
        dialogue: {
          speaker: 'supervisor',
          text: `Membuka kembali arsip "${action.project.brief.title}" (Episode ${action.project.brief.episodeNumber}).`,
          mood: 'neutral',
        },
      };

    case 'DELETE_ARCHIVED':
      return {
        ...state,
        archive: state.archive.filter((a) => a.brief.id !== action.projectId),
      };

    case 'UPDATE_BATTERIES':
      return { ...state, batteries: action.batteries };

    case 'UPDATE_ROUTES':
      return { ...state, routes: action.routes };

    case 'CONSUME_BATTERY': {
      const route = state.routes.find((r) => r.staffKey === action.staffKey);
      const activeBatId = route?.activeBatteryId;
      const batteries = state.batteries.map((b) => {
        if (b.id !== activeBatId && !(b.staffKey === action.staffKey && b.state === 'installed')) {
          return b;
        }
        const used = b.creditUsedTokens + action.tokens;
        const depleted = used >= b.creditLimitTokens;
        return {
          ...b,
          creditUsedTokens: Math.min(used, b.creditLimitTokens),
          state: depleted ? ('retired' as const) : b.state,
          retiredAt: depleted ? new Date().toISOString() : b.retiredAt,
        };
      });
      const entry: UsageLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        projectTitle: action.projectTitle,
        staffKey: action.staffKey,
        taskTitle: action.taskTitle,
        model: action.model,
        tokensUsed: action.tokens,
        estCostUsd: action.costUsd,
        mode: action.mode,
      };
      return {
        ...state,
        batteries,
        usageLog: [entry, ...state.usageLog].slice(0, 80),
      };
    }

    case 'TOGGLE_HUD':
      return { ...state, hudCollapsed: !state.hudCollapsed };

    case 'SET_ERROR':
      return { ...state, errorMessage: action.message };

    case 'HYDRATE_PERSISTED':
      return {
        ...state,
        archive: Array.isArray(action.payload.archive)
          ? pruneExpiredTrialArchives(action.payload.archive)
          : state.archive,
        batteries: action.payload.batteries ?? state.batteries,
        routes: action.payload.routes ?? state.routes,
        usageLog: action.payload.usageLog ?? state.usageLog,
        mood: action.payload.mood ?? state.mood,
        chatHistory:
          Array.isArray(action.payload.chatHistory) && action.payload.chatHistory.length > 0
            ? action.payload.chatHistory.slice(-60)
            : state.chatHistory,
      };

    case 'TRIGGER_SHAKE':
      return { ...state, shakeToken: state.shakeToken + 1 };

    default:
      return state;
  }
}
