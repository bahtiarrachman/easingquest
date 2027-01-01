# Room Layout — Kantor Virtual Floor Plan

> Koordinat, bounds, furniture positions per ruangan. Implementasi di `src/scene/OfficeWalls.jsx`, `src/scene/OfficeFurniture.jsx`, `src/scene/OfficeFloor.jsx`, `src/scene/Atmosphere.jsx`.

---

## Global Coordinate System

```
┌─────────────────────────────────────────────────────────────┐
│                    X: -9 ──────────────── 9                  │
│                                                             │
│   Z: +4 (Lobby)                                             │
│   ┌─────────────────────────────────────┐                   │
│   │            LOBBY                    │  Z: 4 → -6        │
│   │  Reception: (0, 0, -1.2)            │                   │
│   └─────────────────────────────────────┘                   │
│                                                             │
│   Z: -4 (Supervisor)                                        │
│   ┌─────────────────────────────────────┐                   │
│   │         SUPERVISOR                  │  Z: -8 → -2       │
│   │  Desk: (2.5, 0, -2.5)               │                   │
│   └─────────────────────────────────────┘                   │
│                                                             │
│   ┌─────────────────┐ ┌─────────────────┐                  │
│   │     SCRIPT      │ │   CHARACTER     │  Z: -22 → -10     │
│   │  Desk: (-5,0,-16)│ │  Desk: (5,0,-16)  │                  │
│   └─────────────────┘ └─────────────────┘                  │
│                                                             │
│   ┌─────────────────┐ ┌─────────────────┐                  │
│   │  STORYBOARD     │ │   ANIMATOR      │  Z: -37 → -25     │
│   │  Desk: (-5,0,-31)│ │  Desk: (5,0,-31)  │                  │
│   └─────────────────┘ └─────────────────┘                  │
│                                                             │
│   ┌─────────────────┐ ┌─────────────────┐                  │
│   │   DESIGNER      │ │      COPY       │  Z: -52 → -40     │
│   │  Desk: (-5,0,-46)│ │  Desk: (5,0,-46)  │                  │
│   └─────────────────┘ └─────────────────┘                  │
│                                                             │
│   ┌─────────────────┐ ┌─────────────────┐                  │
│   │       UX        │ │       DEV       │  Z: -67 → -55     │
│   │  Desk: (-5,0,-61)│ │  Desk: (5,0,-61)  │                  │
│   └─────────────────┘ └─────────────────┘                  │
│                                                             │
│   Z: -74 (Wait Room)                                        │
│   ┌─────────────────────────────────────┐                   │
│   │           WAIT ROOM                 │  Z: -76 → -70     │
│   │  Sofas: (-3,0,-72), (3,0,-72)       │                   │
│   └─────────────────────────────────────┘                   │
│                                                             │
│   Floor: Y=0, spans X:[-90,90], Z:[4,-76]                   │
│   (Actual rendered floor: 180×180 centered at Z=-38)        │
└─────────────────────────────────────────────────────────────┘
```

---

## Room Definitions (Z-Ranges)

```javascript
const ROOM_Z = {
  lobby:       { start: 4,   end: -6,   center: -1,   depth: 10 },
  supervisor:  { start: -2,  end: -8,   center: -4,   depth: 6 },
  script:      { start: -10, end: -22,  center: -16,  depth: 12 },
  character:   { start: -10, end: -22,  center: -16,  depth: 12 },
  storyboard:  { start: -25, end: -37,  center: -31,  depth: 12 },
  animator:    { start: -25, end: -37,  center: -31,  depth: 12 },
  designer:    { start: -40, end: -52,  center: -46,  depth: 12 },
  copy:        { start: -40, end: -52,  center: -46,  depth: 12 },
  ux:          { start: -55, end: -67,  center: -61,  depth: 12 },
  dev:         { start: -55, end: -67,  center: -61,  depth: 12 },
  corridor:    { start: -6,  end: -76,  center: -38,  depth: 70 },
  wait:        { start: -70, end: -76,  center: -73,  depth: 6 },
};
```

