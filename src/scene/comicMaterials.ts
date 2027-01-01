import * as THREE from 'three';

export const COMIC_INK_COLOR = '#120e16';

export function createComicOutlineMaterial(thickness = 0.011, color = COMIC_INK_COLOR): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uThickness: { value: thickness },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      uniform float uThickness;
      void main() {
        vec3 n = normalize(normal);
        vec3 expanded = position + n * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(expanded, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: true,
  });
}

const edgeMatCache = new Map<string, THREE.LineBasicMaterial>();

function getInkLineMaterial(color = COMIC_INK_COLOR): THREE.LineBasicMaterial {
  let mat = edgeMatCache.get(color);
  if (!mat) {
    mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 });
    edgeMatCache.set(color, mat);
  }
  return mat;
}

/**
 * Adds a bold inverted-hull comic silhouette outline to smooth/organic meshes
 * using vertex-normal extrusion so thickness stays uniform across curved parts.
 */
export function addHullOutline(
  mesh: THREE.Mesh,
  thickness = 0.01,
  mat?: THREE.Material,
): THREE.Mesh {
  const outlineMat = mat ?? createComicOutlineMaterial(thickness);
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.position.copy(mesh.position);
  outline.rotation.copy(mesh.rotation);
  outline.scale.copy(mesh.scale);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.userData = { isOutline: true };
  if (mesh.parent) {
    mesh.parent.add(outline);
  }
  return outline;
}

/**
 * Adds bold graphic-novel pen crease lines (EdgesGeometry) + optional silhouette hull
 * to box/architectural furniture meshes (desks, legs, monitors, frames, slats, chairs).
 */
export function addComicEdges(
  mesh: THREE.Mesh,
  thresholdAngle = 22,
  includeHull = false,
  hullThickness = 0.01,
  hullMat?: THREE.Material,
): THREE.LineSegments {
  const edgeGeo = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const lines = new THREE.LineSegments(edgeGeo, getInkLineMaterial());
  lines.position.set(0, 0, 0);
  lines.rotation.set(0, 0, 0);
  lines.scale.set(1, 1, 1);
  lines.userData = { isOutline: true };
  mesh.add(lines);

  if (includeHull && mesh.parent) {
    addHullOutline(mesh, hullThickness, hullMat);
  }
  return lines;
}

export interface ComicToonOptions {
  color: string | number;
  gradientMap: THREE.DataTexture;
  bumpMap?: THREE.Texture | null;
  bumpScale?: number;
  map?: THREE.Texture | null;
  emissive?: string | number;
  emissiveIntensity?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  hatchStrength?: number;
  rimStrength?: number;
  polygonOffset?: boolean;
  polygonOffsetFactor?: number;
  polygonOffsetUnits?: number;
}

/**
 * Telltale-style graphic-novel MeshToonMaterial with:
 * - Stepped 3-band cel shading gradient
 * - Subtle procedural noise bumpMap for non-plastic tactile surface
 * - Screen-space diagonal cross-hatching ink lines in shadows
 * - Hard-edged Fresnel rim highlight framing the bold black outline
 */
