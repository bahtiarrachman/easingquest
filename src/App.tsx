import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  Archive,
  BatteryCharging,
  BookOpenText,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Home,
  LogIn,
  LogOut,
  Moon,
  Sun,
  Sunrise,
} from 'lucide-react';
import {
  DELIVERABLE_META,
  estimateCostUsd,
  STAFF_MAP,
  STAFF_MEMBERS,
} from './data/staff';
import { PAPER_GRAIN_DATA_URL } from './theme/watercolorTokens';
import {
  AuthUser,
  claimGuestArchives,
  deleteAccountArchive,
  deleteByokProvider,
  executeStaffTask,
  fetchAccountArchives,
  fetchProviders,
  logoutAccount,
  orchestrateProject,
  reviseDeliverable,
  saveAccountArchive,
  saveByokProvider,
  sendStaffChat,
  setAuthToken,
} from './game/api';
import {
  gameReducer,
  initialGameState,
} from './game/reducer';
import { generateArifPdfReport } from './utils/pdfReport';
import { OfficeCanvas } from './scene/OfficeCanvas';
import {
  ChoiceOption,
  DeliverableResult,
  DeliverableType,
  GamePhase,
  ProjectBrief,
  ProjectRecord,
  ProviderConfigView,
  SeriesBible,
  StaffKey,
  TimeMood,
} from './types/easing';
import { ArchiveList } from './ui/ArchiveList';
import { AuthModal } from './ui/AuthModal';
import { BatteryConfirmModal, OutputFormatKey } from './ui/BatteryConfirmModal';
import { BatteryManager } from './ui/BatteryManager';
import { ChatScrollSheet } from './ui/ChatScrollSheet';
import { ChoiceButtons } from './ui/ChoiceButtons';
import { DialogueBox } from './ui/DialogueBox';
import { LoadingScreen } from './ui/LoadingScreen';
import { ProjectForm } from './ui/ProjectForm';
import { ResultsPanel } from './ui/ResultsPanel';
import { TransitionOverlay } from './ui/TransitionOverlay';

const STORAGE_KEY = 'easingquest_state_v1';
const GUEST_ARCHIVE_STORAGE_KEY = 'easingquest_guest_archive_v1';
const FORMATS_STORAGE_KEY = 'easingquest_formats_v1';

function loadGuestDeviceArchive(): ProjectRecord[] {
  try {
    const raw = localStorage.getItem(GUEST_ARCHIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is ProjectRecord => Boolean(item?.brief?.id))
      : [];
  } catch {
    return [];
  }
}

