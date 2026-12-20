import * as THREE from 'three';
import type { LiwanConfig, SunSeason } from '../types/liwan';
import {
  addSurfaceRoots,
  buildFlowingStream,
  buildOrchardGroves,
  buildPathsAndRoads,
  buildRichTopographyDetails,
  buildTodayEraProps,
  buildVegetableGarden,
  buildWellAndCistern,
  createOrganicBlobGeometry,
  resolveSitePos,
  tagMovable,
} from './buildSiteFeatures';
import type { MaterialPalette } from './textures';

const STRATA_SEAM_LINE_MAT = new THREE.LineBasicMaterial({
  color: 0x3b3329,
  transparent: true,
  opacity: 0.42,
});

export interface AnimatedShipRef {
  mesh: THREE.Object3D;
  baseY: number;
  baseX: number;
  phase: number;
}

export interface AnimatedBirdRef {
  mesh: THREE.Object3D;
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
  centerX: number;
  centerZ: number;
  radius: number;
  baseY: number;
  speed: number;
  phase: number;
}

export interface AnimatedPersonRef {
  mesh: THREE.Object3D;
  armL?: THREE.Object3D;
  armR?: THREE.Object3D;
  head?: THREE.Object3D;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRotY: number;
  walkRadius: number;
  speed: number;
  phase: number;
  mode: 'stroll' | 'converse' | 'balcony';
}

export interface AnimatedAnimalRef {
  mesh: THREE.Object3D;
  head?: THREE.Object3D;
  tail?: THREE.Object3D;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRotY: number;
  roamRadius: number;
  speed: number;
  phase: number;
  kind: 'sheep' | 'donkey' | 'cat';
}

export interface EnvironmentBuildResult {
  group: THREE.Group;
  ships: AnimatedShipRef[];
  birds: AnimatedBirdRef[];
  people: AnimatedPersonRef[];
  animals: AnimatedAnimalRef[];
  seaMesh: THREE.Mesh | null;
  outerTerrainMesh: THREE.Mesh;
}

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
 * Evaluates terrain elevation at world (x, z) for consistent, zero-floating placement
 * of the house, courtyard, trees, boulders, walls, stream, people & animals.
 */
export function getTerrainHeight(x: number, z: number, config: LiwanConfig): number {
  const { width, depth, floorHeight, topography, environment } = config;
  const distFromCenter = Math.hypot(x, z);

  // Smooth courtyard pad leveling factor (0 inside courtyard pad, smoothly ramps to 1 outside)
  const yardHalfW = width / 2 + 5.3;
  const yardMinZ = -depth / 2 - 3.7;
  const yardMaxZ = depth / 2 + 7.7;
  const dxPad = Math.max(0, Math.abs(x) - yardHalfW);
  const dzPad = z < yardMinZ ? yardMinZ - z : z > yardMaxZ ? z - yardMaxZ : 0;
  const padDist = Math.hypot(dxPad, dzPad);
  const outsidePad = THREE.MathUtils.smoothstep(padDist, 0, 5.5);

  // Inside the paved courtyard level is flush at 0.0 (courtyard slab top), outer ground starts at -0.14
  let y = THREE.MathUtils.lerp(0.0, -0.14, THREE.MathUtils.smoothstep(padDist, 0, 1.2));

  if (topography === 'hillside') {
    if (z < -depth * 0.1 && z > -depth * 0.9) {
      const t = THREE.MathUtils.clamp((-depth * 0.1 - z) / (depth * 0.8), 0, 1);
      y = THREE.MathUtils.smoothstep(t, 0, 1) * floorHeight;
    } else if (z <= -depth * 0.9) {
      y = floorHeight;
    }
    // Natural hillside undulations & subtle geological rock benches outside courtyard
    y +=
      outsidePad *
      (Math.sin(x * 0.085) * Math.cos(z * 0.075) * 1.45 +
        Math.sin(x * 0.22 + z * 0.19) * 0.28);
  } else if (topography === 'coastal-cliff') {
    const cliffEdgeZ = depth / 2 + 10.5;
    if (z > cliffEdgeZ) {
      const t = THREE.MathUtils.clamp((z - cliffEdgeZ) / 9.0, 0, 1);
      y = -0.14 - THREE.MathUtils.smoothstep(t, 0, 1) * 2.55;
    } else if (z < -depth / 2 - 6) {
      const t = THREE.MathUtils.clamp((-depth / 2 - 6 - z) / 20, 0, 1);
      y += t * (1.25 + Math.sin(x * 0.09) * 0.95);
    }
    y += outsidePad * (Math.sin(x * 0.16) * Math.cos(z * 0.14) * 0.24);
  } else {
    if (environment === 'coastal-sea') {
      const shoreStart = depth / 2 + 11.0;
      if (z > shoreStart) {
        const t = THREE.MathUtils.clamp((z - shoreStart) / 11.0, 0, 1);
        y = -0.14 - THREE.MathUtils.smoothstep(t, 0, 1) * 1.65;
      } else {
        y +=
          outsidePad *
          (Math.sin(x * 0.08) * 0.62 + Math.cos(z * 0.11) * 0.32 + Math.sin(x * 0.24) * 0.12);
      }
    } else if (environment !== 'old-city') {
      const amp = environment === 'galilee-jerusalem' ? 1.85 : 1.05;
      const farFade = THREE.MathUtils.clamp((distFromCenter - 18) / 24, 0, 1);
      y +=
        outsidePad *
        (farFade * (Math.sin(x * 0.085) * amp + Math.cos(z * 0.075) * amp + 0.55) +
          Math.sin(x * 0.2 + z * 0.17) * 0.22);
    }
  }

  return y;
}

/**
 * Architectural-scale Levantine person (~1.72m tall) with traditional attire & optional prop.
 */
function createPerson(
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  opts: {
    robeMat: THREE.Material;
    sashMat: THREE.Material;
    headwear: 'keffiyeh' | 'tarbush' | 'shawl' | 'none';
    prop?: 'tray' | 'jar' | 'staff' | 'none';
    scale?: number;
  },
): THREE.Group {
  const g = new THREE.Group();
  const s = opts.scale ?? 1;

  // Tapered robe / lower body
  const robeGeo = new THREE.CylinderGeometry(0.16, 0.25, 1.04, 10);
  const torsoGeo = new THREE.CylinderGeometry(0.19, 0.17, 0.44, 10);
  const sashGeo = new THREE.CylinderGeometry(0.185, 0.185, 0.12, 10);
  const headGeo = new THREE.SphereGeometry(0.125, 10, 8);
  const armGeo = new THREE.CylinderGeometry(0.048, 0.042, 0.46, 7);
  geometries.push(robeGeo, torsoGeo, sashGeo, headGeo, armGeo);

  const robe = new THREE.Mesh(robeGeo, opts.robeMat);
  robe.position.y = 0.52;
  enableShadows(robe);

  const torso = new THREE.Mesh(torsoGeo, opts.robeMat);
  torso.position.y = 1.16;
  enableShadows(torso);

  const sash = new THREE.Mesh(sashGeo, opts.sashMat);
  sash.position.y = 0.97;
  enableShadows(sash);

  const head = new THREE.Mesh(headGeo, palette.skinWarm);
  head.position.y = 1.54;
  enableShadows(head);

  const armL = new THREE.Mesh(armGeo, opts.robeMat);
  armL.position.set(-0.22, 1.14, 0.02);
  armL.rotation.z = 0.18;
  enableShadows(armL);

  const armR = new THREE.Mesh(armGeo, opts.robeMat);
  armR.position.set(0.22, 1.14, 0.02);
  armR.rotation.z = -0.18;
  enableShadows(armR);

  g.add(robe, torso, sash, head, armL, armR);

  // Authentic traditional headwear
  if (opts.headwear === 'keffiyeh') {
    const clothGeo = new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const agalGeo = new THREE.TorusGeometry(0.122, 0.022, 6, 14);
    const drapeGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.2, 8, 1, true, Math.PI * 0.65, Math.PI * 1.7);
    geometries.push(clothGeo, agalGeo, drapeGeo);

    const cloth = new THREE.Mesh(clothGeo, palette.fabricCream);
    cloth.position.y = 1.56;
    const agal = new THREE.Mesh(agalGeo, palette.fabricCharcoal);
    agal.rotation.x = Math.PI / 2;
    agal.position.y = 1.63;
    const drape = new THREE.Mesh(drapeGeo, palette.fabricCream);
    drape.position.y = 1.46;
    g.add(cloth, agal, drape);
  } else if (opts.headwear === 'tarbush') {
    const fezGeo = new THREE.CylinderGeometry(0.095, 0.12, 0.16, 10);
    geometries.push(fezGeo);
    const fez = new THREE.Mesh(fezGeo, palette.fabricTerracotta);
    fez.position.y = 1.68;
    enableShadows(fez);
    g.add(fez);
  } else if (opts.headwear === 'shawl') {
    const shawlGeo = new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.68);
    const veilGeo = new THREE.ConeGeometry(0.22, 0.44, 10, 1, true);
    geometries.push(shawlGeo, veilGeo);
    const shawl = new THREE.Mesh(shawlGeo, palette.fabricCream);
    shawl.position.y = 1.55;
    const veil = new THREE.Mesh(veilGeo, palette.fabricCream);
    veil.position.set(0, 1.35, -0.05);
    g.add(shawl, veil);
  }

  // Optional handheld prop for storytelling
  if (opts.prop === 'tray') {
    armL.rotation.x = -0.7;
    armR.rotation.x = -0.7;
    const trayGeo = new THREE.CylinderGeometry(0.18, 0.16, 0.03, 12);
    const potGeo = new THREE.CylinderGeometry(0.04, 0.065, 0.16, 8);
    geometries.push(trayGeo, potGeo);
    const tray = new THREE.Mesh(trayGeo, palette.brass);
    tray.position.set(0, 1.08, 0.3);
    const pot = new THREE.Mesh(potGeo, palette.brass);
    pot.position.set(0, 1.17, 0.3);
    g.add(tray, pot);
  } else if (opts.prop === 'jar') {
    armR.rotation.z = -2.4;
    const jarGeo = new THREE.SphereGeometry(0.13, 10, 8);
    const neckGeo = new THREE.CylinderGeometry(0.055, 0.07, 0.1, 8);
    geometries.push(jarGeo, neckGeo);
    const jar = new THREE.Mesh(jarGeo, palette.terracottaPot);
    jar.scale.set(0.9, 1.25, 0.9);
    jar.position.set(0.02, 1.82, 0);
    const neck = new THREE.Mesh(neckGeo, palette.terracottaPot);
    neck.position.set(0.02, 1.98, 0);
    enableShadows(jar);
    g.add(jar, neck);
  } else if (opts.prop === 'staff') {
    armR.rotation.x = -0.45;
    const staffGeo = new THREE.CylinderGeometry(0.022, 0.026, 1.65, 6);
    geometries.push(staffGeo);
    const staff = new THREE.Mesh(staffGeo, palette.woodCedar);
    staff.position.set(0.32, 0.82, 0.16);
    staff.rotation.x = 0.08;
    enableShadows(staff);
    g.add(staff);
  }

  g.userData.animParts = { armL, armR, head };
  g.scale.setScalar(s);
  return g;
}