**X-Positions:**
- Left rooms (script, storyboard, designer, ux): `X = -5`
- Right rooms (character, animator, copy, dev): `X = 5`
- Corridor walls: `X = -9` (left), `X = 9` (right)
- Lobby/Supervisor/Wait: `X = 0` (centered)

---

## Wall Panels (OfficeWalls.jsx)

```javascript
// Lobby
{
  panels: [
    { pos: [0, 1.5, 3.5],   scale: [18, 3.2, 0.15] }, // Back wall
    { pos: [-9, 1.5, -2],   scale: [0.15, 3.2, 12] }, // Left wall
    { pos: [9, 1.5, -2],    scale: [0.15, 3.2, 12] }, // Right wall
  ],
  windows: [
    { pos: [-5.5, 2.2, 3.55], scale: [2.2, 1.6, 0.1] },
    { pos: [5.5, 2.2, 3.55],  scale: [2.2, 1.6, 0.1] },
    { pos: [0, 2.5, -5.95],   scale: [4.5, 1.2, 0.1] },
  ],
}

// Supervisor
{
  panels: [
    { pos: [2.5, 1.5, -4], scale: [5, 3, 0.15] },
    { pos: [5.5, 1.5, -1.5], scale: [0.15, 3, 5] },
  ],
  windows: [{ pos: [2.5, 2, -6.55], scale: [3, 1.8, 0.1] }],
}

// Work Rooms (template per room)
{
  panels: [
    { pos: [xCenter, 1.5, z - 6], scale: [10, 3, 0.15] },      // Back
    { pos: [xCenter - 5, 1.5, z], scale: [0.15, 3, 12] },      // Inner
    { pos: [xCenter + 5, 1.5, z], scale: [0.15, 3, 12] },      // Corridor side
  ],
  windows: [{ pos: [xCenter, 2.2, z - 6.05], scale: [2.2, 1.8, 0.1] }],
}

// Corridor
{
  panels: [
    { pos: [-9, 1.5, -38], scale: [0.15, 3, 76] },
    { pos: [9, 1.5, -38],  scale: [0.15, 3, 76] },
    { pos: [0, 1.5, -76],  scale: [18, 3, 0.15] },
  ],
  windows: [],
}

// Wait Room
{
  panels: [
    { pos: [0, 2, -74], scale: [18, 4.2, 0.2] },
    { pos: [-9, 2, -70], scale: [0.2, 4.2, 8] },
    { pos: [9, 2, -70], scale: [0.2, 4.2, 8] },
  ],
  windows: [{ pos: [0, 2.8, -74.1], scale: [7, 2.5, 0.1] }],
}
```

---

## Furniture Positions (OfficeFurniture.jsx)

### Base (Lobby + Supervisor + Corridor)
```javascript
const baseFurniture = [
  // Lobby
  { type: 'desk',      pos: [0,   0.72, -1.2],  scale: [2.5, 0.75, 1.2], color: 0x8b7355 },
  { type: 'monitor',   pos: [0,   1.35, -1.5],  scale: [1.2, 0.7, 0.08], color: 0x7a8a9a, screen: 0x1a1f2e },
  { type: 'plant',     pos: [3.5, 0.6,  -2.5],  scale: [0.6, 1.2, 0.6],  color: 0x2a9d8f },

  // Supervisor
  { type: 'desk',      pos: [2.5, 0.72, -2.5],  scale: [1.8, 0.75, 1],   color: 0x5d4e37 },
  { type: 'chair',     pos: [2.5, 0.5,  -1],    scale: [0.6, 1, 0.6],    color: 0x3d4a5e },
  { type: 'monitor',   pos: [2.5, 1.3,  -2.9],  scale: [1, 0.6, 0.06],   color: 0x7a8a9a, screen: 0x1a1f2e },
  { type: 'bookshelf', pos: [4.8, 1.2,  -5.5],  scale: [1.2, 2.4, 0.35], color: 0x5d4e37 },

  // Corridor shared
  { type: 'plant', pos: [-7.5, 0.6, -18], scale: [0.5, 1.1, 0.5], color: 0x2a9d8f },
  { type: 'plant', pos: [7.5,  0.6, -33], scale: [0.5, 1.1, 0.5], color: 0x2a9d8f },
  { type: 'bench', pos: [0,    0.45, -38], scale: [2.5, 0.45, 0.7], color: 0x8b7355 },
  { type: 'plant', pos: [-7.5, 0.6, -48], scale: [0.5, 1.1, 0.5], color: 0x2a9d8f },
  { type: 'plant', pos: [7.5,  0.6, -58], scale: [0.5, 1.1, 0.5], color: 0x2a9d8f },
];
```

