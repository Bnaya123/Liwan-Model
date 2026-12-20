import * as THREE from 'three';
import type {
  ArchitecturalPartId,
  CutawayMode,
  LiwanConfig,
  ParametricDerivedSpecs,
  StretchHandleAxis,
  SunSeason,
} from '../types/liwan';
import { deriveParametricSpecs } from './parametricRules';
import {
  buildGeographicEnvironment,
  getTerrainHeight,
  type AnimatedAnimalRef,
  type AnimatedBirdRef,
  type AnimatedPersonRef,
  type AnimatedShipRef,
} from './buildEnvironment';
import {
  addSurfaceRoots,
  createOrganicBlobGeometry,
  resolveSitePos,
  tagMovable,
} from './buildSiteFeatures';
import type { MaterialPalette } from './textures';

export interface BuiltLiwanHouse {
  root: THREE.Group;
  layers: {
    terrain: THREE.Group;
    floors: THREE.Group[];
    roof: THREE.Group;
  };
  outerTerrainMesh: THREE.Mesh;
  courtyardSkirt: THREE.Mesh;
  animatedEnv: {
    ships: AnimatedShipRef[];
    birds: AnimatedBirdRef[];
    people: AnimatedPersonRef[];
    animals: AnimatedAnimalRef[];
    seaMesh: THREE.Mesh | null;
  };
  stretchHandles: THREE.Group;
  handleMaterials: Map<StretchHandleAxis, THREE.MeshStandardMaterial>;
  wireframeGroup: THREE.Group;
  cutawayFrontWalls: THREE.Object3D[];
  baseY: {
    floors: number[];
    roof: number;
  };
  dispose: () => void;
}

function tagPart(obj: THREE.Object3D, partId: ArchitecturalPartId) {
  obj.userData.partId = partId;
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

function enableShadows(mesh: THREE.Mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
}

function createCorinthianColumn(
  height: number,
  radius: number,
  stoneMat: THREE.Material,
  accentMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();

  const plinthH = height * 0.08;
  const plinthGeo = new THREE.BoxGeometry(radius * 2.8, plinthH, radius * 2.8);
  geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, accentMat);
  plinth.position.y = plinthH * 0.5;
  enableShadows(plinth);
  group.add(plinth);

  const shaftH = height - plinthH * 2;
  const pts = [
    new THREE.Vector2(radius * 1.25, 0),
    new THREE.Vector2(radius * 1.32, shaftH * 0.04),
    new THREE.Vector2(radius * 1.04, shaftH * 0.09),
    new THREE.Vector2(radius * 0.96, shaftH * 0.5),
    new THREE.Vector2(radius * 0.88, shaftH * 0.86),
    new THREE.Vector2(radius * 1.05, shaftH * 0.91),
    new THREE.Vector2(radius * 1.38, shaftH * 0.98),
    new THREE.Vector2(radius * 1.38, shaftH),
  ];
  const latheGeo = new THREE.LatheGeometry(pts, 16);
  geometries.push(latheGeo);
  const shaft = new THREE.Mesh(latheGeo, stoneMat);
  shaft.position.y = plinthH;
  enableShadows(shaft);
  group.add(shaft);

  const capGeo = new THREE.BoxGeometry(radius * 2.9, plinthH, radius * 2.9);
  geometries.push(capGeo);
  const cap = new THREE.Mesh(capGeo, accentMat);
  cap.position.y = height - plinthH * 0.5;
  enableShadows(cap);
  group.add(cap);

  return group;
}

/**
 * Builds an extruded masonry wall panel with semicircular arches, radial Ablaq voussoirs,
 * Corinthian columns, clear lower glazing, and vibrant stained-glass arched fanlight transoms.
 */
function buildArchedWallBay(
  bayWidth: number,
  bayHeight: number,
  wallDepth: number,
  archCount: number,
  springY: number,
  archRadius: number,
  baseOpenY: number,
  glazed: boolean,
  hasAblaqVoussoirs: boolean,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-bayWidth / 2, 0);
  shape.lineTo(bayWidth / 2, 0);
  shape.lineTo(bayWidth / 2, bayHeight);
  shape.lineTo(-bayWidth / 2, bayHeight);
  shape.closePath();

  const spacing = bayWidth / archCount;
  const effectiveR = Math.min(archRadius, spacing * 0.41, bayHeight - springY - 0.25);
  const centers: number[] = [];

  for (let i = 0; i < archCount; i++) {
    const cx = -bayWidth / 2 + spacing * (i + 0.5);
    centers.push(cx);
    const hole = new THREE.Path();
    hole.moveTo(cx - effectiveR, baseOpenY);
    hole.lineTo(cx - effectiveR, springY);
    hole.absarc(cx, springY, effectiveR, Math.PI, 0, true);
    hole.lineTo(cx + effectiveR, baseOpenY);
    hole.closePath();
    shape.holes.push(hole);
  }

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: wallDepth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 14,
  });
  extrudeGeo.translate(0, 0, -wallDepth / 2);
  geometries.push(extrudeGeo);

  const wallMesh = new THREE.Mesh(extrudeGeo, palette.stonePrimary);
  enableShadows(wallMesh);
  group.add(wallMesh);

  const vGeo = new THREE.BoxGeometry(0.17, 0.24, wallDepth + 0.08);
  geometries.push(vGeo);

  for (let i = 0; i < archCount; i++) {
    const cx = centers[i];
    const vCount = 9;
    for (let v = 0; v < vCount; v++) {
      const ang = Math.PI - ((v + 0.5) / vCount) * Math.PI;
      const vx = cx + Math.cos(ang) * (effectiveR + 0.11);
      const vy = springY + Math.sin(ang) * (effectiveR + 0.11);
      const mat =
        hasAblaqVoussoirs && v % 2 === 0 ? palette.stoneAccent : palette.stoneDark;
      const stone = new THREE.Mesh(vGeo, mat);
      stone.position.set(vx, vy, 0);
      stone.rotation.z = ang - Math.PI / 2;
      enableShadows(stone, true, false);
      group.add(stone);
    }

    if (glazed) {
      // Lower clear architectural glass pane
      const lowerH = Math.max(0.2, springY - baseOpenY - 0.06);
      const lowerGlassGeo = new THREE.PlaneGeometry(effectiveR * 1.92, lowerH);
      geometries.push(lowerGlassGeo);
      const lowerGlass = new THREE.Mesh(lowerGlassGeo, palette.glass);
      lowerGlass.position.set(cx, baseOpenY + lowerH * 0.5 + 0.03, 0);
      lowerGlass.renderOrder = 4;
      group.add(lowerGlass);

      // Semicircular jewel-toned stained-glass fanlight in the arch crown!
      const fanGeo = new THREE.CircleGeometry(effectiveR - 0.03, 18, 0, Math.PI);
      geometries.push(fanGeo);
      const fanMesh = new THREE.Mesh(fanGeo, palette.stainedGlass);
      fanMesh.position.set(cx, springY, 0.02);
      fanMesh.renderOrder = 5;
      group.add(fanMesh);

      // Carved cedar muntins & transom bar
      const vBarGeo = new THREE.BoxGeometry(0.055, lowerH + effectiveR * 0.92, 0.08);
      const hBarGeo = new THREE.BoxGeometry(effectiveR * 1.96, 0.065, 0.08);
      geometries.push(vBarGeo, hBarGeo);

      const vBar = new THREE.Mesh(vBarGeo, palette.woodCedar);
      vBar.position.set(cx, baseOpenY + (lowerH + effectiveR * 0.92) * 0.5, 0.03);
      const transom = new THREE.Mesh(hBarGeo, palette.woodCedar);
      transom.position.set(cx, springY, 0.03);
      const midBar = new THREE.Mesh(hBarGeo, palette.woodCedar);
      midBar.position.set(cx, baseOpenY + lowerH * 0.5, 0.03);
      group.add(vBar, transom, midBar);
    }
  }

  if (archCount >= 2) {
    const colRad = Math.min(0.13, spacing * 0.09);
    for (let i = 0; i < archCount - 1; i++) {
      const colX = (centers[i] + centers[i + 1]) * 0.5;
      const col = createCorinthianColumn(
        springY - baseOpenY,
        colRad,
        palette.stonePrimary,
        palette.stoneAccent,
        geometries,
      );
      col.position.set(colX, baseOpenY, wallDepth * 0.26);
      group.add(col);
    }
  }

  return group;
}

/**
 * Creates a recessed Levantine window with molded stone sill, keystone lintel, glass, and deep teal louvered shutters.
 */
function createWindowAssembly(
  w: number,
  h: number,
  wallDepth: number,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const g = new THREE.Group();

  const sillGeo = new THREE.BoxGeometry(w + 0.28, 0.14, wallDepth + 0.22);
  const lintelGeo = new THREE.BoxGeometry(w + 0.26, 0.19, wallDepth + 0.16);
  const keystoneGeo = new THREE.BoxGeometry(0.24, 0.28, wallDepth + 0.2);
  const recessGeo = new THREE.BoxGeometry(w, h, wallDepth * 0.4);
  const frameVGeo = new THREE.BoxGeometry(0.055, h, 0.08);
  const frameHGeo = new THREE.BoxGeometry(w, 0.055, 0.08);
  const shutterW = w * 0.46;
  const shutterGeo = new THREE.BoxGeometry(shutterW, h * 0.96, 0.05);
  geometries.push(sillGeo, lintelGeo, keystoneGeo, recessGeo, frameVGeo, frameHGeo, shutterGeo);

  const sill = new THREE.Mesh(sillGeo, palette.stoneDark);
  sill.position.set(0, -h * 0.5 - 0.05, 0.05);
  enableShadows(sill);

  const lintel = new THREE.Mesh(lintelGeo, palette.stoneAccent);
  lintel.position.set(0, h * 0.5 + 0.09, 0.04);
  enableShadows(lintel);

  const keystone = new THREE.Mesh(keystoneGeo, palette.stoneDark);
  keystone.position.set(0, h * 0.5 + 0.11, 0.05);
  enableShadows(keystone);

  const glassMesh = new THREE.Mesh(recessGeo, palette.glass);
  glassMesh.position.set(0, 0, -0.02);
  glassMesh.renderOrder = 3;

  const fv = new THREE.Mesh(frameVGeo, palette.woodCedar);
  fv.position.z = wallDepth * 0.22;
  const fh = new THREE.Mesh(frameHGeo, palette.woodCedar);
  fh.position.set(0, h * 0.15, wallDepth * 0.22);

  const leftShutter = new THREE.Mesh(shutterGeo, palette.woodShutter);
  leftShutter.position.set(-w * 0.5 - shutterW * 0.4, 0, wallDepth * 0.54);
  leftShutter.rotation.y = 0.28;
  enableShadows(leftShutter, true, false);

  const rightShutter = new THREE.Mesh(shutterGeo, palette.woodShutter);
  rightShutter.position.set(w * 0.5 + shutterW * 0.4, 0, wallDepth * 0.54);
  rightShutter.rotation.y = -0.28;
  enableShadows(rightShutter, true, false);

  g.add(sill, lintel, keystone, glassMesh, fv, fh, leftShutter, rightShutter);
  return g;
}

function buildWingFacadeWall(
  wallW: number,
  wallH: number,
  wallD: number,
  windowCount: number,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const g = new THREE.Group();
  const count = Math.max(1, Math.min(4, Math.round(windowCount)));
  const baySpan = wallW / count;
  const winW = Math.min(1.12, baySpan * 0.44);
  const winH = wallH * 0.47;
  const winY = wallH * 0.52;

  const shape = new THREE.Shape();
  shape.moveTo(-wallW / 2, 0);
  shape.lineTo(wallW / 2, 0);
  shape.lineTo(wallW / 2, wallH);
  shape.lineTo(-wallW / 2, wallH);
  shape.closePath();

  const centers: number[] = [];
  for (let i = 0; i < count; i++) {
    const cx = -wallW / 2 + baySpan * (i + 0.5);
    centers.push(cx);
    const hole = new THREE.Path();
    hole.moveTo(cx - winW / 2, winY - winH / 2);
    hole.lineTo(cx + winW / 2, winY - winH / 2);
    hole.lineTo(cx + winW / 2, winY + winH / 2);
    hole.lineTo(cx - winW / 2, winY + winH / 2);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, { depth: wallD, bevelEnabled: false });
  geo.translate(0, 0, -wallD / 2);
  geometries.push(geo);

  const wallMesh = new THREE.Mesh(geo, palette.stonePrimary);
  enableShadows(wallMesh);
  g.add(wallMesh);

  for (const cx of centers) {
    const win = createWindowAssembly(winW, winH, wallD, palette, geometries);
    win.position.set(cx, winY, 0);
    g.add(win);
  }

  return g;
}

