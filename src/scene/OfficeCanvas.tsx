import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { STAFF_MAP, STAFF_MEMBERS } from '../data/staff';
import {
  FILM_GRAIN_DATA_URL,
  PAPER_GRAIN_DATA_URL,
  RESPONSIVE_RULES,
  WATERCOLOR_TOKENS,
} from '../theme/watercolorTokens';
import { GamePhase, StaffKey, TimeMood } from '../types/easing';
import { AnimatedStaffRig, buildStaffCharacter } from './characterBuilder';
import { ComicPostShader, createComicToonMaterial } from './comicMaterials';
import { buildOfficeShell, buildWorkstation } from './furnitureBuilder';
import {
  createComicBumpMap,
  createFloorTextures,
  createSkyBackdropTexture,
  createToonGradientMap,
  ensureBounds,
} from './textures';

interface OfficeCanvasProps {
  phase: GamePhase;
  activeSpeaker: StaffKey;
  workingStaff: StaffKey | null;
  mood: TimeMood;
  speakingAmplitudeRef: React.MutableRefObject<number>;
  onSelectStaff: (staffKey: StaffKey) => void;
  onReady?: () => void;
  shakeToken: number;
  bottomInsetPx?: number;
  rightInsetPx?: number;
}

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3(0, 1.08, -1.5);
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

