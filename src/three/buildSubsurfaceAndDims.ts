import * as THREE from 'three';
import type { LiwanConfig, ParametricDerivedSpecs } from '../types/liwan';
import type { MaterialPalette } from './textures';

function enableShadows(mesh: THREE.Object3D, cast = true, receive = true) {
  if (mesh instanceof THREE.Mesh) {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
  }
}

export interface SubsurfaceRig {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds a physically logical, museum-grade Architectural Geological Section-Box Monolith:
 * - Footprint matches the courtyard paving slab EXACTLY (width + 10.6m × depth + 11.4m, zCenter = +2.0)
 *   so ZERO bare dirt overhangs into space and ZERO slabs float over empty voids!
 * - 4 solid Levantine geological strata from y = -0.24m down to -4.94m:
 *   Terra Rossa Topsoil, Compacted Hamra Clay, Fractured Nari Chalk, and Meleke Limestone Bedrock.
 * - Authentic 3-tier stepped rubble-stone strip foundations (Yesodot) + lime-concrete blinding pads
 *   + compacted kurkar sub-floor bedding + deep bedrock corner piers directly beneath every house wall
 *   (revealed cleanly whenever slicing with the Live Section Plane or Cutaway!).
 * - Flush perimeter cutaway niches on the South front face for the vaulted rainwater cistern (Bor Mayim),
 *   stone well shaft (Bi'r) & deep groundwater aquifer seam, courtyard retaining footings, tree taproots,
 *   and embedded limestone boulders — 100% physically grounded and architecturally coherent.
 */
export function buildSubsurfaceFoundations(
  config: LiwanConfig,
  derived: ParametricDerivedSpecs,
  palette: MaterialPalette,
  lang: 'en' | 'he' = 'en',
): SubsurfaceRig {
  const group = new THREE.Group();
  group.name = '__subsurface_foundations__';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const { width, depth, hasWellAndCistern } = config;
  const { liwanWidth } = derived;
  const isHe = lang === 'he';

  // Dedicated geological & structural cutaway materials
  const nariChalkMat = new THREE.MeshStandardMaterial({
    color: 0xc5b89c,
    roughness: 0.94,
    metalness: 0.01,
  });
  const blindingConcreteMat = new THREE.MeshStandardMaterial({
    color: 0xd6cebc,
    roughness: 0.95,
    metalness: 0.0,
  });
  const rubbleBedMat = new THREE.MeshStandardMaterial({
    color: 0xb5a387,
    roughness: 0.95,
    metalness: 0.0,
  });
  const hydraulicPlasterMat = new THREE.MeshStandardMaterial({
    color: 0xc98c78,
    roughness: 0.62,
    metalness: 0.02,
  });
  const aquiferMat = new THREE.MeshPhysicalMaterial({
    color: 0x268eb0,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.88,
  });
  materials.push(
    nariChalkMat,
    blindingConcreteMat,
    rubbleBedMat,
    hydraulicPlasterMat,
    aquiferMat,
  );

  // Exact match to yardSlab footprint in buildLiwanHouse.ts -> ZERO overhang, ZERO floating slabs!
  const blockW = width + 10.6;
  const blockD = depth + 11.4;
  const zCenter = 2.0;
  const zMin = zCenter - blockD * 0.5; // -(depth/2 + 3.7)
  const zMax = zCenter + blockD * 0.5; // +(depth/2 + 7.7)
  const xMin = -blockW * 0.5;
  const xMax = blockW * 0.5;

  const yTop = -0.244;
  const subBaseH = 0.22; // Compacted kurkar/gravel courtyard paving sub-base (-0.244 .. -0.464)
  const layerDefs: Array<{
    h: number;
    mat: THREE.Material;
    labelEn: string;
    labelHe: string;
    accent: string;
  }> = [
    {
      h: 0.72,
      mat: palette.soilTopLayer,
      labelEn: 'TERRA ROSSA · -0.8m',
      labelHe: 'טרה-רוסה · 0.8- מ׳',
      accent: '#7a4228',
    },
    {
      h: 1.16,
      mat: palette.soilSubLayer,
      labelEn: 'HAMRA CLAY · -1.8m',
      labelHe: 'חרסית וחמרה · 1.8- מ׳',
      accent: '#a4794f',
    },
    {
      h: 1.14,
      mat: nariChalkMat,
      labelEn: 'NARI CHALK · -2.9m',
      labelHe: 'שכבת נארי · 2.9- מ׳',
      accent: '#8f8268',
    },
    {
      h: 1.46,
      mat: palette.bedrockLayer,
      labelEn: 'LIMESTONE BEDROCK · -4.2m',
      labelHe: 'סלע גיר (מסלע אם) · 4.2- מ׳',
      accent: '#57534b',
    },
  ];

  // Compacted Kurkar / Crushed-Limestone Paving Bedding directly under the 24cm courtyard slab
  const subBaseY0 = yTop;
  const subBaseY1 = yTop - subBaseH;
  const subBaseGeo = new THREE.BoxGeometry(blockW - 0.02, subBaseH - 0.004, blockD - 0.02);
  geometries.push(subBaseGeo);
  const subBaseMesh = new THREE.Mesh(subBaseGeo, rubbleBedMat);
  subBaseMesh.position.set(0, (subBaseY0 + subBaseY1) * 0.5, zCenter);
  enableShadows(subBaseMesh, false, true);
  group.add(subBaseMesh);

  // Compute exact non-overlapping Y spans for the 4 geological strata
  const yBounds: Array<{ y0: number; y1: number; yMid: number; h: number }> = [];
  let cursorY = subBaseY1;
  for (const l of layerDefs) {
    const y0 = cursorY;
    const y1 = cursorY - l.h;
    yBounds.push({ y0, y1, yMid: (y0 + y1) * 0.5, h: l.h });
    cursorY = y1;
  }
  const bottomY = cursorY; // ~ -4.944m

  // 1) Solid 4-Layer Stratified Geological Monolith (with clean flush South cutaway niches for Cistern & Well)
  //    Cistern pocket on Front-West (x in [cisX - 1.65, cisX + 1.65], z in [zMax - 2.35, zMax])
  //    Well shaft pocket on Front-East (x in [wellX - 1.05, wellX + 1.05], z in [zMax - 2.05, zMax])
  const cisW = 3.2;
  const cisD = 2.25;
  const cisX = THREE.MathUtils.clamp(-width * 0.28, xMin + 2.8, -2.2);
  const cisFrontZ = zMax;
  const cisBackZ = zMax - cisD;

  const wellX = THREE.MathUtils.clamp(width * 0.34 + 1.6, 2.4, xMax - 2.1);
  const wellR = 0.96;
  const wellFrontZ = zMax;
  const wellCenterZ = zMax - 1.02;

  // Front recess strip depth = cisD (2.25m); rear monolith is 100% solid from zMin .. cisBackZ!
  const rearD = cisBackZ - zMin;
  const rearCenterZ = zMin + rearD * 0.5;
  const frontStripStartZ = cisBackZ + 0.008;
  const frontStripD = zMax - frontStripStartZ;
  const frontStripCenterZ = frontStripStartZ + frontStripD * 0.5;

  // Build non-overlapping X intervals along the front strip so Cistern & Well sit snugly inside solid earth!
  const holes: Array<[number, number]> = [[cisX - cisW * 0.5 - 0.02, cisX + cisW * 0.5 + 0.02]];
  if (hasWellAndCistern) {
    holes.push([wellX - wellR - 0.02, wellX + wellR + 0.02]);
  }
  holes.sort((a, b) => a[0] - b[0]);

  const frontSegments: Array<[number, number]> = [];
  let segCursor = xMin;
  for (const [hx0, hx1] of holes) {
    if (hx0 > segCursor + 0.08) {
      frontSegments.push([segCursor, hx0]);
    }
    segCursor = Math.max(segCursor, hx1);
  }
  if (xMax > segCursor + 0.08) {
    frontSegments.push([segCursor, xMax]);
  }

  for (let i = 0; i < layerDefs.length; i++) {
    const lh = yBounds[i].h - 0.005;
    const ly = yBounds[i].yMid;

    // 1A) Full-width rear solid earth block (supports house + entire rear/middle courtyard!)
    const rearGeo = new THREE.BoxGeometry(blockW, lh, rearD);
    geometries.push(rearGeo);
    const rearMesh = new THREE.Mesh(rearGeo, layerDefs[i].mat);
    rearMesh.position.set(0, ly, rearCenterZ);
    enableShadows(rearMesh, false, true);
    group.add(rearMesh);

    // 1B) Solid front-strip soil pillars cleanly flanking the Cistern & Well cutaway pockets
    if (i === 3) {
      // Bottom Limestone Bedrock is continuous beneath the cistern floor & around the aquifer!
      const frontBedGeo = new THREE.BoxGeometry(blockW, lh, frontStripD);
      geometries.push(frontBedGeo);
      const frontBed = new THREE.Mesh(frontBedGeo, layerDefs[i].mat);
      frontBed.position.set(0, ly, frontStripCenterZ);
      enableShadows(frontBed, false, true);
      group.add(frontBed);
    } else {
      for (const [sx0, sx1] of frontSegments) {
        const sw = sx1 - sx0;
        const fGeo = new THREE.BoxGeometry(sw, lh, frontStripD);
        geometries.push(fGeo);
        const fMesh = new THREE.Mesh(fGeo, layerDefs[i].mat);
        fMesh.position.set((sx0 + sx1) * 0.5, ly, frontStripCenterZ);
        enableShadows(fMesh, false, true);
        group.add(fMesh);
      }
    }
  }

  // 2) Authentic 3-Tier Stepped Stone Strip Foundations (Yesodot) + Lime-Concrete Blinding Pads
  //    Embedded directly under every load-bearing house wall + deep corner piers into limestone bedrock!
  const wt = config.wallThickness ?? 0.65;
  const stemH = 0.72;
  const midH = 0.62;
  const spreadH = 0.58;
  const blindH = 0.18;

  const yStem = subBaseY1 - stemH * 0.5 - 0.004;
  const yMid = subBaseY1 - stemH - midH * 0.5 - 0.006;
  const ySpread = subBaseY1 - stemH - midH - spreadH * 0.5 - 0.008;
  const yBlind = subBaseY1 - stemH - midH - spreadH - blindH * 0.5 - 0.01;
  const footingBaseY = subBaseY1 - stemH - midH - spreadH - blindH - 0.012; // ~ -2.57m

  const perimStemW = Math.max(0.76, wt + 0.16);
  const liwanStemW = Math.max(0.64, wt * 0.9);

  const addSteppedStrip = (
    fx: number,
    fz: number,
    lenX: number,
    lenZ: number,
    expandX: boolean,
    expandZ: boolean,
  ) => {
    const tiers: Array<[number, number, number, THREE.Material]> = [
      [0, stemH - 0.006, yStem, palette.foundationStone],
      [0.32, midH - 0.006, yMid, palette.foundationStone],
      [0.68, spreadH - 0.006, ySpread, palette.stoneDark],
      [0.92, blindH - 0.004, yBlind, blindingConcreteMat],
    ];
    for (const [pad, th, ty, mat] of tiers) {
      const bw = lenX + (expandX ? pad : 0);
      const bd = lenZ + (expandZ ? pad : 0);
      if (bw <= 0.1 || bd <= 0.1) continue;
      const g = new THREE.BoxGeometry(bw, th, bd);
      geometries.push(g);
      const m = new THREE.Mesh(g, mat);
      m.position.set(fx, ty, fz);
      enableShadows(m, true, true);
      group.add(m);
    }
  };

  // South front & North rear continuous strip footings under the house
  addSteppedStrip(0, depth / 2 - wt * 0.5, width + 0.18, perimStemW, true, true);
  addSteppedStrip(0, -depth / 2 + wt * 0.5, width + 0.18, perimStemW, true, true);

  // West & East strip footings (trimmed strictly between South & North footings -> ZERO overlap!)
  const clearInnerDepth = Math.max(1.2, depth - wt - perimStemW - 0.98);
  addSteppedStrip(-width / 2 + wt * 0.5, 0, perimStemW, clearInnerDepth, true, false);
  addSteppedStrip(width / 2 - wt * 0.5, 0, perimStemW, clearInnerDepth, true, false);

  // Central Liwan longitudinal load-bearing foundation walls
  addSteppedStrip(-liwanWidth / 2, 0, liwanStemW, clearInnerDepth, true, false);
  addSteppedStrip(liwanWidth / 2, 0, liwanStemW, clearInnerDepth, true, false);

  // Deep Corner Ashlar Anchor Piers descending from beneath blinding pads cleanly into limestone bedrock!
  const pierTopY = footingBaseY;
  const pierBotY = yBounds[3].y0 - 0.32;
  const pierH = Math.max(0.5, pierTopY - pierBotY);
  const pierSize = Math.max(1.3, wt + 0.74);
  const pierGeo = new THREE.BoxGeometry(pierSize, pierH, pierSize);
  geometries.push(pierGeo);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pier = new THREE.Mesh(pierGeo, palette.stoneDark);
      pier.position.set(
        sx * (width / 2 - wt * 0.45),
        (pierTopY + pierBotY) * 0.5,
        sz * (depth / 2 - wt * 0.45),
      );
      enableShadows(pier, true, true);
      group.add(pier);
    }
  }

