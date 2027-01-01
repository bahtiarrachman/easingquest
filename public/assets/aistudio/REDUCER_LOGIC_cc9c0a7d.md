# Reducer Logic — Game Flow State Machine

> Single source of truth untuk 8-phase game flow. Implementasi di `src/game/reducer.js`.

---

## Phase Diagram

```
┌─────────┐
│ loading │ ──LOAD_COMPLETE──▶ ┌──────────┐
└─────────┘                     │ dialogue │ ◀──NEXT_DIALOGUE / SKIP_TYPING
                                └────┬─────┘
                                     │ CHOICE_PRESENTED
                                     ▼
                                ┌─────────┐
                                │ choice  │ ──CHOICE_SELECT(index)──▶
                                └────┬─────┘
                                     │
                    ┌────────────────┼────────────────┐
                    ▼                ▼                ▼
              ┌──────────┐    ┌────────────┐   ┌───────────┐
              │form:proj │    │room-tour   │   │  idle     │
              └────┬─────┘    └─────┬──────┘   └─────┬─────┘
                   │                │                │
                   │ SUBMIT_PROJECT │                │
                   ▼                ▼                ▼
              ┌──────────┐    ┌──────────┐   (wait/input)
              │ working  │    │ working  │
              └────┬─────┘    └────┬─────┘
                   │                │
                   │ WORK_COMPLETE  │
                   ▼                ▼
              ┌──────────┐    ┌──────────┐
              │ review   │    │ review   │
              └────┬─────┘    └────┬─────┘
                   │                │
      ┌────────────┼────────────┐   │
      ▼            ▼            ▼   ▼
  ┌───────┐  ┌──────────┐ ┌─────────┐
  │approve│  │ revision │ │ archive │
  └───┬───┘  └────┬─────┘ └────┬────┘
      │           │            │
      ▼           ▼            ▼
   ┌─────────────────────────┐
   │       archive           │
   └───────────┬─────────────┘
               │
               ▼
          ┌─────────┐
          │ dialogue│ (next project / main menu)
          └─────────┘
```

---

## State Shape