/**
 * Creates a lively terracotta potted planter with leafy greenery and magenta bougainvillea blossoms.
 */
function createTerracottaPlanter(
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  withFlowers = true,
): THREE.Group {
  const g = new THREE.Group();
  const potGeo = new THREE.CylinderGeometry(0.28, 0.18, 0.42, 10);
  const rimGeo = new THREE.TorusGeometry(0.28, 0.04, 6, 12);
  const bushGeo = new THREE.DodecahedronGeometry(0.32, 1);
  geometries.push(potGeo, rimGeo, bushGeo);

  const pot = new THREE.Mesh(potGeo, palette.terracottaPot);
  pot.position.y = 0.21;
  enableShadows(pot);
  const rim = new THREE.Mesh(rimGeo, palette.terracottaPot);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.4;
  const bush = new THREE.Mesh(bushGeo, palette.oliveFoliage);
  bush.position.set(0, 0.56, 0);
  bush.scale.set(1.1, 0.9, 1.1);
  enableShadows(bush);
  g.add(pot, rim, bush);

  if (withFlowers) {
    const bloomGeo = new THREE.DodecahedronGeometry(0.14, 0);
    geometries.push(bloomGeo);
    for (const [bx, by, bz] of [
      [-0.18, 0.72, 0.14],
      [0.16, 0.76, 0.1],
      [0.02, 0.84, -0.1],
    ]) {
      const fl = new THREE.Mesh(bloomGeo, palette.bougainvillea);
      fl.position.set(bx, by, bz);
      g.add(fl);
    }
  }
  return g;
}