  // Exposed Perimeter Courtyard Retaining Footing Band along the front-center & side edges (visually anchors the garden wall!)
  const retFootGeo = new THREE.BoxGeometry(Math.max(2.4, wellX - cisX - cisW * 0.5 - wellR - 0.2), 0.72, 0.52);
  const retBlindGeo = new THREE.BoxGeometry(Math.max(2.6, wellX - cisX - cisW * 0.5 - wellR), 0.16, 0.68);
  geometries.push(retFootGeo, retBlindGeo);
  const centerStripMidX = (cisX + cisW * 0.5 + (hasWellAndCistern ? wellX - wellR : xMax)) * 0.5;
  const retFoot = new THREE.Mesh(retFootGeo, palette.foundationStone);
  retFoot.position.set(centerStripMidX, subBaseY1 - 0.36, zMax - 0.24);
  const retBlind = new THREE.Mesh(retBlindGeo, blindingConcreteMat);
  retBlind.position.set(centerStripMidX, subBaseY1 - 0.8, zMax - 0.24);
  enableShadows(retFoot, true, true);
  group.add(retFoot, retBlind);

  // 3) Flush Cutaway Underground Barrel-Vaulted Rainwater Cistern (Bor Mayim) embedded in South-West soil face!
  const cisGroup = new THREE.Group();
  cisGroup.position.set(cisX, 0, cisFrontZ - cisD * 0.5);

