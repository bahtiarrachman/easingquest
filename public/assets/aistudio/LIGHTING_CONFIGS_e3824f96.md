# Lighting Configs — Cinematic Lighting Parameters

> Referensi parameter pencahayaan per timeOfDay + room. Implementasi di `src/scene/LightingRig.jsx`.

---

## Hemisphere + Sun Configs (Per Time of Day)

```javascript
const lightingConfigs = {
  // Morning: Warm, soft, long shadows
  morning: {
    sunIntensity: 2.2,
    sunColor: 0xfff1d6,      // Warm pale yellow
    hemiSky: 0xc4dcff,       // Pale blue sky
    hemiGround: 0x8a5a35,    // Warm brown ground bounce
    hemiIntensity: 1.1,
    sunPosition: new THREE.Vector3(-4, 9.5, 8),
    shadowBias: -0.0003,
    shadowNormalBias: 0.025,
  },

  // Noon: Bright, neutral, short shadows
  noon: {
    sunIntensity: 2.8,
    sunColor: 0xffffee,      // Nearly white, slight warmth
    hemiSky: 0xd4ecff,       // Brighter blue
    hemiGround: 0x9a6a45,    // Lighter ground
    hemiIntensity: 1.2,
    sunPosition: new THREE.Vector3(0, 12, 6),
    shadowBias: -0.0003,
    shadowNormalBias: 0.025,
  },

  // Afternoon: Golden hour approaching, warmer
  afternoon: {
    sunIntensity: 2.0,
    sunColor: 0xffd6a0,      // Golden
    hemiSky: 0xe8d8c8,       // Warm pale sky
    hemiGround: 0x8a5a35,    // Warm ground
    hemiIntensity: 1.0,
    sunPosition: new THREE.Vector3(4, 8, -4),
    shadowBias: -0.0003,
    shadowNormalBias: 0.025,
  },

  // Evening: Strong golden/orange, long shadows
  evening: {
    sunIntensity: 1.2,
    sunColor: 0xffb866,      // Deep orange
    hemiSky: 0xf0c8a8,       // Peach sky
    hemiGround: 0x6a4a35,    // Darker warm ground
    hemiIntensity: 0.8,
    sunPosition: new THREE.Vector3(8, 5, -8),
    shadowBias: -0.0003,
    shadowNormalBias: 0.025,
  },

  // Night: Cool moonlight, minimal
  night: {
    sunIntensity: 0.3,
    sunColor: 0x8899cc,      // Cool blue moonlight
    hemiSky: 0x2a2f4a,       // Dark blue night sky
    hemiGround: 0x1a1f3a,    // Very dark ground
    hemiIntensity: 0.4,
    sunPosition: new THREE.Vector3(0, 15, 10),
    shadowBias: -0.0001,
    shadowNormalBias: 0.015,
  },
};
```

---

## Shadow Camera Settings (Cascaded)

```javascript
const shadowCamera = {
  mapSize: { width: 2048, height: 2048 },
  near: 1,
  far: 60,
  left: -21,
  right: 21,
  top: 21,
  bottom: -21,
  radius: 3,           // PCFSoftShadowMap blur radius
};
```

---

## Room Point Lights

```javascript
const baseRoomLights = [
  // Reception (lobby)
  { pos: [-3.4, 2.5, -1], color: 0xffb866, intensity: 3, distance: 5, decay: 2 },

  // Supervisor office
  { pos: [0, 3, 2], color: 0x14b8a6, intensity: 2, distance: 4, decay: 2 },
];

const roomSpecificLights = {
  // Left corridor rooms (warm accents)
  script:     [{ pos: [-6.5, 2.8, -16], color: 0xe0764f, intensity: 1.5, distance: 4, decay: 2 }],
  storyboard: [{ pos: [-6.5, 2.8, -31], color: 0x2a9d8f, intensity: 1.5, distance: 4, decay: 2 }],
  designer:   [{ pos: [-6.5, 2.8, -46], color: 0x457b9d, intensity: 1.5, distance: 4, decay: 2 }],
  ux:         [{ pos: [-6.5, 2.8, -61], color: 0x6a994e, intensity: 1.5, distance: 4, decay: 2 }],

  // Right corridor rooms (cool/purple accents)
  character:  [{ pos: [6.5, 2.8, -16], color: 0x8e6ccf, intensity: 1.5, distance: 4, decay: 2 }],
  animator:   [{ pos: [6.5, 2.8, -31], color: 0xe9c46a, intensity: 1.5, distance: 4, decay: 2 }],
  copy:       [{ pos: [6.5, 2.8, -46], color: 0xd1495b, intensity: 1.5, distance: 4, decay: 2 }],
  dev:        [{ pos: [6.5, 2.8, -61], color: 0x3d5a80, intensity: 1.5, distance: 4, decay: 2 }],

  // Wait room
  wait:       [{ pos: [0, 3, -75], color: 0x457b9d, intensity: 2, distance: 8, decay: 2 }],
};
```

---

## Rim Light (Active Speaker)

```javascript
const rimLightConfig = {
  position: [0, 2.3, 0],     // Updated per frame to follow speaker
  color: 0x7dd3fc,           // Cool cyan-blue rim
  intensity: 0,              // 0 when idle, 1.4 when speaking
  distance: 5,
  decay: 2,
};

// Animation (in useFrame):
// rimLight.position.lerp(speakerPos + [0.8, 2.3, -0.6], delta * 5);
// rimLight.intensity += ((isSpeaking ? 1.4 : 0) - rimLight.intensity) * delta * 8;
```