```javascript
const initialState = {
  // ── Phase Control ──
  phase: 'loading',  // loading | dialogue | choice | form | room-tour | working | review | archive | idle

  // ── UI State ──
  ui: {
    loadingProgress: 0,
    isTyping: false,
    activePanel: null,        // 'project-form' | 'results' | 'archive' | 'battery-manager' | null
    activeModal: null,        // 'battery-confirm' | 'settings' | null
    showMixer: false,
    transition: false,
    transitionDirection: 'in', // 'in' | 'out'
  },

  // ── World / Environment ──
  world: {
    timeOfDay: 'morning',     // morning | noon | afternoon | evening | night
    weather: 'clear',         // clear | cloudy | rain | mist
    currentRoom: 'lobby',     // lobby | supervisor | script | character | storyboard | animator | designer | copy | ux | dev | corridor | wait
    locationLabel: 'Lobi Utama',
  },

  // ── Dialogue System ──
  dialogue: {
    speaker: null,            // staff_key | 'narrator' | 'system'
    text: '',
    choices: [],              // [{ label, value, batteryCheck?, nextPhase? }]
    onComplete: null,         // callback action type
    portrait: null,           // staff_key for portrait
    history: [],              // [{ speaker, text, timestamp }]
  },

  // ── Camera ──
  camera: {
    mode: 'dialogue',         // dialogue | roomTour | working | idle | transition
    shake: 0,
  },

  // ── Staff (9 characters) ──
  staff: {
    script: { visible: true, expression: 'neutral', pose: 'idle', isSpeaking: false },
    character: { visible: true, expression: 'neutral', pose: 'idle', isSpeaking: false },
    storyboard: { visible: true, expression: 'neutral', pose: 'idle', isSpeaking: false },
    animator: { visible: true, expression: 'neutral', pose: 'idle', isSpeaking: false },
    designer: { visible: true, expression: 'neutral', pose: 'idle', isSpeaking: false },
    copy: { visible: true, expression: 'neutral', pose: 'idle', isSpeaking: false },
    ux: { visible: true, expression: 'neutral', pose: 'idle', isSpeaking: false },
    dev: { visible: true, expression: 'neutral', pose: 'idle', isSpeaking: false },
    supervisor: { visible: true, expression: 'neutral', pose: 'idle', isSpeaking: false },
  },

  // Static staff definitions (for UI)
  staffDefs: {
    script: { name: 'Raka', role: 'Script Writer', color: 0xe0764f, room: 'script', batteryProviderId: null },
    character: { name: 'Nadia', role: 'Character Designer', color: 0x8e6ccf, room: 'character', batteryProviderId: null },
    storyboard: { name: 'Bimo', role: 'Storyboard Artist', color: 0x2a9d8f, room: 'storyboard', batteryProviderId: null },
    animator: { name: 'Sari', role: 'Animator', color: 0xe9c46a, room: 'animator', batteryProviderId: null },
    designer: { name: 'Dimas', role: 'UI/UX Designer', color: 0x457b9d, room: 'designer', batteryProviderId: null },
    copy: { name: 'Lala', role: 'Copywriter', color: 0xd1495b, room: 'copy', batteryProviderId: null },
    ux: { name: 'Fajar', role: 'UX Researcher', color: 0x6a994e, room: 'ux', batteryProviderId: null },
    dev: { name: 'Putri', role: 'Developer', color: 0x3d5a80, room: 'dev', batteryProviderId: null },
    supervisor: { name: 'Arif', role: 'Supervisor', color: 0x0f766e, room: 'supervisor', batteryProviderId: null },
  },

  // ── Project Types (for form) ──
  projectTypes: [
    { id: 'anime-short', label: 'Anime Short (3-5 min)', steps: ['script', 'character', 'storyboard', 'animator', 'designer', 'copy', 'ux', 'dev'], estTokens: 45000 },
    { id: 'mv', label: 'Music Video', steps: ['script', 'character', 'storyboard', 'animator', 'designer', 'copy'], estTokens: 30000 },
    { id: 'pv', label: 'Promotional Video', steps: ['script', 'storyboard', 'animator', 'designer', 'copy', 'ux'], estTokens: 25000 },
    { id: 'cutscene', label: 'Game Cutscene', steps: ['script', 'character', 'storyboard', 'animator', 'designer', 'dev'], estTokens: 35000 },
  ],

  // ── Current Project (active work) ──
  currentProject: null,  // { id, type, title, description, steps: [{ staff_key, status, result, revision_count, battery_id }], created_at, batteryConfirmPending: false }

  // ── Archived Projects ──
  archivedProjects: [],

  // ── Game Flow Control ──
  gameFlow: {
    batteryManagerStaffKey: null,
    pendingBatteryConfirm: null,  // { staff_key, task_id, batteries: [], currentBatteryId }
    workQueue: [],                // [{ staff_key, task_id, tokens_estimate }]
    currentWorkIndex: 0,
  },

  // ── Audio ──
  audio: {
    master: 0.8,
    bgm: 0.7,
    sfx: 0.8,
    ambient: 0.6,
    voice: 0.9,
    masterMuted: false,
  },
};
```

---

## Action Types & Payloads

### Phase Transitions
| Action | Payload | Description |
|--------|---------|-------------|
| `LOAD_COMPLETE` | — | Loading → Dialogue (intro) |
| `CHOICE_PRESENTED` | `{ choices, speaker, text, onComplete? }` | Dialogue → Choice |
| `CHOICE_SELECT` | `index` | Choice → form/room-tour/idle |
| `SUBMIT_PROJECT` | `{ type, title, description }` | Form → Working (create project, queue work) |
| `START_ROOM_TOUR` | `{ room }` | Choice → Room-tour |
| `ROOM_TOUR_COMPLETE` | — | Room-tour → Dialogue/Working |
| `WORK_COMPLETE` | `{ staff_key, result }` | Working → Review (per step) |
| `CHANGE_RESULT_TAB` | `tabIndex` | Review tab switch |
| `REQUEST_REVISION` | `{ tab, note }` | Review → Working (revision) |
| `APPROVE_RESULT` | — | Review → Archive (or next work step) |
| `DOWNLOAD_RESULT` | `tab` | Download artifact |
| `OPEN_PROJECT` | `project` | Archive → Review (view) |
| `NEXT_PROJECT` | — | Archive → Dialogue (new project) |