  const cisH = 1.65;
  const cisFloorY = yBounds[3].y0 + 0.14; // Rests squarely on top of Limestone Bedrock!
  const cisWallBotY = cisFloorY + 0.16;
  const cisWallMidY = cisWallBotY + cisH * 0.5;
  const cisVaultSpringY = cisWallBotY + cisH;

  const sideWallGeo = new THREE.BoxGeometry(0.32, cisH, cisD);
  const backWallGeo = new THREE.BoxGeometry(cisW - 0.64, cisH, 0.32);
  const floorGeo = new THREE.BoxGeometry(cisW + 0.14, 0.3, cisD + 0.08);
  const innerPlasterSideGeo = new THREE.BoxGeometry(0.06, cisH - 0.08, cisD - 0.36);
  const innerPlasterBackGeo = new THREE.BoxGeometry(cisW - 0.76, cisH - 0.08, 0.06);

  // Thick arched barrel vault extruded along Z so the South cut face shows genuine stone arch voussoir thickness!
  const vaultShape = new THREE.Shape();
  const outerR = cisW * 0.5;
  const innerR = outerR - 0.32;
  vaultShape.absarc(0, 0, outerR, 0, Math.PI, false);
  vaultShape.lineTo(-innerR, 0);
  vaultShape.absarc(0, 0, innerR, Math.PI, 0, true);
  vaultShape.closePath();
  const vaultGeo = new THREE.ExtrudeGeometry(vaultShape, {
    depth: cisD,
    bevelEnabled: false,
    curveSegments: 22,
  });
  vaultGeo.translate(0, 0, -cisD * 0.5);

  // Back semicircular tympanum closing the rear of the barrel vault
  const backArchShape = new THREE.Shape();
  backArchShape.absarc(0, 0, innerR, 0, Math.PI, false);
  backArchShape.closePath();
  const backArchGeo = new THREE.ShapeGeometry(backArchShape, 18);

  const waterH = 1.22;
  const waterVolGeo = new THREE.BoxGeometry(cisW - 0.78, waterH, cisD - 0.42);
  const neckH = Math.max(0.35, Math.abs(cisVaultSpringY + outerR - subBaseY1) + 0.38);
  const neckGeo = new THREE.CylinderGeometry(0.38, 0.44, neckH, 16);
  geometries.push(
    sideWallGeo,
    backWallGeo,
    floorGeo,
    innerPlasterSideGeo,
    innerPlasterBackGeo,
    vaultGeo,
    backArchGeo,
    waterVolGeo,
    neckGeo,
  );