function buildFloorInterior(
  config: LiwanConfig,
  derived: ParametricDerivedSpecs,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();
  const { width, depth, floorHeight, hasInteriorDiwan } = config;
  const { liwanWidth, wingWidth, effectiveRoomsPerWing, innerLiwanArches, lanternCount } = derived;
  const wallT = Math.max(0.32, Math.min(1.1, config.wallThickness ?? 0.65));

  const slabGeo = new THREE.BoxGeometry(width - 0.08, 0.24, depth - 0.08);
  geometries.push(slabGeo);
  const slab = new THREE.Mesh(slabGeo, palette.stoneDark);
  slab.position.y = 0.12;
  enableShadows(slab, false, true);
  group.add(slab);

  const balatGeo = new THREE.PlaneGeometry(liwanWidth - 0.2, depth - wallT * 2);
  geometries.push(balatGeo);
  const balat = new THREE.Mesh(balatGeo, palette.balatFloor);
  balat.rotation.x = -Math.PI / 2;
  balat.position.set(0, 0.255, 0);
  balat.receiveShadow = true;
  tagPart(balat, 'central-liwan');
  group.add(balat);

  const wingFloorGeo = new THREE.PlaneGeometry(wingWidth - wallT, depth - wallT * 2);
  geometries.push(wingFloorGeo);
  for (const side of [-1, 1]) {
    const wf = new THREE.Mesh(wingFloorGeo, palette.plasterInterior);
    wf.rotation.x = -Math.PI / 2;
    wf.position.set(side * (liwanWidth / 2 + wingWidth / 2), 0.25, 0);
    wf.receiveShadow = true;
    tagPart(wf, 'flanking-rooms');
    group.add(wf);
  }

  const partH = floorHeight - 0.24;
  const partLen = depth - wallT * 2;
  const roomDepth = partLen / effectiveRoomsPerWing;
  const doorW = Math.min(1.05, roomDepth * 0.42);
  const doorH = Math.min(2.35, partH * 0.72);

  for (const side of [-1, 1]) {
    const partShape = new THREE.Shape();
    partShape.moveTo(-partLen / 2, 0);
    partShape.lineTo(partLen / 2, 0);
    partShape.lineTo(partLen / 2, partH);
    partShape.lineTo(-partLen / 2, partH);
    partShape.closePath();

    for (let r = 0; r < effectiveRoomsPerWing; r++) {
      const dz = -partLen / 2 + roomDepth * (r + 0.5);
      const hole = new THREE.Path();
      hole.moveTo(dz - doorW / 2, 0);
      hole.lineTo(dz - doorW / 2, doorH - doorW / 2);
      hole.absarc(dz, doorH - doorW / 2, doorW / 2, Math.PI, 0, true);
      hole.lineTo(dz + doorW / 2, 0);
      hole.closePath();
      partShape.holes.push(hole);
    }

    const partGeo = new THREE.ExtrudeGeometry(partShape, { depth: 0.24, bevelEnabled: false });
    partGeo.translate(0, 0, -0.12);
    geometries.push(partGeo);

    const partWall = new THREE.Mesh(partGeo, palette.plasterInterior);
    partWall.rotation.y = Math.PI / 2;
    partWall.position.set(side * (liwanWidth / 2), 0.24, 0);
    enableShadows(partWall);
    tagPart(partWall, 'central-liwan');
    group.add(partWall);

    const divGeo = new THREE.BoxGeometry(wingWidth - wallT * 0.5, partH, 0.2);
    geometries.push(divGeo);
    for (let r = 1; r < effectiveRoomsPerWing; r++) {
      const zPos = -partLen / 2 + roomDepth * r;
      const div = new THREE.Mesh(divGeo, palette.plasterInterior);
      div.position.set(side * (liwanWidth / 2 + wingWidth / 2), 0.24 + partH / 2, zPos);
      enableShadows(div);
      tagPart(div, 'flanking-rooms');
      group.add(div);
    }

    const doorLeafGeo = new THREE.BoxGeometry(0.06, doorH - 0.15, doorW * 0.45);
    geometries.push(doorLeafGeo);
    for (let r = 0; r < effectiveRoomsPerWing; r++) {
      const dz = -partLen / 2 + roomDepth * (r + 0.5);
      const leaf = new THREE.Mesh(doorLeafGeo, palette.woodCedar);
      leaf.position.set(
        side * (liwanWidth / 2 + 0.22),
        0.24 + (doorH - 0.15) * 0.5,
        dz - doorW * 0.28,
      );
      leaf.rotation.y = side * 0.4;
      group.add(leaf);
    }
  }

  if (innerLiwanArches > 0) {
    const innerArchSpan = liwanWidth - 0.24;
    const innerShape = new THREE.Shape();
    innerShape.moveTo(-innerArchSpan / 2, 0);
    innerShape.lineTo(innerArchSpan / 2, 0);
    innerShape.lineTo(innerArchSpan / 2, partH);
    innerShape.lineTo(-innerArchSpan / 2, partH);
    innerShape.closePath();

    const r = Math.min(innerArchSpan * 0.4, partH * 0.34);
    const hole = new THREE.Path();
    hole.moveTo(-r, 0);
    hole.lineTo(-r, partH - r - 0.36);
    hole.absarc(0, partH - r - 0.36, r, Math.PI, 0, true);
    hole.lineTo(r, 0);
    hole.closePath();
    innerShape.holes.push(hole);

    const innerGeo = new THREE.ExtrudeGeometry(innerShape, { depth: 0.34, bevelEnabled: false });
    innerGeo.translate(0, 0, -0.17);
    geometries.push(innerGeo);

    for (let a = 0; a < innerLiwanArches; a++) {
      const zPos =
        innerLiwanArches === 1 ? -0.4 : -partLen * 0.22 + a * (partLen * 0.44);
      const dividerArch = new THREE.Mesh(innerGeo, palette.plasterInterior);
      dividerArch.position.set(0, 0.24, zPos);
      enableShadows(dividerArch);
      tagPart(dividerArch, 'central-liwan');
      group.add(dividerArch);
    }
  }

  if (hasInteriorDiwan) {
    const isToday = config.eraMode === 'today';
    const diwanGroup = new THREE.Group();
    const floorY = 0.24;

    // 1) Central Liwan Salon & Diwan (סלון ודיוואן מרכזי)
    const carpetW = Math.min(liwanWidth * 0.62, 3.6);
    const carpetL = Math.min(depth * 0.68, 9.8);
    const carpetGeo = new THREE.BoxGeometry(carpetW, 0.03, carpetL);
    geometries.push(carpetGeo);
    const carpetMesh = new THREE.Mesh(carpetGeo, palette.carpet);
    carpetMesh.position.set(0, floorY + 0.02, 0.2);
    carpetMesh.receiveShadow = true;
    diwanGroup.add(carpetMesh);

    const benchL = Math.min(liwanWidth * 0.74, 4.2);
    const benchBaseGeo = new THREE.BoxGeometry(benchL, 0.36, 0.84);
    const cushionGeo = new THREE.BoxGeometry(benchL - 0.08, 0.16, 0.78);
    const backPillowGeo = new THREE.BoxGeometry(0.58, 0.38, 0.2);
    geometries.push(benchBaseGeo, cushionGeo, backPillowGeo);

    const benchZ = -depth / 2 + wallT + 0.58;
    const benchBase = new THREE.Mesh(benchBaseGeo, palette.woodCedar);
    benchBase.position.set(0, floorY + 0.18, benchZ);
    enableShadows(benchBase);
    diwanGroup.add(benchBase);

    const mattress = new THREE.Mesh(
      cushionGeo,
      isToday ? palette.fabricCream : palette.cushionFabric,
    );
    mattress.position.set(0, floorY + 0.44, benchZ);
    enableShadows(mattress);
    diwanGroup.add(mattress);

    const pillowCount = Math.max(3, Math.round(benchL / 0.82));
    for (let p = 0; p < pillowCount; p++) {
      const px = THREE.MathUtils.lerp(-benchL * 0.38, benchL * 0.38, p / (pillowCount - 1));
      const pillow = new THREE.Mesh(
        backPillowGeo,
        isToday ? palette.fabricIndigo : palette.carpet,
      );
      pillow.position.set(px, floorY + 0.66, benchZ - 0.24);
      pillow.rotation.x = 0.18;
      diwanGroup.add(pillow);
    }

    // Side salon armchairs / side divans flanking the coffee table
    const armW = Math.min(1.45, depth * 0.16);
    const sideSofaGeo = new THREE.BoxGeometry(0.76, 0.46, armW);
    const sideBackGeo = new THREE.BoxGeometry(0.18, 0.42, armW);
    geometries.push(sideSofaGeo, sideBackGeo);
    for (const s of [-1, 1]) {
      const sx = s * Math.min(liwanWidth * 0.36, 1.85);
      const seat = new THREE.Mesh(
        sideSofaGeo,
        isToday ? palette.fabricCream : palette.cushionFabric,
      );
      seat.position.set(sx, floorY + 0.23, benchZ + 1.45);
      enableShadows(seat);
      const back = new THREE.Mesh(sideBackGeo, palette.woodCedar);
      back.position.set(sx + s * 0.34, floorY + 0.52, benchZ + 1.45);
      diwanGroup.add(seat, back);
    }

    // Center coffee table with brass tray & Levantine coffee pot (Dallah)
    const tableLegGeo = new THREE.CylinderGeometry(0.28, 0.36, 0.38, 8);
    const trayGeo = new THREE.CylinderGeometry(0.56, 0.52, 0.04, 16);
    const dallahGeo = new THREE.CylinderGeometry(0.06, 0.1, 0.28, 10);
    geometries.push(tableLegGeo, trayGeo, dallahGeo);
    const tableLeg = new THREE.Mesh(tableLegGeo, palette.woodCedar);
    tableLeg.position.set(0, floorY + 0.19, benchZ + 1.45);
    const tray = new THREE.Mesh(trayGeo, palette.brass);
    tray.position.set(0, floorY + 0.4, benchZ + 1.45);
    const dallah = new THREE.Mesh(dallahGeo, palette.brass);
    dallah.position.set(0.08, floorY + 0.56, benchZ + 1.42);
    diwanGroup.add(tableLeg, tray, dallah);

    // Forward Liwan Family Dining Table + 4 Chairs (gives real livable scale in the salon)
    if (depth >= 10.2) {
      const dinZ = depth * 0.2;
      const dinW = Math.min(liwanWidth * 0.44, 1.75);
      const dinL = 1.15;
      const dinTopGeo = new THREE.BoxGeometry(dinW, 0.07, dinL);
      const dinLegGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.74, 8);
      const chSeatGeo = new THREE.BoxGeometry(0.42, 0.06, 0.42);
      const chBackGeo = new THREE.BoxGeometry(0.42, 0.46, 0.05);
      geometries.push(dinTopGeo, dinLegGeo, chSeatGeo, chBackGeo);

      const dinTop = new THREE.Mesh(dinTopGeo, palette.woodCedar);
      dinTop.position.set(0, floorY + 0.76, dinZ);
      enableShadows(dinTop);
      diwanGroup.add(dinTop);

      for (const lx of [-dinW * 0.42, dinW * 0.42]) {
        for (const lz of [-dinL * 0.4, dinL * 0.4]) {
          const leg = new THREE.Mesh(dinLegGeo, palette.woodCedar);
          leg.position.set(lx, floorY + 0.37, dinZ + lz);
          diwanGroup.add(leg);
        }
      }
      for (const sz of [-1, 1]) {
        for (const cx of [-dinW * 0.25, dinW * 0.25]) {
          const seat = new THREE.Mesh(chSeatGeo, palette.cushionFabric);
          seat.position.set(cx, floorY + 0.46, dinZ + sz * (dinL * 0.5 + 0.22));
          const back = new THREE.Mesh(chBackGeo, palette.woodCedar);
          back.position.set(cx, floorY + 0.7, dinZ + sz * (dinL * 0.5 + 0.42));
          diwanGroup.add(seat, back);
        }
      }
    }

    // Hanging Brass Lanterns
    const chainGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.05, 6);
    const lampGeo = new THREE.OctahedronGeometry(0.22, 0);
    geometries.push(chainGeo, lampGeo);
    for (let l = 0; l < lanternCount; l++) {
      const lz =
        lanternCount === 1
          ? 0.5
          : THREE.MathUtils.lerp(-partLen * 0.28, partLen * 0.28, l / (lanternCount - 1));
      const chain = new THREE.Mesh(chainGeo, palette.brass);
      chain.position.set(0, floorHeight - 0.58, lz);
      const lamp = new THREE.Mesh(lampGeo, palette.lanternEmissive);
      lamp.position.set(0, floorHeight - 1.14, lz);
      diwanGroup.add(chain, lamp);
    }

    // 2) Wing Rooms: Kitchen, Bathroom & Bedrooms (scaled cleanly to wingWidth x roomDepth!)
    const wingCenterOffset = liwanWidth / 2 + wingWidth / 2;
    const usableW = Math.max(1.5, wingWidth - wallT - 0.55);
    const usableD = Math.max(1.8, roomDepth - 0.55);

    const buildBedroomSet = (cx: number, cz: number, side: number) => {
      const bedW = Math.min(1.65, usableW * 0.62);
      const bedL = Math.min(2.0, usableD * 0.58);
      const bedX = cx + side * (usableW * 0.14);
      const frameGeo = new THREE.BoxGeometry(bedW, 0.28, bedL);
      const matGeo = new THREE.BoxGeometry(bedW - 0.08, 0.18, bedL - 0.08);
      const duvetGeo = new THREE.BoxGeometry(bedW - 0.04, 0.08, bedL * 0.62);
      const headGeo = new THREE.BoxGeometry(bedW, 0.72, 0.1);
      const pilGeo = new THREE.BoxGeometry(bedW * 0.38, 0.12, 0.34);
      const wardGeo = new THREE.BoxGeometry(0.55, 1.92, Math.min(1.25, usableD * 0.38));
      const rugGeo = new THREE.BoxGeometry(usableW * 0.55, 0.02, usableD * 0.48);
      geometries.push(frameGeo, matGeo, duvetGeo, headGeo, pilGeo, wardGeo, rugGeo);

      const rug = new THREE.Mesh(rugGeo, palette.carpet);
      rug.position.set(cx, floorY + 0.015, cz);
      const frame = new THREE.Mesh(frameGeo, palette.woodCedar);
      frame.position.set(bedX, floorY + 0.14, cz);
      enableShadows(frame);
      const matt = new THREE.Mesh(matGeo, palette.fabricCream);
      matt.position.set(bedX, floorY + 0.36, cz);
      const duvet = new THREE.Mesh(
        duvetGeo,
        isToday ? palette.fabricTerracotta : palette.fabricOlive,
      );
      duvet.position.set(bedX, floorY + 0.46, cz + bedL * 0.16);
      const head = new THREE.Mesh(headGeo, palette.woodCedar);
      head.position.set(bedX, floorY + 0.54, cz - bedL / 2 + 0.06);
      diwanGroup.add(rug, frame, matt, duvet, head);

      for (const px of [-bedW * 0.22, bedW * 0.22]) {
        const pil = new THREE.Mesh(pilGeo, palette.fabricCream);
        pil.position.set(bedX + px, floorY + 0.5, cz - bedL * 0.32);
        diwanGroup.add(pil);
      }

      // Wardrobe / Traditional Cedar Sanduq Chest against outer wall
      const ward = new THREE.Mesh(wardGeo, palette.woodCedar);
      ward.position.set(
        cx - side * (usableW * 0.36),
        floorY + (isToday ? 0.96 : 0.42),
        cz - usableD * 0.12,
      );
      if (!isToday) ward.scale.y = 0.42;
      enableShadows(ward);
      diwanGroup.add(ward);
    };

    const buildKitchenSet = (cx: number, cz: number) => {
      const counterLen = Math.min(usableW * 0.84, 2.75);
      const counterD = 0.62;
      const counterZ = cz - usableD * 0.36;
      const baseCabGeo = new THREE.BoxGeometry(counterLen, 0.84, counterD);
      const topSlabGeo = new THREE.BoxGeometry(counterLen + 0.06, 0.07, counterD + 0.06);
      const sinkGeo = new THREE.BoxGeometry(0.56, 0.06, 0.4);
      const stoveGeo = new THREE.BoxGeometry(0.66, 0.05, 0.5);
      const burnerGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10);
      const fridgeGeo = new THREE.BoxGeometry(0.68, 1.88, 0.68);
      const potGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.16, 12);
      geometries.push(baseCabGeo, topSlabGeo, sinkGeo, stoveGeo, burnerGeo, fridgeGeo, potGeo);

      const baseCab = new THREE.Mesh(
        baseCabGeo,
        isToday ? palette.woodCedar : palette.stonePrimary,
      );
      baseCab.position.set(cx, floorY + 0.42, counterZ);
      enableShadows(baseCab);
      const topSlab = new THREE.Mesh(
        topSlabGeo,
        isToday ? palette.whiteTank : palette.stoneDark,
      );
      topSlab.position.set(cx, floorY + 0.87, counterZ);
      diwanGroup.add(baseCab, topSlab);

      // Sink & Stove/Hearth on counter
      const sink = new THREE.Mesh(sinkGeo, palette.fountainWater);
      sink.position.set(cx - counterLen * 0.25, floorY + 0.91, counterZ);
      const stove = new THREE.Mesh(stoveGeo, palette.wroughtIron);
      stove.position.set(cx + counterLen * 0.22, floorY + 0.91, counterZ);
      diwanGroup.add(sink, stove);

      for (const [bx, bz] of [
        [-0.16, -0.11],
        [0.16, -0.11],
        [-0.16, 0.11],
        [0.16, 0.11],
      ]) {
        const b = new THREE.Mesh(burnerGeo, palette.fabricCharcoal);
        b.position.set(cx + counterLen * 0.22 + bx, floorY + 0.94, counterZ + bz);
        diwanGroup.add(b);
      }

      if (isToday) {
        // Tall modern refrigerator & upper cabinets
        const fridge = new THREE.Mesh(fridgeGeo, palette.whiteTank);
        fridge.position.set(cx - usableW * 0.34, floorY + 0.94, cz + usableD * 0.2);
        enableShadows(fridge);
        const upperGeo = new THREE.BoxGeometry(counterLen * 0.85, 0.66, 0.36);
        geometries.push(upperGeo);
        const upper = new THREE.Mesh(upperGeo, palette.woodCedar);
        upper.position.set(cx, floorY + 1.92, counterZ - 0.12);
        diwanGroup.add(fridge, upper);
      } else {
        // Traditional Levantine copper pots & clay water amphorae (Jarra)
        const pot = new THREE.Mesh(potGeo, palette.copperBucket);
        pot.position.set(cx + counterLen * 0.22, floorY + 1.0, counterZ);
        const jarGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.64, 12);
        geometries.push(jarGeo);
        const jar = new THREE.Mesh(jarGeo, palette.terracottaPot);
        jar.position.set(cx - usableW * 0.32, floorY + 0.32, cz + usableD * 0.22);
        diwanGroup.add(pot, jar);
      }
    };

    const buildBathroomSet = (cx: number, cz: number) => {
      const tubL = Math.min(1.62, usableW * 0.65);
      const tubGeo = new THREE.BoxGeometry(tubL, 0.52, 0.78);
      const tubWaterGeo = new THREE.BoxGeometry(tubL - 0.18, 0.08, 0.6);
      const toiletBaseGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.42, 12);
      const toiletTankGeo = new THREE.BoxGeometry(0.38, 0.48, 0.2);
      const vanityGeo = new THREE.BoxGeometry(0.82, 0.78, 0.46);
      const basinGeo = new THREE.CylinderGeometry(0.2, 0.14, 0.14, 12);
      const mirrorGeo = new THREE.BoxGeometry(0.68, 0.74, 0.04);
      geometries.push(tubGeo, tubWaterGeo, toiletBaseGeo, toiletTankGeo, vanityGeo, basinGeo, mirrorGeo);

      if (isToday) {
        // Modern Porcelain Bathtub + Shower Glass Screen + Toilet + Vanity & Mirror
        const tub = new THREE.Mesh(tubGeo, palette.whiteTank);
        tub.position.set(cx + usableW * 0.1, floorY + 0.26, cz - usableD * 0.26);
        enableShadows(tub);
        const tubWater = new THREE.Mesh(tubWaterGeo, palette.fountainWater);
        tubWater.position.set(cx + usableW * 0.1, floorY + 0.5, cz - usableD * 0.26);

        const toiletBase = new THREE.Mesh(toiletBaseGeo, palette.whiteTank);
        toiletBase.position.set(cx + usableW * 0.22, floorY + 0.21, cz + usableD * 0.22);
        const toiletTank = new THREE.Mesh(toiletTankGeo, palette.whiteTank);
        toiletTank.position.set(cx + usableW * 0.22, floorY + 0.62, cz + usableD * 0.35);

        const vanity = new THREE.Mesh(vanityGeo, palette.woodCedar);
        vanity.position.set(cx - usableW * 0.18, floorY + 0.39, cz + usableD * 0.28);
        const basin = new THREE.Mesh(basinGeo, palette.whiteTank);
        basin.position.set(cx - usableW * 0.18, floorY + 0.84, cz + usableD * 0.28);
        const mirror = new THREE.Mesh(mirrorGeo, palette.glass);
        mirror.position.set(cx - usableW * 0.18, floorY + 1.46, cz + usableD * 0.45);
        diwanGroup.add(tub, tubWater, toiletBase, toiletTank, vanity, basin, mirror);
      } else {
        // Traditional Levantine Carved Limestone Washbasin (Kurna) + Copper Ibrik + Cedar Bench
        const kurna = new THREE.Mesh(basinGeo, palette.stoneDark);
        kurna.scale.set(1.5, 2.4, 1.5);
        kurna.position.set(cx + usableW * 0.15, floorY + 0.45, cz - usableD * 0.22);
        const bench = new THREE.Mesh(vanityGeo, palette.woodCedar);
        bench.scale.set(1.1, 0.56, 0.9);
        bench.position.set(cx - usableW * 0.16, floorY + 0.22, cz + usableD * 0.16);
        const ibrik = new THREE.Mesh(toiletBaseGeo, palette.copperBucket);
        ibrik.scale.set(0.6, 0.9, 0.6);
        ibrik.position.set(cx + usableW * 0.15, floorY + 0.72, cz - usableD * 0.22);
        diwanGroup.add(kurna, bench, ibrik);
      }
    };

    // Populate each flanking wing room systematically
    for (let r = 0; r < effectiveRoomsPerWing; r++) {
      const rz = -partLen / 2 + roomDepth * (r + 0.5);
      // Left Wing (-X): Rear room (r === 0) = Kitchen, Front rooms = Bedrooms
      if (r === 0) {
        buildKitchenSet(-wingCenterOffset, rz);
      } else {
        buildBedroomSet(-wingCenterOffset, rz, -1);
      }
      // Right Wing (+X): Rear room (r === 0) = Bathroom / Wash Chamber, Front rooms = Bedrooms
      if (r === 0) {
        buildBathroomSet(wingCenterOffset, rz);
      } else {
        buildBedroomSet(wingCenterOffset, rz, 1);
      }
    }

    tagPart(diwanGroup, 'diwan-seating');
    group.add(diwanGroup);
  }

  return group;
}

