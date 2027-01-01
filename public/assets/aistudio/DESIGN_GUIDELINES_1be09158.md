# DESIGN_GUIDELINES.md — Kantor Virtual Sinematik (EasingQuest)

> **Referensi implementasi aktual:** `C:\laragon\www\fikara-universe\easingquest\`
> **Stack:** React 19 + Vite 8 + Three.js 0.188 + Tailwind CSS 4 + TypeScript
> **Arsitektur:** Full-screen 3D WebGL canvas + overlay UI panels (modal/sheet/dock)

---

## 1. RESPONSIVE SYSTEM — Mobile-First 9:16 Vertical

### Breakpoints (Tailwind CSS 4)
```css
/* Base = mobile (≥360px) */
@media (min-width: 640px)  { /* sm */ }   /* Large phones */
@media (min-width: 768px)  { /* md */ }   /* Tablet portrait */
@media (min-width: 1024px) { /* lg */ }   /* Tablet landscape */
@media (min-width: 1280px) { /* xl */ }   /* Desktop */
@media (min-width: 1536px) { /* 2xl */ }  /* Large desktop */
```

### Canvas Sizing (Full Viewport)
```css
/* App.tsx root */
.h-screen.w-screen.overflow-hidden {
  /* 3D canvas takes full viewport */
  /* UI overlays positioned absolute/fixed */
}
```

### Safe Area Handling (iOS Notch / Android Gesture Bar)
```css
/* Top bar */
header { padding-top: env(safe-area-inset-top); }

/* Bottom HUD dock */
.bottom-dock { padding-bottom: env(safe-area-inset-bottom); }