export function createComicToonMaterial(opts: ComicToonOptions): THREE.MeshToonMaterial {
  const hatchStrength = opts.hatchStrength ?? 0.34;
  const rimStrength = opts.rimStrength ?? 0.14;

  const mat = new THREE.MeshToonMaterial({
    color: opts.color,
    gradientMap: opts.gradientMap,
    bumpMap: opts.bumpMap ?? undefined,
    bumpScale: opts.bumpScale ?? 0.012,
    map: opts.map ?? undefined,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    polygonOffset: opts.polygonOffset ?? false,
    polygonOffsetFactor: opts.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: opts.polygonOffsetUnits ?? 0,
  });

  const hatchTier = hatchStrength >= 0.32 ? 0.36 : 0.24;
  const rimTier = rimStrength >= 0.15 ? 0.18 : 0.08;

  mat.customProgramCacheKey = () =>
    `eq-comic-toon-${hatchTier >= 0.3 ? 'h' : 'l'}-${rimTier >= 0.15 ? 'r' : 's'}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHatchStrength = { value: hatchTier };
    shader.uniforms.uRimStrength = { value: rimTier };

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uHatchStrength;
        uniform float uRimStrength;
        `,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        // Telltale-style screen-space comic cross-hatching in mid & deep shadows
        float eqLuma = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        float eqDiagA = smoothstep(0.35, 0.62, sin((gl_FragCoord.x + gl_FragCoord.y) * 1.18));
        float eqDiagB = smoothstep(0.35, 0.62, sin((gl_FragCoord.x - gl_FragCoord.y) * 1.18));
        float eqHatch1 = step(eqLuma, 0.48) * eqDiagA * 0.55;
        float eqHatch2 = step(eqLuma, 0.25) * eqDiagB * 0.72;
        float eqHatchMask = clamp((eqHatch1 + eqHatch2) * uHatchStrength, 0.0, 0.58);
        outgoingLight *= mix(1.0, 0.52, eqHatchMask);

        // Hard-stepped graphic-novel rim light along silhouette edges
        float eqFresnel = 1.0 - max(0.0, dot(normalize(normal), normalize(vViewPosition)));
        float eqRim = step(0.72, eqFresnel) * uRimStrength;
        outgoingLight += vec3(eqRim) * (0.48 + 0.52 * diffuseColor.rgb);

        #include <opaque_fragment>
        `,
      );
  };

  return mat;
}

/**
 * Custom graphic-novel post-processing ShaderPass (GPU path via EffectComposer):
 * - Subtle Sobel luminance ink edge accentuation
 * - Fine comic print paper grain
 * - Soft dark graphic-novel corner vignette
 * - Mild comic contrast/saturation boost without crushing hair/shadows
 */
export const ComicPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uEdgeStrength: { value: 0.46 },
    uGrainStrength: { value: 0.028 },
    uVignetteStrength: { value: 0.34 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uEdgeStrength;
    uniform float uGrainStrength;
    uniform float uVignetteStrength;
    uniform float uTime;
    varying vec2 vUv;

    float eqLuma(vec3 c) {
      return dot(sqrt(max(c, vec3(0.0))), vec3(0.299, 0.587, 0.114));
    }

    float eqHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Sobel-like luminance edge detection in perceptual space for crisp comic ink lines
      float lC = eqLuma(col);
      float lL = eqLuma(texture2D(tDiffuse, vUv + vec2(-texel.x, 0.0)).rgb);
      float lR = eqLuma(texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb);
      float lU = eqLuma(texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb);
      float lD = eqLuma(texture2D(tDiffuse, vUv + vec2(0.0, -texel.y)).rgb);
      float edge = abs(lL - lR) + abs(lU - lD) + abs(lC - 0.25 * (lL + lR + lU + lD)) * 1.4;
      float inkEdge = smoothstep(0.14, 0.34, edge) * uEdgeStrength;
      col = mix(col, vec3(0.008, 0.006, 0.012), inkEdge);

      // Gentle graphic-novel contrast + vibrancy (keeps hair & shadows legible)
      float satLuma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(satLuma), col, 1.12);

      // Fine comic paper grain
      float grain = (eqHash(vUv * uResolution * 0.5 + floor(uTime * 10.0) * 17.3) - 0.5) * uGrainStrength;
      col += grain * max(0.25, sqrt(max(satLuma, 0.0)));

      // Graphic-novel corner vignette
      vec2 centered = vUv - 0.5;
      float vig = smoothstep(0.38, 0.88, length(centered * vec2(1.12, 1.05)));
      col *= 1.0 - vig * uVignetteStrength;

      gl_FragColor = vec4(max(col, vec3(0.0)), base.a);
    }
  `,
};
