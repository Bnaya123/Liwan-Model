import * as THREE from 'three';
import type { LiwanConfig, SunSeason } from '../types/liwan';
import type { MaterialPalette } from './textures';

function enableShadows(mesh: THREE.Object3D, cast = true, receive = true) {
  if (mesh instanceof THREE.Mesh) {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
  }
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Tags a group and all its descendant meshes as a live-draggable 3D scene object.
 */
export function tagMovable(root: THREE.Object3D, id: string) {
  root.userData.movableId = id;
  root.userData.movableRoot = true;
  root.traverse((child) => {
    child.userData.movableId = id;
  });
}

/**
 * Resolves a site object's world (x, z) taking into account any live user drag offset
 * while guaranteeing it never ends up inside the house walls when house dimensions change.
 */
export function resolveSitePos(
  id: string,
  defaultX: number,
  defaultZ: number,
  config: LiwanConfig,
  clearanceMargin = 1.6,
): { x: number; z: number } {
  const custom = config.objectOffsets?.[id];
  let x = custom ? custom.x : defaultX;
  let z = custom ? custom.z : defaultZ;

  // Keep every site object outside the building footprint (even if width/depth grew!)
  const minX = config.width / 2 + (config.hasExternalStairs ? 1.5 : 0.4) + clearanceMargin;
  const minZFront =
    config.depth / 2 + (config.hasPorticoColumns ? 2.4 : config.hasBalcony ? 1.4 : 0.4) + clearanceMargin;
  const minZBack = config.depth / 2 + 0.5 + clearanceMargin;

  if (Math.abs(x) < minX && z > -minZBack && z < minZFront) {
    // Push radially out to the nearest exterior side cleanly
    const dx = minX - Math.abs(x);
    const dzFront = minZFront - z;
    const dzBack = z + minZBack;
    if (dx <= dzFront && dx <= dzBack) {
      x = (x >= 0 ? 1 : -1) * minX;
    } else if (dzFront <= dzBack) {
      z = minZFront;
    } else {
      z = -minZBack;
    }
  }

  return { x, z };
}

/**
 * Generates an organically perturbed smooth boulder / canopy geometry (never sharp or boxy).
 */
export function createOrganicBlobGeometry(
  radius: number,
  detail: number,
  seed: number,
  squashY = 0.85,
  noiseAmp = 0.14,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 2.7 + seed) * Math.cos(y * 3.1 - seed * 0.7) * Math.sin(z * 2.4 + seed * 1.3);
    const scale = 1 + n * noiseAmp;
    pos.setXYZ(i, x * scale, y * scale * squashY, z * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds organic flaring surface roots gripping the terrain around a tree trunk base
 * (extends -0.45m below local ground so trees NEVER float even on steep slopes).
 */
export function addSurfaceRoots(
  parent: THREE.Group,
  trunkRadius: number,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  rand: () => number,
  rootCount = 4,
) {
  for (let r = 0; r < rootCount; r++) {
    const ang = (r / rootCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    const reach = trunkRadius * (3.1 + rand() * 1.4);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * trunkRadius * 0.35, 0.34, Math.sin(ang) * trunkRadius * 0.35),
      new THREE.Vector3(Math.cos(ang) * reach * 0.58, 0.08, Math.sin(ang) * reach * 0.58),
      new THREE.Vector3(Math.cos(ang) * reach, -0.34, Math.sin(ang) * reach),
    ]);
    const rGeo = new THREE.TubeGeometry(curve, 6, trunkRadius * 0.36, 5, false);
    geometries.push(rGeo);
    const rMesh = new THREE.Mesh(rGeo, palette.rootBark);
    enableShadows(rMesh);
    parent.add(rMesh);
  }
}

/**
 * Sculpted multi-branch organic tree (olive, pomegranate, almond blossom, or citrus)
 * with exposed surface roots and full 4-season foliage/blossom/fruit/bare-winter behavior.
 */
