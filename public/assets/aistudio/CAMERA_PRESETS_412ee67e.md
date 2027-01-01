# Camera Presets — Cinematic Rig Configuration

> Referensi posisi, target, FOV per mode + room offsets + speaker offsets. Implementasi di `src/scene/CameraRig.jsx`.

---

## Core Presets (Base Mode)

```javascript
const presets = {
  // Dialogue: Close-up cinematic, 9:16 vertical
  dialogue: {
    position: [0, 1.65, 3.2],
    target: [0, 1.6, 0],
    fov: 35,
  },

  // Room Tour: Wide establishing shot
  roomTour: {
    position: [0, 2.2, 8],
    target: [0, 1.4, -5],
    fov: 48,
  },

  // Working: Medium shot, over-shoulder feel
  working: {
    position: [0, 1.7, 4],
    target: [0, 1.5, -1],
    fov: 42,
  },

  // Idle: Slow parallax drift, atmospheric
  idle: {
    position: [0, 1.8, 5.5],
    target: [0, 1.4, -3],
    fov: 52,
  },
};
```

---

## Room Offsets (Room Tour Mode)

```javascript
const roomOffsets = {
  // Lobby: Center, slightly back
  lobby: {
    pos: [0, 2.2, 6],
    target: [0, 1.4, -2],
  },

  // Supervisor: Offset to desk
  supervisor: {
    pos: [2.5, 2, 3],
    target: [2, 1.5, 0],
  },

  // Left-side rooms (script, storyboard, designer, ux)
  script: {
    pos: [-5, 2.2, -14],
    target: [-6, 1.5, -15],
  },
  storyboard: {
    pos: [-5, 2.2, -29],
    target: [-6, 1.5, -30],
  },
  designer: {
    pos: [-5, 2.2, -44],
    target: [-6, 1.5, -45],
  },
  ux: {
    pos: [-5, 2.2, -59],
    target: [-6, 1.5, -60],
  },

  // Right-side rooms (character, animator, copy, dev)
  character: {
    pos: [5, 2.2, -14],
    target: [6, 1.5, -15],
  },
  animator: {
    pos: [5, 2.2, -29],
    target: [6, 1.5, -30],
  },
  copy: {
    pos: [5, 2.2, -44],
    target: [6, 1.5, -45],
  },
  dev: {
    pos: [5, 2.2, -59],
    target: [6, 1.5, -60],
  },

  // Corridor: Long hallway view
  corridor: {
    pos: [0, 2.2, -38],
    target: [0, 1.4, -45],
  },

  // Wait room: End of corridor
  wait: {
    pos: [0, 2.5, -70],
    target: [0, 1.5, -76],
  },
};
```

---

## Speaker Offsets (Dialogue Mode Auto-Framing)

```javascript
const speakerOffsets = {
  // Left-side staff: camera slightly right of character
  script: {
    offset: [0.7, 0.1, 0.3],
  },
  storyboard: {
    offset: [0.5, 0.1, 0.4],
  },
  designer: {
    offset: [0.6, 0.1, 0.3],
  },
  ux: {
    offset: [0.5, 0.1, 0.4],
  },

  // Right-side staff: camera slightly left of character
  character: {
    offset: [-0.7, 0.1, 0.3],
  },
  animator: {
    offset: [-0.5, 0.1, 0.4],
  },
  copy: {
    offset: [-0.6, 0.1, 0.3],
  },
  dev: {
    offset: [-0.5, 0.1, 0.4],
  },

  // Supervisor: centered, slightly higher
  supervisor: {
    offset: [0, 0.15, 0.5],
  },
};
```

**Auto-framing formula:**
```javascript
desiredPos = speakerObj.position.clone().add(offset);
desiredPos.z += 2.8;  // Pull back for cinematic close-up
currentPos.lerp(desiredPos, delta * 3.5);
currentTarget.lerp(speakerObj.position.clone().setY(1.62), delta * 3.5);
```

