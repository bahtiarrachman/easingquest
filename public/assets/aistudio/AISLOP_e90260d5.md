# AISLOP — Code Quality & Anti-Slop Reference

> **AISLOP** (AI Slop Detector) — Skill/agent untuk mendeteksi dan membersihkan "AI slop": kode verbose, redundant, over-engineered, atau non-idiomatic yang sering dihasilkan LLM.

---

## What is "AI Slop"?

| Pattern | Example | Clean Alternative |
|---------|---------|-------------------|
| **Over-abstraction** | `const getUserName = (user) => user?.profile?.name ?? 'Guest'` | `user?.profile?.name ?? 'Guest'` inline |
| **Fake types** | `type UserData = { name: string }` (used once) | Inline JSDoc atau remove |
| **Verbose helpers** | `const clamp = (v, min, max) => Math.max(min, Math.min(max, v))` | `Math.max(min, Math.min(max, v))` atau `three.clamp` |
| **Unused configs** | `const CONFIG = { DEBUG: false, ... }` (never read) | Delete |
| **Redundant comments** | `// Set position to x, y, z` di atas `position.set(x,y,z)` | Delete |
| **Cargo-cult patterns** | `useMemo(() => x, [])` di mana `x` sudah primitive | `x` langsung |
| **Premature optimization** | `useCallback` untuk handler yang render sekali | Regular function |
| **TypeScript theater** | `interface Props { onClick: (e: React.MouseEvent<HTMLButtonElement>) => void }` | `onClick: () => void` |

---

## AISLOP Scan Rules (Automated)

```javascript
// ais-slop-scan patterns
const SLOP_PATTERNS = [
  // Unused imports
  /import\s+\{\s*\w+\s*\}\s+from\s+['"][^'"]+['"];?\s*$/gm,

  // Dead code (const never used)
  /const\s+\w+\s*=\s*[^;]+;\s*(?!\w)/gm,

  // Over-typed simple functions
  /\([\w\s,<>]*: [\w<>\[\],| ]+\)\s*=>\s*\{/gm,

  // Redundant useMemo/useCallback
  /useMemo\(\(\)\s*=>\s*[\w.]+,\s*\[\s*\]\)/gm,
  /useCallback\(\(\)\s*=>\s*[\w.]+,\s*\[\s*\]\)/gm,

  // Console.log left in production
  /console\.(log|warn|error)\(/gm,

  // TODO/FIXME comments
  /\/\/\s*(TODO|FIXME|HACK|XXX)/gm,
];
```

---

## AISLOP Fix Actions

| Finding | Auto-Fix |
|---------|----------|
| Unused import | Remove import |
| Dead const | Remove declaration |
| Redundant useMemo | Replace dengan direct value |
| Console.log | Remove atau wrap `if (import.meta.env.DEV)` |
| TODO comment | Create GitHub issue, remove comment |
| Over-typed arrow | Simplify to inferred types |

---

## Application to Kantor Virtual Sinematik

### Files to Audit
```
src/
├── scene/
│   ├── Stage.jsx           # Check: unused imports, dead refs
│   ├── LightingRig.jsx     # Check: commented animation code, unused refs
│   ├── OfficeFloor.jsx     # Check: unused useMemo, verbose materials
│   ├── OfficeWalls.jsx     # Check: duplicate color maps, dead code
│   ├── OfficeFurniture.jsx # Check: unused geometries, verbose materials
│   ├── StaffCharacters.jsx # Check: unused model loading, verbose materials
│   ├── Atmosphere.jsx      # Check: commented shader code, unused uniforms
│   └── CameraRig.jsx       # Check: unused presets, verbose math
├── ui/
│   ├── *.jsx               # Check: prop drilling, unused state
├── game/
│   ├── reducer.js          # Check: dead cases, verbose null checks
│   └── useGameFlow.js      # Check: unused effects, complex callbacks
└── audio/
    └── useAudioEngine.js   # Check: unused audio contexts
```

### Common Slop in This Project

| File | Slop Pattern | Fix |
|------|--------------|-----|
| `LightingRig.jsx` | Commented `useFrame` block (50 lines) | Delete atau extract ke `useSunAnimation` hook |
| `Atmosphere.jsx` | Custom shader `onBeforeCompile` unused | Replace dengan `PointsMaterial` (already done) |
| `StaffCharacters.jsx` | `models` useMemo returning empty object | Remove until GLB loading implemented |
| `OfficeFurniture.jsx` | `geometries`/`materials` objects recreated each render | Move ke `useMemo` di luar component |
| `CameraRig.jsx` | `speakerOffsets`/`roomOffsets` recreated each render | `useMemo` with empty deps (already done) |
| `reducer.js` | `CHANGE_RESULT_TAB` case without null guard | Add `if (!state.currentProject) return state` |

---

## AISLOP Commands (CLI)

```bash
# Scan project
npx ais-slop scan src/

# Scan with auto-fix
npx ais-slop fix src/ --dry-run
npx ais-slop fix src/

# Generate report
npx ais-slop report src/ --output slop-report.md

# CI integration
npx ais-slop scan src/ --fail-on-findings
```

---

## Integration with Konoha Workflow

```
┌─────────────┐
│   Kage      │ ◄── Architecture review
│  (review)   │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  AISLOP     │ ◄── Code quality gate (score ≥ 95)
│  (scan)     │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  Advisor    │ ◄── Final approval
│  (sign-off) │
└─────────────┘
```

---

## AISLOP Score Targets

| Metric | Target |
|--------|--------|
| **Slop Score** | ≤ 5 findings per 1k LOC |
| **Dead Code** | 0 unused exports/imports |
| **Console Noise** | 0 `console.log` in production build |
| **Type Theater** | ≤ 3 over-typed simple functions |
| **Redundant Hooks** | ≤ 2 unnecessary `useMemo`/`useCallback` |

---

## Quick Wins for This Project

```bash
# 1. Remove commented animation in LightingRig.jsx (50 lines)
# 2. Remove empty models useMemo in StaffCharacters.jsx
# 3. Hoist geometries/materials in OfficeFurniture.jsx
# 4. Remove unused GLTFLoader import in StaffCharacters.jsx
# 5. Delete dead ShaderMaterial code in Atmosphere.jsx
# 6. Add null guards in reducer.js (2 cases)
# 7. Remove console.log in useAudioEngine.js (if any)
```

---

## Related Skills

- **antislop** — General anti-slop skill
- **antislop-code** — Code-specific anti-slop
- **antislop-ui** — UI-specific anti-slop
- **superior-code-review** — Comprehensive code review
- **simplify** — Simplification review