function buildStory(
  config: LiwanConfig,
  derived: ParametricDerivedSpecs,
  floorIndex: number,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
  cutawayFrontWalls: THREE.Object3D[],
): THREE.Group {
  const storyGroup = new THREE.Group();
  const {
    width,
    depth,
    floorHeight,
    stories,
    openingStyle,
    stoneFinish,
    hasBalcony,
    hasPorticoColumns,
    hasGroundRiwaq,
  } = config;
  const {
    liwanWidth,
    wingWidth,
    leftFrontWindows,
    rightFrontWindows,
    sideWallWindows,
    centralArchCount,
    porticoColumnCount,
    balconyCorbelCount,
  } = derived;

  const wallT = Math.max(0.32, Math.min(1.1, config.wallThickness ?? 0.65));
  const isTopResidential = floorIndex === stories - 1;
  const isGround = floorIndex === 0;
  const hasAblaq = stoneFinish === 'ablaq-rose';

  const interior = buildFloorInterior(config, derived, palette, geometries);
  storyGroup.add(interior);

  // Projecting stone belt cornice & rusticated corner quoins (gives real architectural depth!)
  const corniceGeo = new THREE.BoxGeometry(width + 0.3, 0.24, depth + 0.3);
  geometries.push(corniceGeo);
  const cornice = new THREE.Mesh(corniceGeo, palette.stoneDark);
  cornice.position.y = floorHeight - 0.08;
  enableShadows(cornice);
  tagPart(cornice, 'ablaq-masonry');
  storyGroup.add(cornice);

  // Alternating carved stone corner quoins on all 4 vertical corners
  const quoinRows = Math.max(5, Math.round(floorHeight / 0.55));
  const quoinH = (floorHeight - 0.3) / quoinRows;
  const quoinGeoA = new THREE.BoxGeometry(0.56, quoinH - 0.04, 0.36);
  const quoinGeoB = new THREE.BoxGeometry(0.36, quoinH - 0.04, 0.56);
  geometries.push(quoinGeoA, quoinGeoB);
  const quoinInstA = new THREE.InstancedMesh(quoinGeoA, palette.stoneAccent, Math.ceil(quoinRows / 2) * 4);
  const quoinInstB = new THREE.InstancedMesh(quoinGeoB, palette.stoneDark, Math.floor(quoinRows / 2) * 4);
  const qDummy = new THREE.Object3D();
  let qaIdx = 0;
  let qbIdx = 0;
  for (let r = 0; r < quoinRows; r++) {
    const qy = 0.2 + (r + 0.5) * quoinH;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        if (r % 2 === 0) {
          qDummy.position.set(sx * (width / 2 - 0.22), qy, sz * (depth / 2 - 0.12));
          qDummy.updateMatrix();
          quoinInstA.setMatrixAt(qaIdx++, qDummy.matrix);
        } else {
          qDummy.position.set(sx * (width / 2 - 0.12), qy, sz * (depth / 2 - 0.22));
          qDummy.updateMatrix();
          quoinInstB.setMatrixAt(qbIdx++, qDummy.matrix);
        }
      }
    }
  }
  quoinInstA.instanceMatrix.needsUpdate = true;
  quoinInstB.instanceMatrix.needsUpdate = true;
  quoinInstA.computeBoundingSphere();
  quoinInstB.computeBoundingSphere();
  enableShadows(quoinInstA);
  enableShadows(quoinInstB);
  tagPart(quoinInstA, 'ablaq-masonry');
  tagPart(quoinInstB, 'ablaq-masonry');
  storyGroup.add(quoinInstA, quoinInstB);

  // --- FRONT FACADE (+Z) ---
  const frontWallContainer = new THREE.Group();
  frontWallContainer.position.set(0, 0, depth / 2 - wallT / 2);

  const leftWingWall = buildWingFacadeWall(
    wingWidth,
    floorHeight,
    wallT,
    leftFrontWindows,
    palette,
    geometries,
  );
  leftWingWall.position.x = -(liwanWidth / 2 + wingWidth / 2);
  tagPart(leftWingWall, 'flanking-rooms');
  frontWallContainer.add(leftWingWall);

  const rightWingWall = buildWingFacadeWall(
    wingWidth,
    floorHeight,
    wallT,
    rightFrontWindows,
    palette,
    geometries,
  );
  rightWingWall.position.x = liwanWidth / 2 + wingWidth / 2;
  tagPart(rightWingWall, 'flanking-rooms');
  frontWallContainer.add(rightWingWall);

  const springY = floorHeight * 0.62;
  const baseOpenY = isTopResidential || isGround ? 0.24 : 0.45;
  const archSpanR = (liwanWidth / centralArchCount) * 0.41;
  let centralBay: THREE.Group;

  if (isGround && hasGroundRiwaq && stories > 1) {
    centralBay = buildArchedWallBay(
      liwanWidth,
      floorHeight,
      wallT,
      Math.max(2, centralArchCount),
      springY,
      archSpanR,
      0.24,
      false,
      hasAblaq,
      palette,
      geometries,
    );
    tagPart(centralBay, 'ground-riwaq');
  } else if (openingStyle === 'jerusalem-door') {
    centralBay = new THREE.Group();
    const doorBayW = Math.min(2.3, liwanWidth * 0.4);
    const doorBay = buildArchedWallBay(
      doorBayW,
      floorHeight,
      wallT,
      1,
      springY,
      doorBayW * 0.34,
      0.24,
      true,
      hasAblaq,
      palette,
      geometries,
    );
    centralBay.add(doorBay);

    const sidePaneW = (liwanWidth - doorBayW) / 2;
    const paneWins = sidePaneW >= 2.6 ? 2 : 1;
    for (const s of [-1, 1]) {
      const sidePane = buildWingFacadeWall(
        sidePaneW,
        floorHeight,
        wallT,
        paneWins,
        palette,
        geometries,
      );
      sidePane.position.x = s * (doorBayW * 0.5 + sidePaneW * 0.5);
      centralBay.add(sidePane);
    }
    tagPart(centralBay, 'triple-arch');
  } else {
    centralBay = buildArchedWallBay(
      liwanWidth,
      floorHeight,
      wallT,
      centralArchCount,
      springY + (openingStyle === 'open-portico' ? 0.08 : 0),
      archSpanR,
      openingStyle === 'open-portico' ? 0.24 : baseOpenY,
      openingStyle === 'open-portico' ? !isGround : true,
      hasAblaq,
      palette,
      geometries,
    );
    tagPart(centralBay, openingStyle === 'open-portico' && isGround ? 'ground-riwaq' : 'triple-arch');
  }

  frontWallContainer.add(centralBay);
  storyGroup.add(frontWallContainer);
  cutawayFrontWalls.push(frontWallContainer);

  // --- REAR FACADE (-Z) ---
  const rearWallContainer = new THREE.Group();
  rearWallContainer.position.set(0, 0, -depth / 2 + wallT / 2);
  rearWallContainer.rotation.y = Math.PI;

  const rearLeft = buildWingFacadeWall(
    wingWidth,
    floorHeight,
    wallT,
    Math.max(1, leftFrontWindows - 1),
    palette,
    geometries,
  );
  rearLeft.position.x = -(liwanWidth / 2 + wingWidth / 2);
  const rearRight = buildWingFacadeWall(
    wingWidth,
    floorHeight,
    wallT,
    Math.max(1, rightFrontWindows - 1),
    palette,
    geometries,
  );
  rearRight.position.x = liwanWidth / 2 + wingWidth / 2;

  const rearArches = config.entryPattern === 'rear-direct' && isGround ? 1 : Math.min(3, centralArchCount);
  const rearCenter = buildArchedWallBay(
    liwanWidth,
    floorHeight,
    wallT,
    rearArches,
    springY,
    Math.min(0.95, (liwanWidth / rearArches) * 0.36),
    config.entryPattern === 'rear-direct' && isGround ? 0.24 : 1.05,
    true,
    hasAblaq,
    palette,
    geometries,
  );

  rearWallContainer.add(rearLeft, rearRight, rearCenter);
  tagPart(rearWallContainer, 'ablaq-masonry');
  storyGroup.add(rearWallContainer);

  // --- SIDE WALLS ---
  const sideLen = depth - wallT * 2;
  for (const side of [-1, 1]) {
    const sideWall = buildWingFacadeWall(
      sideLen,
      floorHeight,
      wallT,
      sideWallWindows,
      palette,
      geometries,
    );
    sideWall.position.set(side * (width / 2 - wallT / 2), 0, 0);
    sideWall.rotation.y = side * (Math.PI / 2);
    tagPart(sideWall, 'ablaq-masonry');
    storyGroup.add(sideWall);
  }

  // --- PROJECTED BALCONY / VERANDA + Terracotta Planters ---
  if (hasBalcony && !isGround) {
    const balcGroup = new THREE.Group();
    const balcW = liwanWidth + 0.9;
    const balcD = 1.65;
    const balcZ = depth / 2 + balcD / 2;

    const deckGeo = new THREE.BoxGeometry(balcW, 0.22, balcD);
    geometries.push(deckGeo);
    const deck = new THREE.Mesh(deckGeo, palette.stoneDark);
    deck.position.set(0, 0.14, balcZ);
    enableShadows(deck);
    balcGroup.add(deck);

    const corbelGeo = new THREE.BoxGeometry(0.24, 0.45, balcD * 0.85);
    geometries.push(corbelGeo);
    for (let i = 0; i < balconyCorbelCount; i++) {
      const cx = -balcW * 0.43 + (balcW * 0.86 * i) / Math.max(1, balconyCorbelCount - 1);
      const corbel = new THREE.Mesh(corbelGeo, palette.stoneAccent);
      corbel.position.set(cx, -0.18, depth / 2 + balcD * 0.36);
      enableShadows(corbel);
      balcGroup.add(corbel);
    }

    const railH = 1.02;
    const topRailFrontGeo = new THREE.BoxGeometry(balcW - 0.1, 0.06, 0.06);
    const topRailSideGeo = new THREE.BoxGeometry(0.06, 0.06, balcD);
    geometries.push(topRailFrontGeo, topRailSideGeo);

    const railFront = new THREE.Mesh(topRailFrontGeo, palette.wroughtIron);
    railFront.position.set(0, 0.25 + railH, depth / 2 + balcD - 0.08);
    const railLeft = new THREE.Mesh(topRailSideGeo, palette.wroughtIron);
    railLeft.position.set(-balcW / 2 + 0.08, 0.25 + railH, balcZ);
    const railRight = new THREE.Mesh(topRailSideGeo, palette.wroughtIron);
    railRight.position.set(balcW / 2 - 0.08, 0.25 + railH, balcZ);
    balcGroup.add(railFront, railLeft, railRight);

    const picketGeo = new THREE.CylinderGeometry(0.018, 0.018, railH, 6);
    geometries.push(picketGeo);
    const frontPickets = Math.max(8, Math.floor(balcW / 0.19));
    const sidePickets = Math.floor(balcD / 0.2);
    const picketInst = new THREE.InstancedMesh(
      picketGeo,
      palette.wroughtIron,
      frontPickets + sidePickets * 2,
    );
    const dummy = new THREE.Object3D();
    let idx = 0;

    for (let i = 0; i < frontPickets; i++) {
      const px = -balcW / 2 + 0.12 + ((balcW - 0.24) * i) / Math.max(1, frontPickets - 1);
      dummy.position.set(px, 0.25 + railH / 2, depth / 2 + balcD - 0.08);
      dummy.updateMatrix();
      picketInst.setMatrixAt(idx++, dummy.matrix);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < sidePickets; i++) {
        const pz = depth / 2 + 0.15 + ((balcD - 0.25) * i) / Math.max(1, sidePickets - 1);
        dummy.position.set(s * (balcW / 2 - 0.08), 0.25 + railH / 2, pz);
        dummy.updateMatrix();
        picketInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    picketInst.instanceMatrix.needsUpdate = true;
    picketInst.computeBoundingSphere();
    balcGroup.add(picketInst);

    // Flowering terracotta pots framing the balcony corners
    for (const sx of [-1, 1]) {
      const pot = createTerracottaPlanter(palette, geometries, true);
      pot.position.set(sx * (balcW / 2 - 0.45), 0.25, depth / 2 + balcD - 0.45);
      balcGroup.add(pot);
    }

    tagPart(balcGroup, 'veranda-balcony');
    storyGroup.add(balcGroup);
    cutawayFrontWalls.push(balcGroup);
  }

  // --- GROUND COLUMNED PORTICO + Climbing Bougainvillea Vine (Photo 1 inspired!) ---
  if (hasPorticoColumns && isGround) {
    const porticoGroup = new THREE.Group();
    const portW = liwanWidth + 1.4;
    const portD = 2.2;
    const portZ = depth / 2 + portD / 2;

    const podiumGeo = new THREE.BoxGeometry(portW, 0.36, portD);
    const roofSlabGeo = new THREE.BoxGeometry(portW + 0.16, 0.26, portD + 0.16);
    geometries.push(podiumGeo, roofSlabGeo);

    const podium = new THREE.Mesh(podiumGeo, palette.stoneDark);
    podium.position.set(0, 0.18, portZ);
    enableShadows(podium);
    porticoGroup.add(podium);

    const entablature = new THREE.Mesh(roofSlabGeo, palette.stonePrimary);
    entablature.position.set(0, floorHeight - 0.13, portZ);
    enableShadows(entablature);
    porticoGroup.add(entablature);

    const colPositions: number[] = [];
    const halfCols = porticoColumnCount / 2;
    for (let i = 0; i < halfCols; i++) {
      const t = halfCols === 2 ? (i === 0 ? 0.46 : 0.16) : THREE.MathUtils.lerp(0.46, 0.14, i / (halfCols - 1));
      colPositions.push(-portW * t);
    }
    for (let i = halfCols - 1; i >= 0; i--) {
      const t = halfCols === 2 ? (i === 0 ? 0.46 : 0.16) : THREE.MathUtils.lerp(0.46, 0.14, i / (halfCols - 1));
      colPositions.push(portW * t);
    }

    for (const cx of colPositions) {
      const col = createCorinthianColumn(
        floorHeight - 0.56,
        0.15,
        palette.stonePrimary,
        palette.stoneAccent,
        geometries,
      );
      col.position.set(cx, 0.36, depth / 2 + portD - 0.24);
      porticoGroup.add(col);
    }

    const balusterPts = [
      new THREE.Vector2(0.08, 0),
      new THREE.Vector2(0.06, 0.14),
      new THREE.Vector2(0.095, 0.38),
      new THREE.Vector2(0.055, 0.68),
      new THREE.Vector2(0.08, 0.82),
    ];
    const balusterGeo = new THREE.LatheGeometry(balusterPts, 10);
    geometries.push(balusterGeo);

    const bays: Array<[number, number]> = [
      [colPositions[0], colPositions[halfCols - 1]],
      [colPositions[halfCols], colPositions[colPositions.length - 1]],
    ];
    const balustersPerBay = Math.max(4, Math.round(Math.abs(bays[0][1] - bays[0][0]) / 0.34));
    const balInst = new THREE.InstancedMesh(balusterGeo, palette.stoneDark, balustersPerBay * 2);
    const dummy = new THREE.Object3D();
    let bIdx = 0;

    for (const [startX, endX] of bays) {
      const copingGeo = new THREE.BoxGeometry(Math.abs(endX - startX), 0.1, 0.22);
      geometries.push(copingGeo);
      const coping = new THREE.Mesh(copingGeo, palette.stoneAccent);
      coping.position.set((startX + endX) / 2, 0.36 + 0.84, depth / 2 + portD - 0.24);
      enableShadows(coping);
      porticoGroup.add(coping);

      for (let i = 0; i < balustersPerBay; i++) {
        const bx = THREE.MathUtils.lerp(startX + 0.24, endX - 0.24, i / Math.max(1, balustersPerBay - 1));
        dummy.position.set(bx, 0.36, depth / 2 + portD - 0.24);
        dummy.updateMatrix();
        balInst.setMatrixAt(bIdx++, dummy.matrix);
      }
    }
    balInst.instanceMatrix.needsUpdate = true;
    balInst.computeBoundingSphere();
    porticoGroup.add(balInst);

    // Vibrant flowering Bougainvillea cascading over the left portico column & cornice!
    const leafGeo = new THREE.DodecahedronGeometry(0.24, 1);
    const blossomGeo = new THREE.DodecahedronGeometry(0.18, 0);
    geometries.push(leafGeo, blossomGeo);
    const vineBaseX = colPositions[0];
    const vineZ = depth / 2 + portD - 0.12;
    for (let k = 0; k < 10; k++) {
      const t = k / 9;
      const vx = vineBaseX + (t > 0.65 ? (t - 0.65) * 3.4 : Math.sin(t * 7) * 0.22);
      const vy = 0.6 + Math.min(1, t * 1.45) * (floorHeight - 0.9);
      const vz = vineZ + Math.cos(t * 6) * 0.18;
      const leaf = new THREE.Mesh(leafGeo, palette.oliveFoliage);
      leaf.position.set(vx, vy, vz);
      const bloom = new THREE.Mesh(blossomGeo, palette.bougainvillea);
      bloom.position.set(vx + 0.12, vy + 0.08, vz + 0.14);
      porticoGroup.add(leaf, bloom);
    }

    // Entry steps + terracotta planters flanking the steps
    for (let s = 0; s < 3; s++) {
      const stepGeo = new THREE.BoxGeometry(portW * 0.3, 0.12, 0.34);
      geometries.push(stepGeo);
      const step = new THREE.Mesh(stepGeo, palette.stoneDark);
      step.position.set(0, 0.06 + s * 0.11, depth / 2 + portD + 0.65 - s * 0.3);
      enableShadows(step);
      porticoGroup.add(step);
    }
    for (const sx of [-1, 1]) {
      const pot = createTerracottaPlanter(palette, geometries, true);
      pot.position.set(sx * (portW * 0.22 + 0.3), 0, depth / 2 + portD + 0.75);
      porticoGroup.add(pot);
    }

    tagPart(porticoGroup, 'ground-riwaq');
    storyGroup.add(porticoGroup);
    cutawayFrontWalls.push(porticoGroup);
  }

  return storyGroup;
}