  for (const sx of [-1, 1]) {
    const sw = new THREE.Mesh(sideWallGeo, palette.foundationStone);
    sw.position.set(sx * (cisW * 0.5 - 0.16), cisWallMidY, 0);
    enableShadows(sw);
    cisGroup.add(sw);

    const pl = new THREE.Mesh(innerPlasterSideGeo, hydraulicPlasterMat);
    pl.position.set(sx * (cisW * 0.5 - 0.35), cisWallMidY, 0.14);
    cisGroup.add(pl);
  }
  const bw = new THREE.Mesh(backWallGeo, palette.foundationStone);
  bw.position.set(0, cisWallMidY, -cisD * 0.5 + 0.16);
  const bPlaster = new THREE.Mesh(innerPlasterBackGeo, hydraulicPlasterMat);
  bPlaster.position.set(0, cisWallMidY, -cisD * 0.5 + 0.35);
  const backArch = new THREE.Mesh(backArchGeo, hydraulicPlasterMat);
  backArch.position.set(0, cisVaultSpringY, -cisD * 0.5 + 0.36);
  const fl = new THREE.Mesh(floorGeo, palette.stoneDark);
  fl.position.set(0, cisFloorY, 0);
  const vault = new THREE.Mesh(vaultGeo, palette.stonePrimary);
  vault.position.set(0, cisVaultSpringY, 0);
  enableShadows(vault);
  const waterVol = new THREE.Mesh(waterVolGeo, palette.fountainWater);
  waterVol.position.set(0, cisWallBotY + waterH * 0.5 + 0.02, 0.14);
  const neck = new THREE.Mesh(neckGeo, palette.stoneAccent);
  neck.position.set(0, subBaseY1 - neckH * 0.5 + 0.12, -0.15);

