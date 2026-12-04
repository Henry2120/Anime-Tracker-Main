import * as THREE from 'three';
import type { BedroomAtmosphereProfile } from './bedroomAtmosphere';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D context for bedroom procedural texture.');
  }
  return [canvas, ctx];
}

export function createHardwoodFloorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#C9A47B';
  ctx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const plankW = 512 / planks;
  const tones = ['#C8A074', '#C0966B', '#CFA97E', '#B98E63', '#C59C70'];

  for (let i = 0; i < planks; i++) {
    const x = i * plankW;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, 0, plankW, 512);

    // Subtle wood grain fibers
    for (let g = 0; g < 26; g++) {
      const gx = x + ((g * 19 + i * 7) % (plankW - 4)) + 2;
      ctx.strokeStyle = g % 3 === 0 ? 'rgba(95, 62, 34, 0.14)' : 'rgba(245, 224, 198, 0.10)';
      ctx.lineWidth = g % 2 === 0 ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 3, 170, gx - 3, 340, gx + 1, 512);
      ctx.stroke();
    }

    // Horizontal board joint staggered per column
    const jointY = ((i * 173 + 96) % 420) + 46;
    ctx.fillStyle = 'rgba(72, 46, 25, 0.42)';
    ctx.fillRect(x, jointY, plankW, 2);

    // Vertical seam
    ctx.fillStyle = 'rgba(65, 42, 22, 0.36)';
    ctx.fillRect(x, 0, 1.5, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 3.2);
  tex.anisotropy = 4;
  return tex;
}

export function createFurnitureWoodTexture(baseHex = '#B3855C', darkHex = '#8D623E'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    const alpha = 0.04 + ((Math.sin(y * 0.17) + 1) * 0.04);
    ctx.fillStyle = y % 6 === 0 ? darkHex : '#D4AE86';
    ctx.globalAlpha = alpha;
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function createFabricTexture(baseHex: string, threadHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = threadHex;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 1;
  for (let i = 0; i < 256; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function drawWindowSkyCanvas(
  canvas: HTMLCanvasElement,
  atmosphere: BedroomAtmosphereProfile
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, atmosphere.skyTop);
  grad.addColorStop(0.55, atmosphere.skyMid);
  grad.addColorStop(1, atmosphere.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle stars at night
  if (atmosphere.isNight) {
    for (let i = 0; i < 64; i++) {
      const sx = ((i * 97 + 23) % (w - 16)) + 8;
      const sy = ((i * 53 + 11) % Math.floor(h * 0.68)) + 8;
      const r = i % 5 === 0 ? 1.8 : 1.0;
      ctx.fillStyle = `rgba(240, 245, 255, ${0.35 + (i % 4) * 0.16})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun or Moon glow
  if (atmosphere.celestialMode !== 'none') {
    const cx = w * 0.72;
    const cy = h * 0.28;
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 78);
    halo.addColorStop(0, atmosphere.celestialColor);
    halo.addColorStop(0.35, atmosphere.celestialGlow);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = atmosphere.celestialColor;
    ctx.beginPath();
    ctx.arc(cx, cy, atmosphere.celestialMode === 'sun' ? 20 : 16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant serene neighborhood/hill silhouette at bottom edge for realism
  ctx.fillStyle = atmosphere.isNight ? 'rgba(9, 14, 28, 0.76)' : 'rgba(116, 134, 156, 0.34)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.80);
  ctx.quadraticCurveTo(w * 0.28, h * 0.72, w * 0.56, h * 0.79);
  ctx.quadraticCurveTo(w * 0.80, h * 0.85, w, h * 0.74);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Subtle distant rooftop silhouettes
  ctx.fillStyle = atmosphere.isNight ? 'rgba(7, 11, 22, 0.88)' : 'rgba(92, 108, 128, 0.28)';
  const roofs = [
    [0.06, 0.82, 0.16, 0.18],
    [0.24, 0.85, 0.13, 0.15],
    [0.64, 0.84, 0.14, 0.16],
    [0.82, 0.80, 0.16, 0.20],
  ];
  for (const [rx, ry, rw, rh] of roofs) {
    ctx.fillRect(w * rx, h * ry, w * rw, h * rh);
  }
}

export interface MonitorScreenPayload {
  username: string;
  watchingCount: number;
  completedCount: number;
  totalCount: number;
  seasonLabel: string;
  accentHex: string;
  isNight: boolean;
  topWatchingTitles: string[];
}

export function drawMonitorScreenCanvas(
  canvas: HTMLCanvasElement,
  data: MonitorScreenPayload
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Screen backdrop
  ctx.fillStyle = '#141522';
  ctx.fillRect(0, 0, w, h);

  // Header bar
  ctx.fillStyle = '#1E2033';
  ctx.fillRect(0, 0, w, 52);

  ctx.fillStyle = data.accentHex;
  ctx.beginPath();
  ctx.arc(28, 26, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F3F4FA';
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('AniVerse', 46, 32);

  ctx.fillStyle = '#9BA1BA';
  ctx.font = '600 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${data.seasonLabel} · ${data.username}`, 148, 31);

  // Metric cards (3 across)
  const cards = [
    { label: 'WATCHING', value: String(data.watchingCount), color: '#6D9B7C' },
    { label: 'COMPLETED', value: String(data.completedCount), color: data.accentHex },
    { label: 'LIBRARY', value: String(data.totalCount), color: '#E5B869' },
  ];
  const cardW = 148;
  const gap = 14;
  const startX = 24;
  cards.forEach((c, idx) => {
    const cx = startX + idx * (cardW + gap);
    ctx.fillStyle = '#1E2033';
    ctx.beginPath();
    ctx.roundRect(cx, 72, cardW, 76, 10);
    ctx.fill();

    ctx.fillStyle = c.color;
    ctx.fillRect(cx + 14, 86, 28, 4);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(c.value, cx + 14, 122);

    ctx.fillStyle = '#9BA1BA';
    ctx.font = '600 10px system-ui, -apple-system, sans-serif';
    ctx.fillText(c.label, cx + 14, 138);
  });

  // Active list rows
  ctx.fillStyle = '#1E2033';
  ctx.beginPath();
  ctx.roundRect(24, 164, w - 48, 130, 12);
  ctx.fill();

  ctx.fillStyle = '#C6CBE0';
  ctx.font = '700 12px system-ui, -apple-system, sans-serif';
  ctx.fillText('ACTIVE ANIME', 40, 188);

  const titles =
    data.topWatchingTitles.length > 0
      ? data.topWatchingTitles.slice(0, 3)
      : ['Click monitor to launch Anime Tracker'];
  titles.forEach((title, idx) => {
    const rowY = 204 + idx * 28;
    ctx.fillStyle = '#282B42';
    ctx.beginPath();
    ctx.roundRect(38, rowY, w - 76, 22, 6);
    ctx.fill();

    ctx.fillStyle = data.accentHex;
    ctx.beginPath();
    ctx.arc(52, rowY + 11, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#EEF0FA';
    ctx.font = '500 12px system-ui, -apple-system, sans-serif';
    const trimmed = title.length > 44 ? `${title.slice(0, 42)}…` : title;
    ctx.fillText(trimmed, 64, rowY + 15);
  });
}