function buildExternalStaircase(
  config: LiwanConfig,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();
  const { width, depth, floorHeight, stories } = config;
  const targetH = stories > 1 ? floorHeight : floorHeight * 0.95;
  const stairW = 1.25;
  const steps = Math.max(12, Math.round(targetH / 0.22));
  const runLength = Math.min(depth * 0.68, steps * 0.32);
  const stepD = runLength / steps;
  const stepH = targetH / steps;
  const xBase = width / 2 + stairW / 2 + 0.06;
  const zStart = depth * 0.34;

  const stairShape = new THREE.Shape();
  stairShape.moveTo(0, -0.65);
  stairShape.lineTo(runLength + 1.4, -0.65);
  stairShape.lineTo(runLength + 1.4, targetH);
  stairShape.lineTo(runLength, targetH);
  stairShape.lineTo(0, 0.2);
  stairShape.closePath();

  const alcoveR = Math.min(0.68, targetH * 0.22);
  const alcove = new THREE.Path();
  alcove.moveTo(runLength * 0.65 - alcoveR, 0);
  alcove.lineTo(runLength * 0.65 - alcoveR, targetH * 0.38);
  alcove.absarc(runLength * 0.65, targetH * 0.38, alcoveR, Math.PI, 0, true);
  alcove.lineTo(runLength * 0.65 + alcoveR, 0);
  alcove.closePath();
  stairShape.holes.push(alcove);

  const spineGeo = new THREE.ExtrudeGeometry(stairShape, { depth: stairW, bevelEnabled: false });
  spineGeo.translate(0, 0, -stairW / 2);
  geometries.push(spineGeo);

  const spine = new THREE.Mesh(spineGeo, palette.stonePrimary);
  spine.rotation.y = Math.PI / 2;
  spine.position.set(xBase, 0, zStart);
  enableShadows(spine);
  group.add(spine);

  const treadGeo = new THREE.BoxGeometry(stairW + 0.06, 0.08, stepD + 0.04);
  geometries.push(treadGeo);
  const treadInst = new THREE.InstancedMesh(treadGeo, palette.stoneDark, steps);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < steps; i++) {
    dummy.position.set(xBase, (i + 1) * stepH, zStart - (i + 0.5) * stepD);
    dummy.updateMatrix();
    treadInst.setMatrixAt(i, dummy.matrix);
  }
  treadInst.instanceMatrix.needsUpdate = true;
  treadInst.computeBoundingSphere();
  enableShadows(treadInst);
  group.add(treadInst);

  const landingGeo = new THREE.BoxGeometry(stairW + 0.14, 0.24, 1.5);
  geometries.push(landingGeo);
  const landing = new THREE.Mesh(landingGeo, palette.stoneDark);
  landing.position.set(xBase, targetH - 0.1, zStart - runLength - 0.72);
  enableShadows(landing);
  group.add(landing);

  const slopeAngle = Math.atan2(targetH, runLength);
  const railLen = Math.hypot(runLength, targetH);
  const railGeo = new THREE.BoxGeometry(0.14, 0.85, railLen);
  geometries.push(railGeo);
  const rail = new THREE.Mesh(railGeo, palette.stoneAccent);
  rail.position.set(xBase + stairW / 2 - 0.05, targetH * 0.5 + 0.45, zStart - runLength / 2);
  rail.rotation.x = slopeAngle;
  enableShadows(rail);
  group.add(rail);

  tagPart(group, 'external-stairs');
  return group;
}