### Per Room (Work Rooms)
```javascript
const roomFurniture = {
  script: [
    { type: 'desk',     pos: [-5, 0.72, -16],  scale: [2.2, 0.75, 1.1], color: 0x8b7355 },
    { type: 'chair',    pos: [-5, 0.5,  -14.5], scale: [0.6, 1, 0.6],    color: 0x3d4a5e },
    { type: 'monitor',  pos: [-5, 1.3,  -16.5], scale: [1.1, 0.65, 0.07], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'whiteboard', pos: [-5, 1.6, -21.8], scale: [2.8, 1.5, 0.05], color: 0xfafafa },
    { type: 'books',    pos: [-3.8, 1.05, -16.8], scale: [0.8, 0.3, 0.6], color: 0xe0764f },
  ],

  character: [
    { type: 'desk',    pos: [5, 0.72, -16],  scale: [2.2, 0.75, 1.1], color: 0x8b7355 },
    { type: 'chair',   pos: [5, 0.5,  -14.5], scale: [0.6, 1, 0.6],    color: 0x3d4a5e },
    { type: 'tablet',  pos: [5, 1.2,  -16.5], scale: [0.8, 0.5, 0.06],  color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'display', pos: [5, 1.7,  -21.8], scale: [2.5, 1.5, 0.05],  color: 0x2a2a3a },
    { type: 'sketches',pos: [6.2, 1.05, -16.8], scale: [0.9, 0.2, 0.7], color: 0x8e6ccf },
  ],

  storyboard: [
    { type: 'desk', pos: [-5, 0.72, -31], scale: [2.2, 0.75, 1.1], color: 0x8b7355 },
    { type: 'chair', pos: [-5, 0.5, -29.5], scale: [0.6, 1, 0.6], color: 0x3d4a5e },
    { type: 'monitor', pos: [-5, 1.3, -31.5], scale: [1.1, 0.65, 0.07], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'board', pos: [-5, 1.6, -36.8], scale: [3, 1.8, 0.05], color: 0xfafafa },
    { type: 'pins', pos: [-5, 1.6, -36.75], scale: [2.9, 1.7, 0.01], color: 0xe0764f },
  ],

  animator: [
    { type: 'desk', pos: [5, 0.72, -31], scale: [2.2, 0.75, 1.1], color: 0x8b7355 },
    { type: 'chair', pos: [5, 0.5, -29.5], scale: [0.6, 1, 0.6], color: 0x3d4a5e },
    { type: 'monitor', pos: [5, 1.3, -31.5], scale: [1.1, 0.65, 0.07], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'tablet', pos: [5, 1.2, -31.8], scale: [0.9, 0.55, 0.06], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'timeline', pos: [5, 1.6, -36.8], scale: [3, 0.6, 0.05], color: 0x1a1f2e },
  ],

  designer: [
    { type: 'desk', pos: [-5, 0.72, -46], scale: [2.2, 0.75, 1.1], color: 0x8b7355 },
    { type: 'chair', pos: [-5, 0.5, -44.5], scale: [0.6, 1, 0.6], color: 0x3d4a5e },
    { type: 'monitor', pos: [-5, 1.3, -46.5], scale: [1.1, 0.65, 0.07], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'tablet', pos: [-5, 1.2, -46.8], scale: [0.8, 0.5, 0.06], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'swatches', pos: [-3.8, 1.05, -46.8], scale: [1, 0.15, 0.8], color: 0xe0764f },
  ],

  copy: [
    { type: 'desk', pos: [5, 0.72, -46], scale: [2.2, 0.75, 1.1], color: 0x8b7355 },
    { type: 'chair', pos: [5, 0.5, -44.5], scale: [0.6, 1, 0.6], color: 0x3d4a5e },
    { type: 'monitor', pos: [5, 1.3, -46.5], scale: [1.1, 0.65, 0.07], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'notebook', pos: [6.2, 1.05, -46.8], scale: [0.7, 0.1, 0.9], color: 0xfdfbf7 },
    { type: 'mug', pos: [4.2, 1.05, -46.2], scale: [0.18, 0.22, 0.18], color: 0xd1495b },
  ],

  ux: [
    { type: 'desk', pos: [-5, 0.72, -61], scale: [2.2, 0.75, 1.1], color: 0x8b7355 },
    { type: 'chair', pos: [-5, 0.5, -59.5], scale: [0.6, 1, 0.6], color: 0x3d4a5e },
    { type: 'monitor', pos: [-5, 1.3, -61.5], scale: [1.1, 0.65, 0.07], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'tablet', pos: [-5, 1.2, -61.8], scale: [0.8, 0.5, 0.06], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'wireframe', pos: [-5, 1.6, -66.8], scale: [2.8, 1.5, 0.05], color: 0x1a1f2e },
  ],

  dev: [
    { type: 'desk', pos: [5, 0.72, -61], scale: [2.2, 0.75, 1.1], color: 0x8b7355 },
    { type: 'chair', pos: [5, 0.5, -59.5], scale: [0.6, 1, 0.6], color: 0x3d4a5e },
    { type: 'monitor', pos: [5, 1.3, -61.5], scale: [1.3, 0.7, 0.07], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'monitor2', pos: [6.3, 1.3, -61.2], scale: [0.9, 0.5, 0.07], color: 0x7a8a9a, screen: 0x1a1f2e },
    { type: 'keyboard', pos: [5, 1.02, -61.8], scale: [1.1, 0.04, 0.4], color: 0x1d2433 },
  ],

  wait: [
    { type: 'sofa', pos: [-3, 0.4, -72], scale: [1.8, 0.7, 0.9], color: 0x3d4a5e },
    { type: 'sofa', pos: [3, 0.4, -72], scale: [1.8, 0.7, 0.9], color: 0x3d4a5e },
    { type: 'coffee_table', pos: [0, 0.35, -70], scale: [1, 0.35, 0.6], color: 0x5d4e37 },
    { type: 'project_board', pos: [0, 2.2, -73.8], scale: [4, 2, 0.05], color: 0x37474f },
  ],
};
```