export function createSculptedFruitTree(
  kind: 'olive' | 'pomegranate' | 'almond' | 'citrus',
  season: SunSeason,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  rand: () => number,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const isDeciduous = kind === 'almond' || kind === 'pomegranate';

  // Curved organic main trunk descending -0.42m into soil so it never floats on slopes
  const leanX = (rand() - 0.5) * 0.35;
  const leanZ = (rand() - 0.5) * 0.35;
  const trunkH = kind === 'olive' ? 2.15 : kind === 'almond' ? 2.45 : 1.75;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.42, 0),
    new THREE.Vector3(0, 0.12, 0),
    new THREE.Vector3(leanX * 0.45, trunkH * 0.48, leanZ * 0.45),
    new THREE.Vector3(leanX, trunkH, leanZ),
  ]);
  const trunkR = kind === 'olive' ? 0.22 : 0.14;
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 10, trunkR, 8, false);
  geometries.push(trunkGeo);
  const trunk = new THREE.Mesh(trunkGeo, palette.treeBark);
  enableShadows(trunk);
  g.add(trunk);

  // Exposed surface roots gripping the ground
  addSurfaceRoots(g, trunkR, palette, geometries, rand, kind === 'olive' ? 5 : 4);

  // Choose seasonal foliage material
  let foliageMat: THREE.Material =
    kind === 'olive'
      ? palette.oliveFoliage
      : kind === 'citrus'
        ? palette.cypressFoliage
        : palette.herbGreen;

  if (isDeciduous && season === 'autumn') {
    foliageMat = palette.autumnFoliage;
  }

  const isBareWinter = isDeciduous && season === 'winter';
  const canopyGeo = createOrganicBlobGeometry(
    kind === 'olive' ? 0.96 : 0.78,
    2,
    Math.floor(rand() * 100),
    0.76,
    0.16,
  );
  geometries.push(canopyGeo);

  const boughCount = 3;
  const blossomGeo = new THREE.SphereGeometry(0.14, 7, 6);
  const fruitGeo = new THREE.SphereGeometry(0.095, 7, 5);
  geometries.push(blossomGeo, fruitGeo);

  for (let b = 0; b < boughCount; b++) {
    const ang = (b / boughCount) * Math.PI * 2 + rand() * 0.6;
    const tipX = leanX + Math.cos(ang) * (0.85 + rand() * 0.35);
    const tipY = trunkH + 0.65 + rand() * 0.35;
    const tipZ = leanZ + Math.sin(ang) * (0.85 + rand() * 0.35);

    const boughCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(leanX * 0.85, trunkH * 0.82, leanZ * 0.85),
      new THREE.Vector3((leanX + tipX) * 0.5, trunkH + 0.32, (leanZ + tipZ) * 0.5),
      new THREE.Vector3(tipX, tipY, tipZ),
    ]);
    const bGeo = new THREE.TubeGeometry(boughCurve, 6, trunkR * 0.48, 6, false);
    geometries.push(bGeo);
    const bMesh = new THREE.Mesh(bGeo, palette.treeBark);
    enableShadows(bMesh);
    g.add(bMesh);

    if (isBareWinter) {
      // Sculpted winter secondary twigs for bare deciduous beauty
      for (const tSide of [-1, 1]) {
        const twigCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(tipX, tipY, tipZ),
          new THREE.Vector3(
            tipX + Math.cos(ang + tSide * 0.7) * 0.52,
            tipY + 0.42,
            tipZ + Math.sin(ang + tSide * 0.7) * 0.52,
          ),
        ]);
        const twGeo = new THREE.TubeGeometry(twigCurve, 4, trunkR * 0.2, 5, false);
        geometries.push(twGeo);
        g.add(new THREE.Mesh(twGeo, palette.treeBark));
      }
      continue;
    }

    // Layered soft organic canopy lobes around each branch tip
    const cloud = new THREE.Mesh(canopyGeo, foliageMat);
    cloud.position.set(tipX, tipY + 0.25, tipZ);
    const cScale = 0.85 + rand() * 0.32;
    cloud.scale.set(cScale * 1.15, cScale * 0.82, cScale * 1.15);
    cloud.rotation.y = rand() * Math.PI;
    enableShadows(cloud);
    g.add(cloud);

    // Seasonal blossoms (Spring) or ripe fruit (Summer / Autumn / Winter citrus)
    if (season === 'spring' && (kind === 'almond' || kind === 'pomegranate' || kind === 'citrus')) {
      const count = kind === 'almond' ? 8 : 5;
      for (let f = 0; f < count; f++) {
        const fa = (f / count) * Math.PI * 2 + rand();
        const rOff = 0.65 * cScale;
        const bl = new THREE.Mesh(blossomGeo, palette.almondBlossom);
        bl.position.set(
          tipX + Math.cos(fa) * rOff,
          tipY + 0.14 + (rand() - 0.3) * 0.45,
          tipZ + Math.sin(fa) * rOff,
        );
        g.add(bl);
      }
    } else if (
      (kind === 'pomegranate' && (season === 'summer' || season === 'autumn')) ||
      (kind === 'citrus' && season !== 'spring')
    ) {
      const accentMat =
        kind === 'pomegranate'
          ? palette.pomegranateRed
          : b % 2 === 0
            ? palette.orangeFruit
            : palette.citrusFruit;
      for (let f = 0; f < 4; f++) {
        const fa = (f / 4) * Math.PI * 2 + rand();
        const rOff = 0.62 * cScale;
        const fr = new THREE.Mesh(fruitGeo, accentMat);
        fr.position.set(
          tipX + Math.cos(fa) * rOff,
          tipY + 0.1 + (rand() - 0.3) * 0.45,
          tipZ + Math.sin(fa) * rOff,
        );
        g.add(fr);
      }
    }
  }

  // Crown centerpiece canopy lobe (skipped when bare in winter)
  if (!isBareWinter) {
    const crown = new THREE.Mesh(canopyGeo, foliageMat);
    crown.position.set(leanX, trunkH + 1.15, leanZ);
    crown.scale.set(1.22, 0.78, 1.22);
    enableShadows(crown);
    g.add(crown);
  }

  // Fallen golden autumn leaves ring beneath deciduous trees in Autumn
  if (isDeciduous && season === 'autumn') {
    const leafPatchGeo = new THREE.CylinderGeometry(1.45, 1.55, 0.05, 12);
    geometries.push(leafPatchGeo);
    const fallen = new THREE.Mesh(leafPatchGeo, palette.autumnFoliage);
    fallen.position.set(leanX * 0.4, 0.03, leanZ * 0.4);
    g.add(fallen);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Traditional Levantine Bustan Vegetable Garden (גן ירק):
 * Raised stone-rimmed compost beds with deep grounded masonry skirts (zero floating on slopes),
 * seasonal crops (spring shoots, summer tomatoes/eggplants, autumn harvest, winter dark furrows),
 * curved wooden vine trellis, and live-movable tagging.
 */
export function buildVegetableGarden(
  config: LiwanConfig,
  season: SunSeason,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  getTerrainHeight: (x: number, z: number, cfg: LiwanConfig) => number,
): THREE.Group {
  const group = new THREE.Group();
  const { x: baseX, z: baseZ } = resolveSitePos(
    'garden',
    -config.width / 2 - 8.2,
    config.depth * 0.16,
    config,
    3.2,
  );
  const baseY = getTerrainHeight(baseX, baseZ, config);
  group.position.set(baseX, baseY, baseZ);

  const bedLen = 4.6;
  const bedW = 1.45;
  const bedOffsets = [-1.85, 0, 1.85];

  const curbGeo = new THREE.CapsuleGeometry(0.13, bedLen - 0.1, 4, 8);
  curbGeo.rotateZ(Math.PI / 2);
  const endCurbGeo = new THREE.CapsuleGeometry(0.13, bedW - 0.1, 4, 8);
  endCurbGeo.rotateX(Math.PI / 2);
  // Deep grounded stone plinth under each raised bed so nothing ever floats on slopes!
  const skirtGeo = new THREE.BoxGeometry(bedLen, 0.78, bedW);
  const soilGeo = new THREE.BoxGeometry(bedLen - 0.18, 0.24, bedW - 0.18);
  const leafClusterGeo = createOrganicBlobGeometry(0.24, 1, 14, 0.72, 0.18);
  const tomatoGeo = new THREE.SphereGeometry(0.065, 7, 6);
  const eggplantGeo = new THREE.CapsuleGeometry(0.05, 0.12, 4, 7);
  const stakeGeo = new THREE.CylinderGeometry(0.02, 0.025, 1.25, 6);
  geometries.push(curbGeo, endCurbGeo, skirtGeo, soilGeo, leafClusterGeo, tomatoGeo, eggplantGeo, stakeGeo);

  bedOffsets.forEach((dz, bedIdx) => {
    const localY = getTerrainHeight(baseX, baseZ + dz, config) - baseY;

    // Grounded base skirt extending into the terrain slope
    const skirt = new THREE.Mesh(skirtGeo, palette.stoneDark);
    skirt.position.set(0, localY - 0.26, dz);
    enableShadows(skirt);
    group.add(skirt);

    // Organic rounded stone curbing around each raised garden bed
    for (const s of [-1, 1]) {
      const longCurb = new THREE.Mesh(curbGeo, palette.stonePrimary);
      longCurb.position.set(0, localY + 0.16, dz + s * (bedW * 0.5));
      enableShadows(longCurb);
      group.add(longCurb);

      const shortCurb = new THREE.Mesh(endCurbGeo, palette.stonePrimary);
      shortCurb.position.set(s * (bedLen * 0.5), localY + 0.16, dz);
      enableShadows(shortCurb);
      group.add(shortCurb);
    }

    const soil = new THREE.Mesh(soilGeo, palette.gardenSoil);
    soil.position.set(0, localY + 0.15, dz);
    enableShadows(soil, false, true);
    group.add(soil);

    // Seasonal crops
    const cropScale = season === 'winter' ? 0.52 : season === 'spring' ? 0.82 : 1.0;
    const leafMat = season === 'autumn' && bedIdx < 2 ? palette.autumnFoliage : palette.herbGreen;

    for (let i = 0; i < 6; i++) {
      const px = -bedLen * 0.38 + (i / 5) * (bedLen * 0.76);
      const pz = dz + (i % 2 === 0 ? -0.26 : 0.26);

      if (bedIdx === 0) {
        const stake = new THREE.Mesh(stakeGeo, palette.woodCedar);
        stake.position.set(px, localY + 0.72, pz);
        enableShadows(stake);
        group.add(stake);

        if (season !== 'winter') {
          for (let k = 0; k < 2; k++) {
            const foliage = new THREE.Mesh(leafClusterGeo, leafMat);
            foliage.position.set(px + (k - 0.5) * 0.12, localY + 0.45 + k * 0.34, pz);
            foliage.scale.setScalar(0.88 * cropScale);
            enableShadows(foliage);
            group.add(foliage);

            if (season === 'summer' || season === 'autumn') {
              const tom = new THREE.Mesh(tomatoGeo, palette.tomatoRed);
              tom.position.set(px + 0.14 * (k === 0 ? 1 : -1), localY + 0.48 + k * 0.3, pz + 0.14);
              group.add(tom);
            }
          }
        }
      } else if (bedIdx === 1) {
        if (season !== 'winter') {
          const bush = new THREE.Mesh(leafClusterGeo, season === 'autumn' ? palette.autumnFoliage : palette.oliveFoliage);
          bush.position.set(px, localY + 0.4, pz);
          bush.scale.set(1.12 * cropScale, 0.95 * cropScale, 1.12 * cropScale);
          enableShadows(bush);
          group.add(bush);

          if (season === 'summer') {
            const egg = new THREE.Mesh(eggplantGeo, palette.eggplantPurple);
            egg.position.set(px + 0.12, localY + 0.36, pz + 0.16);
            egg.rotation.z = 0.28;
            group.add(egg);
          }
        }
      } else {
        // Year-round hardy herbs (za'atar, sage, mint, winter greens)
        const rosette = new THREE.Mesh(leafClusterGeo, palette.herbGreen);
        rosette.position.set(px, localY + 0.33, pz);
        rosette.scale.set(1.18 * cropScale, 0.65 * cropScale, 1.18 * cropScale);
        enableShadows(rosette);
        group.add(rosette);
      }
    }
  });

  // Curved wooden arched vine pergola over the garden entrance (grounded -0.35m into soil)
  const archX = bedLen * 0.5 + 0.45;
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(archX, -0.35, -1.3),
    new THREE.Vector3(archX, 1.9, -1.05),
    new THREE.Vector3(archX, 2.45, 0),
    new THREE.Vector3(archX, 1.9, 1.05),
    new THREE.Vector3(archX, -0.35, 1.3),
  ]);
  const archGeo = new THREE.TubeGeometry(archCurve, 20, 0.055, 7, false);
  geometries.push(archGeo);
  for (const dx of [-0.55, 0.55]) {
    const hoop = new THREE.Mesh(archGeo, palette.woodCedar);
    hoop.position.x = dx;
    enableShadows(hoop);
    group.add(hoop);
  }
  if (season !== 'winter') {
    const vineMat = season === 'autumn' ? palette.autumnFoliage : palette.herbGreen;
    for (let i = 0; i < 11; i++) {
      const pt = archCurve.getPoint(0.18 + (i / 10) * 0.64);
      const vineLeaf = new THREE.Mesh(leafClusterGeo, vineMat);
      vineLeaf.position.set(pt.x + (i % 2 === 0 ? -0.35 : 0.35), pt.y + 0.08, pt.z);
      vineLeaf.scale.setScalar(0.85);
      enableShadows(vineLeaf);
      group.add(vineLeaf);
    }
  }

  tagMovable(group, 'garden');
  return group;
}