function isSoftwareWebGlContext(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export const OfficeCanvas: React.FC<OfficeCanvasProps> = ({
  phase,
  activeSpeaker,
  workingStaff,
  mood,
  speakingAmplitudeRef,
  onSelectStaff,
  onReady,
  shakeToken,
  bottomInsetPx = 0,
  rightInsetPx = 0,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  // Mirror latest React props into refs so the WebGL loop never restarts
  const stateRef = useRef({
    phase,
    activeSpeaker,
    workingStaff,
    mood,
    onSelectStaff,
    onReady,
    shakeTime: 0,
    bottomInsetPx,
    rightInsetPx,
  });

  useEffect(() => {
    stateRef.current.phase = phase;
    stateRef.current.activeSpeaker = activeSpeaker;
    stateRef.current.workingStaff = workingStaff;
    stateRef.current.mood = mood;
    stateRef.current.onSelectStaff = onSelectStaff;
    stateRef.current.onReady = onReady;
    stateRef.current.bottomInsetPx = bottomInsetPx;
    stateRef.current.rightInsetPx = rightInsetPx;
  }, [phase, activeSpeaker, workingStaff, mood, onSelectStaff, onReady, bottomInsetPx, rightInsetPx]);

  useEffect(() => {
    if (shakeToken > 0) {
      stateRef.current.shakeTime = 0.28;
    }
  }, [shakeToken]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dbe7f2');
    scene.fog = new THREE.FogExp2('#e4dfd4', 0.028);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(0, 4.4, 9.8);
    camera.lookAt(_currentLookAt);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    const isSoftwareGl = isSoftwareWebGlContext(renderer.getContext());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    // Graphic-novel stepped lighting rig: dramatic key vs crisp shadow pools
    const hemiLight = new THREE.HemisphereLight('#bfd6f2', '#4c4654', 0.56);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff0cf', 2.25);
    sunLight.position.set(5.2, 8.6, -3.2);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 28;
    sunLight.shadow.camera.left = -10.5;
    sunLight.shadow.camera.right = 10.5;
    sunLight.shadow.camera.top = 10.5;
    sunLight.shadow.camera.bottom = -10.5;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    sunLight.shadow.bias = -0.0003;
    sunLight.shadow.normalBias = 0.025;
    sunLight.shadow.radius = 1.25;
    scene.add(sunLight);

    const rimLight = new THREE.PointLight('#0f766e', 2.2, 7.5, 1.6);
    rimLight.position.set(0, 2.5, -1.2);
    scene.add(rimLight);

    const frontFill = new THREE.DirectionalLight('#c9dbf5', 0.34);
    frontFill.position.set(-4.5, 3.8, 8.5);
    scene.add(frontFill);

    // Stepped 3-band toon ramp & comic paper/cross-hatch bump texture
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const gradientMap = createToonGradientMap();
    const comicBumpMap = createComicBumpMap(maxAniso);

    // Comic-book inked floor with stepped cross-hatched shadow bands
    const { map: floorMap } = createFloorTextures(maxAniso);
    const floorMat = createComicToonMaterial({
      color: '#eee4d2',
      gradientMap,
      map: floorMap,
      bumpMap: comicBumpMap,
      bumpScale: 0.022,
      hatchStrength: 0.32,
      rimStrength: 0.02,
    });
    const floor = new THREE.Mesh(ensureBounds(new THREE.PlaneGeometry(24, 18)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 1.0);
    floor.receiveShadow = true;
    scene.add(floor);

    // Office shell, sky backdrop, god rays, puddle ripples
    const { group: shellGroup, skyMesh, godRays, puddleRings, shadowTex } =
      buildOfficeShell(STAFF_MEMBERS, gradientMap, comicBumpMap);
    scene.add(shellGroup);

    // Lazy sky backdrop cache: only generate initial mood on boot for fast startup
    const skyTextures: Partial<Record<TimeMood, THREE.CanvasTexture>> = {};
    const getSkyTexture = (m: TimeMood): THREE.CanvasTexture => {
      let tex = skyTextures[m];
      if (!tex) {
        tex = createSkyBackdropTexture(m);
        skyTextures[m] = tex;
      }
      return tex;
    };
    const skyMat = skyMesh.material as THREE.MeshBasicMaterial;
    skyMat.map = getSkyTexture(stateRef.current.mood);
    skyMat.color.set('#ffffff');
    skyMat.needsUpdate = true;

    // Stations & Characters (all with bold comic ink outlines & cross-hatch toon shaders)
    const staffRigs: AnimatedStaffRig[] = [];
    const hitTargets: THREE.Object3D[] = [];

    STAFF_MEMBERS.forEach((s, idx) => {
      const station = buildWorkstation(s, shadowTex, gradientMap, comicBumpMap);
      scene.add(station);

      const rig = buildStaffCharacter(s, gradientMap, comicBumpMap, idx);
      rig.root.position.set(s.deskPos[0], s.deskPos[1], s.deskPos[2]);
      rig.root.rotation.y = s.chairRotY;
      scene.add(rig.root);
      staffRigs.push(rig);

      rig.root.traverse((obj) => {
        if (obj.userData && obj.userData.staffKey && !obj.visible) {
          hitTargets.push(obj);
        }
      });
    });

    // Dust motes (sunlight shafts) via PointsMaterial (safe, no custom shader uniforms)
    const dustCount = 120;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 16;
      dustPositions[i * 3 + 1] = 0.5 + Math.random() * 4.5;
      dustPositions[i * 3 + 2] = -4.5 + Math.random() * 8.5;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    ensureBounds(dustGeo);
    const dustMat = new THREE.PointsMaterial({
      color: '#fff6d6',
      size: 0.065,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // Rain streak particles (visible primarily outside window during 'hujan' mood)
    const rainCount = 180;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 20;
      rainPositions[i * 3 + 1] = Math.random() * 8;
      rainPositions[i * 3 + 2] = -6.0 - Math.random() * 1.4;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    ensureBounds(rainGeo);
    const rainMat = new THREE.PointsMaterial({
      color: '#dce9f5',
      size: 0.07,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    scene.add(rainPoints);

    // Pointer parallax & click-to-focus raycasting
    let mouseNx = 0;
    let mouseNy = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNy = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const key = hits[0].object.userData?.staffKey as StaffKey | undefined;
        if (key) stateRef.current.onSelectStaff(key);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Context loss safety
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Frustum culling safety sweep: ensure every procedural mesh has valid boundingSphere
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !mesh.geometry.boundingSphere) {
          mesh.geometry.computeBoundingSphere();
        }
      }
    });

    let viewW = width;
    let viewH = height;
    let currentOffsetX = 0;
    let currentOffsetY = 0;
    let currentBaseFov = 42;

    const getTargetBaseFov = (p: GamePhase): number => {
      if (p === 'dialogue' || p === 'choice') return 38;
      if (p === 'working') return 42;
      if (p === 'room-tour') return 48;
      return 46;
    };

    const computeEffectiveFov = (baseFov: number, w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      return aspect < 0.9 ? Math.min(72, baseFov + (0.9 - aspect) * 76) : baseFov;
    };

    // Responsive 9:16 portrait FOV boost + dynamic frustum offset
    const updateCameraProjection = (w: number, h: number) => {
      viewW = Math.max(1, w);
      viewH = Math.max(1, h);
      camera.aspect = viewW / viewH;
      camera.fov = computeEffectiveFov(currentBaseFov, viewW, viewH);
      camera.setViewOffset(viewW, viewH, currentOffsetX, currentOffsetY, viewW, viewH);
      camera.updateProjectionMatrix();
    };
    updateCameraProjection(width, height);

    // GPU comic post-processing composer (edge snap + grain + vignette)
    let composer: EffectComposer | null = null;
    let comicPass: ShaderPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      comicPass = new ShaderPass(ComicPostShader);
      const pr = renderer.getPixelRatio();
      comicPass.uniforms.uResolution.value.set(width * pr, height * pr);
      composer.addPass(comicPass);
      composer.addPass(new OutputPass());
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      updateCameraProjection(w, h);
      renderer.setSize(w, h);
      if (composer && comicPass) {
        const pr = renderer.getPixelRatio();
        composer.setSize(w, h);
        comicPass.uniforms.uResolution.value.set(w * pr, h * pr);
      }
    };
    window.addEventListener('resize', handleResize);

    let lastMood: TimeMood | null = null;
    const applyMood = (m: TimeMood) => {
      if (lastMood === m) return;
      lastMood = m;
      const tok = WATERCOLOR_TOKENS[m];
      skyMat.map = getSkyTexture(m);
      skyMat.needsUpdate = true;

      // Keep crisp comic lighting contrast (strong key vs controlled ambient fill)
      hemiLight.color.set(tok.hemiSky);
      hemiLight.groundColor.set(tok.hemiGround);
      hemiLight.intensity = tok.hemiIntensity * 0.68;
      sunLight.color.set(tok.sunColor);
      sunLight.intensity = tok.sunIntensity * 1.32;
      sunLight.position.set(tok.sunPosition[0], tok.sunPosition[1], tok.sunPosition[2]);
      (scene.fog as THREE.FogExp2).color.set(tok.fogColor);
      (scene.fog as THREE.FogExp2).density = tok.fogDensity * 0.78;
      renderer.toneMappingExposure = tok.exposure;
      dustMat.opacity = tok.dustOpacity;
      rainMat.opacity = tok.rainOpacity;
      // Hide volumetric god rays during rain/night for cleaner lighting realism
      const hideRays = m === 'hujan' || m === 'malam';
      godRays.forEach((r) => {
        r.visible = !hideRays;
        const mat = r.material as THREE.MeshBasicMaterial;
        mat.color.set(tok.godRayColor);
        mat.opacity = hideRays ? 0 : tok.godRayOpacity * 0.85;
      });
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function animate() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.06);
      const elapsed = clock.elapsedTime;
      const { phase: curPhase, activeSpeaker: curSpeaker, workingStaff: curWorker, mood: curMood } =
        stateRef.current;

      applyMood(curMood);

      // Compute camera framing goal by phase with elevated waist-up angle
      // so the warm office interior fills the background instead of sky/ceiling
      const focusKey: StaffKey = curPhase === 'working' && curWorker ? curWorker : curSpeaker;
      const focusStaff = STAFF_MAP[focusKey] || STAFF_MAP.supervisor;
      const isPortrait = camera.aspect < 0.85;
      const distMul = isPortrait ? Math.min(1.26, RESPONSIVE_RULES.portraitDistScale) : 1.18;

      // Rotate local camera offset with chairRotY so every staff member faces the camera cleanly
      const cosR = Math.cos(focusStaff.chairRotY);
      const sinR = Math.sin(focusStaff.chairRotY);

      if (curPhase === 'room-tour') {
        const angle = elapsed * 0.24;
        _targetCamPos.set(
          Math.sin(angle) * 6.8 * (isPortrait ? 0.9 : 1),
          3.9 + Math.sin(angle * 0.7) * 0.3,
          (6.4 + Math.cos(angle) * 2.0) * (isPortrait ? 1.12 : 1),
        );
        _targetLookAt.set(0, 1.05, -0.8);
      } else if (curPhase === 'dialogue' || curPhase === 'choice') {
        // Gentle 3/4 side-front angle avoids monitors and frames face + attire clearly
        const localX = (focusStaff.chairRotY >= 0 ? -0.45 : 0.45) + mouseNx * 0.16;
        const localZ = 2.45 * distMul;
        const worldOffX = localX * cosR + localZ * sinR;
        const worldOffZ = -localX * sinR + localZ * cosR;
        _targetCamPos.set(
          focusStaff.deskPos[0] + worldOffX,
          1.78 + (isPortrait ? 0.12 : 0) + mouseNy * 0.08,
          focusStaff.deskPos[2] + worldOffZ,
        );
        _targetLookAt.set(focusStaff.deskPos[0], 1.04, focusStaff.deskPos[2] + 0.08);
      } else if (curPhase === 'working') {
        const localX = focusStaff.camWorkOffset[0] * (isPortrait ? 1.08 : 1);
        const localZ = focusStaff.camWorkOffset[2] * (isPortrait ? 1.16 : 1.05);
        const worldOffX = localX * cosR + localZ * sinR;
        const worldOffZ = -localX * sinR + localZ * cosR;
        _targetCamPos.set(
          focusStaff.deskPos[0] + worldOffX,
          2.05,
          focusStaff.deskPos[2] + worldOffZ,
        );
        _targetLookAt.set(focusStaff.deskPos[0], 0.98, focusStaff.deskPos[2] + 0.12);
      } else if (curPhase === 'review' || curPhase === 'form' || curPhase === 'archive') {
        _targetCamPos.set(2.4 + mouseNx * 0.3, 4.15 + mouseNy * 0.15, 8.8 * (isPortrait ? 1.12 : 1));
        _targetLookAt.set(0, 1.0, -0.6);
      } else {
        // idle / loading gentle establishing shot showing the full team & desks
        _targetCamPos.set(
          Math.sin(elapsed * 0.18) * 1.1 + mouseNx * 0.4,
          3.95 + mouseNy * 0.18,
          8.4 * (isPortrait ? 1.12 : 1),
        );
        _targetLookAt.set(0, 1.02, -0.9);
      }

      // Dynamically shift frustum center & smoothly interpolate per-phase cinematic FOV
      const targetOffY = Math.min(viewH * 0.24, Math.max(0, stateRef.current.bottomInsetPx * 0.48));
      const targetOffX = Math.min(viewW * 0.28, Math.max(0, stateRef.current.rightInsetPx * 0.5));
      const prevOffX = currentOffsetX;
      const prevOffY = currentOffsetY;
      const prevBaseFov = currentBaseFov;
      currentOffsetX = THREE.MathUtils.damp(currentOffsetX, targetOffX, 5.2, delta);
      currentOffsetY = THREE.MathUtils.damp(currentOffsetY, targetOffY, 5.2, delta);
      currentBaseFov = THREE.MathUtils.damp(currentBaseFov, getTargetBaseFov(curPhase), 3.6, delta);
      if (
        Math.abs(currentOffsetX - prevOffX) > 0.25 ||
        Math.abs(currentOffsetY - prevOffY) > 0.25 ||
        Math.abs(currentBaseFov - prevBaseFov) > 0.08
      ) {
        camera.fov = computeEffectiveFov(currentBaseFov, viewW, viewH);
        camera.setViewOffset(viewW, viewH, currentOffsetX, currentOffsetY, viewW, viewH);
        camera.updateProjectionMatrix();
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 3.2, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 3.2, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 3.2, delta);

      _currentLookAt.x = THREE.MathUtils.damp(_currentLookAt.x, _targetLookAt.x, 3.8, delta);
      _currentLookAt.y = THREE.MathUtils.damp(_currentLookAt.y, _targetLookAt.y, 3.8, delta);
      _currentLookAt.z = THREE.MathUtils.damp(_currentLookAt.z, _targetLookAt.z, 3.8, delta);

      // Subtle camera shake (skipped when OS prefers-reduced-motion)
      let sx = 0;
      let sy = 0;
      if (!prefersReducedMotion && stateRef.current.shakeTime > 0) {
        stateRef.current.shakeTime = Math.max(0, stateRef.current.shakeTime - delta);
        const amp = stateRef.current.shakeTime * 0.18;
        sx = (Math.random() - 0.5) * amp;
        sy = (Math.random() - 0.5) * amp;
      } else if (prefersReducedMotion) {
        stateRef.current.shakeTime = 0;
      }
      camera.lookAt(_currentLookAt.x + sx, _currentLookAt.y + sy, _currentLookAt.z);

      // Accent rim light follows active speaker and smoothly boosts while speaking/working
      const isFocusedActive =
        curPhase === 'dialogue' || curPhase === 'choice' || curPhase === 'working';
      rimLight.color.set(focusStaff.accentColor);
      rimLight.intensity = THREE.MathUtils.damp(
        rimLight.intensity,
        isFocusedActive ? 2.4 : 0.7,
        5.0,
        delta,
      );
      rimLight.position.x = THREE.MathUtils.damp(rimLight.position.x, focusStaff.deskPos[0], 4.2, delta);
      rimLight.position.z = THREE.MathUtils.damp(rimLight.position.z, focusStaff.deskPos[2] - 0.7, 4.2, delta);

      // Animate staff characters (breathing, blinking, lip-sync, typing)
      const speechAmp = speakingAmplitudeRef.current;
      for (const rig of staffRigs) {
        const isSpeaking =
          rig.key === curSpeaker && (curPhase === 'dialogue' || curPhase === 'choice');
        const isWorking = rig.key === curWorker && curPhase === 'working';

        // Breathing
        rig.bodyGroup.position.y = 0.52 + Math.sin(elapsed * 2.1 + rig.blinkOffset) * 0.012;

        // Auto-blink
        rig.blinkTimer -= delta;
        let eyeScaleY = 1;
        if (rig.blinkTimer <= 0) {
          const bt = Math.abs(rig.blinkTimer);
          if (bt < 0.14) {
            eyeScaleY = 0.12;
          } else {
            rig.blinkTimer = 2.6 + Math.random() * 2.8;
          }
        }
        rig.leftEye.scale.y = eyeScaleY;
        rig.rightEye.scale.y = eyeScaleY;

        // Lip-sync mouth
        if (isSpeaking && speechAmp > 0.05) {
          const open = 0.3 + Math.min(1, speechAmp) * 0.9;
          rig.mouth.scale.set(1.12, open, 1);
          rig.headGroup.rotation.x = Math.sin(elapsed * 8.5) * 0.04;
        } else if (isSpeaking) {
          rig.mouth.scale.set(1.15, 0.42 + Math.abs(Math.sin(elapsed * 6.5)) * 0.25, 1);
          rig.headGroup.rotation.x = Math.sin(elapsed * 2.4) * 0.035;
        } else {
          rig.mouth.scale.set(1.15, 0.24, 1);
          rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, 0, 5, delta);
        }

        // Gentle typing arm motion when working
        if (isWorking) {
          rig.leftArm.rotation.x = -0.18 + Math.sin(elapsed * 14) * 0.09;
          rig.rightArm.rotation.x = -0.18 + Math.cos(elapsed * 13) * 0.09;
          rig.headGroup.rotation.y = Math.sin(elapsed * 2.2) * 0.12;
        } else {
          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 4, delta);
          rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 4, delta);
          rig.headGroup.rotation.y = THREE.MathUtils.damp(
            rig.headGroup.rotation.y,
            Math.sin(elapsed * 0.7 + rig.blinkOffset) * 0.09,
            3,
            delta,
          );
        }

        // Active ring opacity
        const ringMat = rig.indicatorRing.material as THREE.MeshBasicMaterial;
        const targetOp = isSpeaking || isWorking ? 0.65 + Math.sin(elapsed * 3.5) * 0.18 : 0.0;
        ringMat.opacity = THREE.MathUtils.damp(ringMat.opacity, targetOp, 5, delta);
        rig.indicatorRing.rotation.z = elapsed * 0.35;
      }

      // Animate dust motes gently upward
      const dAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        let y = dAttr.getY(i) + delta * 0.11;
        if (y > 5.0) y = 0.4;
        dAttr.setY(i, y);
      }
      dAttr.needsUpdate = true;

      // Animate rain streaks during 'hujan'
      if (curMood === 'hujan') {
        const rAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let y = rAttr.getY(i) - delta * 9.5;
          if (y < 0.2) y = 8.0;
          rAttr.setY(i, y);
        }
        rAttr.needsUpdate = true;
      }

      // Animate puddle ripples
      puddleRings.forEach((ring, idx) => {
        const cycle = (elapsed * 0.55 + idx * 0.63) % 1.0;
        const sc = 0.6 + cycle * 2.4;
        ring.scale.set(sc, sc, 1);
        const m = ring.material as THREE.MeshBasicMaterial;
        m.opacity = (curMood === 'hujan' ? 0.32 : 0.12) * (1 - cycle);
      });

      if (composer && comicPass && !isSoftwareGl) {
        comicPass.uniforms.uTime.value = elapsed;
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        frameId = requestAnimationFrame(animate);
      }
    }

    animate();
    stateRef.current.onReady?.();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      Object.values(skyTextures).forEach((t) => t?.dispose());
      floorMap.dispose();
      comicBumpMap.dispose();
      shadowTex.dispose();
      gradientMap.dispose();
      composer?.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [speakingAmplitudeRef]);

  const activeTokens = WATERCOLOR_TOKENS[mood];

  return (
    <div className="relative h-full w-full overflow-hidden isolate z-0">
      <div ref={mountRef} className="absolute inset-0 z-0 h-full w-full cursor-pointer" />

      {/* Paper fiber grain layer (shared token with UI cards) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          backgroundImage: `url("${PAPER_GRAIN_DATA_URL}")`,
          backgroundSize: '220px 220px',
          opacity: activeTokens.paperGrainOpacity,
          mixBlendMode: activeTokens.isDark ? 'screen' : 'multiply',
        }}
      />

      {/* Animated anime film grain layer (0.04 opacity default via tokens) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-[1] eq-animated-grain"
        style={{
          backgroundImage: `url("${FILM_GRAIN_DATA_URL}")`,
          backgroundSize: '160px 160px',
          opacity: activeTokens.filmGrainOpacity,
          mixBlendMode: 'overlay',
        }}
      />

      {/* Soft watercolor wash vignette framing the 3D scene */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] eq-watercolor-vignette"
        style={{
          ['--eq-wash-edge' as string]: activeTokens.washEdge,
        }}
      />

      {contextLost && (
        <div className="absolute inset-0 z-[2] flex items-center justify-center bg-[#232b3d] text-[#f3efe6] p-6 text-center">
          <div className="max-w-md space-y-2">
            <h2 className="font-display text-xl">Tampilan 3D sedang memulihkan diri</h2>
            <p className="text-sm opacity-80">
              Seluruh fitur diskusi, orkestrasi staf AI, dan arsip tetap dapat digunakan sepenuhnya.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