function buildRoofSystem(
  config: LiwanConfig,
  derived: ParametricDerivedSpecs,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const roofGroup = new THREE.Group();
  const { width, depth, roofStyle } = config;
  const { liwanWidth, wingWidth, wingDomeRows, innerLiwanArches } = derived;
  const overhang = 0.72;
  const rW = width + overhang * 2;
  const rD = depth + overhang * 2;

  const deckGeo = new THREE.BoxGeometry(width + 0.12, 0.26, depth + 0.12);
  geometries.push(deckGeo);
  const deck = new THREE.Mesh(deckGeo, palette.stoneDark);
  deck.position.y = 0.13;
  enableShadows(deck);
  roofGroup.add(deck);

  if (roofStyle === 'marseilles-hip') {
    const ridgeH = Math.min(width, depth) * 0.24;
    const hw = rW / 2;
    const hd = rD / 2;
    const isWider = rW >= rD;
    const ridgeLen = Math.max(1.2, Math.abs(rW - rD) + 1.5);
    const hr = ridgeLen / 2;

    const positions: number[] = [];
    const uvs: number[] = [];
    const addTri = (a: number[], b: number[], c: number[]) => {
      positions.push(...a, ...b, ...c);
      uvs.push(a[0] * 0.25, a[2] * 0.25, b[0] * 0.25, b[2] * 0.25, c[0] * 0.25, c[2] * 0.25);
    };

    const pFL = [-hw, 0.2, hd];
    const pFR = [hw, 0.2, hd];
    const pBR = [hw, 0.2, -hd];
    const pBL = [-hw, 0.2, -hd];

    if (isWider) {
      const rL = [-hr, 0.2 + ridgeH, 0];
      const rR = [hr, 0.2 + ridgeH, 0];
      addTri(pFL, pFR, rR);
      addTri(pFL, rR, rL);
      addTri(pBR, pBL, rL);
      addTri(pBR, rL, rR);
      addTri(pFR, pBR, rR);
      addTri(pBL, pFL, rL);
    } else {
      const rF = [0, 0.2 + ridgeH, hr];
      const rB = [0, 0.2 + ridgeH, -hr];
      addTri(pFL, pFR, rF);
      addTri(pBR, pBL, rB);
      addTri(pFR, pBR, rB);
      addTri(pFR, rB, rF);
      addTri(pBL, pFL, rF);
      addTri(pBL, rF, rB);
    }

    const hipGeo = new THREE.BufferGeometry();
    hipGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    hipGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    hipGeo.computeVertexNormals();
    geometries.push(hipGeo);

    const hipMesh = new THREE.Mesh(hipGeo, palette.roofTile);
    enableShadows(hipMesh);
    roofGroup.add(hipMesh);

    const ridgeGeo = new THREE.CylinderGeometry(0.17, 0.19, ridgeLen + 0.24, 8);
    geometries.push(ridgeGeo);
    const ridgeCap = new THREE.Mesh(ridgeGeo, palette.roofTile);
    if (isWider) ridgeCap.rotation.z = Math.PI / 2;
    else ridgeCap.rotation.x = Math.PI / 2;
    ridgeCap.position.set(0, 0.2 + ridgeH + 0.04, 0);
    roofGroup.add(ridgeCap);

    const fasciaGeo = new THREE.BoxGeometry(rW + 0.06, 0.18, rD + 0.06);
    geometries.push(fasciaGeo);
    const fascia = new THREE.Mesh(fasciaGeo, palette.woodCedar);
    fascia.position.y = 0.14;
    roofGroup.add(fascia);
  } else if (roofStyle === 'marseilles-gable') {
    const ridgeH = Math.min(width * 0.22, 3.8);
    const slopeLen = Math.hypot(rW / 2, ridgeH);
    const slopeAngle = Math.atan2(ridgeH, rW / 2);

    const panelGeo = new THREE.BoxGeometry(slopeLen + 0.18, 0.15, rD);
    geometries.push(panelGeo);

    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(panelGeo, palette.roofTile);
      panel.position.set(side * (rW * 0.25), 0.2 + ridgeH * 0.5, 0);
      panel.rotation.z = -side * slopeAngle;
      enableShadows(panel);
      roofGroup.add(panel);
    }

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-width / 2, 0.2);
    gableShape.lineTo(width / 2, 0.2);
    gableShape.lineTo(0, 0.2 + ridgeH - 0.1);
    gableShape.closePath();

    const oculus = new THREE.Path();
    oculus.absarc(0, 0.2 + ridgeH * 0.42, 0.46, 0, Math.PI * 2, true);
    gableShape.holes.push(oculus);

    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.42, bevelEnabled: false });
    gableGeo.translate(0, 0, -0.21);
    geometries.push(gableGeo);

    for (const zSign of [-1, 1]) {
      const gable = new THREE.Mesh(gableGeo, palette.stonePrimary);
      gable.position.set(0, 0, zSign * (depth / 2 - 0.22));
      enableShadows(gable);
      roofGroup.add(gable);

      const ringGeo = new THREE.TorusGeometry(0.49, 0.09, 10, 20);
      const ocGlassGeo = new THREE.CircleGeometry(0.45, 16);
      geometries.push(ringGeo, ocGlassGeo);
      const ring = new THREE.Mesh(ringGeo, palette.stoneAccent);
      ring.position.set(0, 0.2 + ridgeH * 0.42, zSign * (depth / 2 + 0.02));
      const ocGlass = new THREE.Mesh(ocGlassGeo, palette.stainedGlass);
      ocGlass.position.set(0, 0.2 + ridgeH * 0.42, zSign * (depth / 2 - 0.02));
      roofGroup.add(ring, ocGlass);
    }
  } else if (roofStyle === 'jerusalem-domes') {
    const parapetH = 0.88;
    const pT = 0.36;
    const fbGeo = new THREE.BoxGeometry(width, parapetH, pT);
    const lrGeo = new THREE.BoxGeometry(pT, parapetH, depth - pT * 2);
    geometries.push(fbGeo, lrGeo);

    for (const zSign of [-1, 1]) {
      const wall = new THREE.Mesh(fbGeo, palette.stonePrimary);
      wall.position.set(0, 0.26 + parapetH / 2, zSign * (depth / 2 - pT / 2));
      enableShadows(wall);
      roofGroup.add(wall);
    }
    for (const xSign of [-1, 1]) {
      const wall = new THREE.Mesh(lrGeo, palette.stonePrimary);
      wall.position.set(xSign * (width / 2 - pT / 2), 0.26 + parapetH / 2, 0);
      enableShadows(wall);
      roofGroup.add(wall);
    }

    const centralCount = innerLiwanArches >= 1 ? 2 : 1;
    const centralR = Math.min(liwanWidth * 0.48, (depth / centralCount) * 0.38);
    const centralDomeGeo = new THREE.SphereGeometry(centralR, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const finialGeo = new THREE.ConeGeometry(0.13, 0.44, 10);
    geometries.push(centralDomeGeo, finialGeo);

    for (let c = 0; c < centralCount; c++) {
      const cz =
        centralCount === 1
          ? 0
          : THREE.MathUtils.lerp(-depth * 0.24, depth * 0.24, c / (centralCount - 1));
      const dome = new THREE.Mesh(centralDomeGeo, palette.domePlaster);
      dome.scale.set(1, 0.68, 1.05);
      dome.position.set(0, 0.24, cz);
      enableShadows(dome);

      const finial = new THREE.Mesh(finialGeo, palette.stoneAccent);
      finial.position.set(0, 0.24 + centralR * 0.68 + 0.14, cz);
      roofGroup.add(dome, finial);
    }

    const roomD = (depth - 0.84) / wingDomeRows;
    const smallR = Math.min(wingWidth * 0.42, roomD * 0.42);
    const smallDomeGeo = new THREE.SphereGeometry(smallR, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
    geometries.push(smallDomeGeo);
    const xOff = liwanWidth / 2 + wingWidth / 2;

    for (const sx of [-1, 1]) {
      for (let r = 0; r < wingDomeRows; r++) {
        const rz = -(depth - 0.84) / 2 + roomD * (r + 0.5);
        const sd = new THREE.Mesh(smallDomeGeo, palette.domePlaster);
        sd.scale.set(1, 0.6, 1);
        sd.position.set(sx * xOff, 0.24, rz);
        enableShadows(sd);
        roofGroup.add(sd);
      }
    }

    const spoutGeo = new THREE.BoxGeometry(0.16, 0.14, 0.65);
    geometries.push(spoutGeo);
    for (const sx of [-1, 1]) {
      const spout = new THREE.Mesh(spoutGeo, palette.stoneDark);
      spout.position.set(sx * (width * 0.28), 0.36, depth / 2 + 0.22);
      roofGroup.add(spout);
    }
  } else {
    const parapetH = 0.92;
    const pT = 0.32;
    const fbGeo = new THREE.BoxGeometry(width, parapetH, pT);
    const lrGeo = new THREE.BoxGeometry(pT, parapetH, depth - pT * 2);
    geometries.push(fbGeo, lrGeo);

    for (const zSign of [-1, 1]) {
      const w = new THREE.Mesh(fbGeo, palette.stonePrimary);
      w.position.set(0, 0.26 + parapetH / 2, zSign * (depth / 2 - pT / 2));
      enableShadows(w);
      roofGroup.add(w);
    }
    for (const xSign of [-1, 1]) {
      const w = new THREE.Mesh(lrGeo, palette.stonePrimary);
      w.position.set(xSign * (width / 2 - pT / 2), 0.26 + parapetH / 2, 0);
      enableShadows(w);
      roofGroup.add(w);
    }

    const alaliW = liwanWidth + 0.9;
    const alaliD = depth * 0.44;
    const alaliH = 2.85;
    const alaliZ = -depth * 0.14;
    const alaliArches = alaliW >= 6.4 ? 3 : 2;

    const alaliFront = buildArchedWallBay(
      alaliW,
      alaliH,
      0.34,
      alaliArches,
      alaliH * 0.64,
      (alaliW / alaliArches) * 0.38,
      0.1,
      true,
      config.stoneFinish === 'ablaq-rose',
      palette,
      geometries,
    );
    alaliFront.position.set(0, 0.26, alaliZ + alaliD / 2 - 0.17);
    roofGroup.add(alaliFront);

    const alaliBackGeo = new THREE.BoxGeometry(alaliW, alaliH, 0.34);
    const alaliSideGeo = new THREE.BoxGeometry(0.34, alaliH, alaliD - 0.68);
    const alaliCapGeo = new THREE.BoxGeometry(alaliW + 0.3, 0.26, alaliD + 0.3);
    const miniDomeGeo = new THREE.SphereGeometry(
      Math.min(alaliW, alaliD) * 0.38,
      20,
      12,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.45,
    );
    geometries.push(alaliBackGeo, alaliSideGeo, alaliCapGeo, miniDomeGeo);

    const back = new THREE.Mesh(alaliBackGeo, palette.stonePrimary);
    back.position.set(0, 0.26 + alaliH / 2, alaliZ - alaliD / 2 + 0.17);
    enableShadows(back);

    const sL = new THREE.Mesh(alaliSideGeo, palette.stonePrimary);
    sL.position.set(-alaliW / 2 + 0.17, 0.26 + alaliH / 2, alaliZ);
    const sR = new THREE.Mesh(alaliSideGeo, palette.stonePrimary);
    sR.position.set(alaliW / 2 - 0.17, 0.26 + alaliH / 2, alaliZ);
    enableShadows(sL);
    enableShadows(sR);

    const cap = new THREE.Mesh(alaliCapGeo, palette.stoneDark);
    cap.position.set(0, 0.26 + alaliH + 0.13, alaliZ);
    enableShadows(cap);

    const miniDome = new THREE.Mesh(miniDomeGeo, palette.domePlaster);
    miniDome.scale.set(1, 0.55, 1);
    miniDome.position.set(0, 0.26 + alaliH + 0.22, alaliZ);
    enableShadows(miniDome);

    roofGroup.add(back, sL, sR, cap, miniDome);
  }

  tagPart(roofGroup, 'roof-system');
  return roofGroup;
}

/**
 * Builds the lush Mediterranean hillside meadow, limestone courtyard with octagonal fountain (Faskiyeh),
 * flowering bougainvillea bushes, lemon citrus trees, gnarled olives, tall cypresses, and optional Tabun.
 */
function buildTerrainAndCourtyard(
  config: LiwanConfig,
  season: SunSeason,
  palette: MaterialPalette,
  geometries: THREE.BufferGeometry[],
): {
  group: THREE.Group;
  ships: AnimatedShipRef[];
  birds: AnimatedBirdRef[];
  people: AnimatedPersonRef[];
  animals: AnimatedAnimalRef[];
  seaMesh: THREE.Mesh | null;
  outerTerrainMesh: THREE.Mesh;
  courtyardSkirt: THREE.Mesh;
} {
  const terrainGroup = new THREE.Group();
  const { width, depth, topography, floorHeight, hasCourtyardTabun } = config;

  // Build rich biome terrain, sea/ships, orchards, urban neighbors, people & animals
  const envResult = buildGeographicEnvironment(config, season, palette, geometries);
  terrainGroup.add(envResult.group);

  const contactGeo = new THREE.PlaneGeometry(width + 7.5, depth + 7.5);
  contactGeo.rotateX(-Math.PI / 2);
  geometries.push(contactGeo);
  const contactPlane = new THREE.Mesh(contactGeo, palette.contactShadow);
  contactPlane.position.y = 0.022;
  terrainGroup.add(contactPlane);

  // Split courtyard into a crisp 0.24m stone paving slab + a deep slope-retaining podium skirt
  // (skirt auto-hides during soil/foundation cutaway & 3D section cuts so strip footings stay 100% visible!)
  const yardW = width + 10.6;
  const yardD = depth + 11.4;
  const yardZCenter = 2.0;
  const yardSlabGeo = new THREE.BoxGeometry(yardW, 0.24, yardD);
  const yardSkirtGeo = new THREE.BoxGeometry(yardW - 0.04, 2.2, yardD - 0.04);
  geometries.push(yardSlabGeo, yardSkirtGeo);

  const yardSlab = new THREE.Mesh(yardSlabGeo, palette.courtyardPaver);
  yardSlab.position.set(0, -0.12, yardZCenter);
  yardSlab.receiveShadow = true;
  terrainGroup.add(yardSlab);

  const courtyardSkirt = new THREE.Mesh(yardSkirtGeo, palette.stoneDark);
  courtyardSkirt.name = '__courtyard_skirt__';
  courtyardSkirt.position.set(0, -1.34, yardZCenter);
  courtyardSkirt.receiveShadow = true;
  terrainGroup.add(courtyardSkirt);

  // Classic Levantine Octagonal Courtyard Fountain (Faskiyeh) — grounded & live-movable
  const fountainGroup = new THREE.Group();
  const { x: ftx, z: ftz } = resolveSitePos('fountain', 0, depth / 2 + 4.4, config, 1.8);
  const fty = getTerrainHeight(ftx, ftz, config);
  const basinOuterGeo = new THREE.CylinderGeometry(1.35, 1.44, 0.72, 8);
  const waterGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.36, 8);
  const spoutColGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.85, 8);
  const spoutBowlGeo = new THREE.CylinderGeometry(0.42, 0.16, 0.18, 8);
  const jetGeo = new THREE.TorusGeometry(0.42, 0.022, 6, 12, Math.PI * 0.72);
  geometries.push(basinOuterGeo, waterGeo, spoutColGeo, spoutBowlGeo, jetGeo);

  const basin = new THREE.Mesh(basinOuterGeo, palette.stoneDark);
  basin.position.y = 0.08;
  enableShadows(basin);
  const water = new THREE.Mesh(waterGeo, palette.fountainWater);
  water.position.y = 0.27;
  const spoutCol = new THREE.Mesh(spoutColGeo, palette.stoneAccent);
  spoutCol.position.y = 0.52;
  enableShadows(spoutCol);
  const spoutBowl = new THREE.Mesh(spoutBowlGeo, palette.stoneDark);
  spoutBowl.position.y = 0.94;
  enableShadows(spoutBowl);
  fountainGroup.add(basin, water, spoutCol, spoutBowl);

  // 4 sparkling water arcs cascading into the fountain basin
  for (let i = 0; i < 4; i++) {
    const jetPivot = new THREE.Group();
    jetPivot.rotation.y = (i / 4) * Math.PI * 2;
    const jet = new THREE.Mesh(jetGeo, palette.fountainWater);
    jet.position.set(0.32, 0.76, 0);
    jet.rotation.z = -0.3;
    jetPivot.add(jet);
    fountainGroup.add(jetPivot);
  }

  fountainGroup.position.set(ftx, fty, ftz);
  tagPart(fountainGroup, 'tabun-courtyard');
  tagMovable(fountainGroup, 'fountain');
  terrainGroup.add(fountainGroup);

  if (topography === 'hillside') {
    const retGeo = new THREE.BoxGeometry(yardW + 8, floorHeight + 1.4, 0.7);
    geometries.push(retGeo);
    const retL = new THREE.Mesh(retGeo, palette.stoneDark);
    retL.position.set(-(width / 2 + 6.2), floorHeight / 2 - 0.65, -depth * 0.25);
    retL.scale.x = 0.42;
    enableShadows(retL);
    const retR = new THREE.Mesh(retGeo, palette.stoneDark);
    retR.position.set(width / 2 + 6.2, floorHeight / 2 - 0.65, -depth * 0.25);
    retR.scale.x = 0.42;
    enableShadows(retR);
    terrainGroup.add(retL, retR);

    const backTerraceGeo = new THREE.BoxGeometry(width + 3, 1.2, 4.2);
    geometries.push(backTerraceGeo);
    const backTerrace = new THREE.Mesh(backTerraceGeo, palette.courtyardPaver);
    backTerrace.position.set(0, floorHeight - 0.52, -depth / 2 - 2.1);
    enableShadows(backTerrace);
    terrainGroup.add(backTerrace);
  }

  // Low limestone garden boundary walls + gate piers + terracotta planters (extended -0.55m into podium)
  const lowWallH = 0.8;
  const wallSkirt = 0.55;
  const frontWallSegW = (yardW - 3.6) / 2;
  const frontSegGeo = new THREE.BoxGeometry(frontWallSegW, lowWallH + wallSkirt, 0.34);
  const sideWallGeo = new THREE.BoxGeometry(0.34, lowWallH + wallSkirt, yardD);
  const pierGeo = new THREE.BoxGeometry(0.64, lowWallH + 0.46 + wallSkirt, 0.64);
  geometries.push(frontSegGeo, sideWallGeo, pierGeo);

  for (const s of [-1, 1]) {
    const fw = new THREE.Mesh(frontSegGeo, palette.stonePrimary);
    fw.position.set(s * (1.8 + frontWallSegW / 2), (lowWallH - wallSkirt) / 2, yardZCenter + yardD / 2 - 0.17);
    enableShadows(fw);
    terrainGroup.add(fw);

    const sw = new THREE.Mesh(sideWallGeo, palette.stonePrimary);
    sw.position.set(s * (yardW / 2 - 0.17), (lowWallH - wallSkirt) / 2, yardZCenter);
    enableShadows(sw);
    terrainGroup.add(sw);

    const pier = new THREE.Mesh(pierGeo, palette.stoneAccent);
    pier.position.set(s * 1.85, (lowWallH + 0.46 - wallSkirt) / 2, yardZCenter + yardD / 2 - 0.17);
    enableShadows(pier);
    terrainGroup.add(pier);

    // Flowering terracotta pot perched atop each garden gate pier
    const gatePot = createTerracottaPlanter(palette, geometries, season !== 'winter');
    gatePot.position.set(s * 1.85, lowWallH + 0.46, yardZCenter + yardD / 2 - 0.17);
    terrainGroup.add(gatePot);
  }

  if (hasCourtyardTabun) {
    const tabunGroup = new THREE.Group();
    const { x: tx, z: tz } = resolveSitePos('tabun', -width / 2 - 3.0, depth * 0.25, config, 1.8);
    const ty = getTerrainHeight(tx, tz, config);

    const baseGeo = new THREE.CylinderGeometry(1.15, 1.32, 0.86, 16);
    const domeGeo = new THREE.SphereGeometry(1.08, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const hoodGeo = new THREE.BoxGeometry(0.68, 0.72, 0.52);
    const fireGeo = new THREE.BoxGeometry(0.42, 0.45, 0.2);
    const chimneyGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.5, 10);
    geometries.push(baseGeo, domeGeo, hoodGeo, fireGeo, chimneyGeo);

    const base = new THREE.Mesh(baseGeo, palette.stoneDark);
    base.position.y = -0.01;
    enableShadows(base);
    const dome = new THREE.Mesh(domeGeo, palette.tabunClay);
    dome.position.y = 0.36;
    enableShadows(dome);
    const hood = new THREE.Mesh(hoodGeo, palette.tabunClay);
    hood.position.set(0.82, 0.65, 0);
    enableShadows(hood);
    const fire = new THREE.Mesh(fireGeo, palette.lanternEmissive);
    fire.position.set(1.02, 0.58, 0);
    const chimney = new THREE.Mesh(chimneyGeo, palette.tabunClay);
    chimney.position.set(0, 1.48, 0);
    enableShadows(chimney);

    tabunGroup.add(base, dome, hood, fire, chimney);
    tabunGroup.position.set(tx, ty, tz);
    tagPart(tabunGroup, 'tabun-courtyard');
    tagMovable(tabunGroup, 'tabun');
    terrainGroup.add(tabunGroup);
  }

  // Sunlit Courtyard Citrus (Lemon) Trees — grounded, organic canopies, surface roots & seasonal blooms/fruit
  const citrusSpots: Array<[string, number, number]> = [
    ['citrus-left', -width / 2 - 2.6, depth / 2 + 4.0],
    ['citrus-right', width / 2 + 2.8, depth / 2 + 4.2],
  ];
  const citrusTrunkGeo = new THREE.CylinderGeometry(0.09, 0.16, 1.7, 9);
  const citrusLeafGeo = createOrganicBlobGeometry(0.68, 2, 37, 0.88, 0.14);
  const lemonGeo = new THREE.SphereGeometry(0.09, 8, 6);
  const blossomGeo = new THREE.DodecahedronGeometry(0.08, 0);
  geometries.push(citrusTrunkGeo, citrusLeafGeo, lemonGeo, blossomGeo);

  let cSeed = 77;
  const cRand = () => {
    cSeed = (cSeed * 1664525 + 1013904223) >>> 0;
    return cSeed / 4294967296;
  };

  for (const [cid, defX, defZ] of citrusSpots) {
    const { x: cx, z: cz } = resolveSitePos(cid, defX, defZ, config, 1.3);
    const cy = getTerrainHeight(cx, cz, config);
    const cg = new THREE.Group();
    const tr = new THREE.Mesh(citrusTrunkGeo, palette.treeBark);
    tr.position.y = 0.55;
    enableShadows(tr);
    cg.add(tr);
    addSurfaceRoots(cg, 0.14, palette, geometries, cRand, 4);

    const canopyMat = season === 'autumn' ? palette.oliveFoliage : palette.cypressFoliage;
    for (const [lx, ly, lz, sc] of [
      [0, 1.9, 0, 1.1],
      [-0.45, 1.65, 0.35, 0.85],
      [0.45, 1.7, -0.25, 0.9],
      [0.2, 2.2, 0.25, 0.75],
    ]) {
      const leaf = new THREE.Mesh(citrusLeafGeo, canopyMat);
      leaf.position.set(lx, ly, lz);
      leaf.scale.setScalar(sc);
      enableShadows(leaf);
      cg.add(leaf);
    }

    // Seasonal flowers in spring, bright yellow lemons in summer/autumn/winter
    const dotMat = season === 'spring' ? palette.fabricCream : palette.citrusFruit;
    const dotGeo = season === 'spring' ? blossomGeo : lemonGeo;
    for (const [fx, fy, fzPos] of [
      [0.48, 1.85, 0.42],
      [-0.52, 1.72, 0.45],
      [0.12, 2.15, 0.62],
      [-0.25, 2.05, -0.52],
      [0.58, 1.55, -0.18],
    ]) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.set(fx, fy, fzPos);
      cg.add(dot);
    }

    cg.position.set(cx, cy, cz);
    tagMovable(cg, cid);
    terrainGroup.add(cg);
  }

  return {
    group: terrainGroup,
    ships: envResult.ships,
    birds: envResult.birds,
    people: envResult.people,
    animals: envResult.animals,
    seaMesh: envResult.seaMesh,
    outerTerrainMesh: envResult.outerTerrainMesh,
    courtyardSkirt,
  };
}