/**
 * Natural Winding Wadi Brook / Stream (נחל זורם) with animated water ribbon,
 * rounded river stones, cattail reeds, and a deeply anchored arched Levantine stone footbridge.
 */
export function buildFlowingStream(
  config: LiwanConfig,
  season: SunSeason,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  getTerrainHeight: (x: number, z: number, cfg: LiwanConfig) => number,
): THREE.Group {
  const group = new THREE.Group();
  const rand = seededRand(919);

  // Winding stream path sweeping cleanly along east/front landscape outside the courtyard wall
  const startX = config.width / 2 + 11.4;
  const frontZ = config.depth / 2 + 10.6;
  const pts = [
    new THREE.Vector3(startX + 12.0, 0, -config.depth - 14),
    new THREE.Vector3(startX + 5.2, 0, -config.depth * 0.45),
    new THREE.Vector3(startX + 1.4, 0, 1.5),
    new THREE.Vector3(startX - 2.6, 0, frontZ - 0.8),
    new THREE.Vector3(4.5, 0, frontZ + 2.6),
    new THREE.Vector3(-8.5, 0, frontZ + 4.0),
    new THREE.Vector3(-config.width - 14, 0, frontZ + 11.0),
  ];
  for (const p of pts) {
    p.y = getTerrainHeight(p.x, p.z, config) + 0.12;
  }

  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 60;
  // Fuller stream in winter/spring rain seasons, slimmer in dry summer
  const halfW = season === 'winter' ? 1.72 : season === 'spring' ? 1.55 : season === 'summer' ? 1.18 : 1.38;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = curve.getPoint(t);
    curve.getTangent(t, tangent);
    side.crossVectors(tangent, up).normalize();
    const localW = halfW * (0.85 + Math.sin(t * Math.PI * 5) * 0.18);

    const left = center.clone().addScaledVector(side, -localW);
    const right = center.clone().addScaledVector(side, localW);
    const cy = Math.max(
      getTerrainHeight(center.x, center.z, config),
      Math.min(getTerrainHeight(left.x, left.z, config), getTerrainHeight(right.x, right.z, config)),
    );
    left.y = cy + 0.13;
    right.y = cy + 0.13;

    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    uvs.push(t * 7, 0, t * 7, 1);

    if (i < segs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const streamGeo = new THREE.BufferGeometry();
  streamGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  streamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  streamGeo.setIndex(indices);
  streamGeo.computeVertexNormals();
  geometries.push(streamGeo);

  const streamMesh = new THREE.Mesh(streamGeo, palette.streamWater);
  streamMesh.receiveShadow = true;
  group.add(streamMesh);

  // Smooth rounded river pebbles & boulders deeply bedded along both banks
  const pebbleGeo = createOrganicBlobGeometry(0.38, 1, 42, 0.58, 0.18);
  const reedGeo = new THREE.CylinderGeometry(0.018, 0.028, 1.25, 5);
  geometries.push(pebbleGeo, reedGeo);

  const pebbleCount = 78;
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, palette.boulderLimestone, pebbleCount);
  const reedCount = 50;
  const reedMat = season === 'autumn' ? palette.autumnFoliage : palette.herbGreen;
  const reedInst = new THREE.InstancedMesh(reedGeo, reedMat, reedCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  for (let i = 0; i < pebbleCount; i++) {
    const t = (i + rand() * 0.6) / pebbleCount;
    const tc = THREE.MathUtils.clamp(t, 0.02, 0.98);
    const center = curve.getPoint(tc);
    curve.getTangent(tc, tangent);
    side.crossVectors(tangent, up).normalize();
    const bankSign = i % 2 === 0 ? -1 : 1;
    const dist = halfW * (0.92 + rand() * 0.48);
    const rx = center.x + side.x * bankSign * dist;
    const rz = center.z + side.z * bankSign * dist;
    const ry = getTerrainHeight(rx, rz, config) + 0.04;
    const sc = 0.65 + rand() * 1.1;
    dummy.position.set(rx, ry, rz);
    dummy.scale.set(sc * 1.25, sc * 0.72, sc);
    dummy.rotation.set(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.1, 0.12, 0.52 + (rand() - 0.5) * 0.16);
    pebbleInst.setColorAt(i, tint);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  enableShadows(pebbleInst);
  group.add(pebbleInst);

  for (let i = 0; i < reedCount; i++) {
    const t = 0.06 + (i / reedCount) * 0.88;
    const center = curve.getPoint(t);
    curve.getTangent(t, tangent);
    side.crossVectors(tangent, up).normalize();
    const bankSign = i % 2 === 0 ? 1 : -1;
    const dist = halfW * (1.02 + rand() * 0.38);
    const rx = center.x + side.x * bankSign * dist;
    const rz = center.z + side.z * bankSign * dist;
    const ry = getTerrainHeight(rx, rz, config) + 0.45;
    dummy.position.set(rx, ry, rz);
    dummy.scale.set(1, 0.7 + rand() * 0.6, 1);
    dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI, (rand() - 0.5) * 0.22);
    dummy.updateMatrix();
    reedInst.setMatrixAt(i, dummy.matrix);
  }
  reedInst.instanceMatrix.needsUpdate = true;
  reedInst.computeBoundingSphere();
  group.add(reedInst);

  // Graceful Arched Stone Footbridge with deep grounded abutments (-0.65m into banks)
  const bridgeT = 0.62;
  const bridgeCenter = curve.getPoint(bridgeT);
  curve.getTangent(bridgeT, tangent);
  const bridgeAngle = Math.atan2(tangent.x, tangent.z);

  const bridgeGroup = new THREE.Group();
  const bridgeSpan = 4.6;
  const bridgeW = 2.05;
  const archShape = new THREE.Shape();
  archShape.moveTo(-bridgeSpan / 2, -0.65);
  archShape.lineTo(-bridgeSpan / 2, 0.65);
  archShape.quadraticCurveTo(0, 1.45, bridgeSpan / 2, 0.65);
  archShape.lineTo(bridgeSpan / 2, -0.65);
  archShape.lineTo(bridgeSpan * 0.33, -0.65);
  archShape.lineTo(bridgeSpan * 0.33, 0.02);
  archShape.absarc(0, 0.02, bridgeSpan * 0.33, 0, Math.PI, false);
  archShape.lineTo(-bridgeSpan * 0.33, -0.65);
  archShape.closePath();

  const bridgeGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: bridgeW,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  bridgeGeo.translate(0, 0, -bridgeW / 2);
  geometries.push(bridgeGeo);
  const bridgeBody = new THREE.Mesh(bridgeGeo, palette.stonePrimary);
  enableShadows(bridgeBody);
  bridgeGroup.add(bridgeBody);

  const parapetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-bridgeSpan / 2 + 0.15, 0.94, 0),
    new THREE.Vector3(0, 1.54, 0),
    new THREE.Vector3(bridgeSpan / 2 - 0.15, 0.94, 0),
  ]);
  const parapetGeo = new THREE.TubeGeometry(parapetCurve, 14, 0.14, 7, false);
  geometries.push(parapetGeo);
  for (const s of [-1, 1]) {
    const para = new THREE.Mesh(parapetGeo, palette.stoneAccent);
    para.position.z = s * (bridgeW / 2 - 0.14);
    enableShadows(para);
    bridgeGroup.add(para);
  }

  bridgeGroup.position.set(
    bridgeCenter.x,
    getTerrainHeight(bridgeCenter.x, bridgeCenter.z, config) + 0.02,
    bridgeCenter.z,
  );
  bridgeGroup.rotation.y = bridgeAngle;
  group.add(bridgeGroup);

  return group;
}

