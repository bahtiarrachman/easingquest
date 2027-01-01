# Cinematic Visual Novel "Kantor Virtual" — Recreation Prompt

**Build a React + Three.js (R3F) visual novel with cinematic anime watercolor aesthetic**

---

## Core Stack

- **React 19 + Vite 8 + @react-three/fiber 9.8 + @react-three/postprocessing 3.2 + three.js 0.188**
- 9:16 vertical canvas (mobile-first), anime cel-shaded watercolor look
- State machine with `useReducer` (8 phases: loading → dialogue → choice → form → room-tour → working → review → archive → idle)

---

## Visual Requirements

| Feature | Implementation |
|---------|----------------|
| **Lighting** | Hemisphere + directional sun (cascaded shadows) + room point lights + rim light on speaker + god rays (volumetric cone mesh, additive blending) |
| **Floor** | Wet reflective PBR (meshStandardMaterial, low roughness, envMapIntensity), animated puddles with ripple distortion |
| **Walls** | Room-specific panels/windows/decorations (logo, posters, whiteboards, door signs) with accent colors per department |
| **Furniture** | Procedural desks/chairs/monitors/plants per room, dual-monitor for dev |
| **Characters** | 9 staff (capsule procedural anime bodies: head + hair + eyes + mouth + blush), cel-shaded via `meshToonMaterial` + gradient map, auto-blink, lip-sync (amplitude-driven), expression morph targets |
| **Atmosphere** | Weather particles (rain/mist/cloudy dust) via Points + custom shader, dust motes in light shafts, god rays per room/time |
| **Camera** | Cinematic rig: dialogue (close-up), roomTour (wide), working (medium), idle (parallax drift), smooth transitions with easing, speaker auto-framing, shake, 9:16 aspect lock |
| **Post-processing** | EffectComposer: Bloom (intensity 0.35) + DepthOfField (bokeh) + Vignette + SMAA |

---

## Game Systems

### 1. Dual API Key per Character
- **Nyawa (Life Key)** → routes to `ai_agent_provider_routes` for persona/identity
- **Baterai (Battery Key)** → routes to `vn_staff_batteries` for work credits (token budget)

### 2. Battery Mechanic
- Fields: `credit_limit_tokens`, `credit_used_tokens`, `state` (installed/spare/retired)
- Auto-retire when depleted
- **Confirmation dialog before work**: "Use existing battery or swap new?" + persona-specific exhausted-battery dialogue

### 3. Backend Integration (Next.js API routes, SQLite WAL)
- Existing endpoints: `/api/tugas`, `ai_providers`, `office_ai_usage`, auth, provider routing
- Token budgets/reservations infrastructure already exists
- Encrypted API key storage

### 4. Audio (Web Audio API, 5-channel mixer)
- Channels: master/bgm/sfx/ambient/voice
- Adaptive BGM crossfade per phase/room
- Foley sounds, TTS via SpeechSynthesis

---

## Staff (9 Characters)

| Key | Name | Accent Color | Room |
|-----|------|--------------|------|
| script | Raka | `#e0764f` | script |
| character | Nadia | `#8e6ccf` | character |
| storyboard | Bimo | `#2a9d8f` | storyboard |
| animator | Sari | `#e9c46a` | animator |
| designer | Dimas | `#457b9d` | designer |
| copy | Lala | `#d1495b` | copy |
| ux | Fajar | `#6a994e` | ux |
| dev | Putri | `#3d5a80` | dev |
| supervisor | Arif | `#0f766e` | supervisor |

---

## File Structure to Create

```
kantor-virtual-sinematik/
├── index.html
├── package.json
├── vite.config.js
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── scene/
│   │   ├── Stage.jsx
│   │   ├── LightingRig.jsx
│   │   ├── OfficeFloor.jsx
│   │   ├── OfficeWalls.jsx
│   │   ├── OfficeFurniture.jsx
│   │   ├── StaffCharacters.jsx
│   │   ├── Atmosphere.jsx
│   │   └── CameraRig.jsx
│   ├── ui/
│   │   ├── DialogueBox.jsx
│   │   ├── ChoiceButtons.jsx
│   │   ├── ProjectForm.jsx
│   │   ├── ResultsPanel.jsx
│   │   ├── ArchiveList.jsx
│   │   ├── VolumeMixer.jsx
│   │   ├── TransitionOverlay.jsx
│   │   ├── LoadingScreen.jsx
│   │   └── BatteryManager.jsx
│   ├── game/
│   │   ├── reducer.js
│   │   ├── useGameFlow.js
│   │   └── api.js
│   └── audio/
│       └── useAudioEngine.js
```

---

## Critical Implementation Notes

- **No `RenderPass`** in EffectComposer (handled automatically by @react-three/postprocessing v3)
- **Sun animation**: Use `useRef` for directionalLight, not `scene.getObjectByName('sun')`
- **MeshReflectorMaterial** causes "center undefined" → use `meshStandardMaterial` with manual reflection params
- **Custom shader uniforms** (uTime) cause "undefined uTime" → use simple `PointsMaterial` for dust motes
- **Reducer null checks**: Guard `currentProject` in `WORK_COMPLETE` and `CHANGE_RESULT_TAB`
- **Frustum culling error** ("center undefined"): Ensure all meshes have valid `geometry.boundingSphere` (call `geometry.computeBoundingSphere()` on procedural geometries)

---

## Starting Point

```bash
npm create vite@latest kantor-virtual-sinematik -- --template react
cd kantor-virtual-sinematik
npm i three @react-three/fiber @react-three/drei @react-three/postprocessing
npm i -D vite
```