/**
 * Builds ergonomic Side-Mounted Architectural CAD Stretch Rails along the East & West flanks:
 * - Zero obstruction in front of the central arched facade or doorway
 * - Elevated side caliper grips with clear directional arrow chevrons (◄ ► / ▲ ▼)
 * - Generous invisible hitboxes for smooth, frustration-free grabbing from any camera angle
 */
function buildStretchHandles(
  config: LiwanConfig,
  derived: ParametricDerivedSpecs,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): { group: THREE.Group; handleMaterials: Map<StretchHandleAxis, THREE.MeshStandardMaterial> } {
  const group = new THREE.Group();
  group.name = '__stretch_handles__';
  const handleMaterials = new Map<StretchHandleAxis, THREE.MeshStandardMaterial>();

  const { width, depth, floorHeight, stories, hasExternalStairs, hasPorticoColumns, hasBalcony } =
    config;
  const totalH = stories * floorHeight;
  const railY = 0.08;
  const sideGripY = Math.min(floorHeight * 0.44, 1.75);

  const lineMat = new THREE.LineBasicMaterial({
    color: 0x22262d,
    transparent: true,
    opacity: 0.68,
  });
  const subLineMat = new THREE.LineBasicMaterial({
    color: 0xb85d38,
    transparent: true,
    opacity: 0.52,
  });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  materials.push(lineMat, subLineMat, hitMat);

  const addLine = (a: THREE.Vector3, b: THREE.Vector3, mat: THREE.Material = lineMat) => {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    geometries.push(geo);
    group.add(new THREE.Line(geo, mat));
  };

  // Generous side offsets keep all stretch rails clear of stairs, balconies, and facade
  const rightOff = hasExternalStairs ? 3.05 : 2.15;
  const leftOff = 2.15;
  const frontOff = hasPorticoColumns ? 3.3 : hasBalcony ? 2.5 : 1.7;
  const backOff = 1.7;

  const eastX = width / 2 + rightOff;
  const westX = -width / 2 - leftOff;
  const frontZ = depth / 2 + frontOff;
  const backZ = -depth / 2 - backOff;

  // Crisp East & West side guide rails on ground plane (framing the sides, NOT crossing the front door)
  addLine(new THREE.Vector3(eastX, railY, backZ), new THREE.Vector3(eastX, railY, frontZ));
  addLine(new THREE.Vector3(westX, railY, backZ), new THREE.Vector3(westX, railY, frontZ));
  // Subtle witness tick marks connecting building side corners to the side rails
  addLine(new THREE.Vector3(width / 2 + 0.25, railY, depth / 2), new THREE.Vector3(eastX + 0.3, railY, depth / 2), subLineMat);
  addLine(new THREE.Vector3(width / 2 + 0.25, railY, -depth / 2), new THREE.Vector3(eastX + 0.3, railY, -depth / 2), subLineMat);
  addLine(new THREE.Vector3(-width / 2 - 0.25, railY, depth / 2), new THREE.Vector3(westX - 0.3, railY, depth / 2), subLineMat);
  addLine(new THREE.Vector3(-width / 2 - 0.25, railY, -depth / 2), new THREE.Vector3(westX - 0.3, railY, -depth / 2), subLineMat);

  // West-side vertical elevation scale rail at mid-flank (z = 0)
  const poleX = westX - 0.55;
  const poleZ = 0;
  addLine(new THREE.Vector3(poleX, 0, poleZ), new THREE.Vector3(poleX, totalH + 0.4, poleZ));
  addLine(new THREE.Vector3(-width / 2 - 0.15, totalH, poleZ), new THREE.Vector3(poleX, totalH, poleZ), subLineMat);
  for (let s = 1; s <= stories; s++) {
    addLine(
      new THREE.Vector3(poleX - 0.28, s * floorHeight, poleZ),
      new THREE.Vector3(poleX + 0.28, s * floorHeight, poleZ),
    );
  }

  // Reusable small cone arrow geometry for clear bidirectional stretch cues
  const arrowConeGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
  geometries.push(arrowConeGeo);

  const createSideHandle = (
    axis: StretchHandleAxis,
    pos: THREE.Vector3,
    barSize: [number, number, number],
    accentHex: number,
    arrowAxis: 'x' | 'y' | 'z',
    stemToY?: number,
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.24,
      roughness: 0.28,
      metalness: 0.38,
    });
    materials.push(mat);
    handleMaterials.set(axis, mat);

    if (typeof stemToY === 'number') {
      addLine(new THREE.Vector3(pos.x, stemToY, pos.z), new THREE.Vector3(pos.x, pos.y, pos.z), subLineMat);
    }

    const g = new THREE.Group();
    g.position.copy(pos);

    const barGeo = new THREE.BoxGeometry(barSize[0], barSize[1], barSize[2]);
    const hitGeo = new THREE.BoxGeometry(
      Math.max(1.7, barSize[0] + 1.15),
      Math.max(1.7, barSize[1] + 1.15),
      Math.max(1.7, barSize[2] + 1.15),
    );
    geometries.push(barGeo, hitGeo);

    const bar = new THREE.Mesh(barGeo, mat);
    const hit = new THREE.Mesh(hitGeo, hitMat);
    g.add(bar, hit);

    // Bidirectional architectural arrow heads so drag direction is unmistakable
    const aPos = new THREE.Mesh(arrowConeGeo, mat);
    const aNeg = new THREE.Mesh(arrowConeGeo, mat);
    if (arrowAxis === 'x') {
      aPos.rotation.z = -Math.PI / 2;
      aPos.position.x = barSize[0] / 2 + 0.28;
      aNeg.rotation.z = Math.PI / 2;
      aNeg.position.x = -(barSize[0] / 2 + 0.28);
    } else if (arrowAxis === 'z') {
      aPos.rotation.x = Math.PI / 2;
      aPos.position.z = barSize[2] / 2 + 0.28;
      aNeg.rotation.x = -Math.PI / 2;
      aNeg.position.z = -(barSize[2] / 2 + 0.28);
    } else {
      aPos.position.y = barSize[1] / 2 + 0.28;
      aNeg.rotation.x = Math.PI;
      aNeg.position.y = -(barSize[1] / 2 + 0.28);
    }
    g.add(aPos, aNeg);

    g.traverse((obj) => {
      obj.userData.stretchHandle = axis;
    });
    group.add(g);
  };

  // 1) East (+X) & West (-X) Side Width Grips (elevated comfortably at mid-wall height)
  createSideHandle(
    'width-pos',
    new THREE.Vector3(eastX, sideGripY, 0),
    [0.24, 0.42, 1.85],
    0xb85d38,
    'x',
    railY,
  );
  createSideHandle(
    'width-neg',
    new THREE.Vector3(westX, sideGripY, 0),
    [0.24, 0.42, 1.85],
    0xb85d38,
    'x',
    railY,
  );

  // 2) Side-Mounted Depth Grips along the East side rail (+Z front flank & -Z rear flank, never blocking facade!)
  createSideHandle(
    'depth-pos',
    new THREE.Vector3(eastX, sideGripY * 0.65, depth / 2),
    [0.42, 0.34, 0.72],
    0x2a6f82,
    'z',
    railY,
  );
  createSideHandle(
    'depth-neg',
    new THREE.Vector3(eastX, sideGripY * 0.65, -depth / 2),
    [0.42, 0.34, 0.72],
    0x2a6f82,
    'z',
    railY,
  );

  // 3) West-Side Elevation Caliper Handle (Height & Stories stretch)
  createSideHandle(
    'height',
    new THREE.Vector3(poleX, totalH, poleZ),
    [0.72, 0.24, 0.72],
    0x181b20,
    'y',
  );

  // 4) Upper Roofline Side Tab for Liwan Span (clear of courtyard & front door)
  const liwanHandleY = totalH + 0.52;
  const liwanHandleZ = depth / 2 + 0.35;
  addLine(
    new THREE.Vector3(-derived.liwanWidth / 2, liwanHandleY, liwanHandleZ),
    new THREE.Vector3(derived.liwanWidth / 2, liwanHandleY, liwanHandleZ),
    subLineMat,
  );
  addLine(
    new THREE.Vector3(derived.liwanWidth / 2, totalH, liwanHandleZ),
    new THREE.Vector3(derived.liwanWidth / 2, liwanHandleY, liwanHandleZ),
    lineMat,
  );
  createSideHandle(
    'liwan',
    new THREE.Vector3(derived.liwanWidth / 2, liwanHandleY, liwanHandleZ),
    [0.26, 0.34, 0.42],
    0x2a6f82,
    'x',
  );

  // 5) 4 Outer Corner Diagonal Proportional Stretch Grips (elevated brass L-corner diamonds + bidirectional 45° arrows)
  const diagCorners: Array<[StretchHandleAxis, number, number]> = [
    ['diagonal-fr', eastX, frontZ],
    ['diagonal-fl', westX, frontZ],
    ['diagonal-br', eastX, backZ],
    ['diagonal-bl', westX, backZ],
  ];
  for (const [axis, cx, cz] of diagCorners) {
    const sx = cx >= 0 ? 1 : -1;
    const sz = cz >= 0 ? 1 : -1;
    addLine(
      new THREE.Vector3(cx - sx * 0.65, railY, cz - sz * 0.65),
      new THREE.Vector3(cx + sx * 1.15, railY, cz + sz * 1.15),
      subLineMat,
    );
    addLine(
      new THREE.Vector3(cx, railY, cz),
      new THREE.Vector3(cx, 0.72, cz),
      lineMat,
    );
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc8872a,
      emissive: 0xc8872a,
      emissiveIntensity: 0.3,
      roughness: 0.24,
      metalness: 0.48,
    });
    materials.push(mat);
    handleMaterials.set(axis, mat);

    const dg = new THREE.Group();
    dg.position.set(cx, 0.72, cz);
    // Align local +X along the exact outward diagonal vector (sx, sz)
    dg.rotation.y = -Math.atan2(sz, sx);

    const tabGeo = new THREE.BoxGeometry(0.84, 0.28, 0.44);
    const hitGeo = new THREE.BoxGeometry(2.1, 1.85, 2.1);
    geometries.push(tabGeo, hitGeo);

    const outArrow = new THREE.Mesh(arrowConeGeo, mat);
    outArrow.rotation.z = -Math.PI / 2;
    outArrow.position.x = 0.66;
    const inArrow = new THREE.Mesh(arrowConeGeo, mat);
    inArrow.rotation.z = Math.PI / 2;
    inArrow.position.x = -0.66;

    dg.add(new THREE.Mesh(tabGeo, mat), outArrow, inArrow, new THREE.Mesh(hitGeo, hitMat));
    dg.traverse((obj) => {
      obj.userData.stretchHandle = axis;
    });
    group.add(dg);
  }

  return { group, handleMaterials };
}