function saveGuestDeviceArchive(items: ProjectRecord[]) {
  try {
    const clean = items
      .filter((item) => item?.brief?.id && item.storageScope !== 'account')
      .map((item) => ({ ...item, storageScope: 'trial' as const }));
    localStorage.setItem(GUEST_ARCHIVE_STORAGE_KEY, JSON.stringify(clean.slice(0, 40)));
  } catch {
    // Ignore quota errors
  }
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const [providers, setProviders] = useState<ProviderConfigView[]>([]);
  const [showBatteryManager, setShowBatteryManager] = useState(false);
  const [revisingId, setRevisingId] = useState<string | null>(null);
  const [formDeliverables, setFormDeliverables] = useState<DeliverableType[] | undefined>(undefined);
  const [seedBible, setSeedBible] = useState<(Partial<SeriesBible> & { episodeNumber?: number }) | undefined>(undefined);
  const [workingText, setWorkingText] = useState<string | null>(null);
  const [activeProgressText, setActiveProgressText] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [transitionKey, setTransitionKey] = useState<string>('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatSheetOpen, setChatSheetOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [bottomInsetPx, setBottomInsetPx] = useState(190);
  const bottomDockRef = useRef<HTMLDivElement>(null);
  const [preferredFormats, setPreferredFormats] = useState<OutputFormatKey[]>(() => {
    try {
      const saved = localStorage.getItem(FORMATS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore corrupt preference
    }
    return ['teks', 'gambar'];
  });

  const speakingAmplitudeRef = useRef(0);

  const isDark = state.mood === 'malam' || state.mood === 'hujan';

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Keyboard accessibility: Escape closes top-most open modal, sheet, or sub-view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (authModalOpen) {
        setAuthModalOpen(false);
        setAuthReason(null);
      } else if (showBatteryManager) {
        setShowBatteryManager(false);
      } else if (state.pendingWorkBrief) {
        dispatch({ type: 'CANCEL_WORK_CONFIRM' });
      } else if (chatSheetOpen) {
        setChatSheetOpen(false);
      } else if (state.phase === 'form' || state.phase === 'review' || state.phase === 'archive') {
        dispatch({ type: 'SET_PHASE', phase: 'dialogue' });
      } else if (state.phase === 'choice') {
        dispatch({ type: 'SET_PHASE', phase: 'dialogue' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, showBatteryManager, state.pendingWorkBrief, chatSheetOpen, state.phase]);

  useEffect(() => {
    const el = bottomDockRef.current;
    if (!el) return;
    const measure = () => {
      setBottomInsetPx(Math.round(el.getBoundingClientRect().height));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [state.hudCollapsed, state.phase, chatSheetOpen, isDesktop]);

  // Hydrate persisted non-secret state and device-only guest archive cache
  useEffect(() => {
    try {
      const guestList = loadGuestDeviceArchive();
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const legacyArchive = Array.isArray(parsed.archive)
          ? (parsed.archive as ProjectRecord[]).filter(
              (item) => Boolean(item?.brief?.id) && item.storageScope !== 'account',
            )
          : [];
        const mergedMap = new Map<string, ProjectRecord>();
        for (const item of [...guestList, ...legacyArchive]) {
          mergedMap.set(item.brief.id, { ...item, storageScope: 'trial' });
        }
        const mergedGuest = Array.from(mergedMap.values());
        if (legacyArchive.length > 0) {
          saveGuestDeviceArchive(mergedGuest);
        }
        dispatch({
          type: 'HYDRATE_PERSISTED',
          payload: {
            ...(parsed as Partial<typeof state>),
            archive: mergedGuest,
          },
        });
      } else if (guestList.length > 0) {
        dispatch({ type: 'SET_ARCHIVE', archive: guestList });
      }
    } catch {
      // Ignore corrupt local state
    }
    fetchProviders()
      .then((res) => setProviders(res.providers))
      .catch(() => {});
  }, []);

  // Persist non-secret preferences locally; guest archives live in dedicated device cache until claimed after login
  useEffect(() => {
    try {
      const snapshot = {
        batteries: state.batteries,
        routes: state.routes,
        usageLog: state.usageLog,
        mood: state.mood,
        chatHistory: state.chatHistory.slice(-60),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota errors
    }
  }, [state.batteries, state.routes, state.usageLog, state.mood, state.chatHistory]);

  // Keep dedicated guest device archive cache synced whenever user is not logged in
  useEffect(() => {
    if (authUser) return;
    saveGuestDeviceArchive(state.archive);
  }, [authUser, state.archive]);

  // Safety timeout so LoadingScreen never blocks on slow software WebGL
  useEffect(() => {
    const timer = window.setTimeout(() => setSceneReady(true), 800);
    return () => window.clearTimeout(timer);
  }, []);

  // Trigger subtle watercolor wash transition on major phase switches
  const prevPhaseRef = useRef<GamePhase>(state.phase);
  useEffect(() => {
    if (prevPhaseRef.current !== state.phase) {
      if (
        state.phase === 'room-tour' ||
        state.phase === 'working' ||
        state.phase === 'review' ||
        state.phase === 'archive'
      ) {
        setTransitionKey(`${state.phase}-${Date.now()}`);
      }
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase]);

  const handleFormatsChange = useCallback((formats: OutputFormatKey[]) => {
    setPreferredFormats(formats);
    try {
      localStorage.setItem(FORMATS_STORAGE_KEY, JSON.stringify(formats));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handleStaffChat = useCallback(
    async (
      userMessage?: string,
      phaseOverride?: 'dialogue' | 'choice' | 'form' | 'working' | 'review' | 'revision' | 'battery',
    ) => {
      const speakerKey = state.dialogue.speaker;
      const staff = STAFF_MAP[speakerKey];
      const route = state.routes.find((r) => r.staffKey === speakerKey);
      const bat = state.batteries.find((b) => b.staffKey === speakerKey && b.state === 'installed');
      const rem = bat ? Math.max(0, bat.creditLimitTokens - bat.creditUsedTokens) : 0;
      const batteryPct = bat
        ? Math.round((rem / Math.max(1, bat.creditLimitTokens)) * 100)
        : 100;

      const resolvedPhase: 'dialogue' | 'choice' | 'form' | 'working' | 'review' | 'revision' | 'battery' =
        phaseOverride ??
        (state.phase === 'choice' ||
        state.phase === 'form' ||
        state.phase === 'working' ||
        state.phase === 'review'
          ? state.phase
          : 'dialogue');

      // Open the scrollable reading sheet so long replies are effortless to read
      setChatSheetOpen(true);

      if (userMessage && userMessage.trim()) {
        dispatch({
          type: 'ADD_CHAT_ENTRY',
          entry: {
            id: `chat-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'user',
            staffKey: speakerKey,
            text: userMessage.trim(),
            timestamp: new Date().toISOString(),
          },
        });
      }

      const recentHistory = state.chatHistory
        .filter((entry) => entry.staffKey === speakerKey || (entry.sender === 'user' && !entry.staffKey))
        .slice(-10)
        .map((entry) => ({
          sender: entry.sender === 'user' ? ('user' as const) : ('staff' as const),
          text: entry.text,
        }));

      setChatLoading(true);
      try {
        const res = await sendStaffChat({
          staffKey: speakerKey,
          phase: resolvedPhase,
          userMessage,
          history: recentHistory,
          context: state.currentProject
            ? `Proyek aktif: ${state.currentProject.brief.title}. Format pilihan: ${state.currentProject.brief.finalOutputMode || 'laporan_pdf'}.`
            : undefined,
          providerId: route?.nyawaProviderId,
          batteryPct,
        });
        dispatch({
          type: 'SET_DIALOGUE',
          dialogue: {
            speaker: speakerKey,
            text: res.reply,
            mood: resolvedPhase === 'battery' && batteryPct < 20 ? 'warning' : 'neutral',
          },
          recordInLog: true,
          tag: resolvedPhase === 'battery' ? 'Cek Daya' : 'Balasan',
        });
        if (res.tokensUsed > 0) {
          dispatch({
            type: 'CONSUME_BATTERY',
            staffKey: speakerKey,
            tokens: res.tokensUsed,
            model: res.modelUsed,
            projectTitle: state.currentProject?.brief.title || 'Obrolan Kantor',
            taskTitle: resolvedPhase === 'battery' ? 'Cek kondisi daya' : `Dialog ${staff.name}`,
            mode: 'hemat',
            costUsd: estimateCostUsd(res.modelUsed, res.tokensUsed),
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Belum bisa terhubung ke staf AI.';
        dispatch({ type: 'SET_ERROR', message: msg });
        dispatch({ type: 'TRIGGER_SHAKE' });
        dispatch({
          type: 'ADD_CHAT_ENTRY',
          entry: {
            id: `chat-err-${Date.now()}`,
            sender: 'staff',
            staffKey: speakerKey,
            text: `Maaf, belum bisa terhubung: ${msg}`,
            timestamp: new Date().toISOString(),
            mood: 'warning',
            tag: 'Kendala',
          },
        });
      } finally {
        setChatLoading(false);
      }
    },
    [
      state.batteries,
      state.chatHistory,
      state.currentProject,
      state.dialogue.speaker,
      state.phase,
      state.routes,
    ],
  );

  const handleSelectStaff = useCallback(
    (staffKey: StaffKey) => {
      const s = STAFF_MAP[staffKey];
      dispatch({ type: 'FOCUS_STAFF', staffKey, text: s.greeting });
    },
    [],
  );

  const handleChoiceSelect = (choice: ChoiceOption) => {
    setFormDeliverables(choice.defaultDeliverables);
    setSeedBible(undefined);
    const s = STAFF_MAP[choice.recommendedStaff];
    dispatch({
      type: 'SELECT_CHOICE',
      category: choice.category,
      staffKey: choice.recommendedStaff,
      text: `Pilihan bagus! ${s.name} akan ikut membantu menyiapkan ${choice.label}. Ceritakan sedikit detailnya di form berikut ya.`,
    });
  };

  const handleOpenNewProject = () => {
    setFormDeliverables(undefined);
    setSeedBible(undefined);
    dispatch({ type: 'SET_PHASE', phase: 'form' });
  };

  const handleNextEpisode = (source: ProjectRecord) => {
    setFormDeliverables(source.brief.selectedDeliverables);
    setSeedBible({
      ...source.brief.bible,
      episodeNumber: source.brief.episodeNumber + 1,
    });
    dispatch({ type: 'SET_PHASE', phase: 'form' });
  };

  const handleBriefSubmit = (brief: ProjectBrief) => {
    dispatch({ type: 'SET_PHASE', phase: 'dialogue' });
    dispatch({ type: 'OPEN_WORK_CONFIRM', brief });
  };

  const swapExhaustedBatteries = (brief: ProjectBrief) => {
    const involved: StaffKey[] = Array.from(
      new Set(['supervisor', ...brief.selectedDeliverables.map((d) => DELIVERABLE_META[d].staffKey)]),
    );
    const now = new Date().toISOString();
    let nextBats = [...state.batteries];
    let nextRoutes = [...state.routes];

    for (const staffKey of involved) {
      const spare = nextBats.find((b) => b.staffKey === staffKey && b.state === 'spare');
      let newId = '';
      if (spare) {
        newId = spare.id;
        nextBats = nextBats.map((b) => {
          if (b.staffKey !== staffKey) return b;
          if (b.state === 'installed') return { ...b, state: 'retired', retiredAt: now };
          if (b.id === spare.id) return { ...b, state: 'installed' };
          return b;
        });
      } else {
        newId = `bat-${staffKey}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        nextBats = nextBats.map((b) =>
          b.staffKey === staffKey && b.state === 'installed'
            ? { ...b, state: 'retired', retiredAt: now }
            : b,
        );
        nextBats.push({
          id: newId,
          staffKey,
          label: `Baterai Baru ${STAFF_MAP[staffKey].name}`,
          creditLimitTokens: 25000,
          creditUsedTokens: 0,
          state: 'installed',
          providerId: 'builtin-gemini',
          createdAt: now,
        });
      }
      nextRoutes = nextRoutes.map((r) =>
        r.staffKey === staffKey ? { ...r, activeBatteryId: newId } : r,
      );
    }

    dispatch({ type: 'UPDATE_BATTERIES', batteries: nextBats });
    dispatch({ type: 'UPDATE_ROUTES', routes: nextRoutes });
  };

  const runOrchestratedWorkflow = async (brief: ProjectBrief, swapFirst: boolean) => {
    if (swapFirst) {
      swapExhaustedBatteries(brief);
    }

    dispatch({ type: 'SET_ERROR', message: null });
    setWorkingText('Arif sedang membaca brief kamu dan menyusun rencana pembagian tugas untuk tim...');
    setActiveProgressText('Menyusun rencana kerja');
    dispatch({ type: 'CANCEL_WORK_CONFIRM' });
    dispatch({ type: 'SET_PHASE', phase: 'working' });
    dispatch({ type: 'FOCUS_STAFF', staffKey: 'supervisor', text: 'Tunggu sebentar, aku atur pembagian tugasnya dulu...' });

    try {
      const supRoute = state.routes.find((r) => r.staffKey === 'supervisor');
      const plan = await orchestrateProject(brief, supRoute?.nyawaProviderId);
      const planCost = estimateCostUsd(plan.modelUsed, plan.tokensUsed);

      dispatch({
        type: 'START_ORCHESTRATION',
        brief,
        planSummary: plan.planSummary,
        tasks: plan.tasks,
        tokensUsed: plan.tokensUsed,
        costUsd: planCost,
      });

      dispatch({
        type: 'CONSUME_BATTERY',
        staffKey: 'supervisor',
        tokens: plan.tokensUsed,
        model: plan.modelUsed,
        projectTitle: brief.title,
        taskTitle: 'Orkestrasi rencana tim',
        mode: brief.tokenSaver ? 'hemat' : 'normal',
        costUsd: planCost,
      });

      let contextSummary = '';
      for (let i = 0; i < plan.tasks.length; i++) {
        const task = plan.tasks[i];
        const staff = STAFF_MAP[task.staffKey] || STAFF_MAP.script;
        setActiveProgressText(`Langkah ${i + 1} dari ${plan.tasks.length} · ${staff.name}`);
        setWorkingText(`${staff.name} (${staff.role}) sedang mengerjakan: ${task.title}...`);

        dispatch({
          type: 'SET_TASK_STATUS',
          taskId: task.id,
          status: 'running',
          staffKey: task.staffKey,
        });

        const route = state.routes.find((r) => r.staffKey === task.staffKey);
        const execRes = await executeStaffTask({
          brief,
          task,
          providerId: route?.nyawaProviderId,
          model: brief.modelPrefs.text,
          previousContext: contextSummary,
        });

        const costUsd = estimateCostUsd(execRes.modelUsed, execRes.tokensUsed);
        const resultObj: DeliverableResult = {
          id: `res-${task.id}-${Date.now()}`,
          taskId: task.id,
          staffKey: task.staffKey,
          deliverable: task.deliverable,
          title: task.title,
          content: execRes.content,
          htmlPreview: execRes.htmlPreview,
          tokensUsed: execRes.tokensUsed,
          estCostUsd: costUsd,
          modelUsed: execRes.modelUsed,
          revisionCount: 0,
          aiLabelApplied: execRes.aiLabelApplied,
          updatedAt: new Date().toISOString(),
        };

        dispatch({ type: 'WORK_COMPLETE', result: resultObj });
        dispatch({
          type: 'CONSUME_BATTERY',
          staffKey: task.staffKey,
          tokens: execRes.tokensUsed,
          model: execRes.modelUsed,
          projectTitle: brief.title,
          taskTitle: task.title,
          mode: brief.tokenSaver ? 'hemat' : 'normal',
          costUsd,
        });

        // Keep compact cross-team summary for token-efficient consistency
        const snippet = execRes.content.replace(/```[\s\S]*?```/g, '[Kode HTML telah dibuat]').slice(0, 320);
        contextSummary += `\n[${staff.name} - ${task.deliverable}]: ${snippet}`;
      }

      setWorkingText(null);
      setActiveProgressText(null);
      dispatch({
        type: 'SET_DIALOGUE',
        dialogue: {
          speaker: 'supervisor',
          text: STAFF_MAP.supervisor.doneLine,
          mood: 'happy',
        },
        phase: 'review',
      });
    } catch (err) {
      setWorkingText(null);
      setActiveProgressText(null);
      const message = err instanceof Error ? err.message : 'Terjadi kendala saat tim bekerja.';
      dispatch({ type: 'SET_ERROR', message });
      dispatch({
        type: 'SET_DIALOGUE',
        dialogue: {
          speaker: 'supervisor',
          text: `Maaf, proses terhenti sementara: ${message}`,
          mood: 'warning',
        },
        phase: 'dialogue',
      });
    }
  };

  const handleRevise = async (result: DeliverableResult, feedback: string) => {
    if (!state.currentProject) return;
    setRevisingId(result.id);
    try {
      const route = state.routes.find((r) => r.staffKey === result.staffKey);
      const res = await reviseDeliverable({
        currentContent: result.content,
        feedback,
        deliverable: result.deliverable,
        tokenSaver: state.currentProject.brief.tokenSaver,
        providerId: route?.nyawaProviderId,
        model: state.currentProject.brief.modelPrefs.text,
        aiInfluencerMode: state.currentProject.brief.bible.aiInfluencerMode,
        aiDisclosureLabel: state.currentProject.brief.bible.aiDisclosureLabel,
      });
      const costUsd = estimateCostUsd(res.modelUsed, res.tokensUsed);
      dispatch({
        type: 'UPDATE_RESULT',
        result: {
          ...result,
          content: res.content,
          htmlPreview: res.htmlPreview ?? result.htmlPreview,
          tokensUsed: result.tokensUsed + res.tokensUsed,
          estCostUsd: result.estCostUsd + costUsd,
          modelUsed: res.modelUsed,
          revisionCount: result.revisionCount + 1,
          updatedAt: new Date().toISOString(),
        },
      });
      dispatch({ type: 'TRIGGER_SHAKE' });
      dispatch({
        type: 'CONSUME_BATTERY',
        staffKey: result.staffKey,
        tokens: res.tokensUsed,
        model: res.modelUsed,
        projectTitle: state.currentProject.brief.title,
        taskTitle: `Revisi: ${result.title}`,
        mode: state.currentProject.brief.tokenSaver ? 'hemat' : 'normal',
        costUsd,
      });
    } catch (err) {
      dispatch({
        type: 'SET_ERROR',
        message: err instanceof Error ? err.message : 'Gagal melakukan revisi.',
      });
    } finally {
      setRevisingId(null);
    }
  };

  const handleAuthSuccess = useCallback((user: AuthUser, token: string) => {
    setAuthToken(token);
    setAuthUser(user);
    setAuthModalOpen(false);
    setAuthReason(null);
    fetchProviders()
      .then((res) => setProviders(res.providers))
      .catch(() => {});

    // Read directly from device-local guest cache so nothing is ever missed or wiped prematurely
    const deviceArchives = loadGuestDeviceArchive();
    if (deviceArchives.length > 0) {
      claimGuestArchives(deviceArchives)
        .then((res) => {
          // Only clear device cache AFTER server confirms archives are saved in this account
          saveGuestDeviceArchive([]);
          dispatch({ type: 'SET_ARCHIVE', archive: res.archives });
          if (res.claimedCount > 0) {
            dispatch({
              type: 'SET_DIALOGUE',
              dialogue: {
                speaker: 'supervisor',
                text: `Selamat datang, ${user.name}! ${res.claimedCount} arsip yang tersimpan di perangkatmu sudah otomatis dipindahkan ke akun pribadimu.`,
                mood: 'happy',
              },
            });
          }
        })
        .catch(() => {
          // Keep device cache intact on transient failure so user never loses work
          fetchAccountArchives()
            .then((res) => dispatch({ type: 'SET_ARCHIVE', archive: res.archives }))
            .catch(() => {});
        });
    } else {
      fetchAccountArchives()
        .then((res) => dispatch({ type: 'SET_ARCHIVE', archive: res.archives }))
        .catch(() => {});
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await logoutAccount();
    } catch {
      // Clear local session regardless of server response
    }
    setAuthToken(null);
    setAuthUser(null);
    // Clear private account archives from memory; show only this device's guest cache (if any)
    dispatch({ type: 'SET_ARCHIVE', archive: loadGuestDeviceArchive() });
    dispatch({
      type: 'UPDATE_ROUTES',
      routes: state.routes.map((r) => ({ ...r, nyawaProviderId: 'builtin-gemini' })),
    });
    fetchProviders()
      .then((res) => setProviders(res.providers))
      .catch(() => setProviders([]));
  }, [state.routes]);

  const handleDownloadPdf = useCallback(
    (project: ProjectRecord) => {
      if (!project || project.results.length === 0) return;
      try {
        const filename = generateArifPdfReport(project, {
          isTrial: !authUser,
          ownerName: authUser?.name,
        });
        dispatch({
          type: 'SET_DIALOGUE',
          dialogue: {
            speaker: 'supervisor',
            text: `Laporan PDF gabungan semua staf sudah diunduh (${filename}).`,
            mood: 'happy',
          },
          phase: state.phase,
        });
      } catch (err) {
        dispatch({
          type: 'SET_ERROR',
          message: err instanceof Error ? err.message : 'Gagal membuat file PDF.',
        });
      }
    },
    [authUser, state.phase],
  );

  const handleArchiveCurrent = useCallback(async () => {
    if (!state.currentProject) return;
    if (authUser) {
      const record: ProjectRecord = {
        ...state.currentProject,
        status: 'archived',
        completedAt: new Date().toISOString(),
        storageScope: 'account',
        expiresAt: undefined,
      };
      try {
        const res = await saveAccountArchive(record);
        dispatch({ type: 'SET_ARCHIVE', archive: res.archives });
        dispatch({ type: 'SET_PHASE', phase: 'archive' });
        dispatch({
          type: 'SET_DIALOGUE',
          dialogue: {
            speaker: 'supervisor',
            text: `"${record.brief.title}" sudah tersimpan privat di akun ${authUser.name} dan terlindungi dari pengguna lain.`,
            mood: 'happy',
          },
          phase: 'archive',
        });
      } catch (err) {
        dispatch({
          type: 'SET_ERROR',
          message: err instanceof Error ? err.message : 'Gagal menyimpan arsip privat ke akun.',
        });
      }
      return;
    }

    dispatch({
      type: 'ARCHIVE_CURRENT',
      storageScope: 'trial',
    });
  }, [authUser, state.currentProject]);

  const handleDeleteArchived = useCallback(
    async (projectId: string) => {
      if (authUser) {
        try {
          const res = await deleteAccountArchive(projectId);
          dispatch({ type: 'SET_ARCHIVE', archive: res.archives });
        } catch (err) {
          dispatch({
            type: 'SET_ERROR',
            message: err instanceof Error ? err.message : 'Gagal menghapus arsip akun.',
          });
        }
        return;
      }
      dispatch({ type: 'DELETE_ARCHIVED', projectId });
    },
    [authUser],
  );

  const handleSaveProvider = async (payload: {
    provider: 'gemini' | 'openai' | 'anthropic' | 'custom';
    label: string;
    apiKey: string;
    baseUrl?: string;
    defaultModel?: string;
  }) => {
    if (!authUser) {
      setAuthReason('Masuk atau daftar akun sementara dulu untuk menyimpan kunci API BYOK.');
      setAuthModalOpen(true);
      throw new Error('Silakan masuk terlebih dahulu.');
    }
    const res = await saveByokProvider(payload);
    setProviders((prev) => [...prev, res.provider]);
  };

  const handleDeleteProvider = async (id: string) => {
    if (!authUser) {
      setAuthReason('Masuk dulu untuk mengelola kunci API BYOK.');
      setAuthModalOpen(true);
      return;
    }
    await deleteByokProvider(id);
    setProviders((prev) => prev.filter((p) => p.id !== id));
    dispatch({
      type: 'UPDATE_ROUTES',
      routes: state.routes.map((r) =>
        r.nyawaProviderId === id ? { ...r, nyawaProviderId: 'builtin-gemini' } : r,
      ),
    });
  };

  const activeBattery = state.batteries.find(
    (b) => b.staffKey === state.dialogue.speaker && b.state === 'installed',
  );

  const moodButtons: Array<{ key: TimeMood; label: string; icon: React.ReactNode }> = [
    { key: 'pagi', label: 'Pagi', icon: <Sun className="w-3.5 h-3.5" /> },
    { key: 'sore', label: 'Sore', icon: <Sunrise className="w-3.5 h-3.5" /> },
    { key: 'hujan', label: 'Hujan', icon: <CloudRain className="w-3.5 h-3.5" /> },
    { key: 'malam', label: 'Malam', icon: <Moon className="w-3.5 h-3.5" /> },
  ];

  const moodOrder: TimeMood[] = ['pagi', 'sore', 'hujan', 'malam'];
  const currentMoodIcon = moodButtons.find((m) => m.key === state.mood)?.icon;

  return (
    <div
      className="relative h-[100dvh] w-full overflow-hidden select-none"
      style={{
        ['--eq-paper-grain-url' as string]: `url("${PAPER_GRAIN_DATA_URL}")`,
      }}
    >
      {/* Full-viewport 3D comic-book virtual office (explicitly pinned at z-0) */}
      <div className="absolute inset-0 z-0">
        <OfficeCanvas
          phase={state.phase}
          activeSpeaker={state.activeSpeaker}
          workingStaff={state.workingStaff}
          mood={state.mood}
          speakingAmplitudeRef={speakingAmplitudeRef}
          onSelectStaff={handleSelectStaff}
          onReady={handleSceneReady}
          shakeToken={state.shakeToken}
          bottomInsetPx={bottomInsetPx}
          rightInsetPx={chatSheetOpen && isDesktop ? 440 : 0}
        />
      </div>

      {/* Watercolor wash transition & loading screen */}
      <TransitionOverlay triggerKey={transitionKey} mood={state.mood} />
      <LoadingScreen visible={!sceneReady} isDark={isDark} />

      {/* Minimal 3-zone Top Bar Contract with safe-area padding for notch devices */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-3 sm:gap-8 px-safe pt-safe pb-2">
        <button
          type="button"
          onClick={() => {
            dispatch({ type: 'SET_PHASE', phase: 'dialogue' });
            dispatch({ type: 'FOCUS_STAFF', staffKey: 'supervisor' });
          }}
          className={`pointer-events-auto font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer ${
            isDark ? 'text-[#f6f1e6]' : 'text-[#1b2130]'
          }`}
          style={{
            textShadow: isDark
              ? '0 2px 10px rgba(0,0,0,0.55)'
              : '0 1px 10px rgba(255,255,255,0.88)',
          }}
        >
          EasingQuest
        </button>

        <nav
          className={`pointer-events-auto hidden md:flex items-center gap-6 text-sm font-medium rounded-xl px-4 py-1.5 ${
            isDark ? 'vn-paper-dusk' : 'vn-paper'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              dispatch({
                type: 'SET_PHASE',
                phase: state.phase === 'room-tour' ? 'dialogue' : 'room-tour',
              });
            }}
            className="hover:text-[#0f766e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {state.phase === 'room-tour' ? 'Fokus Staf' : 'Tur Kantor'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowBatteryManager(true);
            }}
            className="hover:text-[#0f766e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Baterai & BYOK
          </button>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'SET_PHASE', phase: 'archive' });
            }}
            className="hover:text-[#0f766e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Arsip ({state.archive.length})
          </button>
          <button
            type="button"
            onClick={() => setChatSheetOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 hover:text-[#0f766e] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              chatSheetOpen ? 'text-[#0f766e] font-semibold' : ''
            }`}
          >
            <BookOpenText className="w-3.5 h-3.5" />
            <span>Lembaran ({state.chatHistory.length})</span>
          </button>
          {state.currentProject && state.currentProject.results.length > 0 && (
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'SET_PHASE', phase: 'review' });
              }}
              className="hover:text-[#0f766e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Hasil
            </button>
          )}
        </nav>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {/* Quick mood toggle on mobile (44px target) */}
          <button
            type="button"
            onClick={() => {
              const idx = moodOrder.indexOf(state.mood);
              dispatch({ type: 'SET_MOOD', mood: moodOrder[(idx + 1) % moodOrder.length] });
            }}
            className={`md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl cursor-pointer ${
              isDark ? 'vn-paper-dusk' : 'vn-paper'
            }`}
            title="Ganti suasana waktu"
            aria-label="Ganti suasana waktu"
          >
            {currentMoodIcon}
          </button>

          {authUser ? (
            <div
              className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] pl-2 pr-1.5 rounded-xl text-xs ${
                isDark ? 'vn-paper-dusk' : 'vn-paper'
              }`}
            >
              <span
                className="w-6 h-6 rounded-full bg-[#0f766e] text-white font-semibold text-[10px] inline-flex items-center justify-center shrink-0 uppercase"
                aria-hidden="true"
              >
                {authUser.name.slice(0, 2)}
              </span>
              <span className="hidden sm:inline font-medium max-w-[96px] truncate">
                {authUser.name}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Keluar dari akun"
                aria-label="Keluar dari akun"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                  isDark ? 'hover:bg-white/12 text-[#f3ede0]' : 'hover:bg-[#1d2230]/10 text-[#24293d]'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAuthReason(null);
                setAuthModalOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                isDark ? 'vn-paper-dusk hover:bg-white/15' : 'vn-paper hover:bg-[#f3ecdd]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 text-[#0f766e]" />
              <span>Masuk</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenNewProject}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 sm:px-4 py-2 rounded-xl text-xs font-medium bg-[#0f766e] text-white hover:bg-[#0d625b] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Proyek Baru
          </button>
        </div>
      </header>

      {/* Error toast */}
      {state.errorMessage && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 max-w-md px-4 py-2.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs shadow-md flex items-center gap-3">
          <span>{state.errorMessage}</span>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_ERROR', message: null })}
            className="font-semibold underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Bottom collapsible Visual Novel HUD & Mobile-First Navigation Dock */}
      <div
        ref={bottomDockRef}
        className={`pointer-events-none fixed bottom-0 left-0 z-20 px-safe pb-safe flex flex-col items-center transition-[right] duration-200 ${
          chatSheetOpen ? 'right-0 lg:right-[442px]' : 'right-0'
        }`}
      >
        {/* Collapse toggle (44px hitbox on mobile) */}
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_HUD' })}
          className={`pointer-events-auto mb-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[28px] px-3.5 sm:px-3 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
            isDark ? 'vn-paper-dusk' : 'vn-paper'
          }`}
        >
          {state.hudCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" /> Tampilkan Dialog
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" /> Sembunyikan HUD
            </>
          )}
        </button>

        {!state.hudCollapsed && (
          <div className="pointer-events-auto w-full max-w-4xl space-y-1.5">
            {state.phase === 'choice' && (
              <ChoiceButtons
                isDark={isDark}
                onSelect={handleChoiceSelect}
                onClose={() => dispatch({ type: 'SET_PHASE', phase: 'dialogue' })}
              />
            )}

            {/* When desktop reading sheet is open, hide redundant bottom DialogueBox to maximize 3D stage height */}
            {!(chatSheetOpen && isDesktop) &&
              (state.phase === 'dialogue' ||
                state.phase === 'choice' ||
                state.phase === 'working' ||
                state.phase === 'room-tour' ||
                state.phase === 'idle') && (
                <>
                  {state.phase === 'working' && activeProgressText && (() => {
                    const doneCount = state.currentProject?.results.length ?? 0;
                    const totalCount = Math.max(1, state.currentProject?.tasks.length ?? 1);
                    const pct = Math.min(100, Math.round((doneCount / totalCount) * 100));
                    return (
                      <div
                        className={`w-full max-w-4xl mx-auto rounded-xl px-4 py-2 text-xs space-y-1.5 ${
                          isDark ? 'vn-paper-dusk' : 'vn-paper'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-medium truncate">{activeProgressText}</span>
                          <span className="font-mono tabular-nums opacity-80 shrink-0">
                            {doneCount}/{state.currentProject?.tasks.length ?? 0} ({pct}%)
                          </span>
                        </div>
                        <div
                          className={`h-1.5 w-full rounded-full overflow-hidden ${
                            isDark ? 'bg-white/15' : 'bg-[#24293d]/12'
                          }`}
                        >
                          <div
                            className="h-full bg-[#0f766e] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}

                  <DialogueBox
                    dialogue={state.dialogue}
                    battery={activeBattery}
                    isDark={isDark}
                    workingText={workingText}
                    chatLoading={chatLoading}
                    chatCount={state.chatHistory.length}
                    onOpenSheet={() => setChatSheetOpen(true)}
                    showPrimaryActions={state.phase !== 'working'}
                    onStartBrief={handleOpenNewProject}
                    onSendChat={(msg) => handleStaffChat(msg)}
                    onCheckBattery={() =>
                      handleStaffChat(
                        'Bagaimana kondisi baterai dan daya kamu sekarang?',
                        'battery',
                      )
                    }
                    onShowChoices={() => {
                      dispatch({
                        type: 'SET_PHASE',
                        phase: state.phase === 'choice' ? 'dialogue' : 'choice',
                      });
                    }}
                  />
                </>
              )}

            {/* Compact Staff jump scroller & desktop mood dock */}
            <div
              className={`w-full rounded-xl px-2 sm:px-3 py-1 flex items-center justify-between gap-2 text-xs ${
                isDark ? 'vn-paper-dusk' : 'vn-paper'
              }`}
            >
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
                {STAFF_MEMBERS.map((s) => {
                  const active = state.activeSpeaker === s.key;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => handleSelectStaff(s.key)}
                      className={`min-h-[44px] sm:min-h-[32px] px-3 sm:px-2.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'text-white font-medium'
                          : isDark
                            ? 'text-[#d4cfc4] hover:bg-white/10'
                            : 'text-[#434c60] hover:bg-[#1d2230]/8'
                      }`}
                      style={active ? { backgroundColor: s.accentColor } : undefined}
                      title={`${s.name} — ${s.role}`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>

              <div className="hidden md:flex items-center gap-0.5 shrink-0 ml-auto">
                {moodButtons.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => dispatch({ type: 'SET_MOOD', mood: m.key })}
                    className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                      state.mood === m.key
                        ? 'bg-[#0f766e] text-white'
                        : isDark
                          ? 'hover:bg-white/10 opacity-75'
                          : 'hover:bg-[#1d2230]/8 opacity-75'
                    }`}
                    title={`Suasana ${m.label}`}
                    aria-label={`Suasana ${m.label}`}
                  >
                    {m.icon}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Mobile-only fixed Bottom Tab Bar (5 visible primary destinations, >=44px each) */}
        <nav
          aria-label="Navigasi utama"
          className={`pointer-events-auto md:hidden mt-2 w-full rounded-2xl grid grid-cols-5 items-center overflow-hidden ${
            isDark ? 'vn-paper-dusk' : 'vn-paper'
          }`}
        >
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_PHASE', phase: 'dialogue' })}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
              state.phase === 'dialogue' ? 'text-[#0f766e]' : 'opacity-75'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Kantor</span>
          </button>

          <button
            type="button"
            onClick={() =>
              dispatch({
                type: 'SET_PHASE',
                phase: state.phase === 'room-tour' ? 'dialogue' : 'room-tour',
              })
            }
            className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
              state.phase === 'room-tour' ? 'text-[#0f766e]' : 'opacity-75'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Tur</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBatteryManager(true)}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
              showBatteryManager ? 'text-[#0f766e]' : 'opacity-75'
            }`}
          >
            <BatteryCharging className="w-4 h-4" />
            <span>Baterai</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_PHASE', phase: 'archive' })}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
              state.phase === 'archive' ? 'text-[#0f766e]' : 'opacity-75'
            }`}
          >
            <Archive className="w-4 h-4" />
            <span>Arsip</span>
          </button>

          <button
            type="button"
            onClick={() => setChatSheetOpen((prev) => !prev)}
            className={`min-h-[50px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
              chatSheetOpen ? 'text-[#0f766e]' : 'opacity-75'
            }`}
          >
            <BookOpenText className="w-4 h-4" />
            <span>Lembaran</span>
          </button>
        </nav>
      </div>

      {/* Scrollable Comic-Paper Chat Reading Sheet */}
      <ChatScrollSheet
        open={chatSheetOpen}
        entries={state.chatHistory}
        activeSpeaker={state.dialogue.speaker}
        battery={activeBattery}
        isDark={isDark}
        chatLoading={chatLoading}
        onClose={() => setChatSheetOpen(false)}
        showStartBrief={state.phase !== 'working'}
        onStartBrief={() => {
          setChatSheetOpen(false);
          handleOpenNewProject();
        }}
        onSendChat={(msg) => handleStaffChat(msg)}
        onCheckBattery={() =>
          handleStaffChat('Bagaimana kondisi baterai dan daya kamu sekarang?', 'battery')
        }
        onClearHistory={() => dispatch({ type: 'CLEAR_CHAT_HISTORY' })}
      />

      {/* Guided Project Form */}
      {state.phase === 'form' && (
        <ProjectForm
          initialCategory={state.selectedCategory}
          initialDeliverables={formDeliverables}
          seedBible={seedBible}
          chatHistory={state.chatHistory}
          staffProviderId={
            state.routes.find((r) => r.staffKey === 'supervisor')?.nyawaProviderId
          }
          isDark={isDark}
          onCancel={() => dispatch({ type: 'SET_PHASE', phase: 'dialogue' })}
          onSubmit={handleBriefSubmit}
        />
      )}

      {/* Pre-work Battery Confirmation */}
      {state.pendingWorkBrief && (
        <BatteryConfirmModal
          brief={state.pendingWorkBrief}
          batteries={state.batteries}
          routes={state.routes}
          preferredFormats={preferredFormats}
          isDark={isDark}
          onFormatsChange={handleFormatsChange}
          onCancel={() => dispatch({ type: 'CANCEL_WORK_CONFIRM' })}
          onUseExisting={() => runOrchestratedWorkflow(state.pendingWorkBrief!, false)}
          onSwapNewAndProceed={() => runOrchestratedWorkflow(state.pendingWorkBrief!, true)}
        />
      )}

      {/* Results Review & Revision */}
      {state.phase === 'review' && state.currentProject && (
        <ResultsPanel
          project={state.currentProject}
          activeTabId={state.activeResultTab}
          isDark={isDark}
          revisingId={revisingId}
          isAuthenticated={Boolean(authUser)}
          ownerName={authUser?.name}
          onRequestAuth={() => {
            setAuthReason('Daftar atau masuk agar proyek ini aman di akun pribadimu dan tidak terhapus sewaktu-waktu.');
            setAuthModalOpen(true);
          }}
          onChangeTab={(id) => dispatch({ type: 'CHANGE_RESULT_TAB', tabId: id })}
          onRevise={handleRevise}
          onDownloadPdf={() => handleDownloadPdf(state.currentProject!)}
          onArchive={handleArchiveCurrent}
          onNextEpisode={() => handleNextEpisode(state.currentProject!)}
          onClose={() => dispatch({ type: 'SET_PHASE', phase: 'dialogue' })}
        />
      )}

      {/* Archive List */}
      {state.phase === 'archive' && (
        <ArchiveList
          archive={state.archive}
          isDark={isDark}
          isAuthenticated={Boolean(authUser)}
          ownerName={authUser?.name}
          onRequestAuth={() => {
            setAuthReason('Daftar atau masuk untuk memindahkan arsip di perangkat ini ke akun pribadimu.');
            setAuthModalOpen(true);
          }}
          onDownloadPdf={handleDownloadPdf}
          onOpen={(proj) => dispatch({ type: 'OPEN_ARCHIVED', project: proj })}
          onNextEpisode={handleNextEpisode}
          onDelete={handleDeleteArchived}
          onClose={() => dispatch({ type: 'SET_PHASE', phase: 'dialogue' })}
        />
      )}

      {/* Dual Key Battery & BYOK Manager */}
      {showBatteryManager && (
        <BatteryManager
          batteries={state.batteries}
          routes={state.routes}
          providers={providers}
          usageLog={state.usageLog}
          isDark={isDark}
          isAuthenticated={Boolean(authUser)}
          onRequestAuth={() => {
            setAuthReason('Masuk atau daftar akun sementara untuk menyimpan kunci BYOK pribadi.');
            setAuthModalOpen(true);
          }}
          onUpdateBatteries={(b) => dispatch({ type: 'UPDATE_BATTERIES', batteries: b })}
          onUpdateRoutes={(r) => dispatch({ type: 'UPDATE_ROUTES', routes: r })}
          onSaveProvider={handleSaveProvider}
          onDeleteProvider={handleDeleteProvider}
          onClose={() => setShowBatteryManager(false)}
        />
      )}

      {/* Temporary Prototype Auth Modal (no database, salted scrypt in server memory) */}
      <AuthModal
        open={authModalOpen}
        isDark={isDark}
        reasonMessage={authReason}
        onSuccess={handleAuthSuccess}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthReason(null);
        }}
      />
    </div>
  );
}