---

## God Rays (Volumetric Light Shafts)

```javascript
const godRaysConfig = {
  // Per timeOfDay color
  colors: {
    morning: 0xffd68a,
    noon: 0xffffcc,
    afternoon: 0xffc870,
    evening: 0xff9944,
    night: 0x8899bb,  // Subtle moonlight shafts
  },

  // Intensity multiplier from sun
  intensityMultiplier: 0.15,

  // Cone geometry
  geometry: { radiusTop: 0, radiusBottom: 2.5, height: 5, radialSegments: 24, openEnded: true },

  // Material
  material: {
    transparent: true,
    opacity: 0.06,        // Base, animated ±0.02
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  },

  // Position per room (window locations)
  positions: {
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
  },

  // Visible only in these rooms + timeOfDay
  visibleRooms: ['lobby', 'supervisor', 'script', 'character', 'storyboard', 'animator', 'designer', 'copy', 'ux', 'dev', 'corridor'],
  visibleTimes: ['morning', 'noon', 'afternoon'],
  hiddenWeather: ['rain', 'mist'],
};
```

---

## Sun Animation (Disabled for Debugging)

```javascript
// Original animation (commented out):
/*
useFrame((state, delta) => {
  const sun = sunRef.current;
  if (sun && sun.position && typeof sun.position.lerp === 'function') {
    sun.position.lerp(sunPosition, delta * 0.1);

    const target = sun.target || (sun.userData && sun.userData.target);
    if (target && target.position && typeof target.position.lerp === 'function') {
      target.position.lerp(sunTargetRef.current, delta * 0.1);
    }
  }
});
*/

// Key fix: Use `sunRef.current` instead of `scene.getObjectByName('sun')`
// The ref is attached directly to <directionalLight ref={sunRef} />
```

---

## Time-of-Day → Room Ambient Mapping

```javascript
// Used in OfficeFloor, OfficeWalls for tint
const roomTintByTime = {
  morning: {    // Warm, welcoming
    lobby: 0xfff6ea,
    workRooms: 0xfff3e0,
    corridor: 0xf5f0e0,
  },
  noon: {       // Neutral bright
    lobby: 0xffffff,
    workRooms: 0xfafafa,
    corridor: 0xeeeeee,
  },
  afternoon: {  // Golden warmth
    lobby: 0xfff0dc,
    workRooms: 0xffecdc,
    corridor: 0xefe8e0,
  },
  evening: {    // Orange glow
    lobby: 0xffd9b0,
    workRooms: 0xffe4d0,
    corridor: 0xe8ddd0,
  },
  night: {      // Cool blue
    lobby: 0xb8c4e0,
    workRooms: 0xc0c8e8,
    corridor: 0xb0b8d8,
  },
};
```

---

## Weather Lighting Modifiers

```javascript
const weatherModifiers = {
  clear: {
    sunIntensityMult: 1.0,
    hemiIntensityMult: 1.0,
    shadowOpacity: 1.0,
    godRaysVisible: true,
  },
  cloudy: {
    sunIntensityMult: 0.6,
    hemiIntensityMult: 1.1,
    shadowOpacity: 0.4,
    godRaysVisible: false,
  },
  rain: {
    sunIntensityMult: 0.3,
    hemiIntensityMult: 0.9,
    shadowOpacity: 0.2,
    godRaysVisible: false,
    // Add: wet floor reflections, puddles
  },
  mist: {
    sunIntensityMult: 0.5,
    hemiIntensityMult: 1.0,
    shadowOpacity: 0.3,
    godRaysVisible: false,
    // Add: volumetric fog density
  },
};
```

---

## Renderer Settings (App.jsx)

```javascript
<Canvas
  gl={{
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  }}
  shadows={true}
  dpr={[1, 2]}           // Mobile: 1, Desktop: up to 2
  toneMapping={THREE.ACESFilmicToneMapping}
  toneMappingExposure={1.15}
  shadowMapType={THREE.PCFSoftShadowMap}
/>
```

---

## Post-Processing Lighting Interaction

| Effect | Lighting Impact |
|--------|-----------------|
| **Bloom** (0.35, threshold 0.85) | Enhances sun highlights, god rays, rim light |
| **DepthOfField** (focus 1.0, bokeh 0.012) | Cinematic blur on background during dialogue |
| **Vignette** (darkness 1.15, offset 0.35) | Subtle corner darkening, focuses center |
| **SMAA** | Clean edges on cel-shaded characters |

---

## Debug Controls (Console)

```javascript
// Force time of day
dispatch({ type: 'SET_TIME_OF_DAY', payload: 'evening' });

// Force weather
dispatch({ type: 'SET_WEATHER', payload: 'rain' });

// Inspect sun
const sun = scene.getObjectByName('sun');
console.log('Sun:', sun.position.toArray(), 'Intensity:', sun.intensity, 'Color:', '#' + sun.color.getHexString());

// Inspect hemi
const hemi = scene.getObjectByName('hemi');
console.log('Hemi:', hemi.intensity, 'Sky:', '#' + hemi.color.getHexString(), 'Ground:', '#' + hemi.groundColor.getHexString());

// Toggle god rays
const godRays = scene.getObjectByName('god-rays');
godRays.visible = !godRays.visible;
```