/* Side insets for landscape notches */
.left-safe { padding-left: env(safe-area-inset-left); }
.right-safe { padding-right: env(safe-area-inset-right); }
```

### DPR & Performance Caps
```typescript
// OfficeCanvas.tsx
renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
// Mobile: DPR 1-2, Software GL fallback disables shadows/antialias
```

---

## 2. UI LAYOUT — 3-Zone Overlay Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  ZONE 1: TOP BAR (z-20)                                     │
│  ┌─────────────┐              ┌──────────────────────────┐  │
│  │ EasingQuest │              │ Tur Kantor | Baterai |   │  │
│  │   (logo)    │              │ Arsip (3) | Hasil        │  │
│  └─────────────┘              └──────────────────────────┘  │
│                      ┌─────────────────┐                     │
│                      │   Proyek Baru   │                     │
│                      └─────────────────┘                     │
├─────────────────────────────────────────────────────────────┤
│  ZONE 2: 3D CANVAS (full viewport, z-0)                     │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                                                     │    │
│  │              THREE.JS SCENE                         │    │
│  │   (Office + 9 Staff + Lighting + Particles)        │    │
│  │                                                     │    │
│  └─────────────────────────────────────────────────────┘    │
├─────────────────────────────────────────────────────────────┤
│  ZONE 3: BOTTOM HUD DOCK (z-20, collapsible)                │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ [▼] Tampilkan Dialog / [▲] Sembunyikan HUD          │    │
│  ├─────────────────────────────────────────────────────┤    │
│  │  ChoiceButtons (when phase=choice)                  │    │
│  │  DialogueBox + Working Progress Bar                 │    │
│  │  Bottom Dock: [Staff pills] [Mood btns] [Archive]   │    │
│  │         [Battery] [Mixer]                           │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

### Z-Index Stack
```css
z-0   : Canvas (3D scene)
z-20  : Top bar, Bottom HUD dock
z-30  : Error toast, ResultsPanel (modal)
z-40  : BatteryManager, BatteryConfirmModal, ProjectForm, ArchiveList (full-screen modals)
z-50  : VolumeMixer popover
```

---

## 3. COMPONENT VISIBILITY RULES — Mobile vs Desktop

| Component | Mobile (<768px) | Tablet (768-1023px) | Desktop (≥1024px) |
|-----------|-----------------|---------------------|-------------------|
| **Top Bar Nav** | Hidden (hamburger in dock) | Hidden | Visible (`hidden md:flex`) |
| **Proyek Baru btn** | Visible (top right) | Visible | Visible |
| **DialogueBox** | Full-width bottom sheet | Full-width bottom sheet | Max-w-4xl centered |
| **ChoiceButtons** | Full-width grid 1-col | Grid 2-col (`sm:grid-cols-2`) | Grid 3-col (`lg:grid-cols-3`) |
| **ProjectForm** | Modal fullscreen (`fixed inset-0`) | Modal fullscreen | Modal centered max-w-2xl |
| **ResultsPanel** | Modal fullscreen (`h-[88vh]`) | Modal fullscreen | Modal centered max-w-5xl |
| **ArchiveList** | Modal fullscreen | Modal fullscreen | Modal centered |
| **BatteryManager** | Modal fullscreen | Modal fullscreen | Modal centered max-w-4xl |
| **BatteryConfirmModal** | Modal fullscreen | Modal fullscreen | Modal centered |
| **VolumeMixer** | Bottom sheet (full width) | Popover (right) | Popover (right) |
| **Bottom Dock Staff Pills** | Horizontal scroll (`overflow-x-auto`) | Visible | Visible |
| **Mood Buttons** | Visible (bottom dock) | Visible | Visible |
| **Archive/Battery/Mixer icons** | Visible (`md:hidden`) | Hidden | Hidden |

### Touch Targets (Minimum 44×44px)
```css
/* Applied via Tailwind */
.btn-touch { @apply min-h-[44px] min-w-[44px] px-4 py-2; }
.pill-touch { @apply px-3 py-1.5 min-h-[40px]; }
.icon-btn { @apply p-2.5 min-h-[40px] min-w-[40px]; }
```

---

## 4. SCATTERED/TEXTURE VISUAL SYSTEM

### Design Tokens (CSS Variables — `src/index.css`)

```css
@theme {
  /* Fonts */
  --font-display: "Fraunces", Georgia, serif;      /* Headlines */
  --font-sans: "Plus Jakarta Sans", system-ui, sans-serif; /* UI */
  --font-mono: "JetBrains Mono", ui-monospace, monospace;   /* Code/numbers */

  /* Colors — Paper/Ink (Light) */
  --color-paper: #fcf9f2;
  --color-paper-bg: rgba(252, 249, 242, 0.94);
  --color-ink: #1d2230;
  --color-ink-light: #555e70;
  --color-border: rgba(29, 34, 48, 0.14);
  --color-shadow: rgba(18, 24, 38, 0.16);

  /* Colors — Dusk (Dark: malam/hujan) */
  --color-dusk: #141a28;
  --color-dusk-bg: rgba(20, 26, 40, 0.92);
  --color-dusk-text: #f3efe6;
  --color-dusk-border: rgba(243, 239, 230, 0.14);
  --color-dusk-shadow: rgba(5, 8, 16, 0.45);

  /* Accent (Supervisor teal) */
  --color-accent: #0f766e;
  --color-accent-hover: #0d625b;

  /* Warning (Low battery) */
  --color-warn: #c2410c;

  /* Spacing (fluid clamp) */
  --space-xs: clamp(4px, 1vw, 8px);
  --space-sm: clamp(8px, 2vw, 12px);
  --space-md: clamp(12px, 3vw, 20px);
  --space-lg: clamp(20px, 4vw, 32px);
  --space-xl: clamp(32px, 5vw, 48px);

  /* Radius */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --radius-xl: 18px;
  --radius-full: 9999px;

  /* Shadows */
  --shadow-card: 0 18px 48px var(--color-shadow);
  --shadow-card-dusk: 0 18px 48px var(--color-dusk-shadow);
}

/* Utility classes */
.vn-paper {
  background: var(--color-paper-bg);
  color: var(--color-ink);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-card);
}