export function buildLiwanHouse(
  config: LiwanConfig,
  palette: MaterialPalette,
  season: SunSeason = 'spring',
): BuiltLiwanHouse {
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const root = new THREE.Group();
  const cutawayFrontWalls: THREE.Object3D[] = [];
  const derived = deriveParametricSpecs(config);

  const terrainBuilt = buildTerrainAndCourtyard(config, season, palette, geometries);
  const terrain = terrainBuilt.group;
  root.add(terrain);

  const floors: THREE.Group[] = [];
  const baseFloorYs: number[] = [];

  for (let f = 0; f < config.stories; f++) {
    const story = buildStory(config, derived, f, palette, geometries, cutawayFrontWalls);
    const y = f * config.floorHeight;
    story.position.y = y;
    floors.push(story);
    baseFloorYs.push(y);
    root.add(story);
  }

  if (config.hasExternalStairs) {
    const stairs = buildExternalStaircase(config, palette, geometries);
    floors[0].add(stairs);
  }

  const roof = buildRoofSystem(config, derived, palette, geometries);
  const roofBaseY = config.stories * config.floorHeight;
  roof.position.y = roofBaseY;
  root.add(roof);

  const { group: stretchHandles, handleMaterials } = buildStretchHandles(
    config,
    derived,
    geometries,
    extraMaterials,
  );
  root.add(stretchHandles);

  const wireframeGroup = new THREE.Group();
  wireframeGroup.visible = false;
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x181b20,
    transparent: true,
    opacity: 0.42,
  });
  extraMaterials.push(edgeMat);

  const addEdgesForGroup = (source: THREE.Group, target: THREE.Group) => {
    source.updateMatrixWorld(true);
    source.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh)) {
        if (obj.geometry && obj.geometry.attributes.position) {
          const edges = new THREE.EdgesGeometry(obj.geometry, 28);
          geometries.push(edges);
          const line = new THREE.LineSegments(edges, edgeMat);
          line.position.copy(obj.position);
          line.rotation.copy(obj.rotation);
          line.scale.copy(obj.scale);
          if (obj.parent && obj.parent !== source) {
            obj.updateMatrixWorld(true);
            const rel = new THREE.Matrix4()
              .copy(source.matrixWorld)
              .invert()
              .multiply(obj.matrixWorld);
            line.matrixAutoUpdate = false;
            line.matrix.copy(rel);
          }
          target.add(line);
        }
      }
    });
  };

  for (const fl of floors) {
    const flWire = new THREE.Group();
    flWire.name = '__wireframe__';
    flWire.visible = false;
    addEdgesForGroup(fl, flWire);
    fl.add(flWire);
  }
  const roofWire = new THREE.Group();
  roofWire.name = '__wireframe__';
  roofWire.visible = false;
  addEdgesForGroup(roof, roofWire);
  roof.add(roofWire);

  return {
    root,
    layers: {
      terrain,
      floors,
      roof,
    },
    outerTerrainMesh: terrainBuilt.outerTerrainMesh,
    courtyardSkirt: terrainBuilt.courtyardSkirt,
    animatedEnv: {
      ships: terrainBuilt.ships,
      birds: terrainBuilt.birds,
      people: terrainBuilt.people,
      animals: terrainBuilt.animals,
      seaMesh: terrainBuilt.seaMesh,
    },
    stretchHandles,
    handleMaterials,
    wireframeGroup,
    cutawayFrontWalls,
    baseY: {
      floors: baseFloorYs,
      roof: roofBaseY,
    },
    dispose: () => {
      for (const m of extraMaterials) {
        m.dispose();
      }
      for (const g of geometries) {
        g.dispose();
      }
    },
  };
}

export function applyCutawayMode(house: BuiltLiwanHouse, mode: CutawayMode) {
  house.layers.roof.visible = mode === 'full' || mode === 'section-z';

  house.layers.floors.forEach((fl, idx) => {
    if (mode === 'floor-cut') {
      fl.visible = idx === house.layers.floors.length - 1;
    } else {
      fl.visible = true;
    }
  });

  for (const wall of house.cutawayFrontWalls) {
    wall.visible = mode !== 'section-z';
  }
}

export function applyWireframeVisibility(house: BuiltLiwanHouse, visible: boolean) {
  house.root.traverse((obj) => {
    if (obj.name === '__wireframe__') {
      obj.visible = visible;
    }
  });
}