/**
 * Sculpted Organic Mediterranean Sheep (smooth woolly body & curved head — never boxy).
 */
function createSheep(
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  grazing: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = createOrganicBlobGeometry(0.35, 2, 17, 0.85, 0.14);
  const headGeo = new THREE.CapsuleGeometry(0.11, 0.14, 6, 10);
  headGeo.rotateX(Math.PI / 2);
  const legGeo = new THREE.CapsuleGeometry(0.032, 0.32, 4, 7);
  const earGeo = new THREE.CapsuleGeometry(0.025, 0.09, 4, 6);
  earGeo.rotateZ(Math.PI / 2);
  geometries.push(bodyGeo, headGeo, legGeo, earGeo);

  const body = new THREE.Mesh(bodyGeo, palette.woolWhite);
  body.scale.set(0.86, 0.84, 1.3);
  body.position.set(0, 0.52, 0);
  enableShadows(body);
  g.add(body);

  const head = new THREE.Mesh(headGeo, palette.fabricCharcoal);
  head.position.set(0, grazing ? 0.34 : 0.64, grazing ? 0.55 : 0.48);
  head.rotation.x = grazing ? 0.68 : 0.1;
  enableShadows(head);
  g.add(head);

  const earL = new THREE.Mesh(earGeo, palette.fabricCharcoal);
  earL.position.set(-0.14, head.position.y + 0.03, head.position.z - 0.04);
  earL.rotation.z = 0.45;
  const earR = new THREE.Mesh(earGeo, palette.fabricCharcoal);
  earR.position.set(0.14, head.position.y + 0.03, head.position.z - 0.04);
  earR.rotation.z = -0.45;
  g.add(earL, earR);

  for (const [lx, lz] of [
    [-0.16, 0.24],
    [0.16, 0.24],
    [-0.16, -0.24],
    [0.16, -0.24],
  ]) {
    const leg = new THREE.Mesh(legGeo, palette.fabricCharcoal);
    leg.position.set(lx, 0.19, lz);
    enableShadows(leg);
    g.add(leg);
  }

  g.userData.animParts = { head };
  return g;
}

/**
 * Sculpted Organic Levantine Village Donkey (smooth capsule torso, curved neck & head).
 */
function createDonkey(
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  withBaskets: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = new THREE.CapsuleGeometry(0.25, 0.72, 8, 12);
  bodyGeo.rotateX(Math.PI / 2);
  const neckGeo = new THREE.CapsuleGeometry(0.125, 0.36, 6, 10);
  const headGeo = new THREE.CapsuleGeometry(0.105, 0.24, 6, 10);
  headGeo.rotateX(Math.PI / 2);
  const earGeo = new THREE.CapsuleGeometry(0.032, 0.2, 4, 6);
  const legGeo = new THREE.CapsuleGeometry(0.046, 0.64, 5, 8);
  geometries.push(bodyGeo, neckGeo, headGeo, earGeo, legGeo);

  const body = new THREE.Mesh(bodyGeo, palette.donkeyCoat);
  body.position.set(0, 0.88, 0);
  enableShadows(body);

  const neck = new THREE.Mesh(neckGeo, palette.donkeyCoat);
  neck.position.set(0, 1.15, 0.48);
  neck.rotation.x = 0.46;
  enableShadows(neck);

  const head = new THREE.Mesh(headGeo, palette.donkeyCoat);
  head.position.set(0, 1.34, 0.72);
  head.rotation.x = 0.35;
  enableShadows(head);

  const earL = new THREE.Mesh(earGeo, palette.donkeyCoat);
  earL.position.set(-0.08, 1.54, 0.62);
  earL.rotation.z = 0.24;
  const earR = new THREE.Mesh(earGeo, palette.donkeyCoat);
  earR.position.set(0.08, 1.54, 0.62);
  earR.rotation.z = -0.24;

  g.add(body, neck, head, earL, earR);

  for (const [lx, lz] of [
    [-0.16, 0.38],
    [0.16, 0.38],
    [-0.16, -0.38],
    [0.16, -0.38],
  ]) {
    const leg = new THREE.Mesh(legGeo, palette.donkeyCoat);
    leg.position.set(lx, 0.36, lz);
    enableShadows(leg);
    g.add(leg);
  }

  if (withBaskets) {
    const blanketGeo = new THREE.BoxGeometry(0.54, 0.24, 0.56);
    const basketGeo = new THREE.CylinderGeometry(0.22, 0.17, 0.36, 8);
    const fruitGeo = new THREE.SphereGeometry(0.065, 6, 5);
    geometries.push(blanketGeo, basketGeo, fruitGeo);

    const blanket = new THREE.Mesh(blanketGeo, palette.fabricTerracotta);
    blanket.position.set(0, 1.06, 0);
    g.add(blanket);

    for (const side of [-1, 1]) {
      const basket = new THREE.Mesh(basketGeo, palette.tabunClay);
      basket.position.set(side * 0.36, 0.9, -0.02);
      enableShadows(basket);
      g.add(basket);
      for (let i = 0; i < 4; i++) {
        const fr = new THREE.Mesh(fruitGeo, i % 2 === 0 ? palette.orangeFruit : palette.citrusFruit);
        fr.position.set(
          side * 0.36 + (i - 1.5) * 0.05,
          1.09 + (i % 2) * 0.03,
          -0.02 + (i % 2 === 0 ? 0.06 : -0.06),
        );
        g.add(fr);
      }
    }
  }

  const dTailGeo = new THREE.CylinderGeometry(0.022, 0.016, 0.34, 6);
  geometries.push(dTailGeo);
  const dTail = new THREE.Mesh(dTailGeo, palette.donkeyCoat);
  dTail.position.set(0, 0.72, -0.52);
  dTail.rotation.x = 0.25;
  g.add(dTail);

  g.userData.animParts = { head, tail: dTail };
  return g;
}

/**
 * Sunbathing courtyard ginger cat.
 */