/**
 * Traditional Levantine Stone Well (באר מים / Bi'r) & Rainwater Cistern (בור מים / Bor Mayim)
 * Both live-movable and grounded with deep stone skirts so they NEVER float on slopes!
 */
export function buildWellAndCistern(
  config: LiwanConfig,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  getTerrainHeight: (x: number, z: number, cfg: LiwanConfig) => number,
): THREE.Group {
  const group = new THREE.Group();

  // 1) Traditional Stone Well (Bi'r)
  const { x: wellX, z: wellZ } = resolveSitePos(
    'well',
    config.width / 2 + 4.3,
    config.depth / 2 + 3.4,
    config,
    1.8,
  );
  const wellY = getTerrainHeight(wellX, wellZ, config);
  const wellGroup = new THREE.Group();

  // Lathe stone wellhead extending down to -0.55m for zero floating on slopes
  const wellPts = [
    new THREE.Vector2(0.92, -0.55),
    new THREE.Vector2(0.88, 0.15),
    new THREE.Vector2(0.76, 0.22),
    new THREE.Vector2(0.74, 0.88),
    new THREE.Vector2(0.84, 0.94),
    new THREE.Vector2(0.84, 1.06),
    new THREE.Vector2(0.62, 1.06),
    new THREE.Vector2(0.58, 0.45),
  ];
  const wellGeo = new THREE.LatheGeometry(wellPts, 20);
  const waterDiscGeo = new THREE.CircleGeometry(0.58, 16);
  waterDiscGeo.rotateX(-Math.PI / 2);
  geometries.push(wellGeo, waterDiscGeo);

  const wellStone = new THREE.Mesh(wellGeo, palette.stonePrimary);
  enableShadows(wellStone);
  const wellWater = new THREE.Mesh(waterDiscGeo, palette.fountainWater);
  wellWater.position.y = 0.56;
  wellGroup.add(wellStone, wellWater);

  const ironArchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.74, 0.96, 0),
    new THREE.Vector3(-0.72, 2.05, 0),
    new THREE.Vector3(0, 2.48, 0),
    new THREE.Vector3(0.72, 2.05, 0),
    new THREE.Vector3(0.74, 0.96, 0),
  ]);
  const ironArchGeo = new THREE.TubeGeometry(ironArchCurve, 22, 0.045, 7, false);
  const rollerGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.38, 10);
  rollerGeo.rotateZ(Math.PI / 2);
  const ropeGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.85, 6);
  const bucketGeo = new THREE.CylinderGeometry(0.18, 0.13, 0.28, 12);
  const troughGeo = new THREE.CapsuleGeometry(0.32, 0.92, 6, 10);
  troughGeo.rotateZ(Math.PI / 2);
  const troughBaseGeo = new THREE.BoxGeometry(1.18, 0.55, 0.52);
  const troughWaterGeo = new THREE.PlaneGeometry(0.82, 0.4);
  troughWaterGeo.rotateX(-Math.PI / 2);
  geometries.push(ironArchGeo, rollerGeo, ropeGeo, bucketGeo, troughGeo, troughBaseGeo, troughWaterGeo);

  const ironArch = new THREE.Mesh(ironArchGeo, palette.wroughtIron);
  enableShadows(ironArch);
  const roller = new THREE.Mesh(rollerGeo, palette.woodCedar);
  roller.position.set(0, 1.98, 0);
  enableShadows(roller);
  const rope = new THREE.Mesh(ropeGeo, palette.ropeHemp);
  rope.position.set(0, 1.56, 0);
  const bucket = new THREE.Mesh(bucketGeo, palette.copperBucket);
  bucket.position.set(0, 1.18, 0);
  enableShadows(bucket);

  const troughBase = new THREE.Mesh(troughBaseGeo, palette.stoneDark);
  troughBase.position.set(1.25, -0.18, 0.35);
  const trough = new THREE.Mesh(troughGeo, palette.stoneDark);
  trough.position.set(1.25, 0.28, 0.35);
  trough.scale.set(1, 0.72, 0.82);
  enableShadows(trough);
  const troughWater = new THREE.Mesh(troughWaterGeo, palette.fountainWater);
  troughWater.position.set(1.25, 0.46, 0.35);

  wellGroup.add(ironArch, roller, rope, bucket, troughBase, trough, troughWater);
  wellGroup.position.set(wellX, wellY, wellZ);
  tagMovable(wellGroup, 'well');
  group.add(wellGroup);

  // 2) Traditional Rainwater Cistern (בור מים / Bor Mayim)
  const { x: cisX, z: cisZ } = resolveSitePos(
    'cistern',
    -config.width * 0.34,
    config.depth / 2 + 4.9,
    config,
    1.9,
  );
  const cisY = getTerrainHeight(cisX, cisZ, config);
  const cisGroup = new THREE.Group();

  const apronPts = [
    new THREE.Vector2(1.5, -0.52),
    new THREE.Vector2(1.45, 0.04),
    new THREE.Vector2(1.42, 0.16),
    new THREE.Vector2(0.85, 0.28),
    new THREE.Vector2(0.46, 0.32),
  ];
  const apronGeo = new THREE.LatheGeometry(apronPts, 20);
  const kharsaPts = [
    new THREE.Vector2(0.46, 0.26),
    new THREE.Vector2(0.48, 0.56),
    new THREE.Vector2(0.42, 0.64),
    new THREE.Vector2(0.32, 0.64),
    new THREE.Vector2(0.3, 0.32),
  ];
  const kharsaGeo = new THREE.LatheGeometry(kharsaPts, 18);
  const lidGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.05, 14);
  const channelGeo = new THREE.BoxGeometry(0.28, 0.24, 2.2);
  const masfaGeo = new THREE.CylinderGeometry(0.34, 0.36, 0.44, 12);
  geometries.push(apronGeo, kharsaGeo, lidGeo, channelGeo, masfaGeo);

  const apron = new THREE.Mesh(apronGeo, palette.stoneDark);
  enableShadows(apron);
  const kharsa = new THREE.Mesh(kharsaGeo, palette.stoneAccent);
  enableShadows(kharsa);
  const lid = new THREE.Mesh(lidGeo, palette.wroughtIron);
  lid.position.set(0.08, 0.67, 0);
  lid.rotation.z = -0.12;
  enableShadows(lid);

  const channel = new THREE.Mesh(channelGeo, palette.stoneDark);
  channel.position.set(0, 0.04, -1.75);
  enableShadows(channel, false, true);
  const masfa = new THREE.Mesh(masfaGeo, palette.stonePrimary);
  masfa.position.set(0, 0.04, -1.05);
  enableShadows(masfa);

  cisGroup.add(apron, kharsa, lid, channel, masfa);
  cisGroup.position.set(cisX, cisY, cisZ);
  tagMovable(cisGroup, 'cistern');
  group.add(cisGroup);

  return group;
}