### UI Actions
| Action | Payload |
|--------|---------|
| `SET_LOADING_PROGRESS` | `number (0-100)` |
| `SET_TYPING` | `boolean` |
| `SKIP_TYPING` | — |
| `OPEN_PANEL` | `'project-form' \| 'results' \| 'archive' \| 'battery-manager'` |
| `CLOSE_PANEL` | — |
| `OPEN_MODAL` | `'battery-confirm' \| 'settings'` |
| `CLOSE_MODAL` | — |
| `TOGGLE_MIXER` | — |
| `SET_TRANSITION` | `{ visible: boolean, direction: 'in' \| 'out' }` |

### World/Environment
| Action | Payload |
|--------|---------|
| `SET_TIME_OF_DAY` | `'morning' \| 'noon' \| 'afternoon' \| 'evening' \| 'night'` |
| `SET_WEATHER` | `'clear' \| 'cloudy' \| 'rain' \| 'mist'` |
| `SET_ROOM` | `room_key` |
| `SET_CAMERA_MODE` | `{ mode, shake? }` |

### Staff/Character
| Action | Payload |
|--------|---------|
| `SET_SPEAKER` | `{ staff_key, expression?, pose? }` |
| `SET_STAFF_EXPRESSION` | `{ staff_key, expression }` |
| `SET_STAFF_POSE` | `{ staff_key, pose }` |
| `SET_STAFF_VISIBLE` | `{ staff_key, visible }` |

### Battery System
| Action | Payload |
|--------|---------|
| `OPEN_BATTERY_MANAGER` | `{ staff_key }` |
| `BATTERY_CONFIRM_OPEN` | `{ staff_key, task_id, batteries, currentBatteryId }` |
| `BATTERY_SELECT` | `{ batteryId, useExisting: boolean }` |
| `BATTERY_SWAP` | `{ oldBatteryId, newBatteryId }` |
| `BATTERY_RETIRE` | `{ batteryId }` |
| `BATTERY_DEPLETED_NOTIFY` | `{ staff_key, batteryId, personaMessage }` |

### Audio
| Action | Payload |
|--------|---------|
| `SET_VOLUME` | `{ master?, bgm?, sfx?, ambient?, voice? }` |
| `TOGGLE_SOUND` | — |

---

## Reducer Cases (Critical Logic)

### `WORK_COMPLETE` — Null Guard Required
```javascript
case 'WORK_COMPLETE': {
  const { staff_key, result } = action.payload;
  const project = { ...state.currentProject };
  if (!project) return state;  // ← CRITICAL: guard null

  const stepIndex = project.steps.findIndex(s => s.staff_key === staff_key);
  if (stepIndex === -1) return state;

  project.steps[stepIndex] = {
    ...project.steps[stepIndex],
    status: 'review',
    result,
    revision_count: project.steps[stepIndex].revision_count ?? 0,
  };

  // Advance to next queued work or review
  const nextWork = state.gameFlow.workQueue[state.gameFlow.currentWorkIndex + 1];
  if (nextWork) {
    return {
      ...state,
      currentProject: project,
      phase: 'working',
      gameFlow: { ...state.gameFlow, currentWorkIndex: state.gameFlow.currentWorkIndex + 1 },
      dialogue: { ...state.dialogue, speaker: nextWork.staff_key, text: `Memulai kerja: ${nextWork.task_id}...` },
    };
  }

  // All work done → review phase
  return {
    ...state,
    currentProject: project,
    phase: 'review',
    ui: { ...state.ui, activePanel: 'results' },
  };
}
```