  // Terracotta rainwater catchment pipe feeding cleanly into the cistern from the courtyard sub-base
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.7, -0.35, -cisD * 0.5 - 0.85),
    new THREE.Vector3(0.45, -0.68, -cisD * 0.5 - 0.25),
    new THREE.Vector3(0.28, -1.05, -0.25),
  ]);
  const pipeGeo = new THREE.TubeGeometry(pipeCurve, 12, 0.09, 8, false);
  geometries.push(pipeGeo);
  const pipe = new THREE.Mesh(pipeGeo, palette.terracottaPot);
  cisGroup.add(bw, bPlaster, backArch, fl, vault, waterVol, neck, pipe);
  group.add(cisGroup);

  // 4) Flush Cutaway Stone Well Shaft (Bi'r) & Limestone Aquifer Seam on South-East Face
  if (hasWellAndCistern) {
    const shaftTop = subBaseY1 + 0.18;
    const shaftBot = yBounds[3].y0 - 0.85;
    const shaftPts = [
      new THREE.Vector2(0.68, shaftBot),
      new THREE.Vector2(wellR, shaftBot),
      new THREE.Vector2(wellR - 0.04, shaftTop),
      new THREE.Vector2(0.66, shaftTop),
      new THREE.Vector2(0.68, shaftBot),
    ];
    // Open half-section facing South (+Z) so the interior masonry rings & water column are crystal-clear!
    const shaftGeo = new THREE.LatheGeometry(shaftPts, 20, Math.PI * 0.5, Math.PI);
    const wellWaterH = 1.25;
    const wellWaterGeo = new THREE.CylinderGeometry(0.64, 0.65, wellWaterH, 16, 1, false, Math.PI * 0.5, Math.PI);
    // Horizontal groundwater aquifer lens glowing cleanly along the bottom bedrock face!
    const aquiferGeo = new THREE.BoxGeometry(Math.min(5.2, blockW * 0.28), 0.52, 0.36);
    geometries.push(shaftGeo, wellWaterGeo, aquiferGeo);

    const shaft = new THREE.Mesh(shaftGeo, palette.foundationStone);
    shaft.position.set(wellX, 0, wellCenterZ);
    enableShadows(shaft, true, true);

    const wellWater = new THREE.Mesh(wellWaterGeo, palette.streamWater);
    wellWater.position.set(wellX, shaftBot + wellWaterH * 0.5, wellCenterZ);

    const aquifer = new THREE.Mesh(aquiferGeo, aquiferMat);
    aquifer.position.set(wellX, shaftBot - 0.22, wellFrontZ - 0.14);
    group.add(shaft, wellWater, aquifer);
  }

  // 5) Organic Tree Root Systems & Embedded Limestone Boulders cleanly hugging the solid soil section faces
  const rootSpots: Array<[number, number, number]> = [
    [xMin + 0.06, -depth * 0.18, -1],
    [xMin + 0.06, depth * 0.36, -1],
    [xMax - 0.06, -depth * 0.12, 1],
    [xMax - 0.06, depth * 0.38, 1],
  ];
  for (let i = 0; i < rootSpots.length; i++) {
    const [rx, rz, sideSign] = rootSpots[i];
    const tapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx, subBaseY1, rz),
      new THREE.Vector3(rx + sideSign * 0.05, subBaseY1 - 0.85, rz + 0.12),
      new THREE.Vector3(rx + sideSign * 0.02, subBaseY1 - 1.75, rz - 0.08),
    ]);
    const tapGeo = new THREE.TubeGeometry(tapCurve, 8, 0.075, 6, false);
    geometries.push(tapGeo);
    group.add(new THREE.Mesh(tapGeo, palette.rootBark));

    for (let b = 0; b < 3; b++) {
      const zSpread = (b - 1) * 0.85;
      const rDepth = 0.95 + (b % 2) * 0.48;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(rx, subBaseY1 - 0.08, rz),
        new THREE.Vector3(rx + sideSign * 0.06, subBaseY1 - rDepth * 0.5, rz + zSpread * 0.55),
        new THREE.Vector3(rx + sideSign * 0.03, subBaseY1 - rDepth, rz + zSpread),
      ]);
      const rGeo = new THREE.TubeGeometry(curve, 7, 0.048 - b * 0.006, 6, false);
      geometries.push(rGeo);
      group.add(new THREE.Mesh(rGeo, palette.rootBark));
    }
  }

  // Sculpted limestone strata boulders embedded naturally in the South, West & East cut faces
  const rockGeo = new THREE.DodecahedronGeometry(0.36, 1);
  geometries.push(rockGeo);
  const rockCoords: Array<[number, number, number, number]> = [
    [centerStripMidX - 1.1, yBounds[1].yMid, zMax + 0.02, 1.05],
    [centerStripMidX + 1.35, yBounds[2].yMid, zMax + 0.02, 1.25],
    [xMin - 0.02, yBounds[1].yMid, depth * 0.12, 1.1],
    [xMin - 0.02, yBounds[2].yMid, -depth * 0.25, 1.3],
    [xMax + 0.02, yBounds[1].yMid, depth * 0.05, 1.0],
    [xMax + 0.02, yBounds[2].yMid, -depth * 0.2, 1.22],
  ];
  for (const [bx, by, bz, sc] of rockCoords) {
    const boulder = new THREE.Mesh(rockGeo, palette.boulderLimestone);
    boulder.position.set(bx, by, bz);
    boulder.scale.set(sc * 1.15, sc * 0.72, sc * 0.85);
    boulder.rotation.set(bx * 0.4, by * 0.8, bz * 0.3);
    enableShadows(boulder, true, true);
    group.add(boulder);
  }

  // 6) Crisp Geological Horizon Rules around the Monolith Perimeter & Bilingual Depth Datum Ruler
  const strataLineMat = new THREE.LineBasicMaterial({
    color: 0x261d15,
    transparent: true,
    opacity: 0.62,
  });
  const datumLineMat = new THREE.LineBasicMaterial({
    color: 0xb85d38,
    transparent: true,
    opacity: 0.92,
  });
  materials.push(strataLineMat, datumLineMat);

  // Horizontal bedding lines wrapping the West, East, and North faces cleanly
  for (let i = 0; i < yBounds.length - 1; i++) {
    const sy = yBounds[i].y1;
    const perimPts = [
      new THREE.Vector3(xMin - 0.02, sy, zMax + 0.02),
      new THREE.Vector3(xMin - 0.02, sy, zMin - 0.02),
      new THREE.Vector3(xMax + 0.02, sy, zMin - 0.02),
      new THREE.Vector3(xMax + 0.02, sy, zMax + 0.02),
    ];
    const pGeo = new THREE.BufferGeometry().setFromPoints(perimPts);
    geometries.push(pGeo);
    group.add(new THREE.Line(pGeo, strataLineMat));
  }

  // Vertical Geological Depth Datum Bar cleanly anchored at Front-West corner of the courtyard plinth
  const rulerX = xMin - 0.42;
  const rulerZ = zMax + 0.16;
  const vAxisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(rulerX, 0, rulerZ),
    new THREE.Vector3(rulerX, bottomY, rulerZ),
  ]);
  geometries.push(vAxisGeo);
  group.add(new THREE.Line(vAxisGeo, datumLineMat));

  // ±0.00m Ground Datum Tick + Badge
  const zeroTickGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(rulerX - 0.32, 0, rulerZ),
    new THREE.Vector3(rulerX + 0.42, 0, rulerZ),
  ]);
  geometries.push(zeroTickGeo);
  group.add(new THREE.Line(zeroTickGeo, datumLineMat));
  const zeroBadge = createDimensionBadgeSprite(
    isHe ? 'מפלס קרקע 0.00± מ׳' : 'GROUND ±0.00 m',
    '#1d6a7a',
    textures,
    materials,
    { compact: true, darkBg: true },
  );
  zeroBadge.position.set(rulerX - 1.65, 0.05, rulerZ);
  group.add(zeroBadge);

  // Strata depth badges & ticks
  for (let i = 0; i < layerDefs.length; i++) {
    const tickY = yBounds[i].y1;
    const tGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(rulerX - 0.26, tickY, rulerZ),
      new THREE.Vector3(rulerX + 0.38, tickY, rulerZ),
    ]);
    geometries.push(tGeo);
    group.add(new THREE.Line(tGeo, datumLineMat));

    const badge = createDimensionBadgeSprite(
      isHe ? layerDefs[i].labelHe : layerDefs[i].labelEn,
      layerDefs[i].accent,
      textures,
      materials,
      { compact: true },
    );
    badge.position.set(rulerX - 1.75, yBounds[i].yMid, rulerZ);
    group.add(badge);
  }

  return {
    group,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}

export interface DimensionRig {
  group: THREE.Group;
  dimsGroup: THREE.Group;
  labelsGroup: THREE.Group;
  dispose: () => void;
}

/**
 * Renders museum-grade Swiss architectural drafting sprites:
 * - High-DPI (2x supersampled) typography with clean tabular figures
 * - Hairline 1.5px rules and translucent warm vellum plate (never chunky boxes)
 * - Subtle left/right accent bar for immediate architectural hierarchy
 */