.vn-paper-dusk {
  background: var(--color-dusk-bg);
  color: var(--color-dusk-text);
  border: 1px solid var(--color-dusk-border);
  box-shadow: var(--shadow-card-dusk);
}
```

### Staff Department Colors (from `src/data/staff.ts`)
```typescript
const STAFF_ACCENTS = {
  supervisor: '#0f766e',   // Teal
  script: '#e0764f',       // Terracotta
  character: '#8e6ccf',    // Purple
  storyboard: '#2a9d8f',   // Teal-green
  animator: '#e9c46a',     // Gold
  designer: '#457b9d',     // Blue
  copy: '#d1495b',         // Red
  ux: '#6a994e',           // Green
  dev: '#3d5a80',          // Dark blue
};
```

### Texture Assets (`public/assets/textures/`)
| File | Purpose | Size | Format |
|------|---------|------|--------|
| `watercolor-paper.webp` | Paper grain background | 512×512 | WebP |
| `ink-bleed.webp` | Edge feathering for cards | 512×512 | WebP |
| `watercolor-wash.webp` | Large background wash | 1024×1024 | WebP |
| `fine-noise.webp` | Film grain overlay (animated) | 256×256 | WebP |

**CSS Usage:**
```css
/* Subtle paper texture on cards */
.vn-paper::before {
  content: '';
  position: absolute; inset: 0;
  background-image: url('/assets/textures/watercolor-paper.webp');
  opacity: 0.08;
  pointer-events: none;
  border-radius: inherit;
}

/* Animated film grain on canvas overlay */
.canvas-grain::after {
  content: '';
  position: absolute; inset: 0;
  background-image: url('/assets/textures/fine-noise.webp');
  opacity: 0.04;
  animation: grainShift 8s steps(10) infinite;
  pointer-events: none;
}

@keyframes grainShift {
  0% { transform: translate(0, 0); }
  10% { transform: translate(-2px, 1px); }
  20% { transform: translate(3px, -1px); }
  /* ... */
}
```

### Scatter System (Deterministic Jitter)
```typescript
// Applied to: staff pills, choice cards, furniture props
const scatter = (index: number, seed = 'easingquest') => {
  const rng = mulberry32(hash(seed + index));
  return {
    x: (rng() - 0.5) * 8,      // ±4px
    y: (rng() - 0.5) * 4,      // ±2px
    scale: 0.96 + rng() * 0.08, // 0.96-1.04
    rotate: (rng() - 0.5) * 6,  // ±3°
  };
};
```

---

## 5. 3D SCENE — Anime Watercolor Office

### Canvas Config (`OfficeCanvas.tsx`)
```typescript
// Renderer
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;  // Adjusted per mood
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = !isSoftwareGl;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Scene
scene.background = new THREE.Color('#dbe7f2');
scene.fog = new THREE.FogExp2('#e4dfd4', 0.028);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
```

### Lighting Rig (4 Lights + Hemisphere)
| Light | Type | Color | Intensity | Purpose |
|-------|------|-------|-----------|---------|
| Hemisphere | HemisphereLight | Sky: `#cfe5fa`, Ground: `#7f6b56` | 0.85 | Ambient sky/ground |
| Sun | DirectionalLight | `#fff2d4` | 1.65 | Main sun + shadows |
| Rim | PointLight | `#0f766e` (dynamic) | 2.4 | Speaker accent |
| Fill | DirectionalLight | `#d8e6f8` | 0.65 | Front fill |

**Mood Variations** (pagi/sore/hujan/malam) — see `applyMood()` in OfficeCanvas.tsx lines 308-378.

### Floor — Wet Reflective PBR
```typescript
// Procedural textures via textures.ts
const { map: floorMap, roughnessMap: floorRough } = createFloorTextures(maxAniso);
const floorMat = new THREE.MeshStandardMaterial({
  map: floorMap,
  roughnessMap: floorRough,
  roughness: 0.42,
  metalness: 0.14,
  envMapIntensity: 0.85,
});
```

### Staff Characters (9) — Procedural Capsule Rig
```typescript
// characterBuilder.ts → buildStaffCharacter()
/* Body: CapsuleGeometry + MeshToonMaterial (gradientMap)
   Head: SphereGeometry + skin tone
   Hair: SphereGeometry (top half) + dark color
   Eyes: 2× SphereGeometry + black + white highlight
   Mouth: PlaneGeometry + dark red (lip-sync scaleY)
   Arms: CapsuleGeometry (animated when working)
   Indicator Ring: TorusGeometry (pulses when speaking/working) */
```

**Per-Staff Data** (`src/data/staff.ts`):
```typescript
deskPos: [x, y, z],        // World position
chairRotY: number,         // Chair rotation
camDialogueOffset: [x,y,z],// Camera offset for dialogue
camWorkOffset: [x,y,z],    // Camera offset for working
accentColor: string,       // Department color
name: string, role: string, roomLabel: string,
greeting: string, doneLine: string,
```