/**
 * Rich Sculpted Mediterranean Fruit & Almond Groves (פרדס ומטעים) with seasonal flora,
 * exposed surface roots, and live-movable hero fruit trees.
 */
export function buildOrchardGroves(
  config: LiwanConfig,
  season: SunSeason,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  getTerrainHeight: (x: number, z: number, cfg: LiwanConfig) => number,
): THREE.Group {
  const group = new THREE.Group();
  const rand = seededRand(457);
  const hw = config.width / 2;
  const hd = config.depth / 2;

  const placements: Array<[string, number, number, 'olive' | 'pomegranate' | 'almond' | 'citrus', number]> = [
    ['orchard-1', -hw - 9.4, -hd * 0.65, 'almond', 1.05],
    ['orchard-2', -hw - 12.6, -hd * 0.05, 'pomegranate', 0.92],
    ['orchard-3', -hw - 9.8, hd + 5.2, 'citrus', 0.95],
    ['orchard-4', hw + 8.8, -hd * 0.72, 'almond', 1.08],
    ['orchard-5', hw + 11.4, -hd * 0.15, 'pomegranate', 0.94],
    ['orchard-6', hw + 9.2, -hd - 6.8, 'olive', 1.12],
    ['orchard-7', -hw - 5.2, -hd - 7.8, 'citrus', 0.96],
    ['orchard-8', 0.8, -hd - 9.2, 'almond', 1.02],
  ];

  for (const [id, dx, dz, kind, sc] of placements) {
    const { x: tx, z: tz } = resolveSitePos(id, dx, dz, config, 2.2);
    const ty = getTerrainHeight(tx, tz, config);
    const tree = createSculptedFruitTree(kind, season, palette, geometries, rand, sc);
    tree.position.set(tx, ty, tz);
    tree.rotation.y = rand() * Math.PI * 2;
    tagMovable(tree, id);
    group.add(tree);
  }

  return group;
}

/**
 * Rich Topographic Natural Details:
 * Sculpted limestone boulders, fieldstone outcrops, scattered ground pebbles, Mediterranean shrubs,
 * and seasonal wildflowers (red Anemones & golden Chrysanthemums in Spring, amber leaf drifts in Autumn).
 */