function createCat(palette: MaterialPalette, geometries: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const headGeo = new THREE.SphereGeometry(0.095, 8, 6);
  const earGeo = new THREE.ConeGeometry(0.032, 0.07, 4);
  const tailGeo = new THREE.CylinderGeometry(0.02, 0.024, 0.26, 6);
  geometries.push(bodyGeo, headGeo, earGeo, tailGeo);

  const body = new THREE.Mesh(bodyGeo, palette.catGinger);
  body.scale.set(0.85, 0.9, 1.35);
  body.position.set(0, 0.13, 0);
  enableShadows(body);

  const head = new THREE.Mesh(headGeo, palette.catGinger);
  head.position.set(0, 0.25, 0.14);
  enableShadows(head);

  const earL = new THREE.Mesh(earGeo, palette.catGinger);
  earL.position.set(-0.055, 0.34, 0.14);
  const earR = new THREE.Mesh(earGeo, palette.catGinger);
  earR.position.set(0.055, 0.34, 0.14);

  const tail = new THREE.Mesh(tailGeo, palette.catGinger);
  tail.position.set(0, 0.2, -0.18);
  tail.rotation.x = -0.6;

  g.add(body, head, earL, earR, tail);
  g.userData.animParts = { head, tail };
  return g;
}

/**
 * Perched courtyard dove OR soaring coastal seagull / hill bird.
 */
function createFlyingBird(
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): { group: THREE.Group; leftWing: THREE.Object3D; rightWing: THREE.Object3D } {
  const group = new THREE.Group();
  const bodyGeo = new THREE.ConeGeometry(0.07, 0.34, 6);
  bodyGeo.rotateX(Math.PI / 2);
  const wingGeo = new THREE.BoxGeometry(0.38, 0.025, 0.14);
  geometries.push(bodyGeo, wingGeo);

  const body = new THREE.Mesh(bodyGeo, palette.woolWhite);
  group.add(body);

  const leftWingPivot = new THREE.Group();
  const lw = new THREE.Mesh(wingGeo, palette.woolWhite);
  lw.position.x = -0.19;
  leftWingPivot.add(lw);

  const rightWingPivot = new THREE.Group();
  const rw = new THREE.Mesh(wingGeo, palette.woolWhite);
  rw.position.x = 0.19;
  rightWingPivot.add(rw);

  group.add(leftWingPivot, rightWingPivot);
  return { group, leftWing: leftWingPivot, rightWing: rightWingPivot };
}

/**
 * Traditional Levantine Mediterranean Wooden Sailing Ship (Lateen-rigged Markab / Felucca).
 */
function createMediterraneanShip(
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();

  // Graceful curved timber hull (extruded bow-to-stern profile)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-3.4, 0.1);
  hullShape.quadraticCurveTo(-2.8, -0.75, -1.6, -0.82);
  hullShape.lineTo(1.7, -0.82);
  hullShape.quadraticCurveTo(3.1, -0.72, 3.85, 0.35); // Swept Levantine prow
  hullShape.lineTo(3.45, 0.55);
  hullShape.quadraticCurveTo(2.4, 0.18, 0, 0.16);
  hullShape.quadraticCurveTo(-2.4, 0.18, -3.25, 0.45);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.95,
    bevelEnabled: true,
    bevelThickness: 0.28,
    bevelSize: 0.22,
    bevelSegments: 2,
  });
  hullGeo.translate(0, 0, -0.975);
  geometries.push(hullGeo);

  const hull = new THREE.Mesh(hullGeo, palette.boatTimber);
  hull.position.y = 0.55;
  enableShadows(hull);
  g.add(hull);

  // Decorative terracotta hull sheer stripe & wooden deck cabin
  const deckGeo = new THREE.BoxGeometry(5.2, 0.14, 1.9);
  const trimGeo = new THREE.BoxGeometry(5.6, 0.16, 2.38);
  const cabinGeo = new THREE.BoxGeometry(1.55, 0.72, 1.38);
  const mastGeo = new THREE.CylinderGeometry(0.065, 0.11, 6.2, 8);
  const yardGeo = new THREE.CylinderGeometry(0.04, 0.055, 6.8, 7);
  geometries.push(deckGeo, trimGeo, cabinGeo, mastGeo, yardGeo);

  const deck = new THREE.Mesh(deckGeo, palette.woodCedar);
  deck.position.set(0, 0.72, 0);
  const trim = new THREE.Mesh(trimGeo, palette.fabricTerracotta);
  trim.position.set(0.1, 0.55, 0);
  const cabin = new THREE.Mesh(cabinGeo, palette.fabricCream);
  cabin.position.set(-1.35, 1.12, 0);
  enableShadows(cabin);

  const mast = new THREE.Mesh(mastGeo, palette.woodCedar);
  mast.position.set(0.45, 3.7, 0);
  mast.rotation.z = -0.06;
  enableShadows(mast);

  // Iconic diagonal Mediterranean lateen yardarm
  const yard = new THREE.Mesh(yardGeo, palette.woodCedar);
  yard.position.set(0.6, 4.4, 0.08);
  yard.rotation.z = -0.68;
  enableShadows(yard);

  // Billowing triangular curved lateen linen sail
  const sailGeo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    -1.95, 2.05, 0.12,
    2.75, 1.95, 0.12,
    -1.95, 2.05, 0.12,
    2.75, 1.95, 0.12,
    3.15, 6.45, 0.1,
    0.55, 3.85, 0.68, // Wind-billowed belly vertex
  ]);
  // Build clean 2-triangle billowing lateen sail
  const sailVerts = new Float32Array([
    -1.85, 1.95, 0.12,
    0.6, 3.85, 0.72,
    3.05, 6.45, 0.1,

    -1.85, 1.95, 0.12,
    2.65, 1.85, 0.14,
    0.6, 3.85, 0.72,

    2.65, 1.85, 0.14,
    3.05, 6.45, 0.1,
    0.6, 3.85, 0.72,
  ]);
  void verts;
  sailGeo.setAttribute('position', new THREE.BufferAttribute(sailVerts, 3));
  sailGeo.computeVertexNormals();
  geometries.push(sailGeo);

  const sail = new THREE.Mesh(sailGeo, palette.sailLinen);
  enableShadows(sail);

  // Small terracotta pennant flag at masthead (plain historic maritime red-terracotta pennant)
  const pennantGeo = new THREE.ConeGeometry(0.14, 0.65, 3);
  pennantGeo.rotateZ(Math.PI / 2);
  geometries.push(pennantGeo);
  const pennant = new THREE.Mesh(pennantGeo, palette.fabricTerracotta);
  pennant.position.set(0.05, 6.65, 0);

  g.add(deck, trim, cabin, mast, yard, sail, pennant);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Graceful curved Date Palm tree for Mediterranean coastal plots (organic TubeGeometry trunk & arched fronds).
 */
function createDatePalm(
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  height = 6.2,
): THREE.Group {
  const g = new THREE.Group();
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.32, height * 0.38, 0.08),
    new THREE.Vector3(0.68, height * 0.78, 0.14),
    new THREE.Vector3(0.95, height, 0.16),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 14, 0.17, 9, false);
  const frondCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.55, 1.05),
    new THREE.Vector3(0, 0.15, 2.15),
    new THREE.Vector3(0, -0.58, 2.75),
  ]);
  const frondGeo = new THREE.TubeGeometry(frondCurve, 12, 0.09, 5, false);
  frondGeo.scale(1.85, 0.38, 1);
  geometries.push(trunkGeo, frondGeo);

  const trunk = new THREE.Mesh(trunkGeo, palette.treeBark);
  enableShadows(trunk);
  g.add(trunk);

  const crownPos = trunkCurve.getPoint(1);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.copy(crownPos);
    pivot.rotation.y = ang;
    pivot.rotation.x = (i % 3 - 1) * 0.12;
    const frond = new THREE.Mesh(frondGeo, i % 2 === 0 ? palette.oliveFoliage : palette.cypressFoliage);
    enableShadows(frond);
    pivot.add(frond);
    g.add(pivot);
  }

  return g;
}

/**
 * Neighboring traditional Ottoman-Levantine limestone house for the Old-City urban setting.
 */
function createNeighborHouse(
  w: number,
  d: number,
  h: number,
  hasDome: boolean,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(w, h, d);
  const parapetGeo = new THREE.BoxGeometry(w + 0.16, 0.45, d + 0.16);
  const winGeo = new THREE.BoxGeometry(0.95, 1.45, 0.14);
  geometries.push(bodyGeo, parapetGeo, winGeo);

  const body = new THREE.Mesh(bodyGeo, palette.stonePrimary);
  body.position.y = h / 2;
  enableShadows(body);
  g.add(body);

  const parapet = new THREE.Mesh(parapetGeo, palette.stoneDark);
  parapet.position.y = h + 0.22;
  enableShadows(parapet);
  g.add(parapet);

  if (hasDome) {
    const domeGeo = new THREE.SphereGeometry(Math.min(w, d) * 0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
    geometries.push(domeGeo);
    const dome = new THREE.Mesh(domeGeo, palette.domePlaster);
    dome.position.y = h + 0.35;
    enableShadows(dome);
    g.add(dome);
  } else {
    const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.72, 1.8, 4);
    roofGeo.rotateY(Math.PI / 4);
    geometries.push(roofGeo);
    const roof = new THREE.Mesh(roofGeo, palette.roofTile);
    roof.position.y = h + 1.1;
    enableShadows(roof);
    g.add(roof);
  }

  // Facade windows with teal shutters
  const floors = h > 5.5 ? 2 : 1;
  for (let f = 0; f < floors; f++) {
    const wy = f * 3.4 + 1.9;
    for (const wx of [-w * 0.26, w * 0.26]) {
      const win = new THREE.Mesh(winGeo, palette.woodShutter);
      win.position.set(wx, wy, d / 2 + 0.02);
      g.add(win);
    }
  }

  return g;
}