function createDimensionBadgeSprite(
  label: string,
  accentHex: string,
  textures: THREE.Texture[],
  materials: THREE.Material[],
  options?: {
    sublabel?: string;
    darkBg?: boolean;
    compact?: boolean;
    variant?: 'dimension' | 'callout';
  },
): THREE.Sprite {
  const compact = options?.compact ?? false;
  const variant = options?.variant ?? 'dimension';
  const darkBg = options?.darkBg ?? false;
  const hasSub = Boolean(options?.sublabel);

  // Measure crisp text width on an offscreen 2x high-DPI canvas
  const fontSize = compact ? 30 : variant === 'dimension' ? 34 : 30;
  const subFontSize = 20;
  const fontFamily =
    variant === 'dimension'
      ? '"JetBrains Mono", "SFMono-Regular", ui-monospace, "Segoe UI", system-ui, sans-serif'
      : '"Plus Jakarta Sans", "Assistant", "Heebo", system-ui, -apple-system, sans-serif';

  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = `600 ${fontSize}px ${fontFamily}`;
  const mainW = probe.measureText(label).width;
  let subW = 0;
  if (hasSub && options?.sublabel) {
    probe.font = `500 ${subFontSize}px ${fontFamily}`;
    subW = probe.measureText(options.sublabel).width;
  }

  const padX = compact ? 24 : 32;
  const cw = Math.max(compact ? 148 : 210, Math.min(540, Math.ceil(Math.max(mainW, subW) + padX * 2)));
  const ch = hasSub ? 104 : compact ? 68 : 78;

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  const inset = 6;
  const bx = inset;
  const by = inset;
  const bw = cw - inset * 2;
  const bh = ch - inset * 2;

  // Translucent warm vellum drafting plate or deep charcoal architectural tag
  ctx.fillStyle = darkBg ? 'rgba(20, 23, 28, 0.88)' : 'rgba(252, 250, 246, 0.91)';
  ctx.fillRect(bx, by, bw, bh);

  // Delicate architectural hairline perimeter border
  ctx.strokeStyle = darkBg ? 'rgba(255, 255, 255, 0.22)' : 'rgba(24, 27, 32, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

  // Crisp 5px Swiss architectural accent rule on left edge
  ctx.fillStyle = accentHex;
  ctx.fillRect(bx, by, 6, bh);

  // Primary label
  ctx.fillStyle = darkBg ? '#f7f4ee' : '#181b20';
  ctx.font = `600 ${fontSize}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mainY = hasSub ? ch * 0.39 : ch * 0.51;
  ctx.fillText(label, cw / 2 + 2, mainY);

  // Optional secondary technical micro-line
  if (hasSub && options?.sublabel) {
    ctx.fillStyle = darkBg ? 'rgba(235, 230, 220, 0.72)' : 'rgba(92, 98, 108, 0.92)';
    ctx.font = `500 ${subFontSize}px ${fontFamily}`;
    ctx.fillText(options.sublabel, cw / 2 + 2, ch * 0.73);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  textures.push(tex);

  const mat = new THREE.SpriteMaterial({
    map: tex,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  materials.push(mat);

  const sprite = new THREE.Sprite(mat);
  // Refined world scale so labels read clearly like ArchiCAD / Rhino technical annotations without clutter
  const scaleFactor = compact ? 0.0052 : variant === 'dimension' ? 0.0056 : 0.0051;
  sprite.scale.set(cw * scaleFactor, ch * scaleFactor, 1);
  sprite.renderOrder = 950;
  return sprite;
}

/**
 * Builds crisp Live 3D Architectural CAD Dimension Chains (Width, Wings, Liwan Span, Depth, Height, Wall Thickness)
 * in `dimsGroup`, and refined bilingual Room & Site Callouts in `labelsGroup` (independently toggleable).
 */
export function build3dDimensionRig(
  config: LiwanConfig,
  derived: ParametricDerivedSpecs,
  lang: 'en' | 'he' = 'en',
): DimensionRig {
  const group = new THREE.Group();
  group.name = '__3d_dimensions__';

  const dimsGroup = new THREE.Group();
  dimsGroup.name = '__3d_dims_chains__';
  const labelsGroup = new THREE.Group();
  labelsGroup.name = '__3d_room_labels__';
  group.add(dimsGroup, labelsGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const {
    width,
    depth,
    floorHeight,
    stories,
    wallThickness,
    hasExternalStairs,
    hasPorticoColumns,
    hasBalcony,
    eraMode,
    hasVegetableGarden,
    hasWellAndCistern,
    hasCourtyardTabun,
  } = config;
  const wt = wallThickness ?? 0.65;
  const { liwanWidth, wingWidth, totalHeight } = derived;
  const dimY = 0.14;
  const isHe = lang === 'he';
  const isToday = eraMode === 'today';

  const mainLineMat = new THREE.LineBasicMaterial({
    color: 0x1e232a,
    transparent: true,
    opacity: 0.78,
  });
  const extLineMat = new THREE.LineBasicMaterial({
    color: 0x626973,
    transparent: true,
    opacity: 0.42,
  });
  const accentLineMat = new THREE.LineBasicMaterial({
    color: 0xb85d38,
    transparent: true,
    opacity: 0.88,
  });
  const calloutPinMat = new THREE.LineBasicMaterial({
    color: 0x2a6f82,
    transparent: true,
    opacity: 0.56,
  });
  const dotMat = new THREE.MeshBasicMaterial({
    color: 0xb85d38,
    transparent: true,
    opacity: 0.9,
  });
  const pinDotGeo = new THREE.SphereGeometry(0.075, 8, 8);
  geometries.push(pinDotGeo);
  materials.push(mainLineMat, extLineMat, accentLineMat, calloutPinMat, dotMat);

  const addSeg = (
    target: THREE.Group,
    a: THREE.Vector3,
    b: THREE.Vector3,
    mat: THREE.Material = mainLineMat,
  ) => {
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    geometries.push(g);
    target.add(new THREE.Line(g, mat));
  };

  // Classic 45-degree architectural drafting slash tick
  const addTickXZ = (x: number, z: number, mat: THREE.Material = accentLineMat) => {
    addSeg(
      dimsGroup,
      new THREE.Vector3(x - 0.18, dimY, z - 0.18),
      new THREE.Vector3(x + 0.18, dimY, z + 0.18),
      mat,
    );
  };

  const addCalloutTag = (
    text: string,
    x: number,
    baseY: number,
    z: number,
    liftY: number,
    accentHex: string,
    darkBg = false,
  ) => {
    addSeg(labelsGroup, new THREE.Vector3(x, baseY, z), new THREE.Vector3(x, liftY - 0.24, z), calloutPinMat);
    const dot = new THREE.Mesh(pinDotGeo, dotMat);
    dot.position.set(x, baseY, z);
    labelsGroup.add(dot);

    const badge = createDimensionBadgeSprite(text, accentHex, textures, materials, {
      darkBg,
      variant: 'callout',
    });
    badge.position.set(x, liftY, z);
    labelsGroup.add(badge);
  };

  const frontBase = depth / 2 + (hasPorticoColumns ? 3.2 : hasBalcony ? 2.4 : 1.5);
  const subChainZ = frontBase + 1.15;
  const totalChainZ = frontBase + 2.35;
  const rightChainX = width / 2 + (hasExternalStairs ? 3.2 : 2.1);

  // 1) Front Sub-Chain: Left Wing · Central Liwan · Right Wing
  const xPts = [-width / 2, -liwanWidth / 2, liwanWidth / 2, width / 2];
  addSeg(dimsGroup, new THREE.Vector3(-width / 2, dimY, subChainZ), new THREE.Vector3(width / 2, dimY, subChainZ));
  for (const xp of xPts) {
    addSeg(
      dimsGroup,
      new THREE.Vector3(xp, dimY, depth / 2 + 0.28),
      new THREE.Vector3(xp, dimY, totalChainZ + 0.28),
      extLineMat,
    );
    addTickXZ(xp, subChainZ);
  }

  const liwanBadge = createDimensionBadgeSprite(
    isHe ? `ליוואן ${liwanWidth.toFixed(1)} מ׳` : `LIWAN ${liwanWidth.toFixed(1)} m`,
    '#2a6f82',
    textures,
    materials,
    { compact: true },
  );
  liwanBadge.position.set(0, dimY + 0.36, subChainZ);
  dimsGroup.add(liwanBadge);

  const leftWingBadge = createDimensionBadgeSprite(`${wingWidth.toFixed(1)} m`, '#5c626c', textures, materials, {
    compact: true,
  });
  leftWingBadge.position.set(-(liwanWidth + wingWidth) / 2, dimY + 0.36, subChainZ);
  dimsGroup.add(leftWingBadge);

  const rightWingBadge = createDimensionBadgeSprite(`${wingWidth.toFixed(1)} m`, '#5c626c', textures, materials, {
    compact: true,
  });
  rightWingBadge.position.set((liwanWidth + wingWidth) / 2, dimY + 0.36, subChainZ);
  dimsGroup.add(rightWingBadge);

  // 2) Front Outer Total Width Chain
  addSeg(
    dimsGroup,
    new THREE.Vector3(-width / 2, dimY, totalChainZ),
    new THREE.Vector3(width / 2, dimY, totalChainZ),
    accentLineMat,
  );
  addTickXZ(-width / 2, totalChainZ);
  addTickXZ(width / 2, totalChainZ);
  const widthBadge = createDimensionBadgeSprite(
    isHe ? `רוחב ${width.toFixed(1)} מ׳` : `W ${width.toFixed(1)} m`,
    '#b85d38',
    textures,
    materials,
  );
  widthBadge.position.set(0, dimY + 0.42, totalChainZ);
  dimsGroup.add(widthBadge);

  // 3) Right Elevation Total Depth Chain
  addSeg(
    dimsGroup,
    new THREE.Vector3(rightChainX, dimY, -depth / 2),
    new THREE.Vector3(rightChainX, dimY, depth / 2),
    accentLineMat,
  );
  addSeg(
    dimsGroup,
    new THREE.Vector3(width / 2 + 0.28, dimY, -depth / 2),
    new THREE.Vector3(rightChainX + 0.28, dimY, -depth / 2),
    extLineMat,
  );
  addSeg(
    dimsGroup,
    new THREE.Vector3(width / 2 + 0.28, dimY, depth / 2),
    new THREE.Vector3(rightChainX + 0.28, dimY, depth / 2),
    extLineMat,
  );
  addTickXZ(rightChainX, -depth / 2);
  addTickXZ(rightChainX, depth / 2);
  const depthBadge = createDimensionBadgeSprite(
    isHe ? `עומק ${depth.toFixed(1)} מ׳` : `D ${depth.toFixed(1)} m`,
    '#b85d38',
    textures,
    materials,
  );
  depthBadge.position.set(rightChainX, dimY + 0.42, 0);
  dimsGroup.add(depthBadge);

  // 4) Vertical Elevation Height Chain along Front-West Corner
  const hX = -width / 2 - 2.05;
  const hZ = depth / 2 + 0.32;
  const wallH = stories * floorHeight;
  addSeg(dimsGroup, new THREE.Vector3(hX, 0, hZ), new THREE.Vector3(hX, totalHeight, hZ), accentLineMat);
  for (let s = 0; s <= stories; s++) {
    const sy = s * floorHeight;
    addSeg(dimsGroup, new THREE.Vector3(-width / 2 - 0.14, sy, hZ), new THREE.Vector3(hX - 0.22, sy, hZ), extLineMat);
    addSeg(dimsGroup, new THREE.Vector3(hX - 0.16, sy - 0.15, hZ), new THREE.Vector3(hX + 0.16, sy + 0.15, hZ), accentLineMat);
  }
  if (totalHeight > wallH + 0.25) {
    addSeg(
      dimsGroup,
      new THREE.Vector3(-width / 2 - 0.14, totalHeight, hZ),
      new THREE.Vector3(hX - 0.22, totalHeight, hZ),
      extLineMat,
    );
    addSeg(
      dimsGroup,
      new THREE.Vector3(hX - 0.16, totalHeight - 0.15, hZ),
      new THREE.Vector3(hX + 0.16, totalHeight + 0.15, hZ),
      accentLineMat,
    );
  }

  const heightBadge = createDimensionBadgeSprite(
    isHe ? `גובה ${totalHeight.toFixed(1)} מ׳` : `H ${totalHeight.toFixed(1)} m`,
    '#181b20',
    textures,
    materials,
  );
  heightBadge.position.set(hX - 0.32, totalHeight * 0.62, hZ);
  dimsGroup.add(heightBadge);

  const floorBadge = createDimensionBadgeSprite(
    isHe ? `${floorHeight.toFixed(1)} מ׳/קומה` : `${floorHeight.toFixed(1)} m/fl`,
    '#2a6f82',
    textures,
    materials,
    { compact: true },
  );
  floorBadge.position.set(hX - 0.25, floorHeight * 0.48, hZ);
  dimsGroup.add(floorBadge);

  // 5) Live Parametric Masonry Wall Thickness Callout (front-east stone corner)
  const wtCornerX = width / 2;
  const wtCornerY = Math.min(floorHeight * 0.68, 2.55);
  const wtCornerZ = depth / 2 + 0.06;
  // Bracket showing exact outer-to-inner stone wall thickness t
  addSeg(
    dimsGroup,
    new THREE.Vector3(wtCornerX - wt, wtCornerY, wtCornerZ + 0.22),
    new THREE.Vector3(wtCornerX, wtCornerY, wtCornerZ + 0.22),
    accentLineMat,
  );
  addSeg(
    dimsGroup,
    new THREE.Vector3(wtCornerX - wt, wtCornerY - 0.14, wtCornerZ + 0.22),
    new THREE.Vector3(wtCornerX - wt, wtCornerY + 0.14, wtCornerZ + 0.22),
    accentLineMat,
  );
  addSeg(
    dimsGroup,
    new THREE.Vector3(wtCornerX, wtCornerY - 0.14, wtCornerZ + 0.22),
    new THREE.Vector3(wtCornerX, wtCornerY + 0.14, wtCornerZ + 0.22),
    accentLineMat,
  );
  addSeg(
    dimsGroup,
    new THREE.Vector3(wtCornerX, wtCornerY, wtCornerZ + 0.22),
    new THREE.Vector3(wtCornerX + 1.15, wtCornerY + 0.55, wtCornerZ + 0.55),
    calloutPinMat,
  );
  const wallThickBadge = createDimensionBadgeSprite(
    isHe ? `עובי קיר ${wt.toFixed(2)} מ׳` : `WALL t = ${wt.toFixed(2)} m`,
    '#b85d38',
    textures,
    materials,
    { compact: true },
  );
  wallThickBadge.position.set(wtCornerX + 1.65, wtCornerY + 0.68, wtCornerZ + 0.62);
  dimsGroup.add(wallThickBadge);

  // 6) Refined Bilingual 3D Room & Site Callout Texts (in separate labelsGroup so user can toggle cleanly!)
  const wingCenterX = liwanWidth / 2 + wingWidth / 2;
  const topFloorBase = (stories - 1) * floorHeight + 0.4;
  const calloutRoofLift = totalHeight + 1.35;

  addCalloutTag(
    isHe
      ? isToday
        ? 'ליוואן · סלון ואוכל'
        : 'ליוואן · אולם ודיוואן'
      : isToday
        ? 'LIWAN · LIVING & DINING'
        : 'LIWAN · CENTRAL HALL',
    0,
    topFloorBase,
    0,
    calloutRoofLift + 0.52,
    '#b85d38',
    true,
  );

  // Rear-Left Wing: Kitchen (Today) / Hearth & Store (Then)
  addCalloutTag(
    isHe
      ? isToday
        ? 'מטבח מודרני'
        : 'חדר משפחה ואחסון'
      : isToday
        ? 'MODERN KITCHEN'
        : 'FAMILY & HEARTH',
    -wingCenterX,
    topFloorBase,
    -depth * 0.25,
    calloutRoofLift,
    '#2a6f82',
  );

  // Rear-Right Wing: Bathroom & WC (Today) / Washing Alcove & Chamber (Then)
  addCalloutTag(
    isHe
      ? isToday
        ? 'שירותים ורחצה'
        : 'חדר אירוח ורחצה'
      : isToday
        ? 'BATHROOM & WC'
        : 'GUEST CHAMBER',
    wingCenterX,
    topFloorBase,
    -depth * 0.25,
    calloutRoofLift,
    '#2a6f82',
  );

  // Front Wings: Bedrooms
  addCalloutTag(
    isHe ? 'חדר שינה ראשי' : 'MASTER BEDROOM',
    -wingCenterX,
    topFloorBase,
    depth * 0.26,
    calloutRoofLift - 0.42,
    '#4e545e',
  );
  addCalloutTag(
    isHe ? 'חדר שינה' : 'BEDROOM',
    wingCenterX,
    topFloorBase,
    depth * 0.26,
    calloutRoofLift - 0.42,
    '#4e545e',
  );

  // Key Site Callouts (Courtyard, Tabun, Well, Garden, Approach Road)
  if (hasCourtyardTabun) {
    addCalloutTag(
      isHe ? 'טאבון חצר' : 'TABUN OVEN',
      -width / 2 - 3.0,
      0.5,
      depth * 0.25,
      2.45,
      '#8d4021',
    );
  }
  if (hasWellAndCistern) {
    addCalloutTag(
      isHe ? 'באר מים' : 'STONE WELL',
      width / 2 + 4.3,
      0.5,
      depth / 2 + 3.4,
      2.95,
      '#2b7a94',
    );
  }
  if (hasVegetableGarden) {
    addCalloutTag(
      isHe ? 'גן ירק · בוסתן' : 'VEGETABLE GARDEN',
      -width / 2 - 7.4,
      0.2,
      depth * 0.2,
      2.15,
      '#4f7a38',
    );
  }
  addCalloutTag(
    isHe
      ? isToday
        ? 'כביש גישה ומדרכה'
        : 'דרך כפרית ושביל אבן'
      : isToday
        ? 'ASPHALT ROAD & WALK'
        : 'VILLAGE LANE & PATH',
    0,
    0.1,
    depth / 2 + 12.6,
    1.95,
    '#181b20',
  );

  return {
    group,
    dimsGroup,
    labelsGroup,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