export function buildRichTopographyDetails(
  config: LiwanConfig,
  season: SunSeason,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  getTerrainHeight: (x: number, z: number, cfg: LiwanConfig) => number,
): THREE.Group {
  const group = new THREE.Group();
  const rand = seededRand(773);
  const hw = config.width / 2;
  const hd = config.depth / 2;

  // 1) Sculpted Hero Limestone Boulder Outcrops (live-movable!)
  const boulderGeoA = createOrganicBlobGeometry(0.95, 2, 11, 0.58, 0.22);
  const boulderGeoB = createOrganicBlobGeometry(0.62, 2, 23, 0.65, 0.2);
  const pebbleGeo = createOrganicBlobGeometry(0.18, 1, 31, 0.55, 0.2);
  geometries.push(boulderGeoA, boulderGeoB, pebbleGeo);

  const heroOutcrops: Array<[string, number, number, number]> = [
    ['boulder-1', -hw - 7.4, hd + 8.2, 1.15],
    ['boulder-2', hw + 8.4, hd + 7.6, 1.05],
    ['boulder-3', -hw - 11.8, -hd * 0.45, 1.35],
    ['boulder-4', hw + 11.5, -hd * 0.55, 1.25],
    ['boulder-5', -3.8, -hd - 7.4, 1.1],
  ];

  for (const [id, dx, dz, sc] of heroOutcrops) {
    const { x: bx, z: bz } = resolveSitePos(id, dx, dz, config, 2.0);
    const by = getTerrainHeight(bx, bz, config);
    const outcrop = new THREE.Group();

    const mainRock = new THREE.Mesh(boulderGeoA, palette.boulderLimestone);
    mainRock.position.set(0, 0.16 * sc, 0);
    mainRock.scale.set(sc * 1.25, sc * 0.85, sc);
    mainRock.rotation.y = rand() * Math.PI;
    enableShadows(mainRock);
    outcrop.add(mainRock);

    const sideRock = new THREE.Mesh(boulderGeoB, palette.stoneDark);
    sideRock.position.set(0.75 * sc, 0.08 * sc, 0.45 * sc);
    sideRock.scale.set(sc, sc * 0.72, sc * 1.1);
    sideRock.rotation.y = rand() * Math.PI;
    enableShadows(sideRock);
    outcrop.add(sideRock);

    const smallRock = new THREE.Mesh(boulderGeoB, palette.boulderLimestone);
    smallRock.position.set(-0.68 * sc, 0.04 * sc, -0.35 * sc);
    smallRock.scale.set(sc * 0.65, sc * 0.55, sc * 0.7);
    enableShadows(smallRock);
    outcrop.add(smallRock);

    outcrop.position.set(bx, by - 0.08, bz);
    tagMovable(outcrop, id);
    group.add(outcrop);
  }

  // 2) Instanced Fieldstones & Pebbles + Mediterranean Rosemary/Sage Shrubs across the terrain
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const fieldStones: Array<[number, number, number]> = [];
  const shrubs: Array<[number, number, number]> = [];
  const flowers: Array<[number, number, boolean]> = [];

  for (let i = 0; i < 120; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.max(hw, hd) + 6.5 + rand() * 24;
    const px = Math.cos(ang) * rad;
    const pz = Math.sin(ang) * rad;
    // Skip submerged sea area
    if (config.environment === 'coastal-sea' && pz > hd + 14.2) continue;
    // Skip paved courtyard interior
    if (Math.abs(px) < hw + 5.6 && pz > -hd - 4.0 && pz < hd + 7.8) continue;

    if (i < 72) {
      fieldStones.push([px, pz, 0.6 + rand() * 1.4]);
    } else {
      shrubs.push([px, pz, 0.65 + rand() * 0.85]);
    }
    if (season === 'spring' && i < 64 && config.environment !== 'old-city') {
      flowers.push([px + (rand() - 0.5) * 1.8, pz + (rand() - 0.5) * 1.8, i % 2 === 0]);
    }
  }

  if (fieldStones.length > 0) {
    const stoneInst = new THREE.InstancedMesh(pebbleGeo, palette.boulderLimestone, fieldStones.length);
    for (let i = 0; i < fieldStones.length; i++) {
      const [sx, sz, sc] = fieldStones[i];
      const sy = getTerrainHeight(sx, sz, config);
      dummy.position.set(sx, sy + 0.02, sz);
      dummy.scale.set(sc * 1.4, sc * 0.65, sc);
      dummy.rotation.set(rand() * 0.25, rand() * Math.PI * 2, rand() * 0.25);
      dummy.updateMatrix();
      stoneInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.1, 0.1, 0.58 + (rand() - 0.5) * 0.18);
      stoneInst.setColorAt(i, tint);
    }
    stoneInst.instanceMatrix.needsUpdate = true;
    if (stoneInst.instanceColor) stoneInst.instanceColor.needsUpdate = true;
    stoneInst.computeBoundingSphere();
    enableShadows(stoneInst, true, true);
    group.add(stoneInst);
  }

  if (shrubs.length > 0 && config.environment !== 'old-city') {
    const shrubGeo = createOrganicBlobGeometry(0.45, 1, 61, 0.68, 0.22);
    geometries.push(shrubGeo);
    const shrubMat = season === 'autumn' ? palette.autumnFoliage : palette.oliveFoliage;
    const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubs.length);
    for (let i = 0; i < shrubs.length; i++) {
      const [sx, sz, sc] = shrubs[i];
      const sy = getTerrainHeight(sx, sz, config);
      dummy.position.set(sx, sy + 0.16 * sc, sz);
      dummy.scale.set(sc * 1.25, sc * 0.8, sc * 1.25);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.updateMatrix();
      shrubInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(
        season === 'autumn' ? 0.09 + rand() * 0.04 : 0.26 + (rand() - 0.5) * 0.06,
        season === 'summer' ? 0.26 : 0.36,
        season === 'winter' ? 0.28 : 0.38 + (rand() - 0.5) * 0.08,
      );
      shrubInst.setColorAt(i, tint);
    }
    shrubInst.instanceMatrix.needsUpdate = true;
    if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
    shrubInst.computeBoundingSphere();
    enableShadows(shrubInst, true, true);
    group.add(shrubInst);
  }

  // Spring Levantine Wildflowers (Red Anemones / כלניות & Golden Chrysanthemums / חרציות)
  if (flowers.length > 0) {
    const flGeo = new THREE.SphereGeometry(0.11, 6, 5);
    geometries.push(flGeo);
    const redCoords = flowers.filter((f) => f[2]);
    const yelCoords = flowers.filter((f) => !f[2]);

    const addFlowerInst = (coords: Array<[number, number, boolean]>, mat: THREE.Material) => {
      if (coords.length === 0) return;
      const inst = new THREE.InstancedMesh(flGeo, mat, coords.length);
      for (let i = 0; i < coords.length; i++) {
        const [fx, fz] = coords[i];
        const fy = getTerrainHeight(fx, fz, config);
        dummy.position.set(fx, fy + 0.12, fz);
        dummy.scale.set(1.2, 0.55, 1.2);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    };
    addFlowerInst(redCoords, palette.wildflowerRed);
    addFlowerInst(yelCoords, palette.wildflowerYellow);
  }

  return group;
}

/**
 * "Today" Contemporary Restored Heritage Mode (היום · שימור עכשווי):
 * Grounded solar heater, live-movable courtyard pergola, live-movable sculpted hatchback car,
 * and terrain-snapped heritage plaque — zero floating on any parameter change!
 */