/**
 * Builds the entire contextual biome, terrain, water, ships, urban neighbors, orchards,
 * people, and animals around the central Liwan courtyard.
 */
export function buildGeographicEnvironment(
  config: LiwanConfig,
  season: SunSeason,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): EnvironmentBuildResult {
  const group = new THREE.Group();
  const ships: AnimatedShipRef[] = [];
  const birds: AnimatedBirdRef[] = [];
  const people: AnimatedPersonRef[] = [];
  const animals: AnimatedAnimalRef[] = [];
  let seaMesh: THREE.Mesh | null = null;

  const { width, depth, floorHeight, stories, topography, environment, showLife, hasBalcony } = config;
  const rand = seededRand(
    environment === 'coastal-sea'
      ? 101
      : environment === 'citrus-orchard'
        ? 202
        : environment === 'old-city'
          ? 303
          : environment === 'open-field'
            ? 404
            : 505,
  );

  // 1. High-Detail Sculpted Biome Terrain Mesh (76x76 for tight slope conformity) + Solid Multi-Strata Geological Thickness
  const groundSize = 135;
  const terrainSegs = 76;
  const plinthBaseY = -8.2;
  const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize, terrainSegs, terrainSegs);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  const yardHalfW = width / 2 + 5.1;
  const yardMinZ = -depth / 2 - 3.5;
  const yardMaxZ = depth / 2 + 7.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = getTerrainHeight(x, z, config);
    // Drop outer terrain vertices cleanly under the courtyard paving slab to prevent coplanar z-fighting
    if (Math.abs(x) < yardHalfW && z > yardMinZ && z < yardMaxZ) {
      y = Math.min(y, -0.22);
    }
    pos.setY(i, y);
  }
  groundGeo.computeVertexNormals();
  geometries.push(groundGeo);

  const groundMat =
    environment === 'coastal-sea'
      ? palette.terrainSand
      : environment === 'citrus-orchard'
        ? palette.terrainOrchard
        : environment === 'old-city'
          ? palette.terrainCobble
          : environment === 'open-field'
            ? palette.terrainWheat
            : palette.terrainMeadow;

  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.name = '__outer_terrain__';
  groundMesh.receiveShadow = true;

  // Solid 3-strata geological perimeter skirt + watertight bottom cap (architectural topography plinth with real thickness)
  const stride = terrainSegs + 1;
  const edgeChains: Array<Array<{ x: number; y: number; z: number }>> = [];
  const sampleEdge = (coords: Array<[number, number]>) =>
    coords.map(([r, c]) => {
      const idx = r * stride + c;
      return { x: pos.getX(idx), y: pos.getY(idx), z: pos.getZ(idx) };
    });

  // CCW perimeter walk viewed from above -> guarantees outward-facing normals on all 4 sides
  edgeChains.push(
    sampleEdge(Array.from({ length: stride }, (_, c) => [terrainSegs, c])), // South (+Z)
    sampleEdge(Array.from({ length: stride }, (_, i) => [terrainSegs - i, terrainSegs])), // East (+X)
    sampleEdge(Array.from({ length: stride }, (_, i) => [0, terrainSegs - i])), // North (-Z)
    sampleEdge(Array.from({ length: stride }, (_, r) => [r, 0])), // West (-X)
  );

  const buildStrataBand = (
    yTopFn: (ySurf: number) => number,
    yBotFn: (ySurf: number) => number,
    mat: THREE.Material,
  ) => {
    const positions: number[] = [];
    const uvs: number[] = [];
    let uAccum = 0;
    for (const chain of edgeChains) {
      for (let i = 0; i < chain.length - 1; i++) {
        const a = chain[i];
        const b = chain[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        const u0 = uAccum * 0.08;
        const u1 = (uAccum + segLen) * 0.08;
        uAccum += segLen;

        const aTop = yTopFn(a.y);
        const aBot = yBotFn(a.y);
        const bTop = yTopFn(b.y);
        const bBot = yBotFn(b.y);
        const vTopA = aTop * 0.16;
        const vBotA = aBot * 0.16;
        const vTopB = bTop * 0.16;
        const vBotB = bBot * 0.16;

        // Triangle 1: (TL, BL, TR)
        positions.push(a.x, aTop, a.z, a.x, aBot, a.z, b.x, bTop, b.z);
        uvs.push(u0, vTopA, u0, vBotA, u1, vTopB);
        // Triangle 2: (TR, BL, BR)
        positions.push(b.x, bTop, b.z, a.x, aBot, a.z, b.x, bBot, b.z);
        uvs.push(u1, vTopB, u0, vBotA, u1, vBotB);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    geometries.push(geo);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = '__outer_terrain__';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    groundMesh.add(mesh);
  };

  const yStrata1 = (ySurf: number) => Math.max(plinthBaseY + 4.4, ySurf - 1.15);
  const yStrata2 = (ySurf: number) => Math.max(plinthBaseY + 2.3, ySurf - 3.05);

  buildStrataBand((y) => y, yStrata1, palette.soilTopLayer);
  buildStrataBand(yStrata1, yStrata2, palette.soilSubLayer);
  buildStrataBand(yStrata2, () => plinthBaseY, palette.bedrockLayer);

  // Subtle architectural strata contour seams along the 4 cut faces
  const seamPositions: number[] = [];
  for (const chain of edgeChains) {
    for (let i = 0; i < chain.length - 1; i++) {
      const a = chain[i];
      const b = chain[i + 1];
      const pushSeg = (ya: number, yb: number) => {
        seamPositions.push(a.x, ya, a.z, b.x, yb, b.z);
      };
      pushSeg(yStrata1(a.y), yStrata1(b.y));
      pushSeg(yStrata2(a.y), yStrata2(b.y));
      pushSeg(plinthBaseY, plinthBaseY);
    }
  }
  const seamGeo = new THREE.BufferGeometry();
  seamGeo.setAttribute('position', new THREE.Float32BufferAttribute(seamPositions, 3));
  geometries.push(seamGeo);
  const seamLines = new THREE.LineSegments(seamGeo, STRATA_SEAM_LINE_MAT);
  seamLines.name = '__outer_terrain__';
  groundMesh.add(seamLines);

  // Watertight bottom slab cap so the terrain plinth is a complete solid block from every angle
  const bottomCapGeo = new THREE.PlaneGeometry(groundSize, groundSize, 1, 1);
  bottomCapGeo.rotateX(Math.PI / 2);
  geometries.push(bottomCapGeo);
  const bottomCap = new THREE.Mesh(bottomCapGeo, palette.bedrockLayer);
  bottomCap.name = '__outer_terrain__';
  bottomCap.position.y = plinthBaseY;
  bottomCap.receiveShadow = true;
  groundMesh.add(bottomCap);

  group.add(groundMesh);

  // 2. Coastal Cliff Retaining Sea-Wall Terrace (if coastal-cliff topography)
  if (topography === 'coastal-cliff') {
    const cliffZ = depth / 2 + 10.2;
    const cliffWallGeo = new THREE.BoxGeometry(width + 26, 2.8, 1.2);
    const parapetGeo = new THREE.BoxGeometry(width + 26, 0.55, 0.45);
    geometries.push(cliffWallGeo, parapetGeo);

    const cliffWall = new THREE.Mesh(cliffWallGeo, palette.stoneDark);
    cliffWall.position.set(0, -1.45, cliffZ);
    enableShadows(cliffWall);

    const cliffParapet = new THREE.Mesh(parapetGeo, palette.stonePrimary);
    cliffParapet.position.set(0, 0.15, cliffZ - 0.35);
    enableShadows(cliffParapet);

    group.add(cliffWall, cliffParapet);
  }

  // 3. Biome-Specific Landscapes & Architecture
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  if (environment === 'coastal-sea') {
    const seaY = topography === 'coastal-cliff' ? -1.78 : -0.92;
    const seaStartZ = depth / 2 + 15.5;
    const halfTerrain = groundSize * 0.5;
    const seaMinZ = seaStartZ - 3.5;
    const seaLenZ = Math.max(24, halfTerrain - seaMinZ);
    const seaCenterZ = seaMinZ + seaLenZ * 0.5;
    const seaDepthThickness = Math.max(1.2, seaY - (plinthBaseY + 4.2));

    // Architectural Mediterranean Sea Volume aligned flush with the solid topography plinth
    const seaGeo = new THREE.BoxGeometry(groundSize - 0.08, seaDepthThickness, seaLenZ);
    geometries.push(seaGeo);
    seaMesh = new THREE.Mesh(seaGeo, palette.seaWater);
    seaMesh.position.set(0, seaY - seaDepthThickness * 0.5, seaCenterZ);
    seaMesh.receiveShadow = true;
    group.add(seaMesh);

    // Subtle sunlit foam shoreline ribbon
    const foamGeo = new THREE.PlaneGeometry(groundSize - 1.2, 1.35);
    foamGeo.rotateX(-Math.PI / 2);
    geometries.push(foamGeo);
    const foam = new THREE.Mesh(foamGeo, palette.fabricCream);
    foam.position.set(0, seaY + 0.03, seaStartZ - 1.2);
    group.add(foam);

    // Stone Harbor Quay / Jetty jutting into the water
    const pierGeo = new THREE.BoxGeometry(4.2, 1.3, 9.5);
    const bollardGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.55, 8);
    geometries.push(pierGeo, bollardGeo);
    const pier = new THREE.Mesh(pierGeo, palette.stoneDark);
    pier.position.set(-width * 0.42, seaY + 0.35, seaStartZ + 3.2);
    enableShadows(pier);
    group.add(pier);

    for (const bz of [seaStartZ + 1.0, seaStartZ + 4.4, seaStartZ + 7.2]) {
      const b = new THREE.Mesh(bollardGeo, palette.woodCedar);
      b.position.set(-width * 0.42 + 1.65, seaY + 1.15, bz);
      enableShadows(b);
      group.add(b);
    }

    // Coastal Date Palm Trees lining the seaside promenade
    const palmSpots: Array<[number, number, number]> = [
      [-width / 2 - 5.2, depth / 2 + 6.5, 6.4],
      [-width / 2 - 8.4, depth / 2 + 9.2, 5.6],
      [width / 2 + 5.6, depth / 2 + 6.8, 6.8],
      [width / 2 + 9.0, depth / 2 + 9.4, 5.4],
      [-width / 2 - 7.5, -depth * 0.2, 6.1],
      [width / 2 + 7.8, -depth * 0.3, 6.5],
    ];
    for (const [px, pz, ph] of palmSpots) {
      const py = getTerrainHeight(px, pz, config);
      const palm = createDatePalm(palette, geometries, ph);
      palm.position.set(px, py, pz);
      palm.rotation.y = rand() * Math.PI * 2;
      group.add(palm);
    }

    // Iconic Traditional Mediterranean Sailing Ships gliding across the bay!
    const mainShip = createMediterraneanShip(palette, geometries, 1.18);
    const mainShipX = 7.5;
    const mainShipZ = seaStartZ + 14.5;
    mainShip.position.set(mainShipX, seaY + 0.08, mainShipZ);
    mainShip.rotation.y = -0.28;
    group.add(mainShip);
    ships.push({ mesh: mainShip, baseY: seaY + 0.08, baseX: mainShipX, phase: 0.2 });

    const secondShip = createMediterraneanShip(palette, geometries, 0.72);
    const secShipX = -12.5;
    const secShipZ = seaStartZ + 22.0;
    secondShip.position.set(secShipX, seaY + 0.04, secShipZ);
    secondShip.rotation.y = 0.45;
    group.add(secondShip);
    ships.push({ mesh: secondShip, baseY: seaY + 0.04, baseX: secShipX, phase: 2.1 });
  } else if (environment === 'citrus-orchard') {
    // Organized rows of lush Jaffa Orange & Lemon Orchard trees
    const orchardCoords: Array<[number, number, boolean]> = [];
    for (const side of [-1, 1]) {
      for (let col = 0; col < 3; col++) {
        for (let row = -2; row <= 2; row++) {
          const ox = side * (width / 2 + 7.2 + col * 4.6);
          const oz = row * 4.5 + (col % 2) * 1.4;
          orchardCoords.push([ox, oz, (col + row) % 2 === 0]);
        }
      }
    }
    // Back orchard row
    for (let i = -2; i <= 2; i++) {
      orchardCoords.push([i * 4.8, -depth / 2 - 7.5, i % 2 === 0]);
    }

    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.16, 1.45, 9);
    const canopyGeo = createOrganicBlobGeometry(1.18, 2, 29, 0.86, 0.15);
    const fruitGeo = new THREE.SphereGeometry(0.11, 8, 6);
    geometries.push(trunkGeo, canopyGeo, fruitGeo);

    const canopyInst = new THREE.InstancedMesh(canopyGeo, palette.cypressFoliage, orchardCoords.length);
    const orangeList: Array<[number, number, number]> = [];
    const lemonList: Array<[number, number, number]> = [];

    for (let i = 0; i < orchardCoords.length; i++) {
      const [ox, oz, isOrange] = orchardCoords[i];
      const oy = getTerrainHeight(ox, oz, config);
      const tr = new THREE.Mesh(trunkGeo, palette.treeBark);
      tr.position.set(ox, oy + 0.72, oz);
      enableShadows(tr);
      group.add(tr);

      const sc = 0.88 + rand() * 0.26;
      dummy.position.set(ox, oy + 2.15, oz);
      dummy.scale.set(sc * 1.15, sc * 0.92, sc * 1.15);
      dummy.rotation.set(rand(), rand(), rand());
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.32 + (rand() - 0.5) * 0.03, 0.42, 0.27 + (rand() - 0.5) * 0.06);
      canopyInst.setColorAt(i, tint);

      // Hang visible fruit around the outer canopy
      for (let f = 0; f < 5; f++) {
        const a = (f / 5) * Math.PI * 2 + rand();
        const fx = ox + Math.cos(a) * 1.05 * sc;
        const fy = oy + 1.85 + (rand() - 0.3) * 0.7;
        const fz = oz + Math.sin(a) * 1.05 * sc;
        if (isOrange) orangeList.push([fx, fy, fz]);
        else lemonList.push([fx, fy, fz]);
      }
    }
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    canopyInst.computeBoundingSphere();
    enableShadows(canopyInst);
    group.add(canopyInst);

    const addFruitInst = (coords: Array<[number, number, number]>, mat: THREE.Material) => {
      if (coords.length === 0) return;
      const inst = new THREE.InstancedMesh(fruitGeo, mat, coords.length);
      for (let i = 0; i < coords.length; i++) {
        dummy.position.set(coords[i][0], coords[i][1], coords[i][2]);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    };
    addFruitInst(orangeList, palette.orangeFruit);
    addFruitInst(lemonList, palette.citrusFruit);

    // Traditional Stone Irrigation Pool (Birka) & Wooden Citrus Harvest Crates
    const birkaX = width / 2 + 7.2;
    const birkaZ = depth / 2 + 5.8;
    const birkaY = getTerrainHeight(birkaX, birkaZ, config);
    const birkaWallGeo = new THREE.BoxGeometry(3.4, 0.82, 2.8);
    const birkaWaterGeo = new THREE.BoxGeometry(2.9, 0.72, 2.3);
    const crateGeo = new THREE.BoxGeometry(0.85, 0.52, 0.6);
    geometries.push(birkaWallGeo, birkaWaterGeo, crateGeo);

    const birkaWall = new THREE.Mesh(birkaWallGeo, palette.stoneDark);
    birkaWall.position.set(birkaX, birkaY + 0.41, birkaZ);
    enableShadows(birkaWall);
    const birkaWater = new THREE.Mesh(birkaWaterGeo, palette.fountainWater);
    birkaWater.position.set(birkaX, birkaY + 0.44, birkaZ);
    group.add(birkaWall, birkaWater);

    for (const [cx, cz, rot] of [
      [-width / 2 - 4.2, depth / 2 + 6.4, 0.2],
      [-width / 2 - 3.2, depth / 2 + 6.7, -0.35],
      [-width / 2 - 3.7, depth / 2 + 6.55, 0.5],
    ]) {
      const cy = getTerrainHeight(cx, cz, config);
      const crate = new THREE.Mesh(crateGeo, palette.woodCedar);
      crate.position.set(cx, cy + 0.26, cz);
      crate.rotation.y = rot;
      enableShadows(crate);
      group.add(crate);

      for (let k = 0; k < 4; k++) {
        const or = new THREE.Mesh(fruitGeo, palette.orangeFruit);
        or.position.set(cx + (k - 1.5) * 0.14, cy + 0.56, cz + (k % 2 === 0 ? 0.08 : -0.08));
        group.add(or);
      }
    }
  } else if (environment === 'old-city') {
    // Historic Urban Streetscape: Neighboring Ottoman-Levantine Houses & Souq Stall
    const neighbors: Array<[number, number, number, number, number, boolean]> = [
      [-width / 2 - 12.2, -1.5, 8.2, 9.5, 7.2, true],
      [-width / 2 - 13.0, -13.0, 9.0, 8.0, 5.0, false],
      [width / 2 + 12.4, -0.8, 8.6, 10.2, 6.8, false],
      [width / 2 + 13.2, -13.4, 8.4, 8.4, 7.6, true],
      [-6.5, -depth / 2 - 13.5, 9.2, 7.8, 6.2, true],
      [6.8, -depth / 2 - 13.8, 9.8, 8.0, 7.0, false],
    ];
    for (const [nx, nz, nw, nd, nh, dome] of neighbors) {
      const ny = getTerrainHeight(nx, nz, config);
      const nhouse = createNeighborHouse(nw, nd, nh, dome, palette, geometries);
      nhouse.position.set(nx, ny, nz);
      group.add(nhouse);
    }

    // Raised limestone curb along the historic front street
    const streetZ = depth / 2 + 11.2;
    const curbY = getTerrainHeight(0, streetZ - 2.6, config);
    const curbGeo = new THREE.BoxGeometry(54, 0.36, 1.4);
    geometries.push(curbGeo);
    const curb = new THREE.Mesh(curbGeo, palette.stoneDark);
    curb.position.set(0, curbY - 0.04, streetZ - 2.6);
    enableShadows(curb, false, true);
    group.add(curb);

    // Traditional Street Souq Market Stall (grounded & live-movable)
    const { x: stallX, z: stallZ } = resolveSitePos('souq-stall', -width / 2 - 4.2, streetZ - 1.2, config, 2.0);
    const stallY = getTerrainHeight(stallX, stallZ, config);
    const stallGroup = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.05, 0.055, 2.8, 6);
    const awningGeo = new THREE.BoxGeometry(3.2, 0.1, 2.0);
    const tableGeo = new THREE.BoxGeometry(2.8, 0.85, 1.0);
    const basketGeo = new THREE.CylinderGeometry(0.28, 0.2, 0.34, 8);
    geometries.push(postGeo, awningGeo, tableGeo, basketGeo);

    for (const [px, pz] of [
      [-1.4, -0.8],
      [1.4, -0.8],
      [-1.4, 0.8],
      [1.4, 0.8],
    ]) {
      const p = new THREE.Mesh(postGeo, palette.woodCedar);
      p.position.set(px, 1.05, pz);
      enableShadows(p);
      stallGroup.add(p);
    }
    const awning = new THREE.Mesh(awningGeo, palette.fabricTerracotta);
    awning.position.set(0, 2.42, 0);
    awning.rotation.x = 0.18;
    enableShadows(awning);
    const table = new THREE.Mesh(tableGeo, palette.woodCedar);
    table.position.set(0, 0.42, 0);
    enableShadows(table);
    stallGroup.add(awning, table);

    for (let i = 0; i < 3; i++) {
      const bk = new THREE.Mesh(basketGeo, palette.tabunClay);
      bk.position.set(-0.85 + i * 0.85, 1.02, 0.08);
      enableShadows(bk);
      stallGroup.add(bk);
    }
    stallGroup.position.set(stallX, stallY, stallZ);
    tagMovable(stallGroup, 'souq-stall');
    group.add(stallGroup);

    // Wrought-iron historic street lamp posts grounded to terrain
    const lampPoleGeo = new THREE.CylinderGeometry(0.06, 0.09, 4.0, 8);
    const lampHeadGeo = new THREE.OctahedronGeometry(0.22, 0);
    geometries.push(lampPoleGeo, lampHeadGeo);
    for (const lx of [-width / 2 - 1.4, width / 2 + 1.8]) {
      const ly = getTerrainHeight(lx, streetZ - 2.3, config);
      const pole = new THREE.Mesh(lampPoleGeo, palette.wroughtIron);
      pole.position.set(lx, ly + 1.65, streetZ - 2.3);
      enableShadows(pole);
      const glow = new THREE.Mesh(lampHeadGeo, palette.lanternEmissive);
      glow.position.set(lx, ly + 3.72, streetZ - 2.3);
      group.add(pole, glow);
    }
  } else if (environment === 'open-field') {
    // Pastoral Wheat Field: Dry-stone field fences, golden hay bales, scattered shade olive/fig trees
    const fenceGeo = new THREE.BoxGeometry(16, 0.72, 0.46);
    const baleGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.15, 12);
    baleGeo.rotateZ(Math.PI / 2);
    geometries.push(fenceGeo, baleGeo);

    for (const [fx, fz, rot] of [
      [-width / 2 - 12.5, depth * 0.15, 0.12],
      [width / 2 + 12.8, -depth * 0.1, -0.18],
      [-5.5, depth / 2 + 14.5, 0.04],
    ]) {
      const fy = getTerrainHeight(fx, fz, config);
      const wall = new THREE.Mesh(fenceGeo, palette.stoneDark);
      wall.position.set(fx, fy + 0.36, fz);
      wall.rotation.y = rot;
      enableShadows(wall);
      group.add(wall);
    }

    for (const [bx, bz, rot] of [
      [width / 2 + 8.5, depth / 2 + 6.5, 0.4],
      [width / 2 + 10.2, depth / 2 + 7.4, -0.25],
      [width / 2 + 9.3, depth / 2 + 9.0, 0.85],
      [-width / 2 - 9.4, depth / 2 + 8.2, 0.15],
    ]) {
      const by = getTerrainHeight(bx, bz, config);
      const bale = new THREE.Mesh(baleGeo, palette.tabunClay);
      bale.position.set(bx, by + 0.65, bz);
      bale.rotation.y = rot;
      enableShadows(bale);
      group.add(bale);
    }
  }

  // 4. Olive Groves & Cypress Trees (abundant in Galilee/Jerusalem Hills, moderate in Open Field, light accent in Old City)
  if (environment === 'galilee-jerusalem' || environment === 'open-field' || environment === 'old-city') {
    const olivePositions: Array<[number, number]> =
      environment === 'galilee-jerusalem'
        ? [
            [-width / 2 - 5.8, depth / 2 + 2.8],
            [width / 2 + 6.2, depth / 2 + 3.4],
            [-width / 2 - 7.8, -depth * 0.2],
            [width / 2 + 7.6, -depth * 0.35],
            [-width * 0.68, depth / 2 + 9.4],
            [width * 0.72, depth / 2 + 9.8],
            [-width / 2 - 11.5, -depth / 2 - 4.2],
            [width / 2 + 11.2, -depth / 2 - 5.0],
            [-3.5, -depth / 2 - 10.2],
            [5.8, -depth / 2 - 10.6],
          ]
        : environment === 'open-field'
          ? [
              [-width / 2 - 7.5, depth / 2 + 3.2],
              [width / 2 + 8.2, -depth * 0.25],
              [-width / 2 - 10.2, -depth / 2 - 5.0],
              [4.2, -depth / 2 - 9.4],
            ]
          : [
              [-width / 2 - 4.2, depth / 2 + 2.6],
              [width / 2 + 4.4, depth / 2 + 2.8],
            ];

    // Grounded olive trunks (extended -0.45m below local slope + exposed surface roots)
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.3, 2.35, 10);
    const foliageSphereGeo = createOrganicBlobGeometry(0.94, 2, 53, 0.8, 0.16);
    geometries.push(trunkGeo, foliageSphereGeo);

    const clustersPerOlive = 6;
    const oliveInst = new THREE.InstancedMesh(
      foliageSphereGeo,
      palette.oliveFoliage,
      olivePositions.length * clustersPerOlive,
    );

    let fIdx = 0;
    for (const [ox, oz] of olivePositions) {
      const oy = getTerrainHeight(ox, oz, config);
      const trunkGroup = new THREE.Group();
      trunkGroup.position.set(ox, oy, oz);
      const trunk = new THREE.Mesh(trunkGeo, palette.treeBark);
      trunk.position.y = 0.72;
      trunk.rotation.z = (rand() - 0.5) * 0.22;
      enableShadows(trunk);
      trunkGroup.add(trunk);
      addSurfaceRoots(trunkGroup, 0.24, palette, geometries, rand, 4);
      group.add(trunkGroup);

      for (let c = 0; c < clustersPerOlive; c++) {
        const angle = (c / clustersPerOlive) * Math.PI * 2 + rand() * 0.5;
        const rad = c === 0 ? 0.12 : 0.78 + rand() * 0.38;
        dummy.position.set(
          ox + Math.cos(angle) * rad,
          oy + 2.15 + (c === 0 ? 0.45 : rand() * 0.42),
          oz + Math.sin(angle) * rad,
        );
        const sc = 0.85 + rand() * 0.34;
        dummy.scale.set(sc * 1.18, sc * 0.76, sc * 1.18);
        dummy.rotation.set(rand(), rand(), rand());
        dummy.updateMatrix();
        oliveInst.setMatrixAt(fIdx, dummy.matrix);
        tint.setHSL(0.24 + (rand() - 0.5) * 0.04, 0.26, 0.42 + (rand() - 0.5) * 0.09);
        oliveInst.setColorAt(fIdx, tint);
        fIdx++;
      }
    }
    oliveInst.instanceMatrix.needsUpdate = true;
    if (oliveInst.instanceColor) oliveInst.instanceColor.needsUpdate = true;
    oliveInst.computeBoundingSphere();
    enableShadows(oliveInst);
    group.add(oliveInst);

    // Galilee / Jerusalem Limestone Terraces, Stone Well & Tall Cypresses
    if (environment === 'galilee-jerusalem') {
      const cypressCoords: Array<[number, number]> = [
        [-width / 2 - 4.8, -depth / 2 - 3.8],
        [-width / 2 - 6.8, -depth / 2 - 5.4],
        [width / 2 + 5.0, -depth / 2 - 3.4],
        [width / 2 + 7.2, -depth / 2 - 5.2],
        [width / 2 + 9.6, depth * 0.15],
        [-width / 2 - 9.8, depth * 0.22],
        [-3.8, -depth / 2 - 8.0],
        [4.4, -depth / 2 - 8.6],
      ];

      const cypTrunkGeo = new THREE.CylinderGeometry(0.11, 0.18, 1.4, 7);
      const cypConeGeo = new THREE.ConeGeometry(0.74, 5.2, 10);
      geometries.push(cypTrunkGeo, cypConeGeo);

      const cypInst = new THREE.InstancedMesh(cypConeGeo, palette.cypressFoliage, cypressCoords.length);
      for (let i = 0; i < cypressCoords.length; i++) {
        const [cx, cz] = cypressCoords[i];
        const cy = getTerrainHeight(cx, cz, config);
        const tr = new THREE.Mesh(cypTrunkGeo, palette.treeBark);
        tr.position.set(cx, cy + 0.7, cz);
        enableShadows(tr);
        group.add(tr);

        const sc = 0.85 + rand() * 0.38;
        dummy.position.set(cx, cy + 1.2 + 2.6 * sc, cz);
        dummy.scale.set(sc, sc, sc);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.updateMatrix();
        cypInst.setMatrixAt(i, dummy.matrix);
        tint.setHSL(0.34 + (rand() - 0.5) * 0.03, 0.32, 0.25 + (rand() - 0.5) * 0.07);
        cypInst.setColorAt(i, tint);
      }
      cypInst.instanceMatrix.needsUpdate = true;
      if (cypInst.instanceColor) cypInst.instanceColor.needsUpdate = true;
      cypInst.computeBoundingSphere();
      enableShadows(cypInst);
      group.add(cypInst);

      // Dry-stone agricultural hill terraces (Madrega) & limestone boulders
      const terraceGeo = new THREE.BoxGeometry(14.0, 0.85, 0.65);
      const rockGeo = new THREE.DodecahedronGeometry(0.65, 0);
      geometries.push(terraceGeo, rockGeo);
      for (const [tx, tz, rot] of [
        [-width / 2 - 11.0, depth / 2 + 8.5, 0.22],
        [width / 2 + 11.5, depth / 2 + 8.0, -0.2],
      ]) {
        const ty = getTerrainHeight(tx, tz, config);
        const tWall = new THREE.Mesh(terraceGeo, palette.stoneDark);
        tWall.position.set(tx, ty + 0.38, tz);
        tWall.rotation.y = rot;
        enableShadows(tWall);
        group.add(tWall);
      }
      for (const [rx, rz, sc] of [
        [-width / 2 - 8.4, depth / 2 + 6.5, 1.1],
        [width / 2 + 8.8, depth / 2 + 5.6, 0.85],
        [-width / 2 - 11.2, 2.2, 1.25],
      ]) {
        const ry = getTerrainHeight(rx, rz, config);
        const rock = new THREE.Mesh(rockGeo, palette.stoneDark);
        rock.position.set(rx, ry + 0.22 * sc, rz);
        rock.scale.set(sc * 1.3, sc * 0.65, sc);
        enableShadows(rock);
        group.add(rock);
      }
    }
  }

  // 4.5. Enriched Organic Bustan Landscape Layers, Pathways/Roads, Rocks, Wildflowers & Roots
  group.add(buildRichTopographyDetails(config, season, palette, geometries, getTerrainHeight));
  group.add(buildPathsAndRoads(config, palette, geometries, getTerrainHeight));
  if (config.hasVegetableGarden) {
    group.add(buildVegetableGarden(config, season, palette, geometries, getTerrainHeight));
  }
  if (config.hasOrchardGroves) {
    group.add(buildOrchardGroves(config, season, palette, geometries, getTerrainHeight));
  }
  if (config.hasStream && environment !== 'coastal-sea') {
    group.add(buildFlowingStream(config, season, palette, geometries, getTerrainHeight));
  }
  if (config.hasWellAndCistern) {
    group.add(buildWellAndCistern(config, palette, geometries, getTerrainHeight));
  }
  if (config.eraMode === 'today') {
    group.add(buildTodayEraProps(config, palette, geometries, getTerrainHeight));
  }

  // 5. Living People, Animals & Soaring Birds (all grounded to terrain & live-movable!)
  if (showLife) {
    const fz = depth / 2 + 4.4;
    const isToday = config.eraMode === 'today';

    const registerPerson = (
      mesh: THREE.Object3D,
      mode: 'stroll' | 'converse' | 'balcony',
      walkRadius: number,
      speed: number,
      phase: number,
    ) => {
      const parts = (mesh.userData.animParts ?? {}) as {
        armL?: THREE.Object3D;
        armR?: THREE.Object3D;
        head?: THREE.Object3D;
      };
      people.push({
        mesh,
        armL: parts.armL,
        armR: parts.armR,
        head: parts.head,
        baseX: mesh.position.x,
        baseY: mesh.position.y,
        baseZ: mesh.position.z,
        baseRotY: mesh.rotation.y,
        walkRadius,
        speed,
        phase,
        mode,
      });
    };

    const registerAnimal = (
      mesh: THREE.Object3D,
      kind: 'sheep' | 'donkey' | 'cat',
      roamRadius: number,
      speed: number,
      phase: number,
    ) => {
      const parts = (mesh.userData.animParts ?? {}) as {
        head?: THREE.Object3D;
        tail?: THREE.Object3D;
      };
      animals.push({
        mesh,
        head: parts.head,
        tail: parts.tail,
        baseX: mesh.position.x,
        baseY: mesh.position.y,
        baseZ: mesh.position.z,
        baseRotY: mesh.rotation.y,
        roamRadius,
        speed,
        phase,
        kind,
      });
    };

    // A) Courtyard Residents & Guests conversing by the Faskiyeh Fountain (movable group)
    const { x: resX, z: resZ } = resolveSitePos('residents', -1.45, fz + 0.95, config, 1.4);
    const resY = getTerrainHeight(resX, resZ, config);
    const residentsGroup = new THREE.Group();
    residentsGroup.position.set(resX, resY, resZ);

    const host = createPerson(palette, geometries, {
      robeMat: palette.fabricIndigo,
      sashMat: palette.fabricTerracotta,
      headwear: isToday ? 'none' : 'keffiyeh',
      prop: isToday ? 'none' : 'tray',
    });
    host.position.set(-0.5, 0, -0.55);
    host.rotation.y = 1.25;
    residentsGroup.add(host);
    registerPerson(host, 'converse', 0, 1.35, 0.2);

    const guest = createPerson(palette, geometries, {
      robeMat: palette.fabricCream,
      sashMat: palette.fabricOlive,
      headwear: isToday ? 'none' : 'tarbush',
    });
    guest.position.set(0.5, 0, 0.6);
    guest.rotation.y = -2.45;
    residentsGroup.add(guest);
    registerPerson(guest, 'converse', 0, 1.15, 2.1);
    tagMovable(residentsGroup, 'residents');
    group.add(residentsGroup);

    // Strolling resident carrying clay jar across the sunlit courtyard
    const womanX = 2.65;
    const womanZ = fz - 0.25;
    const woman = createPerson(palette, geometries, {
      robeMat: palette.fabricTerracotta,
      sashMat: palette.fabricCream,
      headwear: isToday ? 'none' : 'shawl',
      prop: isToday ? 'none' : 'jar',
      scale: 0.94,
    });
    woman.position.set(womanX, getTerrainHeight(womanX, womanZ, config), womanZ);
    woman.rotation.y = -0.85;
    group.add(woman);
    registerPerson(woman, 'stroll', 2.4, 0.55, 0.5);

    // Second strolling pedestrian along the front garden lane / sidewalk
    const walkerX = -1.2;
    const walkerZ = depth / 2 + 10.1;
    const walker = createPerson(palette, geometries, {
      robeMat: isToday ? palette.fabricOlive : palette.fabricIndigo,
      sashMat: palette.fabricCream,
      headwear: isToday ? 'none' : 'tarbush',
      scale: 0.98,
    });
    walker.position.set(walkerX, getTerrainHeight(walkerX, walkerZ, config), walkerZ);
    walker.rotation.y = Math.PI / 2;
    group.add(walker);
    registerPerson(walker, 'stroll', 4.2, 0.42, 1.8);

    // Resident enjoying the view from the upper Liwan balcony (if multi-story with balcony)
    if (stories >= 2 && hasBalcony) {
      const balconyPerson = createPerson(palette, geometries, {
        robeMat: palette.fabricOlive,
        sashMat: palette.fabricCream,
        headwear: isToday ? 'none' : 'tarbush',
        scale: 0.96,
      });
      balconyPerson.position.set(0.65, (stories - 1) * floorHeight + 0.24, depth / 2 + 1.05);
      balconyPerson.rotation.y = 0.2;
      group.add(balconyPerson);
      registerPerson(balconyPerson, 'balcony', 0.45, 0.4, 1.1);
    }

    // Sunbathing ginger cat on the courtyard entrance edge
    const catX = 1.85;
    const catZ = depth / 2 + 1.35;
    const cat = createCat(palette, geometries);
    cat.position.set(catX, getTerrainHeight(catX, catZ, config), catZ);
    cat.rotation.y = 0.65;
    group.add(cat);
    registerAnimal(cat, 'cat', 0, 1.8, 0.4);

    // B) Context-Specific People & Animals (movable flock & donkey, grounded per-animal & live animated!)
    if (environment === 'galilee-jerusalem' || environment === 'open-field') {
      const { x: sheepBaseX, z: sheepBaseZ } = resolveSitePos(
        'flock',
        width / 2 + 6.8,
        depth / 2 + 5.8,
        config,
        2.4,
      );
      const baseSheepY = getTerrainHeight(sheepBaseX, sheepBaseZ, config);
      const flockGroup = new THREE.Group();
      flockGroup.position.set(sheepBaseX, baseSheepY, sheepBaseZ);

      const sheepOffsets: Array<[number, number, number, boolean]> = [
        [0, 0, 0.4, true],
        [1.45, 0.85, -1.1, false],
        [2.3, -0.5, 2.2, true],
        [-0.9, 1.5, 1.6, true],
        [1.0, 2.1, -0.4, true],
        [3.1, 1.3, 0.9, false],
      ];
      sheepOffsets.forEach(([dx, dz, rot, grazing], idx) => {
        const sy = getTerrainHeight(sheepBaseX + dx, sheepBaseZ + dz, config) - baseSheepY;
        const sheep = createSheep(palette, geometries, grazing);
        sheep.position.set(dx, sy, dz);
        sheep.rotation.y = rot;
        flockGroup.add(sheep);
        registerAnimal(sheep, 'sheep', 0.52, 0.34 + (idx % 3) * 0.08, idx * 1.1);
      });

      const shepY = getTerrainHeight(sheepBaseX - 1.75, sheepBaseZ + 0.35, config) - baseSheepY;
      const shepherd = createPerson(palette, geometries, {
        robeMat: palette.fabricOlive,
        sashMat: palette.fabricTerracotta,
        headwear: isToday ? 'none' : 'keffiyeh',
        prop: 'staff',
      });
      shepherd.position.set(-1.75, shepY, 0.35);
      shepherd.rotation.y = 1.1;
      flockGroup.add(shepherd);
      registerPerson(shepherd, 'converse', 0, 0.9, 0.8);
      tagMovable(flockGroup, 'flock');
      group.add(flockGroup);

      // Village Donkey (live-movable & animated)
      if (!isToday) {
        const { x: dkX, z: dkZ } = resolveSitePos('donkey', -width / 2 - 4.8, depth / 2 + 5.2, config, 1.8);
        const donkey = createDonkey(palette, geometries, false);
        donkey.position.set(dkX, getTerrainHeight(dkX, dkZ, config), dkZ);
        donkey.rotation.y = 0.75;
        tagMovable(donkey, 'donkey');
        group.add(donkey);
        registerAnimal(donkey, 'donkey', 0.4, 0.55, 0.9);
      }
    } else if (environment === 'citrus-orchard') {
      const { x: dkX, z: dkZ } = resolveSitePos('donkey', -width / 2 - 5.2, depth / 2 + 7.2, config, 1.8);
      const donkey = createDonkey(palette, geometries, true);
      donkey.position.set(dkX, getTerrainHeight(dkX, dkZ, config), dkZ);
      donkey.rotation.y = 1.05;
      tagMovable(donkey, 'donkey');
      group.add(donkey);
      registerAnimal(donkey, 'donkey', 0.35, 0.5, 0.3);

      const workerX = -width / 2 - 3.6;
      const workerZ = depth / 2 + 7.8;
      const worker = createPerson(palette, geometries, {
        robeMat: palette.fabricIndigo,
        sashMat: palette.fabricCream,
        headwear: isToday ? 'none' : 'keffiyeh',
      });
      worker.position.set(workerX, getTerrainHeight(workerX, workerZ, config), workerZ);
      worker.rotation.y = -0.8;
      group.add(worker);
      registerPerson(worker, 'converse', 0, 1.2, 1.6);
    } else if (environment === 'coastal-sea') {
      // Fisherman on the stone harbor pier
      const seaY = topography === 'coastal-cliff' ? -1.78 : -0.92;
      const pierZ = depth / 2 + 15.5 + 5.4;
      const fisherman = createPerson(palette, geometries, {
        robeMat: palette.fabricIndigo,
        sashMat: palette.fabricTerracotta,
        headwear: isToday ? 'none' : 'keffiyeh',
        prop: 'staff',
      });
      fisherman.position.set(-width * 0.42, seaY + 1.0, pierZ);
      fisherman.rotation.y = 0.25;
      group.add(fisherman);
      registerPerson(fisherman, 'converse', 0, 0.95, 0.4);
    } else if (environment === 'old-city') {
      // Souq merchant + townspeople on the cobblestone lane
      const streetZ = depth / 2 + 10.6;
      const merchant = createPerson(palette, geometries, {
        robeMat: palette.fabricOlive,
        sashMat: palette.fabricTerracotta,
        headwear: isToday ? 'none' : 'tarbush',
      });
      merchant.position.set(-width / 2 - 4.2, 0, streetZ - 1.3);
      merchant.rotation.y = 0.15;
      group.add(merchant);
      registerPerson(merchant, 'converse', 0, 1.25, 0.5);

      const shopper = createPerson(palette, geometries, {
        robeMat: palette.fabricCream,
        sashMat: palette.fabricIndigo,
        headwear: isToday ? 'none' : 'shawl',
        scale: 0.94,
      });
      shopper.position.set(-width / 2 - 3.3, 0, streetZ + 0.2);
      shopper.rotation.y = -2.4;
      group.add(shopper);
      registerPerson(shopper, 'converse', 0, 1.1, 2.0);

      const donkey = createDonkey(palette, geometries, true);
      donkey.position.set(width / 2 + 3.6, 0, streetZ + 0.4);
      donkey.rotation.y = -1.35;
      group.add(donkey);
      registerAnimal(donkey, 'donkey', 0.3, 0.48, 1.4);
    }

    // C) Graceful Soaring Birds / Coastal Seagulls circling high above
    const birdCount = environment === 'coastal-sea' ? 5 : 3;
    for (let i = 0; i < birdCount; i++) {
      const b = createFlyingBird(palette, geometries);
      const radius = environment === 'coastal-sea' ? 11 + i * 2.4 : 9 + i * 2.2;
      const baseY = stories * floorHeight + 4.8 + i * 1.1;
      const phase = (i / birdCount) * Math.PI * 2;
      const centerZ = environment === 'coastal-sea' ? depth / 2 + 12 : 0;
      b.group.position.set(Math.cos(phase) * radius, baseY, centerZ + Math.sin(phase) * radius);
      b.group.rotation.y = -phase;
      group.add(b.group);
      birds.push({
        mesh: b.group,
        leftWing: b.leftWing,
        rightWing: b.rightWing,
        centerX: 0,
        centerZ,
        radius,
        baseY,
        speed: 0.34 + i * 0.04,
        phase,
      });
    }
  }

  return { group, ships, birds, people, animals, seaMesh, outerTerrainMesh: groundMesh };
}
