import * as THREE from 'three';
import { createSeededRng } from '../theme/watercolorTokens';
import { TimeMood } from '../types/easing';

export function ensureBounds<T extends THREE.BufferGeometry>(geo: T): T {
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

export function createToonGradientMap(): THREE.DataTexture {
  // Crisp 3-band graphic-novel / Telltale stepped cel-shading ramp
  const colors = new Uint8Array([
    62, 62, 62, 255,
    156, 156, 156, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural fine comic paper tooth & micro cross-hatch bumpMap (linear space)
 * so cel-shaded surfaces never look flat or plastic.
 */
export function createComicBumpMap(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 128;
  const rng = createSeededRng(90911);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle fine noise grain for tactile graphic-novel print tooth
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 112 + Math.floor(rng() * 34);
    img.data[i] = n;
    img.data[i + 1] = n;
    img.data[i + 2] = n;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Delicate diagonal pen-hatch ridges
  ctx.strokeStyle = 'rgba(55, 55, 55, 0.24)';
  ctx.lineWidth = 1;
  for (let i = -size; i < size * 2; i += 12) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - size, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createFloorTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
} {
  const size = 512;
  const rng = createSeededRng(202701);
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Warm watercolor cold-press paper / terrazzo base
  ctx.fillStyle = '#e6dac6';
  ctx.fillRect(0, 0, size, size);

  // Soft watercolor pigment washes (seeded for consistent jitter)
  const washColors = [
    'rgba(224, 198, 168, 0.24)',
    'rgba(182, 206, 218, 0.16)',
    'rgba(244, 232, 210, 0.28)',
    'rgba(196, 178, 152, 0.18)',
  ];
  for (let i = 0; i < 36; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 42 + rng() * 96;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    grad.addColorStop(0, washColors[i % washColors.length]);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold hand-inked comic tile grid lines
  ctx.strokeStyle = 'rgba(22, 18, 28, 0.42)';
  ctx.lineWidth = 2.4;
  const step = 128;
  for (let i = 0; i <= size; i += step) {
    const jitter = (rng() - 0.5) * 1.6;
    ctx.beginPath();
    ctx.moveTo(i + jitter, 0);
    ctx.lineTo(i - jitter, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i - jitter);
    ctx.lineTo(size, i + jitter);
    ctx.stroke();
  }

  // Subtle corner cross-hatching ink strokes inside floor tiles
  ctx.strokeStyle = 'rgba(22, 18, 28, 0.14)';
  ctx.lineWidth = 1;
  for (let tx = 0; tx < size; tx += step) {
    for (let ty = 0; ty < size; ty += step) {
      for (let d = 6; d <= 34; d += 7) {
        ctx.beginPath();
        ctx.moveTo(tx + d, ty + 2);
        ctx.lineTo(tx + 2, ty + d);
        ctx.stroke();
      }
    }
  }

  // Fine terrazzo & cold-press paper flecks
  for (let i = 0; i < 650; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const r = 1.0 + rng() * 4.2;
    const palette = ['rgba(255,251,244,0.34)', 'rgba(138,122,102,0.16)', 'rgba(96,122,138,0.12)'];
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(4, maxAnisotropy);

  return { map };
}

export function createSkyBackdropTexture(mood: TimeMood): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (mood === 'pagi') {
    grad.addColorStop(0, '#68a4d9');
    grad.addColorStop(0.45, '#b8dcf0');
    grad.addColorStop(0.78, '#f6e7cb');
    grad.addColorStop(1, '#e8d8be');
  } else if (mood === 'sore') {
    grad.addColorStop(0, '#3e518c');
    grad.addColorStop(0.42, '#c87368');
    grad.addColorStop(0.76, '#f4b572');
    grad.addColorStop(1, '#fce0a2');
  } else if (mood === 'hujan') {
    grad.addColorStop(0, '#3a4b63');
    grad.addColorStop(0.5, '#5a6f86');
    grad.addColorStop(0.85, '#8fa3b3');
    grad.addColorStop(1, '#6f8191');
  } else {
    grad.addColorStop(0, '#0f1629');
    grad.addColorStop(0.48, '#1e2c4d');
    grad.addColorStop(0.82, '#34476e');
    grad.addColorStop(1, '#263452');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft sun / moon glow
  const orbX = mood === 'sore' ? w * 0.72 : mood === 'malam' ? w * 0.25 : w * 0.65;
  const orbY = mood === 'sore' ? h * 0.56 : h * 0.26;
  const orbRad = mood === 'malam' ? 95 : 150;
  const orbGrad = ctx.createRadialGradient(orbX, orbY, 12, orbX, orbY, orbRad);
  if (mood === 'malam') {
    orbGrad.addColorStop(0, 'rgba(248,244,225,0.92)');
    orbGrad.addColorStop(0.28, 'rgba(210,224,255,0.35)');
    orbGrad.addColorStop(1, 'rgba(210,224,255,0)');
  } else if (mood === 'hujan') {
    orbGrad.addColorStop(0, 'rgba(220,232,242,0.35)');
    orbGrad.addColorStop(1, 'rgba(220,232,242,0)');
  } else {
    orbGrad.addColorStop(0, 'rgba(255,248,220,0.92)');
    orbGrad.addColorStop(0.35, 'rgba(255,214,153,0.42)');
    orbGrad.addColorStop(1, 'rgba(255,214,153,0)');
  }
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbRad, 0, Math.PI * 2);
  ctx.fill();

  // Watercolor anime clouds
  const cloudColor =
    mood === 'malam'
      ? 'rgba(70, 92, 132, 0.28)'
      : mood === 'sore'
        ? 'rgba(255, 224, 186, 0.55)'
        : mood === 'hujan'
          ? 'rgba(130, 146, 165, 0.48)'
          : 'rgba(255, 255, 255, 0.65)';
  ctx.fillStyle = cloudColor;
  for (let i = 0; i < 16; i++) {
    const cx = ((i * 89) % (w + 160)) - 80;
    const cy = 65 + (i % 4) * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 78 + (i % 3) * 28, 22 + (i % 2) * 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far city skyline silhouette (soft anime watercolor depth)
  const farColor =
    mood === 'malam'
      ? '#1a2642'
      : mood === 'sore'
        ? '#5b5276'
        : mood === 'hujan'
          ? '#4b5c6e'
          : '#8fb1cb';
  ctx.fillStyle = farColor;
  for (let x = 0; x < w; x += 48) {
    const bh = 85 + Math.abs(Math.sin(x * 0.031)) * 130;
    ctx.fillRect(x, h - bh, 42, bh);
  }

  // Near city skyline silhouette with warm apartment lights at dusk/night
  const nearColor =
    mood === 'malam'
      ? '#11182c'
      : mood === 'sore'
        ? '#3f3854'
        : mood === 'hujan'
          ? '#364454'
          : '#6a8fab';
  ctx.fillStyle = nearColor;
  for (let x = 12; x < w; x += 64) {
    const bh = 55 + Math.abs(Math.cos(x * 0.044)) * 105;
    const bw = 46 + (x % 16);
    ctx.fillRect(x, h - bh, bw, bh);

    if (mood === 'malam' || mood === 'sore' || mood === 'hujan') {
      ctx.fillStyle = mood === 'malam' ? 'rgba(255,222,150,0.68)' : 'rgba(255,226,170,0.42)';
      for (let wy = h - bh + 12; wy < h - 18; wy += 16) {
        for (let wx = x + 7; wx < x + bw - 10; wx += 12) {
          if (Math.sin(wx * 3.1 + wy * 1.7) > 0.15) {
            ctx.fillRect(wx, wy, 5, 7);
          }
        }
      }
      ctx.fillStyle = nearColor;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fcf9f2';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 18, canvas.height);

  ctx.strokeStyle = 'rgba(29, 34, 48, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  ctx.fillStyle = '#1d2230';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText(title, 44, 88);

  ctx.fillStyle = '#535d70';
  ctx.font = '500 24px sans-serif';
  ctx.fillText(subtitle, 44, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWhiteboardTexture(title: string, lines: string[], accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle dot grid
  ctx.fillStyle = 'rgba(29, 34, 48, 0.08)';
  for (let x = 24; x < canvas.width; x += 28) {
    for (let y = 24; y < canvas.height; y += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = accent;
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText(title, 30, 50);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, 64);
  ctx.lineTo(220, 64);
  ctx.stroke();

  ctx.fillStyle = '#2e3548';
  ctx.font = '500 20px sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(`• ${line}`, 32, 108 + i * 42);
  });

  // Sticky notes
  const notes = ['#fde68a', '#bae6fd', '#fbcfe8'];
  notes.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(360 + (i % 2) * 58, 92 + i * 62, 74, 54);
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(360 + (i % 2) * 58, 92 + i * 62, 74, 54);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMonitorTexture(kind: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = kind === 'dev' ? '#121926' : '#f8f5ee';
  ctx.fillRect(0, 0, 256, 160);

  // Header bar
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 22);

  if (kind === 'dev') {
    const codeCols = ['#7dd3fc', '#c4b5fd', '#fcd34d', '#86efac', '#e2e8f0'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = codeCols[i % codeCols.length];
      const w = 55 + ((i * 37) % 130);
      ctx.fillRect(16 + (i % 3) * 14, 34 + i * 14, w, 6);
    }
  } else if (kind === 'storyboard' || kind === 'animator') {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = r === 0 ? '#e6dfd1' : '#d8e2e6';
        ctx.fillRect(16 + c * 76, 36 + r * 58, 66, 46);
        ctx.strokeStyle = 'rgba(29,34,48,0.22)';
        ctx.strokeRect(16 + c * 76, 36 + r * 58, 66, 46);
      }
    }
  } else {
    ctx.fillStyle = 'rgba(29,34,48,0.22)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(20, 38 + i * 18, 120 + ((i * 43) % 95), 7);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 22, 34, 0.36)');
  grad.addColorStop(0.55, 'rgba(18, 22, 34, 0.14)');
  grad.addColorStop(1, 'rgba(18, 22, 34, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createWallPosterTexture(label: string, colorA: string, colorB: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 256, 360);
  g.addColorStop(0, colorA);
  g.addColorStop(1, colorB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 360);

  // Abstract anime circle motif
  ctx.fillStyle = 'rgba(255,250,240,0.68)';
  ctx.beginPath();
  ctx.arc(128, 145, 68, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(29,34,48,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.quadraticCurveTo(128, 195, 256, 265);
  ctx.lineTo(256, 360);
  ctx.lineTo(0, 360);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fcf9f2';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(label, 24, 326);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