export function buildTodayEraProps(
  config: LiwanConfig,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  getTerrainHeight: (x: number, z: number, cfg: LiwanConfig) => number,
): THREE.Group {
  const group = new THREE.Group();
  const hw = config.width / 2;
  const hd = config.depth / 2;
  const roofY = config.stories * config.floorHeight;

  // 1) Iconic Levantine Solar Water Heater (Dud Shemesh)
  const solarGroup = new THREE.Group();
  const frameGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6);
  const panelGeo = new THREE.BoxGeometry(1.15, 0.07, 1.85);
  const tankGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.35, 16);
  const plinthGeo = new THREE.BoxGeometry(2.4, 0.55, 2.2);
  geometries.push(frameGeo, panelGeo, tankGeo, plinthGeo);

  for (const sx of [-0.6, 0.6]) {
    const panel = new THREE.Mesh(panelGeo, palette.solarPanel);
    panel.position.set(sx, 0.75, 0.22);
    panel.rotation.x = 0.56;
    enableShadows(panel);
    solarGroup.add(panel);

    const leg = new THREE.Mesh(frameGeo, palette.wroughtIron);
    leg.position.set(sx, 0.62, -0.45);
    solarGroup.add(leg);
  }
  const tank = new THREE.Mesh(tankGeo, palette.whiteTank);
  tank.position.set(0, 1.48, -0.45);
  enableShadows(tank);
  solarGroup.add(tank);

  if (config.roofStyle === 'flat-alali') {
    solarGroup.position.set(-hw * 0.52, roofY + 0.26, -hd * 0.42);
  } else {
    const sx = hw + 3.2;
    const sz = -hd - 2.6;
    const sy = getTerrainHeight(sx, sz, config);
    const plinth = new THREE.Mesh(plinthGeo, palette.stoneDark);
    plinth.position.set(0, -0.22, 0);
    enableShadows(plinth);
    solarGroup.add(plinth);
    solarGroup.position.set(sx, sy + 0.06, sz);
  }
  group.add(solarGroup);

  // 2) Contemporary Restored Courtyard Timber Pergola + Café Table (live-movable & grounded)
  const { x: pergX, z: pergZ } = resolveSitePos('pergola', -hw * 0.44, hd + 3.1, config, 2.0);
  const pergY = getTerrainHeight(pergX, pergZ, config);
  const pergGroup = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.075, 0.085, 2.95, 10);
  const beamGeo = new THREE.BoxGeometry(3.2, 0.14, 0.12);
  const slatGeo = new THREE.BoxGeometry(0.08, 0.07, 2.4);
  const tableTopGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.06, 18);
  const tableLegGeo = new THREE.CylinderGeometry(0.05, 0.16, 0.72, 10);
  const chairSeatGeo = new THREE.CylinderGeometry(0.22, 0.2, 0.05, 12);
  const deckBaseGeo = new THREE.BoxGeometry(3.3, 0.48, 2.5);
  geometries.push(postGeo, beamGeo, slatGeo, tableTopGeo, tableLegGeo, chairSeatGeo, deckBaseGeo);

  // Grounded stone terrace deck beneath pergola so table/chairs never float on uneven terrain
  const deckBase = new THREE.Mesh(deckBaseGeo, palette.stoneDark);
  deckBase.position.set(0, -0.2, 0);
  enableShadows(deckBase, false, true);
  pergGroup.add(deckBase);

  for (const [px, pz] of [
    [-1.4, -1.0],
    [1.4, -1.0],
    [-1.4, 1.0],
    [1.4, 1.0],
  ]) {
    const post = new THREE.Mesh(postGeo, palette.woodCedar);
    post.position.set(px, 1.12, pz);
    enableShadows(post);
    pergGroup.add(post);
  }
  for (const bz of [-1.0, 1.0]) {
    const beam = new THREE.Mesh(beamGeo, palette.woodCedar);
    beam.position.set(0, 2.58, bz);
    enableShadows(beam);
    pergGroup.add(beam);
  }
  for (let i = -5; i <= 5; i++) {
    const slat = new THREE.Mesh(slatGeo, palette.woodCedar);
    slat.position.set(i * 0.28, 2.68, 0);
    enableShadows(slat);
    pergGroup.add(slat);
  }

  const tableTop = new THREE.Mesh(tableTopGeo, palette.stoneAccent);
  tableTop.position.set(0, 0.78, 0);
  enableShadows(tableTop);
  const tableLeg = new THREE.Mesh(tableLegGeo, palette.wroughtIron);
  tableLeg.position.set(0, 0.4, 0);
  pergGroup.add(tableTop, tableLeg);

  for (const [cx, cz] of [
    [-0.78, 0.1],
    [0.78, -0.1],
  ]) {
    const seat = new THREE.Mesh(chairSeatGeo, palette.woodCedar);
    seat.position.set(cx, 0.49, cz);
    enableShadows(seat);
    const leg = new THREE.Mesh(tableLegGeo, palette.wroughtIron);
    leg.scale.set(0.55, 0.62, 0.55);
    leg.position.set(cx, 0.26, cz);
    pergGroup.add(seat, leg);
  }
  pergGroup.position.set(pergX, pergY, pergZ);
  tagMovable(pergGroup, 'pergola');
  group.add(pergGroup);

  // 3) Sculpted Aerodynamic Contemporary Car (live-movable & grounded!)
  const { x: carX, z: carZ } = resolveSitePos('car', hw + 5.8, hd + 6.4, config, 2.6);
  const carY = getTerrainHeight(carX, carZ, config);

  const carGroup = new THREE.Group();
  const padGeo = new THREE.BoxGeometry(5.6, 0.42, 3.2);
  const carShape = new THREE.Shape();
  carShape.moveTo(-2.05, 0.36);
  carShape.lineTo(-2.02, 0.78);
  carShape.quadraticCurveTo(-1.82, 0.96, -1.2, 1.02);
  carShape.quadraticCurveTo(-0.78, 1.48, -0.18, 1.5);
  carShape.lineTo(0.85, 1.48);
  carShape.quadraticCurveTo(1.52, 1.44, 1.88, 0.96);
  carShape.quadraticCurveTo(2.08, 0.88, 2.05, 0.36);
  carShape.closePath();

  const carBodyGeo = new THREE.ExtrudeGeometry(carShape, {
    depth: 1.66,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 3,
  });
  carBodyGeo.translate(0, 0, -0.83);
  const cabinGlassGeo = new THREE.BoxGeometry(1.75, 0.42, 1.72);
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.26, 12);
  rimGeo.rotateX(Math.PI / 2);
  const lampGeo = new THREE.SphereGeometry(0.11, 8, 6);
  geometries.push(padGeo, carBodyGeo, cabinGlassGeo, wheelGeo, rimGeo, lampGeo);

  const pad = new THREE.Mesh(padGeo, palette.asphaltRoad);
  pad.position.set(0, -0.18, 0);
  pad.receiveShadow = true;
  carGroup.add(pad);

  const carBody = new THREE.Mesh(carBodyGeo, palette.modernCarPaint);
  enableShadows(carBody);
  const cabinGlass = new THREE.Mesh(cabinGlassGeo, palette.glass);
  cabinGlass.position.set(0.18, 1.18, 0);
  carGroup.add(carBody, cabinGlass);

  for (const [wx, wz] of [
    [-1.24, 0.88],
    [-1.24, -0.88],
    [1.24, 0.88],
    [1.24, -0.88],
  ]) {
    const tire = new THREE.Mesh(wheelGeo, palette.fabricCharcoal);
    tire.position.set(wx, 0.34, wz);
    enableShadows(tire);
    const rim = new THREE.Mesh(rimGeo, palette.whiteTank);
    rim.position.set(wx, 0.34, wz);
    carGroup.add(tire, rim);
  }
  for (const lz of [-0.56, 0.56]) {
    const headlight = new THREE.Mesh(lampGeo, palette.lanternEmissive);
    headlight.position.set(-2.06, 0.72, lz);
    carGroup.add(headlight);
  }

  carGroup.position.set(carX, carY + 0.03, carZ);
  carGroup.rotation.y = -0.18;
  tagMovable(carGroup, 'car');
  group.add(carGroup);

  // 4) Restored Heritage Conservation Plaque grounded cleanly at courtyard entry
  const plX = 2.9;
  const plZ = hd + 6.8;
  const plY = getTerrainHeight(plX, plZ, config);
  const plaquePostGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.55, 8);
  const plaqueBoardGeo = new THREE.BoxGeometry(0.56, 0.38, 0.05);
  geometries.push(plaquePostGeo, plaqueBoardGeo);
  const post = new THREE.Mesh(plaquePostGeo, palette.wroughtIron);
  post.position.set(plX, plY + 0.48, plZ);
  const board = new THREE.Mesh(plaqueBoardGeo, palette.brass);
  board.position.set(plX, plY + 1.24, plZ + 0.04);
  board.rotation.x = -0.35;
  enableShadows(post);
  enableShadows(board);
  group.add(post, board);

  return group;
}

/**
 * Era-aware Pathways, Stepping Stone Footpaths & Approach Roads (שבילים וכבישים):
 * - Today (היום): Terrain-conforming asphalt road with dashed white centerline, raised stone sidewalks,
 *   pedestrian crosswalk at the gate, and a paved driveway spur leading to the house & car.
 * - Then (אז): Rustic limestone village lane (Tariq) with dry-stone border curbs + hand-laid flagstone
 *   footpaths connecting the courtyard gate to the well, vegetable garden, and stone stream bridge.
 */