### `CHANGE_RESULT_TAB` — Null Guard Required
```javascript
case 'CHANGE_RESULT_TAB': {
  if (!state.currentProject) return state;  // ← CRITICAL: guard null
  return {
    ...state,
    currentProject: {
      ...state.currentProject,
      currentResultTab: action.payload,
    },
  };
}
```

### `BATTERY_CONFIRM_OPEN` — Pre-work Confirmation
```javascript
case 'BATTERY_CONFIRM_OPEN': {
  const { staff_key, task_id, batteries, currentBatteryId } = action.payload;
  return {
    ...state,
    ui: { ...state.ui, activeModal: 'battery-confirm' },
    gameFlow: {
      ...state.gameFlow,
      pendingBatteryConfirm: { staff_key, task_id, batteries, currentBatteryId },
    },
  };
}
```

### `BATTERY_SELECT` — Consume / Swap Logic
```javascript
case 'BATTERY_SELECT': {
  const { batteryId, useExisting } = action.payload;
  const confirm = state.gameFlow.pendingBatteryConfirm;
  if (!confirm) return state;

  // API call would happen in useGameFlow (side effect)
  // Here just update state
  return {
    ...state,
    ui: { ...state.ui, activeModal: null },
    gameFlow: {
      ...state.gameFlow,
      pendingBatteryConfirm: null,
    },
    currentProject: state.currentProject ? {
      ...state.currentProject,
      batteryConfirmPending: false,
    } : null,
  };
}
```

### `REQUEST_REVISION` — Increment Revision Count
```javascript
case 'REQUEST_REVISION': {
  const { tab, note } = action.payload;
  const project = { ...state.currentProject };
  if (!project) return state;

  const step = project.steps[tab];
  if (!step) return state;

  project.steps[tab] = {
    ...step,
    status: 'revision',
    revision_count: (step.revision_count ?? 0) + 1,
    revision_note: note,
  };

  return {
    ...state,
    currentProject: project,
    phase: 'working',
    dialogue: {
      ...state.dialogue,
      speaker: step.staff_key,
      text: `Revisi diminta: ${note}`,
    },
  };
}
```

---

## Selectors (for UI)

```javascript
// Current work step
const currentWorkStep = (state) => {
  if (!state.currentProject) return null;
  const idx = state.gameFlow.currentWorkIndex;
  return state.currentProject.steps[idx] ?? null;
};

// Battery status for staff
const getBatteryStatus = (state, staff_key) => {
  // Would come from API / context
  return { level: 0.85, state: 'installed', label: 'Primary' };
};

// Project progress %
const projectProgress = (state) => {
  if (!state.currentProject) return 0;
  const done = state.currentProject.steps.filter(s => s.status === 'approved').length;
  return Math.round((done / state.currentProject.steps.length) * 100);
};
```

---

## Persistence (localStorage / IndexedDB)

```javascript
// Save keys
const PERSIST_KEYS = [
  'audio',
  'world.timeOfDay',
  'world.weather',
  'archivedProjects',
];

// Hydrate on init
const hydrateState = (saved) => ({
  ...initialState,
  ...saved,
  phase: 'loading',  // always start at loading
  ui: { ...initialState.ui, ...saved.ui },
});
```

---

## Testing Checklist

- [ ] Loading → Dialogue (intro plays)
- [ ] Dialogue → Choice (choices render)
- [ ] Choice → Form (project form opens)
- [ ] Form → Working (project created, work queued)
- [ ] Working → Review (per step, battery confirm fires)
- [ ] Review → Approve → Archive
- [ ] Review → Revision → Working (revision_count++)
- [ ] Archive → Dialogue (new project)
- [ ] Battery depleted → Modal with persona message
- [ ] Battery swap → Work continues with new battery
- [ ] Null guards: WORK_COMPLETE, CHANGE_RESULT_TAB with no currentProject
- [ ] Audio persists across reload
- [ ] Room transitions trigger camera transitions