---

## Staff Positions (StaffCharacters.jsx)

```javascript
const staffDefs = {
  script:     { pos: [-5, 0, -16],  rot: [0, Math.PI * 0.1, 0] },
  character:  { pos: [5, 0, -16],   rot: [0, -Math.PI * 0.1, 0] },
  storyboard: { pos: [-5, 0, -31],  rot: [0, Math.PI * 0.1, 0] },
  animator:   { pos: [5, 0, -31],   rot: [0, -Math.PI * 0.1, 0] },
  designer:   { pos: [-5, 0, -46],  rot: [0, Math.PI * 0.1, 0] },
  copy:       { pos: [5, 0, -46],   rot: [0, -Math.PI * 0.1, 0] },
  ux:         { pos: [-5, 0, -61],  rot: [0, Math.PI * 0.1, 0] },
  dev:        { pos: [5, 0, -61],   rot: [0, -Math.PI * 0.1, 0] },
  supervisor: { pos: [2.5, 0, -2.5], rot: [0, -Math.PI * 0.15, 0] },
};
```

---

## Floor (OfficeFloor.jsx)

```javascript
// Main floor plane
<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -38]}>
  <planeGeometry args={[180, 180, 1, 1]} />
  <meshStandardMaterial
    color={finalColor}        // Room tint + timeOfDay warmth
    metalness={0.42}
    roughness={0.62 - wetLevel * 0.42}
    envMapIntensity={wetLevel * 1.5}
/>
</mesh>

// Puddle positions (local to floor group, Z relative to floor center -38)
const puddles = [
  [-3.2, 1.4, 1.6, 0.9],     // x, z, width, depth
  [2.4, -4.2, 1.2, 0.7],
  [-1.1, -18.5, 2.1, 1.2],
  [3.8, -29.4, 1.4, 0.8],
  [-4.6, -44.8, 1.7, 1.0],
  [1.2, -60.2, 1.5, 0.9],
  [0.4, -73.5, 2.4, 1.3],
];
```