export function buildPathsAndRoads(
  config: LiwanConfig,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  getTerrainHeight: (x: number, z: number, cfg: LiwanConfig) => number,
): THREE.Group {
  const group = new THREE.Group();
  const hw = config.width / 2;
  const hd = config.depth / 2;
  const isToday = config.eraMode === 'today';
  const isCoastal = config.environment === 'coastal-sea';

  // Position road along the front approach (closer promenade in coastal-sea so it stays above the shoreline)
  const roadZ = isCoastal ? hd + 10.6 : hd + 12.6;
  const roadLen = 88;
  const roadW = isToday ? 4.4 : 3.2;

  // 1) Main Approach Road / Village Lane (terrain-conformed ribbon mesh — ZERO floating!)
  const roadGeo = new THREE.PlaneGeometry(roadLen, roadW, 48, 3);
  roadGeo.rotateX(-Math.PI / 2);
  const rPos = roadGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const wx = rPos.getX(i);
    const wz = roadZ + rPos.getZ(i);
    rPos.setY(i, getTerrainHeight(wx, wz, config) + 0.055);
  }
  roadGeo.computeVertexNormals();
  geometries.push(roadGeo);

  const roadMat = isToday ? palette.asphaltRoad : palette.terrainCobble;
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(0, 0, roadZ);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 2) Raised Sidewalks (Today) OR Dry-Stone Curbs (Then) along both road edges
  const curbGeo = new THREE.BoxGeometry(2.6, 0.34, isToday ? 0.92 : 0.38);
  geometries.push(curbGeo);
  const curbMat = isToday ? palette.stonePrimary : palette.stoneDark;
  const segCount = Math.floor(roadLen / 2.65);

  const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, segCount * 2);
  const dummy = new THREE.Object3D();
  let cIdx = 0;
  for (const side of [-1, 1]) {
    const cz = roadZ + side * (roadW / 2 + (isToday ? 0.44 : 0.2));
    for (let i = 0; i < segCount; i++) {
      const cx = -roadLen / 2 + 1.35 + i * 2.65;
      // Leave clean opening on the house side at the gate / driveway entrance
      if (side === -1 && Math.abs(cx) < 2.2) {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.001);
      } else if (isToday && side === -1 && cx > hw + 2.5 && cx < hw + 8.5) {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.001);
      } else {
        const cy = getTerrainHeight(cx, cz, config);
        dummy.position.set(cx, cy - 0.02, cz);
        dummy.scale.set(1, 1, 1);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      curbInst.setMatrixAt(cIdx++, dummy.matrix);
    }
  }
  curbInst.instanceMatrix.needsUpdate = true;
  curbInst.computeBoundingSphere();
  enableShadows(curbInst, true, true);
  group.add(curbInst);

  // 3) Modern Road Markings (Dashed White Centerline + Pedestrian Crosswalk) in Today Mode
  if (isToday) {
    const dashGeo = new THREE.BoxGeometry(1.75, 0.03, 0.14);
    geometries.push(dashGeo);
    const dashCount = 22;
    const dashInst = new THREE.InstancedMesh(dashGeo, palette.fabricCream, dashCount);
    for (let i = 0; i < dashCount; i++) {
      const dx = -roadLen / 2 + 2.5 + i * 3.85;
      if (Math.abs(dx) < 2.2) {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.001);
      } else {
        const dy = getTerrainHeight(dx, roadZ, config);
        dummy.position.set(dx, dy + 0.075, roadZ);
        dummy.scale.set(1, 1, 1);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      dashInst.setMatrixAt(i, dummy.matrix);
    }
    dashInst.instanceMatrix.needsUpdate = true;
    dashInst.computeBoundingSphere();
    group.add(dashInst);

    // Pedestrian crosswalk stripes aligned with the front courtyard gate
    const zebraGeo = new THREE.BoxGeometry(0.36, 0.03, 2.75);
    geometries.push(zebraGeo);
    for (let z = -2; z <= 2; z++) {
      const zx = z * 0.68;
      const zy = getTerrainHeight(zx, roadZ, config);
      const stripe = new THREE.Mesh(zebraGeo, palette.fabricCream);
      stripe.position.set(zx, zy + 0.078, roadZ);
      group.add(stripe);
    }

    // Modern Asphalt/Stone Driveway Spur connecting the front road to the parked car area
    const driveX = hw + 5.6;
    const driveZStart = hd + 6.8;
    const driveLen = Math.max(2.5, roadZ - roadW / 2 - driveZStart + 1.2);
    const driveGeo = new THREE.PlaneGeometry(3.4, driveLen, 4, 8);
    driveGeo.rotateX(-Math.PI / 2);
    const dPos = driveGeo.attributes.position;
    const driveCenterZ = driveZStart + driveLen / 2;
    for (let i = 0; i < dPos.count; i++) {
      const wx = driveX + dPos.getX(i);
      const wz = driveCenterZ + dPos.getZ(i);
      dPos.setY(i, getTerrainHeight(wx, wz, config) + 0.06);
    }
    driveGeo.computeVertexNormals();
    geometries.push(driveGeo);
    const driveMesh = new THREE.Mesh(driveGeo, palette.asphaltRoad);
    driveMesh.position.set(driveX, 0, driveCenterZ);
    driveMesh.receiveShadow = true;
    group.add(driveMesh);
  }

  // 4) Hand-Laid Limestone Flagstone Entry Walk & Meandering Garden Footpaths (שבילים)
  const flagGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.14, 7);
  geometries.push(flagGeo);

  const stoneCoords: Array<[number, number, number]> = [];
  // Gate entry walkway from front road to courtyard gate
  const gateZ = hd + 7.7;
  const entrySteps = Math.max(4, Math.ceil((roadZ - roadW / 2 - gateZ) / 0.85));
  for (let i = 0; i <= entrySteps; i++) {
    const t = i / Math.max(1, entrySteps);
    const pz = THREE.MathUtils.lerp(gateZ - 0.4, roadZ - roadW / 2 - 0.2, t);
    stoneCoords.push([Math.sin(i * 1.1) * 0.14, pz, 1.35]);
    stoneCoords.push([-0.75, pz + 0.25, 0.92]);
    stoneCoords.push([0.75, pz + 0.25, 0.92]);
  }

  // Footpath curving from the gate west toward the Vegetable Garden (Bustan)
  if (config.hasVegetableGarden) {
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const px = THREE.MathUtils.lerp(-1.5, -hw - 6.8, t);
      const pz = THREE.MathUtils.lerp(gateZ + 0.8, hd * 0.22, t) + Math.sin(t * Math.PI) * 2.2;
      stoneCoords.push([px, pz, 0.82 + (i % 2) * 0.16]);
    }
  }

  // Footpath curving from the gate east toward the Well & Arched Stream Footbridge
  if (config.hasWellAndCistern || config.hasStream) {
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const px = THREE.MathUtils.lerp(1.6, hw + 5.8, t);
      const pz = THREE.MathUtils.lerp(gateZ + 0.7, hd + 3.4, t) + Math.sin(t * Math.PI) * 1.4;
      stoneCoords.push([px, pz, 0.8 + ((i + 1) % 2) * 0.18]);
    }
  }

  if (stoneCoords.length > 0) {
    const flagInst = new THREE.InstancedMesh(flagGeo, palette.stoneAccent, stoneCoords.length);
    for (let i = 0; i < stoneCoords.length; i++) {
      const [fx, fz, sc] = stoneCoords[i];
      const fy = getTerrainHeight(fx, fz, config);
      dummy.position.set(fx, fy + 0.015, fz);
      dummy.scale.set(sc * 1.15, 1, sc * 0.88);
      dummy.rotation.set(0, (i * 0.73) % Math.PI, 0);
      dummy.updateMatrix();
      flagInst.setMatrixAt(i, dummy.matrix);
    }
    flagInst.instanceMatrix.needsUpdate = true;
    flagInst.computeBoundingSphere();
    enableShadows(flagInst, false, true);
    group.add(flagInst);
  }

  return group;
}

