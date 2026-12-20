import * as THREE from 'three';
import type { StoneFinish } from '../types/liwan';

export interface MaterialPalette {
  stonePrimary: THREE.MeshStandardMaterial;
  stoneAccent: THREE.MeshStandardMaterial; // Rose ablaq / rusticated trim
  stoneDark: THREE.MeshStandardMaterial; // Plinths, cornices, stairs
  plasterInterior: THREE.MeshStandardMaterial;
  roofTile: THREE.MeshStandardMaterial;
  domePlaster: THREE.MeshStandardMaterial;
  woodCedar: THREE.MeshStandardMaterial;
  woodShutter: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  stainedGlass: THREE.MeshPhysicalMaterial;
  balatFloor: THREE.MeshStandardMaterial;
  carpet: THREE.MeshStandardMaterial;
  cushionFabric: THREE.MeshStandardMaterial;
  courtyardPaver: THREE.MeshStandardMaterial;
  terrainMeadow: THREE.MeshStandardMaterial;
  terrainSand: THREE.MeshStandardMaterial;
  terrainOrchard: THREE.MeshStandardMaterial;
  terrainWheat: THREE.MeshStandardMaterial;
  terrainCobble: THREE.MeshStandardMaterial;
  seaWater: THREE.MeshPhysicalMaterial;
  tabunClay: THREE.MeshStandardMaterial;
  terracottaPot: THREE.MeshStandardMaterial;
  fountainWater: THREE.MeshPhysicalMaterial;
  treeBark: THREE.MeshStandardMaterial;
  oliveFoliage: THREE.MeshStandardMaterial;
  cypressFoliage: THREE.MeshStandardMaterial;
  bougainvillea: THREE.MeshStandardMaterial;
  citrusFruit: THREE.MeshStandardMaterial;
  orangeFruit: THREE.MeshStandardMaterial;
  // Living figures, animals, coastal vessels & market props
  skinWarm: THREE.MeshStandardMaterial;
  fabricCream: THREE.MeshStandardMaterial;
  fabricIndigo: THREE.MeshStandardMaterial;
  fabricTerracotta: THREE.MeshStandardMaterial;
  fabricOlive: THREE.MeshStandardMaterial;
  fabricCharcoal: THREE.MeshStandardMaterial;
  woolWhite: THREE.MeshStandardMaterial;
  donkeyCoat: THREE.MeshStandardMaterial;
  catGinger: THREE.MeshStandardMaterial;
  boatTimber: THREE.MeshStandardMaterial;
  sailLinen: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  lanternEmissive: THREE.MeshStandardMaterial;
  // Enriched Bustan, stream, well/cistern & Today-era materials
  streamWater: THREE.MeshPhysicalMaterial;
  gardenSoil: THREE.MeshStandardMaterial;
  herbGreen: THREE.MeshStandardMaterial;
  tomatoRed: THREE.MeshStandardMaterial;
  eggplantPurple: THREE.MeshStandardMaterial;
  pomegranateRed: THREE.MeshStandardMaterial;
  almondBlossom: THREE.MeshStandardMaterial;
  ropeHemp: THREE.MeshStandardMaterial;
  copperBucket: THREE.MeshStandardMaterial;
  solarPanel: THREE.MeshPhysicalMaterial;
  whiteTank: THREE.MeshStandardMaterial;
  modernCarPaint: THREE.MeshPhysicalMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  // Seasonal flora, rocks, roots & geological soil/foundation cutaway strata
  autumnFoliage: THREE.MeshStandardMaterial;
  wildflowerRed: THREE.MeshStandardMaterial;
  wildflowerYellow: THREE.MeshStandardMaterial;
  boulderLimestone: THREE.MeshStandardMaterial;
  rootBark: THREE.MeshStandardMaterial;
  soilTopLayer: THREE.MeshStandardMaterial;
  soilSubLayer: THREE.MeshStandardMaterial;
  bedrockLayer: THREE.MeshStandardMaterial;
  foundationStone: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repX = 1,
  repY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repX = 1,
  repY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Rich sunlit Levantine hand-dressed limestone ashlar with warm golden/rose variation & deep mortar relief.
 */
function makeAshlarTextures(
  finish: StoneFinish,
  anisotropy: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const [cColor, ctx] = createCanvas(size, size);
  const [cBump, bCtx] = createCanvas(size, size);
  const rand = seededRand(finish === 'ablaq-rose' ? 11 : finish === 'jerusalem-gold' ? 23 : 37);

  ctx.fillStyle =
    finish === 'coastal-kurkar' ? '#9c8a6e' : finish === 'ablaq-rose' ? '#a69480' : '#a89678';
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#1d1d1d';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  const mortar = 4;

  for (let r = 0; r < rows; r++) {
    const isAblaqRoseRow = finish === 'ablaq-rose' && r % 3 === 1;
    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);

    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const w = colW - mortar;
      const h = rowH - mortar;

      const jitter = (rand() - 0.5) * 20;
      let R = 232;
      let G = 212;
      let B = 176;

      if (finish === 'ablaq-rose') {
        if (isAblaqRoseRow) {
          R = 202 + jitter;
          G = 128 + jitter * 0.7;
          B = 104 + jitter * 0.6;
        } else {
          R = 240 + jitter * 0.6;
          G = 226 + jitter * 0.6;
          B = 198 + jitter * 0.6;
        }
      } else if (finish === 'jerusalem-gold') {
        R = 236 + jitter;
        G = 208 + jitter * 0.85;
        B = 158 + jitter * 0.7;
      } else {
        // Warm golden coastal Kurkar sandstone
        R = 218 + jitter;
        G = 192 + jitter * 0.85;
        B = 148 + jitter * 0.75;
      }

      // Subtle vertical stone gradient (top sunlit, bottom slightly weathered)
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, `rgb(${Math.min(255, Math.round(R + 10))},${Math.min(255, Math.round(G + 8))},${Math.min(255, Math.round(B + 6))})`);
      grad.addColorStop(1, `rgb(${Math.max(0, Math.round(R - 12))},${Math.max(0, Math.round(G - 12))},${Math.max(0, Math.round(B - 10))})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, w, h);

      // Chiseled dressed-stone tooling marks & warm mineral veins
      for (let i = 0; i < 48; i++) {
        const sx = x + mortar + rand() * (w - 6);
        const sy = y + mortar + rand() * (h - 6);
        const alpha = 0.06 + rand() * 0.09;
        ctx.fillStyle =
          rand() > 0.45 ? `rgba(255,248,232,${alpha})` : `rgba(110,76,42,${alpha})`;
        ctx.fillRect(sx, sy, 3 + rand() * 9, 1.5 + rand() * 3);
      }

      const bVal = 195 + Math.round((rand() - 0.5) * 40);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x + mortar + 1, y + mortar + 1, w - mortar - 2, h - mortar - 2);
    }
  }

  return {
    map: finalizeColorTex(cColor, anisotropy, 2.4, 2.0),
    bumpMap: finalizeDataTex(cBump, anisotropy, 2.4, 2.0),
  };
}

/**
 * Rich sun-baked Marseilles red-terracotta clay roof tiles with varied ochre/burnt-sienna tones.
 */
function makeMarseillesTileTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [cColor, ctx] = createCanvas(size, size);
  const [cBump, bCtx] = createCanvas(size, size);
  const rand = seededRand(88);

  ctx.fillStyle = '#6c2415';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, size, size);

  const cols = 12;
  const rows = 10;
  const cw = size / cols;
  const rh = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * rh;
      const v = (rand() - 0.5) * 34;
      const warmShift = rand() > 0.72 ? 18 : 0; // Sun-baked ochre tiles mixed with rich red clay
      const grad = ctx.createLinearGradient(x, y, x + cw, y);
      grad.addColorStop(
        0,
        `rgb(${Math.round(142 + v * 0.6)},${Math.round(52 + v * 0.4)},${Math.round(32 + v * 0.3)})`,
      );
      grad.addColorStop(
        0.45,
        `rgb(${Math.min(245, Math.round(206 + v + warmShift))},${Math.round(92 + v * 0.6 + warmShift * 0.8)},${Math.round(54 + v * 0.4)})`,
      );
      grad.addColorStop(
        0.85,
        `rgb(${Math.round(172 + v * 0.8)},${Math.round(68 + v * 0.5)},${Math.round(42 + v * 0.35)})`,
      );
      grad.addColorStop(
        1,
        `rgb(${Math.round(96 + v * 0.5)},${Math.round(34 + v * 0.3)},${Math.round(22 + v * 0.2)})`,
      );

      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cw, rh - 2);

      ctx.fillStyle = 'rgba(38, 12, 6, 0.52)';
      ctx.fillRect(x, y + rh - 5, cw, 5);

      const bGrad = bCtx.createLinearGradient(x, y, x + cw, y);
      bGrad.addColorStop(0, '#444444');
      bGrad.addColorStop(0.5, '#f2f2f2');
      bGrad.addColorStop(1, '#363636');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(x, y, cw, rh - 3);
    }
  }

  return {
    map: finalizeColorTex(cColor, anisotropy, 4.2, 3.2),
    bumpMap: finalizeDataTex(cBump, anisotropy, 4.2, 3.2),
  };
}

/**
 * Authentic Levantine Arab carved cedar-wood fanlight tracery over translucent pearl/sky etched glass.
 * Classic geometric sunburst & rosette muntins (warm ivory glass + dark cedar lattice — NO flag stripes).
 */
function makeArabFanlightTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);

  // Soft translucent architectural glass base with subtle sunlit sky-to-cream reflection
  const bg = ctx.createRadialGradient(128, 224, 18, 128, 224, 210);
  bg.addColorStop(0, '#f4ebd6');
  bg.addColorStop(0.5, '#d5e4ec');
  bg.addColorStop(1, '#9ab7c9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 224;

  // Delicate etched frosted geometric diamond pattern across the glass
  ctx.strokeStyle = 'rgba(255, 252, 244, 0.42)';
  ctx.lineWidth = 2;
  for (let r = 46; r <= 200; r += 36) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // Carved warm cedar-wood radial sunburst muntins & concentric arch ribs
  ctx.strokeStyle = '#5a3922';
  ctx.lineWidth = 5;
  const rays = 8;
  for (let i = 0; i <= rays; i++) {
    const ang = Math.PI + (i / rays) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * 224, cy + Math.sin(ang) * 224);
    ctx.stroke();
  }

  // Inner carved wooden semicircular arch ring & scalloped trefoil tracery
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 82, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 148, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Warm gold-cream center keystone medallion
  ctx.fillStyle = '#e7d5b4';
  ctx.beginPath();
  ctx.arc(cx, cy, 34, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3922';
  ctx.lineWidth = 4;
  ctx.stroke();

  return finalizeColorTex(canvas, anisotropy, 1, 1);
}

/**
 * Sunlit coastal sand & dune grass texture for Haifa / Jaffa / Acre beachfront plots.
 */
function makeCoastalSandTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRand(511);
  ctx.fillStyle = '#d9c497';
  ctx.fillRect(0, 0, size, size);

  const layers = [
    { color: 'rgba(229, 212, 174, 0.36)', count: 220, minR: 16, maxR: 54 },
    { color: 'rgba(196, 170, 126, 0.28)', count: 170, minR: 12, maxR: 44 },
    { color: 'rgba(138, 150, 96, 0.16)', count: 95, minR: 10, maxR: 32 },
  ];
  for (const l of layers) {
    ctx.fillStyle = l.color;
    for (let i = 0; i < l.count; i++) {
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, l.minR + rand() * (l.maxR - l.minR), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeColorTex(canvas, anisotropy, 9, 9);
}

/**
 * Rich Levantine red-earth (Hamra) citrus orchard soil with lush green groundcover rows.
 */
function makeOrchardEarthTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRand(617);
  ctx.fillStyle = '#9c6c49';
  ctx.fillRect(0, 0, size, size);

  // Subtle plowed orchard furrows
  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = 'rgba(72, 46, 28, 0.18)';
    ctx.fillRect(0, y, size, 12);
    ctx.fillStyle = 'rgba(102, 126, 62, 0.24)';
    ctx.fillRect(0, y + 14, size, 10);
  }
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(92, 118, 56, 0.26)' : 'rgba(164, 112, 72, 0.22)';
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 10 + rand() * 34, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeColorTex(canvas, anisotropy, 9, 9);
}

/**
 * Golden pastoral wheat field & spring wildflower meadow texture.
 */
function makeWheatFieldTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRand(733);
  ctx.fillStyle = '#c5a65c';
  ctx.fillRect(0, 0, size, size);

  const layers = [
    { color: 'rgba(216, 185, 104, 0.34)', count: 240, minR: 14, maxR: 50 },
    { color: 'rgba(154, 146, 74, 0.28)', count: 180, minR: 12, maxR: 42 },
    { color: 'rgba(176, 134, 62, 0.22)', count: 140, minR: 10, maxR: 34 },
  ];
  for (const l of layers) {
    ctx.fillStyle = l.color;
    for (let i = 0; i < l.count; i++) {
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, l.minR + rand() * (l.maxR - l.minR), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Delicate red wild poppies & yellow mustard dots
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = rand() > 0.55 ? 'rgba(196, 52, 42, 0.65)' : 'rgba(232, 198, 58, 0.55)';
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 2 + rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeColorTex(canvas, anisotropy, 10, 10);
}

/**
 * Historic Old-City dressed limestone cobblestone street texture.
 */
function makeCobbleStreetTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRand(821);
  ctx.fillStyle = '#8b8070';
  ctx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 10;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const j = (rand() - 0.5) * 26;
      const warm = rand() > 0.65 ? 8 : 0;
      ctx.fillStyle = `rgb(${182 + j + warm},${171 + j * 0.9},${152 + j * 0.8})`;
      ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  return finalizeColorTex(canvas, anisotropy, 12, 12);
}

/**
 * Vibrant Mediterranean hillside meadow & sun-drenched earth texture (never flat beige!).
 */
function makeMediterraneanTerrainTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRand(309);

  // Rich olive-gold Mediterranean hillside base
  ctx.fillStyle = '#8b9360';
  ctx.fillRect(0, 0, size, size);

  // Organic grass, thyme scrub, terracotta earth, and limestone rock mottling
  const blobs = [
    { color: 'rgba(104, 122, 66, 0.34)', count: 240, minR: 16, maxR: 58 },
    { color: 'rgba(176, 152, 102, 0.28)', count: 180, minR: 14, maxR: 48 },
    { color: 'rgba(72, 92, 50, 0.25)', count: 160, minR: 10, maxR: 36 },
    { color: 'rgba(196, 178, 142, 0.22)', count: 110, minR: 8, maxR: 26 },
    { color: 'rgba(156, 108, 72, 0.16)', count: 90, minR: 12, maxR: 38 },
  ];

  for (const layer of blobs) {
    ctx.fillStyle = layer.color;
    for (let i = 0; i < layer.count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = layer.minR + rand() * (layer.maxR - layer.minR);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeColorTex(canvas, anisotropy, 10, 10);
}

function makeBalatFloorTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.fillStyle = '#eee5d4';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const cx = x * step + step * 0.5;
      const cy = y * step + step * 0.5;

      ctx.strokeStyle = '#c2b39c';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * step + 1, y * step + 1, step - 2, step - 2);

      ctx.fillStyle = '#1f4554';
      ctx.beginPath();
      ctx.moveTo(cx, cy - step * 0.36);
      ctx.lineTo(cx + step * 0.36, cy);
      ctx.lineTo(cx, cy + step * 0.36);
      ctx.lineTo(cx - step * 0.36, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f4ecdc';
      ctx.beginPath();
      ctx.moveTo(cx, cy - step * 0.22);
      ctx.lineTo(cx + step * 0.22, cy);
      ctx.lineTo(cx, cy + step * 0.22);
      ctx.lineTo(cx - step * 0.22, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#c45232';
      ctx.beginPath();
      ctx.arc(cx, cy, step * 0.085, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d4a353';
      const r = step * 0.095;
      ctx.fillRect(x * step + 4, y * step + 4, r, r);
      ctx.fillRect((x + 1) * step - 4 - r, y * step + 4, r, r);
      ctx.fillRect(x * step + 4, (y + 1) * step - 4 - r, r, r);
      ctx.fillRect((x + 1) * step - 4 - r, (y + 1) * step - 4 - r, r, r);
    }
  }
  return finalizeColorTex(canvas, anisotropy, 3, 4);
}

function makeKilimCarpetTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);
  ctx.fillStyle = '#8e221b';
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = '#e2b866';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 484);

  ctx.strokeStyle = '#1b384d';
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, 200, 456);

  for (let i = 0; i < 4; i++) {
    const cy = 96 + i * 106;
    ctx.fillStyle = '#1b384d';
    ctx.beginPath();
    ctx.moveTo(128, cy - 38);
    ctx.lineTo(180, cy);
    ctx.lineTo(128, cy + 38);
    ctx.lineTo(76, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e0a94c';
    ctx.beginPath();
    ctx.moveTo(128, cy - 20);
    ctx.lineTo(154, cy);
    ctx.lineTo(128, cy + 20);
    ctx.lineTo(102, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f2e8d4';
    ctx.fillRect(122, cy - 6, 12, 12);
  }
  return finalizeColorTex(canvas, anisotropy, 1, 1);
}

function makeWoodTexture(anisotropy: number, dark = false): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rand = seededRand(dark ? 55 : 71);
  ctx.fillStyle = dark ? '#4a2d1b' : '#734a2b';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    const shade = (rand() - 0.5) * 26;
    ctx.fillStyle = dark
      ? `rgb(${74 + shade},${45 + shade * 0.7},${27 + shade * 0.5})`
      : `rgb(${115 + shade},${74 + shade * 0.7},${43 + shade * 0.5})`;
    ctx.fillRect(0, y, 256, 3);
  }
  ctx.fillStyle = 'rgba(20,10,5,0.45)';
  for (let x = 0; x < 256; x += 64) {
    ctx.fillRect(x, 0, 2, 256);
  }
  return finalizeColorTex(canvas, anisotropy, 1, 1);
}

function makePaverTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRand(105);
  ctx.fillStyle = '#9b8b72';
  ctx.fillRect(0, 0, size, size);

  const grid = 6;
  const cell = size / grid;
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const j = (rand() - 0.5) * 24;
      const warm = rand() > 0.7 ? 10 : 0;
      ctx.fillStyle = `rgb(${216 + j + warm},${198 + j * 0.9},${166 + j * 0.8})`;
      ctx.fillRect(c * cell + 2.5, r * cell + 2.5, cell - 5, cell - 5);
    }
  }
  return finalizeColorTex(canvas, anisotropy, 6, 6);
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, 'rgba(26, 18, 10, 0.52)');
  grad.addColorStop(0.6, 'rgba(26, 18, 10, 0.24)');
  grad.addColorStop(1, 'rgba(26, 18, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createMaterialPalette(
  finish: StoneFinish,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): MaterialPalette {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const ashlar = makeAshlarTextures(finish, maxAnisotropy);
  track(ashlar.map);
  track(ashlar.bumpMap);

  const tiles = makeMarseillesTileTextures(maxAnisotropy);
  track(tiles.map);
  track(tiles.bumpMap);

  const stainedTex = track(makeArabFanlightTexture(maxAnisotropy));
  const terrainTex = track(makeMediterraneanTerrainTexture(maxAnisotropy));
  const sandTex = track(makeCoastalSandTexture(maxAnisotropy));
  const orchardTex = track(makeOrchardEarthTexture(maxAnisotropy));
  const wheatTex = track(makeWheatFieldTexture(maxAnisotropy));
  const cobbleTex = track(makeCobbleStreetTexture(maxAnisotropy));
  const balatTex = track(makeBalatFloorTexture(maxAnisotropy));
  const carpetTex = track(makeKilimCarpetTexture(maxAnisotropy));
  const woodTex = track(makeWoodTexture(maxAnisotropy, false));
  const woodDarkTex = track(makeWoodTexture(maxAnisotropy, true));
  const paverTex = track(makePaverTexture(maxAnisotropy));
  const shadowTex = track(makeContactShadowTexture());

  const accentHex =
    finish === 'ablaq-rose' ? 0xc8745d : finish === 'jerusalem-gold' ? 0xd9b57c : 0xc7a777;
  const darkStoneHex =
    finish === 'ablaq-rose' ? 0xd2c2aa : finish === 'jerusalem-gold' ? 0xcab082 : 0xbca47e;

  const stonePrimary = track(
    new THREE.MeshStandardMaterial({
      map: ashlar.map,
      bumpMap: ashlar.bumpMap,
      bumpScale: 0.055,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );

  const stoneAccent = track(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      bumpMap: ashlar.bumpMap,
      bumpScale: 0.04,
      roughness: 0.76,
      metalness: 0.03,
    }),
  );

  const stoneDark = track(
    new THREE.MeshStandardMaterial({
      color: darkStoneHex,
      bumpMap: ashlar.bumpMap,
      bumpScale: 0.045,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const plasterInterior = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7efe2,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const roofTile = track(
    new THREE.MeshStandardMaterial({
      map: tiles.map,
      bumpMap: tiles.bumpMap,
      bumpScale: 0.09,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );

  const domePlaster = track(
    new THREE.MeshStandardMaterial({
      color: 0xeee0c6,
      roughness: 0.8,
      metalness: 0.02,
    }),
  );

  const woodCedar = track(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.54,
      metalness: 0.05,
    }),
  );

  // Classic vibrant Levantine Mediterranean shutters (rich weathered cedar-teal / Aegean pine green)
  const woodShutter = track(
    new THREE.MeshStandardMaterial({
      map: woodDarkTex,
      color: 0x3b6e66,
      roughness: 0.56,
      metalness: 0.05,
    }),
  );

  const wroughtIron = track(
    new THREE.MeshStandardMaterial({
      color: 0x22272e,
      roughness: 0.34,
      metalness: 0.86,
    }),
  );

  const brass = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4a246,
      roughness: 0.22,
      metalness: 0.92,
    }),
  );

  const glass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x8db8cf,
      roughness: 0.06,
      metalness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.48 : 0.88,
      ior: 1.52,
      thickness: 0.15,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );

  const stainedGlass = track(
    new THREE.MeshPhysicalMaterial({
      map: stainedTex,
      roughness: 0.14,
      metalness: 0.04,
      transparent: true,
      opacity: 0.86,
      clearcoat: 0.85,
      side: THREE.DoubleSide,
    }),
  );

  const balatFloor = track(
    new THREE.MeshStandardMaterial({
      map: balatTex,
      roughness: 0.38,
      metalness: 0.05,
    }),
  );

  const carpet = track(
    new THREE.MeshStandardMaterial({
      map: carpetTex,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const cushionFabric = track(
    new THREE.MeshStandardMaterial({
      color: 0xa12b22,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const courtyardPaver = track(
    new THREE.MeshStandardMaterial({
      map: paverTex,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );

  const terrainMeadow = track(
    new THREE.MeshStandardMaterial({
      map: terrainTex,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const terrainSand = track(
    new THREE.MeshStandardMaterial({
      map: sandTex,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const terrainOrchard = track(
    new THREE.MeshStandardMaterial({
      map: orchardTex,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const terrainWheat = track(
    new THREE.MeshStandardMaterial({
      map: wheatTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const terrainCobble = track(
    new THREE.MeshStandardMaterial({
      map: cobbleTex,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const seaWater = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x166d8f,
      roughness: 0.12,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.92,
    }),
  );

  const tabunClay = track(
    new THREE.MeshStandardMaterial({
      color: 0xd19c6b,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const terracottaPot = track(
    new THREE.MeshStandardMaterial({
      color: 0xc25937,
      roughness: 0.74,
      metalness: 0.03,
    }),
  );

  const fountainWater = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2d8fa3,
      roughness: 0.06,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.88,
    }),
  );

  const treeBark = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c4632,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const oliveFoliage = track(
    new THREE.MeshStandardMaterial({
      color: 0x6f8750,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const cypressFoliage = track(
    new THREE.MeshStandardMaterial({
      color: 0x2f5434,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );

  // Iconic Levantine magenta-crimson bougainvillea blossoms (as seen in Photo 1 of the paper!)
  const bougainvillea = track(
    new THREE.MeshStandardMaterial({
      color: 0xc92c63,
      emissive: 0x450b20,
      emissiveIntensity: 0.16,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );

  const citrusFruit = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8b225,
      roughness: 0.42,
      metalness: 0.02,
    }),
  );

  const orangeFruit = track(
    new THREE.MeshStandardMaterial({
      color: 0xe66f1c,
      roughness: 0.45,
      metalness: 0.02,
    }),
  );

  // Architectural maquette materials for people, animals & coastal wooden ships
  const skinWarm = track(
    new THREE.MeshStandardMaterial({ color: 0xd9a882, roughness: 0.78, metalness: 0.0 }),
  );
  const fabricCream = track(
    new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.88, metalness: 0.0 }),
  );
  const fabricIndigo = track(
    new THREE.MeshStandardMaterial({ color: 0x26466b, roughness: 0.86, metalness: 0.0 }),
  );
  const fabricTerracotta = track(
    new THREE.MeshStandardMaterial({ color: 0xa63c2b, roughness: 0.86, metalness: 0.0 }),
  );
  const fabricOlive = track(
    new THREE.MeshStandardMaterial({ color: 0x4c5f42, roughness: 0.88, metalness: 0.0 }),
  );
  const fabricCharcoal = track(
    new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.84, metalness: 0.02 }),
  );
  const woolWhite = track(
    new THREE.MeshStandardMaterial({ color: 0xf0e9dc, roughness: 0.95, metalness: 0.0 }),
  );
  const donkeyCoat = track(
    new THREE.MeshStandardMaterial({ color: 0x7d7268, roughness: 0.9, metalness: 0.0 }),
  );
  const catGinger = track(
    new THREE.MeshStandardMaterial({ color: 0xc97b3b, roughness: 0.85, metalness: 0.0 }),
  );
  const boatTimber = track(
    new THREE.MeshStandardMaterial({
      map: woodDarkTex,
      color: 0x6b3e24,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  const sailLinen = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8f1df,
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const contactShadow = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.46,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  const lanternEmissive = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff0c4,
      emissive: 0xffa638,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  // Flowing brook / wadi stream water with subtle procedural current streaks
  const [streamCanvas, sCtx] = createCanvas(256, 256);
  sCtx.fillStyle = '#257d92';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const sy = (i * 19) % 256;
    const sx = (i * 53) % 256;
    sCtx.fillStyle = i % 3 === 0 ? 'rgba(218, 244, 250, 0.34)' : 'rgba(98, 186, 204, 0.28)';
    sCtx.fillRect(sx, sy, 44 + (i % 4) * 14, 3);
  }
  const streamTex = track(finalizeColorTex(streamCanvas, maxAnisotropy, 6, 1));
  const streamWater = track(
    new THREE.MeshPhysicalMaterial({
      map: streamTex,
      color: 0x4fb4c7,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const gardenSoil = track(
    new THREE.MeshStandardMaterial({ color: 0x4c3624, roughness: 0.96, metalness: 0.0 }),
  );
  const herbGreen = track(
    new THREE.MeshStandardMaterial({ color: 0x4b873e, roughness: 0.78, metalness: 0.0 }),
  );
  const tomatoRed = track(
    new THREE.MeshStandardMaterial({ color: 0xd13326, roughness: 0.36, metalness: 0.02 }),
  );
  const eggplantPurple = track(
    new THREE.MeshStandardMaterial({ color: 0x4a204d, roughness: 0.32, metalness: 0.04 }),
  );
  const pomegranateRed = track(
    new THREE.MeshStandardMaterial({ color: 0xb82735, roughness: 0.42, metalness: 0.02 }),
  );
  const almondBlossom = track(
    new THREE.MeshStandardMaterial({ color: 0xf7dde4, roughness: 0.74, metalness: 0.0 }),
  );
  const ropeHemp = track(
    new THREE.MeshStandardMaterial({ color: 0xb09162, roughness: 0.94, metalness: 0.0 }),
  );
  const copperBucket = track(
    new THREE.MeshStandardMaterial({ color: 0xb86a3a, roughness: 0.34, metalness: 0.84 }),
  );
  const solarPanel = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x162b4a,
      roughness: 0.12,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const whiteTank = track(
    new THREE.MeshStandardMaterial({ color: 0xf0f2f4, roughness: 0.28, metalness: 0.18 }),
  );
  const modernCarPaint = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2d586e,
      roughness: 0.22,
      metalness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );
  const asphaltRoad = track(
    new THREE.MeshStandardMaterial({
      color: 0x4a4e54,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const autumnFoliage = track(
    new THREE.MeshStandardMaterial({ color: 0xc97b32, roughness: 0.86, metalness: 0.0 }),
  );
  const wildflowerRed = track(
    new THREE.MeshStandardMaterial({ color: 0xd63638, roughness: 0.72, metalness: 0.0 }),
  );
  const wildflowerYellow = track(
    new THREE.MeshStandardMaterial({ color: 0xeec438, roughness: 0.72, metalness: 0.0 }),
  );
  const boulderLimestone = track(
    new THREE.MeshStandardMaterial({ color: 0xb9ae9c, roughness: 0.92, metalness: 0.02 }),
  );
  const rootBark = track(
    new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.94, metalness: 0.0 }),
  );

  // Rich procedural Levantine geological cross-section textures for soil & foundation cutaway
  const makeSoilStrataTex = (
    seed: number,
    baseHex: string,
    bands: Array<[string, number]>,
    pebbleColor: string,
    pebbleCount: number,
    fissures = false,
  ) => {
    const [cv, cx] = createCanvas(256, 256);
    const rnd = seededRand(seed);
    cx.fillStyle = baseHex;
    cx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 6) {
      const [col, alpha] = bands[Math.floor(rnd() * bands.length)];
      cx.globalAlpha = alpha;
      cx.fillStyle = col;
      cx.fillRect(0, y + (rnd() - 0.5) * 3, 256, 4 + rnd() * 7);
    }
    cx.globalAlpha = 1;
    for (let i = 0; i < pebbleCount; i++) {
      const px = rnd() * 256;
      const py = rnd() * 256;
      const rx = 2.5 + rnd() * 6.5;
      const ry = 1.8 + rnd() * 4.2;
      cx.fillStyle = pebbleColor;
      cx.beginPath();
      cx.ellipse(px, py, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
      cx.fill();
      cx.strokeStyle = 'rgba(32, 22, 14, 0.28)';
      cx.lineWidth = 1;
      cx.stroke();
    }
    if (fissures) {
      cx.strokeStyle = 'rgba(42, 38, 32, 0.42)';
      cx.lineWidth = 1.6;
      for (let f = 0; f < 14; f++) {
        const sx = rnd() * 256;
        const sy = rnd() * 256;
        cx.beginPath();
        cx.moveTo(sx, sy);
        cx.lineTo(sx + (rnd() - 0.3) * 58, sy + 16 + rnd() * 34);
        cx.stroke();
      }
    }
    return track(finalizeColorTex(cv, maxAnisotropy, 5, 2));
  };

  const terraRossaTex = makeSoilStrataTex(
    901,
    '#6e3f28',
    [
      ['#59311e', 0.45],
      ['#824b2f', 0.38],
      ['#4a2819', 0.3],
    ],
    '#c8bca6',
    42,
  );
  const hamraClayTex = makeSoilStrataTex(
    902,
    '#9c744c',
    [
      ['#87603b', 0.45],
      ['#b58b60', 0.38],
      ['#755336', 0.32],
    ],
    '#d4c8b2',
    55,
  );
  const bedrockTex = makeSoilStrataTex(
    903,
    '#8b8579',
    [
      ['#757065', 0.5],
      ['#a19a8d', 0.42],
      ['#686258', 0.36],
    ],
    '#aba495',
    28,
    true,
  );

  // Dressed rubble-stone foundation masonry (Yesodot)
  const [fndCanvas, fCtx] = createCanvas(256, 256);
  const fRnd = seededRand(909);
  fCtx.fillStyle = '#c5bca9'; // Lime-sand mortar bed
  fCtx.fillRect(0, 0, 256, 256);
  const fRows = 7;
  const fRowH = 256 / fRows;
  for (let r = 0; r < fRows; r++) {
    let x = -12 + (r % 2) * 18;
    while (x < 256) {
      const sw = 32 + fRnd() * 34;
      const sh = fRowH - 5 - fRnd() * 3;
      const shade = 132 + Math.floor((fRnd() - 0.5) * 34);
      fCtx.fillStyle = `rgb(${shade + 10}, ${shade + 4}, ${shade - 8})`;
      fCtx.fillRect(x + 2.5, r * fRowH + 2.5, sw - 5, sh);
      fCtx.strokeStyle = 'rgba(55, 48, 38, 0.35)';
      fCtx.lineWidth = 1.4;
      fCtx.strokeRect(x + 2.5, r * fRowH + 2.5, sw - 5, sh);
      x += sw;
    }
  }
  const foundationTex = track(finalizeColorTex(fndCanvas, maxAnisotropy, 4, 2));

  const soilTopLayer = track(
    new THREE.MeshStandardMaterial({
      map: terraRossaTex,
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const soilSubLayer = track(
    new THREE.MeshStandardMaterial({
      map: hamraClayTex,
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const bedrockLayer = track(
    new THREE.MeshStandardMaterial({
      map: bedrockTex,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.04,
    }),
  );
  const foundationStone = track(
    new THREE.MeshStandardMaterial({
      map: foundationTex,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );

  return {
    stonePrimary,
    stoneAccent,
    stoneDark,
    plasterInterior,
    roofTile,
    domePlaster,
    woodCedar,
    woodShutter,
    wroughtIron,
    brass,
    glass,
    stainedGlass,
    balatFloor,
    carpet,
    cushionFabric,
    courtyardPaver,
    terrainMeadow,
    terrainSand,
    terrainOrchard,
    terrainWheat,
    terrainCobble,
    seaWater,
    tabunClay,
    terracottaPot,
    fountainWater,
    treeBark,
    oliveFoliage,
    cypressFoliage,
    bougainvillea,
    citrusFruit,
    orangeFruit,
    skinWarm,
    fabricCream,
    fabricIndigo,
    fabricTerracotta,
    fabricOlive,
    fabricCharcoal,
    woolWhite,
    donkeyCoat,
    catGinger,
    boatTimber,
    sailLinen,
    contactShadow,
    lanternEmissive,
    streamWater,
    gardenSoil,
    herbGreen,
    tomatoRed,
    eggplantPurple,
    pomegranateRed,
    almondBlossom,
    ropeHemp,
    copperBucket,
    solarPanel,
    whiteTank,
    modernCarPaint,
    asphaltRoad,
    autumnFoliage,
    wildflowerRed,
    wildflowerYellow,
    boulderLimestone,
    rootBark,
    soilTopLayer,
    soilSubLayer,
    bedrockLayer,
    foundationStone,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