### Atmosphere Particles
| Particle | Count | Material | Mood Visible |
|----------|-------|----------|--------------|
| Dust motes | 120 | PointsMaterial | All (opacity varies) |
| Rain streaks | 180 | PointsMaterial | `hujan` only |
| God rays | 4 | MeshBasicMaterial (cone) | All (opacity varies) |
| Puddle rings | 4 | MeshBasicMaterial (ring) | `hujan` + subtle always |

---

## 6. CAMERA SYSTEM — Cinematic Per Phase

```typescript
// Phase → Camera Behavior
const CAMERA_BY_PHASE = {
  'room-tour': {          // Orbital establishing shot
    position: 'orbit(6.8, 3.6, 6.2, angle=elapsed*0.24)',
    target: [0, 1.35, -0.8],
    fov: 44,
  },
  'dialogue': {           // Close-up on speaker
    position: 'speaker.deskPos + speaker.camDialogueOffset + parallax',
    target: 'speaker.deskPos + [0, 1.18, 0.05]',
    fov: 44,
  },
  'choice': {             // Same as dialogue
    position: 'same as dialogue',
    target: 'same as dialogue',
  },
  'working': {            // Over-shoulder work view
    position: 'worker.deskPos + worker.camWorkOffset',
    target: 'worker.deskPos + [0, 1.05, 0.15]',
    fov: 44,
  },
  'review'|'form'|'archive': { // Wide establishing
    position: [2.4, 3.85, 8.6] + parallax,
    target: [0, 1.25, -0.6],
    fov: 44,
  },
  'idle'|'loading': {     // Gentle drift
    position: 'sin(elapsed*0.18)*1.1 + parallax, 3.4, 8.2',
    target: [0, 1.28, -1.2],
    fov: 44,
  },
};

// Smoothing
camera.position.damp(target, 3.2, delta);
lookAt.damp(target, 3.8, delta);

// Shake
shakeTime > 0 → random offset ±(shakeTime*0.18)
```

---

## 7. GAME FLOW — 8 Phase State Machine

```
Phase Enum: 'loading' | 'dialogue' | 'choice' | 'form' | 'room-tour' | 'working' | 'review' | 'archive' | 'idle'

Flow:
loading → dialogue (intro)
dialogue ↔ choice (user picks)
choice → form (project brief)
form → dialogue (confirm) → working (orchestration + 8 staff tasks)
working → review (results tabs)
review → archive (save) → dialogue (next episode)
review → revision → working (re-run task)
```

### Key Actions (from `reducer.ts`)
| Action | Payload | Transition |
|--------|---------|------------|
| `SET_PHASE` | `phase` | Any → Any |
| `FOCUS_STAFF` | `staffKey, text` | Sets activeSpeaker |
| `SELECT_CHOICE` | `category, staffKey, text` | choice → form |
| `OPEN_WORK_CONFIRM` | `brief` | dialogue → BatteryConfirmModal |
| `START_ORCHESTRATION` | `brief, plan, tasks` | dialogue → working |
| `WORK_COMPLETE` | `result` | working → review (per task) |
| `CHANGE_RESULT_TAB` | `tabId` | Switch deliverable |
| `ARCHIVE_CURRENT` | — | review → archive |
| `SET_MOOD` | `mood` | Updates lighting/sky |
| `CONSUME_BATTERY` | `staffKey, tokens, model...` | Updates battery state |
| `HYDRATE_PERSISTED` | `snapshot` | App init |

---

## 8. BATTERY SYSTEM — Dual Key (Nyawa + Baterai)

### Data Model
```typescript
interface StaffBattery {
  id: string;
  staffKey: StaffKey;
  label: string;                    // "Baterai Utama Raka"
  creditLimitTokens: number;        // 25000 default
  creditUsedTokens: number;         // Increments per task
  state: 'installed' | 'spare' | 'retired';
  providerId: string;               // Links to BYOK provider
  createdAt: ISOString;
  retiredAt?: ISOString;
}

interface StaffRouteConfig {
  staffKey: StaffKey;
  nyawaProviderId: string;          // Identity/persona provider
  activeBatteryId: string;          // Current battery
}
```