---

## Atmosphere Bounds (Atmosphere.jsx)

```javascript
const roomBounds = {
  lobby:       { start: 4,   depth: 10 },
  supervisor:  { start: -8,  depth: 6 },
  script:      { start: -22, depth: 12 },
  character:   { start: -22, depth: 12 },
  storyboard:  { start: -37, depth: 12 },
  animator:    { start: -37, depth: 12 },
  designer:    { start: -52, depth: 12 },
  copy:        { start: -52, depth: 12 },
  ux:          { start: -67, depth: 12 },
  dev:         { start: -67, depth: 12 },
  corridor:    { start: -10, depth: 70 },
  wait:        { start: -70, depth: 10 },
};

// Particle spread
spreadX = 14;
spreadZ = roomBounds[room].depth ?? 80;
Y range: 0.3 to 3.1
```

---

## God Ray Positions (LightingRig.jsx + Atmosphere.jsx)

```javascript
const godRayPositions = {
  lobby: [0, 2.5, 0],
  supervisor: [2.5, 2, -2.5],
  script: [-5, 2.2, -16],
  character: [5, 2.2, -16],
  storyboard: [-5, 2.2, -31],
  animator: [5, 2.2, -31],
  designer: [-5, 2.2, -46],
  copy: [5, 2.2, -46],
  ux: [-5, 2.2, -61],
  dev: [5, 2.2, -61],
};
```

---

## Camera Room Offsets (CameraRig.jsx)

```javascript
// See CAMERA_PRESETS.md for full config
// roomOffsets used when mode === 'roomTour'
```

---

## Quick Reference: Room → Coordinates

| Room | Center Z | Center X | Depth | Staff | Accent Color |
|------|----------|----------|-------|-------|--------------|
| lobby | -1 | 0 | 10 | — | #f5f0e1 |
| supervisor | -4 | 2.5 | 6 | Arif | #0f766e |
| script | -16 | -5 | 12 | Raka | #e0764f |
| character | -16 | 5 | 12 | Nadia | #8e6ccf |
| storyboard | -31 | -5 | 12 | Bimo | #2a9d8f |
| animator | -31 | 5 | 12 | Sari | #e9c46a |
| designer | -46 | -5 | 12 | Dimas | #457b9d |
| copy | -46 | 5 | 12 | Lala | #d1495b |
| ux | -61 | -5 | 12 | Fajar | #6a994e |
| dev | -61 | 5 | 12 | Putri | #3d5a80 |
| corridor | -38 | 0 | 70 | — | #eeeeee |
| wait | -73 | 0 | 6 | — | #eceff1 |

---

## Debug: Teleport Camera to Room

```javascript
// In browser console:
const room = 'storyboard';
const offsets = {
  script: [-5, 2.2, -14], storyboard: [-5, 2.2, -29], designer: [-5, 2.2, -44], ux: [-5, 2.2, -59],
  character: [5, 2.2, -14], animator: [5, 2.2, -29], copy: [5, 2.2, -44], dev: [5, 2.2, -59],
  lobby: [0, 2.2, 6], supervisor: [2.5, 2, 3], corridor: [0, 2.2, -38], wait: [0, 2.5, -70],
};
camera.position.set(...offsets[room]);
camera.lookAt(offsets[room][0], 1.4, offsets[room][2] - 2);
camera.fov = 48;
camera.updateProjectionMatrix();
```