---

## Transition Config

```javascript
const transitionConfig = {
  // Duration per mode change
  durations: {
    default: 1.2,      // dialogue ↔ working ↔ idle
    roomTour: 1.5,     // entering/leaving room tour
    transition: 2.5,   // explicit transition mode
  },

  // Easing: smoothstep (quadratic in/out)
  easing: (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,

  // FOV interpolation
  fovLerpFactor: 0.12,
};
```

---

## Shake System

```javascript
const shakeConfig = {
  // Decay rate per second
  decayRate: 2.5,

  // Amplitude multipliers per axis
  amplitude: {
    x: 0.18,
    y: 0.12,
    z: 0.06,
  },

  // Trigger examples:
  // - Battery depleted: shakeIntensity = 1.0 (1 sec)
  // - Revision requested: shakeIntensity = 0.6 (0.8 sec)
  // - Project approved: shakeIntensity = 0.4 (0.5 sec, positive)
  // - Error/conflict: shakeIntensity = 1.5 (1.5 sec)
};
```

---

## Idle Parallax Drift

```javascript
const idleDrift = {
  // Subtle movement when no interaction
  xFreq: 0.13,
  xAmp: 0.0018,
  yFreq: 0.11,
  yAmp: 0.001,
};
```

---

## 9:16 Aspect Lock

```javascript
// In useFrame:
const aspect = viewport.width / viewport.height;
if (Math.abs(camera.aspect - aspect) > 0.01) {
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
```

**Viewport reference (mobile-first):**
| Device | Width | Height | Aspect |
|--------|-------|--------|--------|
| iPhone 14 Pro | 393 | 852 | 0.461 |
| iPhone SE | 375 | 667 | 0.562 |
| Galaxy S23 | 360 | 780 | 0.462 |
| **Target 9:16** | **360** | **640** | **0.5625** |

---

## Camera Rig Props (from App)

```javascript
<CameraRig
  mode={state.camera.mode}              // 'dialogue' | 'roomTour' | 'working' | 'idle' | 'transition'
  targetRoom={state.world.currentRoom}  // room key
  activeSpeaker={state.dialogue.speaker} // staff_key | null
  shakeIntensity={state.camera.shake}   // 0-2+
  onTransitionComplete={() => {}}       // callback
/>
```

---

## Debug Helpers (Console)

```javascript
// Log current camera state
console.log({
  position: camera.position.toArray().map(n => +n.toFixed(3)),
  target: controls.target?.toArray().map(n => +n.toFixed(3)),
  fov: +camera.fov.toFixed(2),
  aspect: +camera.aspect.toFixed(4),
  mode: state.camera.mode,
});

// Set camera manually for testing
camera.position.set(0, 1.65, 3.2);
camera.lookAt(0, 1.6, 0);
camera.fov = 35;
camera.updateProjectionMatrix();
```

---

## Integration with Game Flow

| Game Phase | Camera Mode | Trigger |
|------------|-------------|---------|
| `loading` | `idle` (fixed) | — |
| `dialogue` | `dialogue` | `SET_SPEAKER` |
| `choice` | `dialogue` | (holds last speaker) |
| `form` | `working` | `OPEN_PANEL: project-form` |
| `room-tour` | `roomTour` | `START_ROOM_TOUR` |
| `working` | `working` | `WORK_START` |
| `review` | `dialogue` | `WORK_COMPLETE` (speaker = reviewer) |
| `archive` | `idle` | `APPROVE_RESULT` |
| `idle` | `idle` | No active phase |

---

## Smoothstep Easing Visualization

```
t: 0.0 ──► 0.5 ──► 1.0
     │      │      │
     ▼      ▼      ▼
eased: 0.0 ──► 0.5 ──► 1.0
      (accel) (decel)

Formula: t < 0.5 ? 2*t*t : 1 - (-2*t+2)^2 / 2
```