### Confirmation Modal (Pre-Work)
```tsx
// BatteryConfirmModal.tsx
// Shows: involved staff, their installed battery %, spare count
// Options: "Gunakan Baterai Terpasang" | "Ganti Semua Baru & Lanjutkan"
```

### Swap Logic (Auto + Manual)
```typescript
// Auto-swap when battery depleted (creditUsed >= creditLimit)
const spare = batteries.find(b => b.staffKey === key && b.state === 'spare');
if (spare) {
  // Rotate: installed→retired, spare→installed
} else {
  // Create new battery (25000 tokens, builtin-gemini)
  // Retire old
}
```

---

## 9. AUDIO ENGINE — 5-Channel Web Audio API

```typescript
// useAudioEngine.ts
interface AudioState {
  master: 0.8;
  bgm: 0.7;
  sfx: 0.8;
  ambient: 0.6;
  voice: 0.9;
  ttsEnabled: boolean;
  bgmTrack: 'calm' | 'tense' | 'happy' | 'rain';
}
```

### Channels
| Channel | Purpose | Crossfade |
|---------|---------|-----------|
| master | Global gain | — |
| bgm | Adaptive music per phase/mood | 2s crossfade |
| sfx | UI clicks, chimes, done/warn | — |
| ambient | Rain, office hum, dust | Loop |
| voice | SpeechSynthesis (TTS) | Ducks bgm -6dB |

### TTS (SpeechSynthesis)
```typescript
speak(text) {
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'id-ID';
  utter.volume = state.audio.voice * state.audio.master;
  speechSynthesis.speak(utter);
}
```

### Lip-Sync Amplitude
```typescript
// AudioWorklet or analyser node → speakingAmplitudeRef.current (0-1)
// Used in OfficeCanvas.animate() for mouth scaleY
```

---

## 10. PERSISTENCE & HYDRATION

### localStorage (Non-Secret Only)
```typescript
const STORAGE_KEY = 'easingquest_state_v1';

const snapshot = {
  archive: state.archive,           // ProjectRecord[]
  batteries: state.batteries,       // StaffBattery[]
  routes: state.routes,             // StaffRouteConfig[]
  usageLog: state.usageLog,         // UsageLogEntry[]
  mood: state.mood,                 // TimeMood
};
localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));

// Hydrate on mount
dispatch({ type: 'HYDRATE_PERSISTED', payload: parsed });
```

### Server-Side Secrets (Express + AES-256-GCM)
- API keys encrypted in session memory only
- Never sent to browser
- BYOK endpoints: HTTPS-only, validated server-side

---

## 11. ACCESSIBILITY CHECKLIST

- [ ] Semantic HTML (`<header>`, `<nav>`, `<main>`, `<dialog>`, `<button>`)
- [ ] ARIA labels on icon-only buttons
- [ ] Focus visible (`outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]`)
- [ ] Color contrast ≥ 4.5:1 (paper/ink, dusk/text)
- [ ] `prefers-reduced-motion` disables all animations
- [ ] Keyboard navigable (Tab order: Top bar → Canvas → Bottom dock → Modals)
- [ ] Screen reader: Phase announced, battery % spoken
- [ ] Touch targets ≥ 44×44px
- [ ] Safe area insets respected

---

## 12. FILE STRUCTURE (Reference)

```
easingquest/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── server.ts                 # Express + API routes
├── src/
│   ├── main.tsx
│   ├── App.tsx               # Root: reducer + all UI composition
│   ├── index.css             # Tailwind + design tokens
│   ├── types/
│   │   └── easing.ts         # All TypeScript interfaces
│   ├── data/
│   │   └── staff.ts          # STAFF_MAP, STAFF_MEMBERS, DELIVERABLE_META
│   ├── game/
│   │   ├── reducer.ts        # useReducer + initialState
│   │   └── api.ts            # Server API calls (orchestrate, execute, revise)
│   ├── audio/
│   │   └── useAudioEngine.ts # Web Audio + TTS hook
│   ├── scene/
│   │   ├── OfficeCanvas.tsx  # Three.js scene + animate loop
│   │   ├── characterBuilder.ts # Procedural staff rigs
│   │   ├── furnitureBuilder.ts # Desks, chairs, monitors
│   │   └── textures.ts       # Procedural canvas textures
│   └── ui/
│       ├── ArchiveList.tsx
│       ├── BatteryConfirmModal.tsx
│       ├── BatteryManager.tsx
│       ├── ChoiceButtons.tsx
│       ├── DialogueBox.tsx
│       ├── ProjectForm.tsx
│       ├── ResultsPanel.tsx
│       └── VolumeMixer.tsx
└── public/
    └── assets/textures/      # .webp texture files
```

---

## 13. VERIFICATION CHECKLIST (Before Release)

### Functional
- [ ] `npm run dev` starts without error (Vite + Express on same port via proxy)
- [ ] Loading → Dialogue (Arif greets) → Choice → Form → Working → Review → Archive
- [ ] All 9 staff clickable → dialogue focus + camera move
- [ ] BatteryConfirmModal appears before work, shows correct %
- [ ] Battery swap works (spare rotation + new creation)
- [ ] ResultsPanel tabs switch, HTML preview iframe loads
- [ ] Revision sends feedback, updates content, increments count
- [ ] Archive saves, appears in ArchiveList, "Ep Berikutnya" works
- [ ] VolumeMixer sliders persist, TTS speaks dialogue
- [ ] Mood buttons (pagi/sore/hujan/malam) change lighting/sky
- [ ] BYOK: add provider → encrypted → appears in BatteryManager → assign to staff

### Mobile (360px width)
- [ ] Top bar: logo + "Proyek Baru" only (nav hidden)
- [ ] Bottom dock: all 9 staff pills horizontally scrollable
- [ ] Mood buttons visible, Battery/Mixer/Archive icons visible (`md:hidden`)
- [ ] DialogueBox full width, ChoiceButtons stack 1-col
- [ ] Modals (ProjectForm, ResultsPanel, BatteryManager) fullscreen `h-[88vh]`
- [ ] Touch targets ≥ 44px, no horizontal overflow
- [ ] Safe area bottom padding on dock

### Performance
- [ ] 60fps on mid-range phone (Software GL fallback works)
- [ ] DPR capped at 2, shadows disabled on software GL
- [ ] Textures ≤ 1024px, WebP format
- [ ] No console errors (warnings OK)
- [ ] Context loss recovery shows fallback UI

### Visual Polish
- [ ] Paper texture visible on all cards/modals
- [ ] Scatter jitter on staff pills, choice cards
- [ ] Film grain overlay on canvas (subtle)
- [ ] Ink bleed edges on hover/focus
- [ ] Smooth camera damping (no jitter)
- [ ] Mood transitions crossfade (sky, fog, lights)
- [ ] Rim light follows speaker color
- [ ] Lip-sync mouth opens with TTS amplitude
- [ ] Dust motes drift up, rain streaks fall (hujan)
- [ ] Puddle rings ripple

---

## 14. QUICK START COMMANDS

```bash
cd easingquest
npm install
npm run dev          # Starts Vite + Express (tsx server.ts)
# Open http://localhost:3000 (or port shown in terminal)

npm run build        # Production build
npm run preview      # Preview production build
npm run lint         # TypeScript check
```

---

## 15. DESIGN DECISIONS LOG

| Decision | Rationale |
|----------|-----------|
| Tailwind CSS 4 + CSS Variables | Utility-first + design tokens in one place |
| No React Three Fiber | Full control over Three.js lifecycle, easier debug |
| Procedural characters (no GLB) | Zero asset pipeline, 60fps mobile, deterministic |
| Modal fullscreen on mobile | Native app feel, avoids viewport keyboard issues |
| Bottom dock collapsible | Maximizes canvas space, progressive disclosure |
| Dual key (nyawa + baterai) | Separates identity routing from token budget |
| Server-side AES-256-GCM | BYOK keys never touch browser/localStorage |
| localStorage for archive only | Fast, no backend needed for core loop |
| SpeechSynthesis (not ElevenLabs) | Zero cost, offline-capable, privacy |
| PointsMaterial for particles | No custom shader uniform bugs, performant |

---

**End of DESIGN_GUIDELINES.md** — Use this as the single source of truth for recreating or extending Kantor Virtual Sinematik.