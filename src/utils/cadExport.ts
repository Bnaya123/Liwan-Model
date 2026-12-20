import * as THREE from 'three';
import type { LiwanConfig } from '../types/liwan';
import { getTerrainHeight } from '../three/buildEnvironment';
import { deriveParametricSpecs } from '../three/parametricRules';

/**
 * Generates an industry-standard ASCII DXF (AC1009 / R12) vector file compatible with
 * AutoCAD, Rhinoceros 3D (Rhino), SketchUp, Revit, ArchiCAD, Illustrator & QGIS.
 * Includes organized architectural layers: exterior/interior walls, Liwan arcade,
 * stairs, topographic contour lines, site features, CAD dimensions, and 3D massing 3DFACEs!
 */
export function exportLiwanToDxf(config: LiwanConfig): Blob {
  const derived = deriveParametricSpecs(config);
  const { width, depth, floorHeight, stories } = config;
  const { liwanWidth, wingWidth, effectiveRoomsPerWing, centralArchCount, totalHeight } = derived;
  const hw = width / 2;
  const hd = depth / 2;
  const wt = Math.max(0.35, Math.min(1.1, config.wallThickness ?? 0.65));

  const lines: string[] = [];
  const push = (code: number, value: string | number) => {
    lines.push(String(code), typeof value === 'number' ? Number(value.toFixed(4)).toString() : value);
  };

  // --- HEADER ---
  push(0, 'SECTION');
  push(2, 'HEADER');
  push(9, '$ACADVER');
  push(1, 'AC1009');
  push(9, '$INSUNITS');
  push(70, 6); // Meters
  push(0, 'ENDSEC');

  // --- TABLES (Layers for AutoCAD / Rhino) ---
  push(0, 'SECTION');
  push(2, 'TABLES');
  push(0, 'TABLE');
  push(2, 'LAYER');
  push(70, 8);
  const layers: Array<[string, number]> = [
    ['A-WALL-EXT', 7],
    ['A-WALL-INT', 8],
    ['A-LIWAN-ARCH', 30],
    ['A-STAIRS', 40],
    ['A-SITE-TOPO', 3],
    ['A-SITE-FEAT', 5],
    ['A-DIMS', 1],
    ['A-3D-MASS', 6],
  ];
  for (const [name, color] of layers) {
    push(0, 'LAYER');
    push(2, name);
    push(70, 0);
    push(62, color);
    push(6, 'CONTINUOUS');
  }
  push(0, 'ENDTAB');
  push(0, 'ENDSEC');

  // --- ENTITIES ---
  push(0, 'SECTION');
  push(2, 'ENTITIES');

  const addLine = (
    layer: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    z1 = 0,
    z2 = 0,
  ) => {
    push(0, 'LINE');
    push(8, layer);
    push(10, x1);
    push(20, y1);
    push(30, z1);
    push(11, x2);
    push(21, y2);
    push(31, z2);
  };

  const addRect = (layer: string, cx: number, cy: number, w: number, h: number, z = 0) => {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const y0 = cy - h / 2;
    const y1 = cy + h / 2;
    addLine(layer, x0, y0, x1, y0, z, z);
    addLine(layer, x1, y0, x1, y1, z, z);
    addLine(layer, x1, y1, x0, y1, z, z);
    addLine(layer, x0, y1, x0, y0, z, z);
  };

  const addCircle = (layer: string, cx: number, cy: number, r: number, z = 0) => {
    push(0, 'CIRCLE');
    push(8, layer);
    push(10, cx);
    push(20, cy);
    push(30, z);
    push(40, r);
  };

  const addText = (layer: string, x: number, y: number, text: string, height = 0.42, z = 0) => {
    push(0, 'TEXT');
    push(8, layer);
    push(10, x);
    push(20, y);
    push(30, z);
    push(40, height);
    push(1, text);
  };

  const add3DFace = (
    layer: string,
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    p4: [number, number, number],
  ) => {
    push(0, '3DFACE');
    push(8, layer);
    push(10, p1[0]);
    push(20, p1[1]);
    push(30, p1[2]);
    push(11, p2[0]);
    push(21, p2[1]);
    push(31, p2[2]);
    push(12, p3[0]);
    push(22, p3[1]);
    push(32, p3[2]);
    push(13, p4[0]);
    push(23, p4[1]);
    push(33, p4[2]);
  };

  // Note: CAD plan uses (X, Y) where CAD Y = -Three.js Z (North is +Y)
  // 1) Exterior & Interior Masonry Walls (0.65m thick)
  addRect('A-WALL-EXT', 0, 0, width, depth, 0);
  addRect('A-WALL-EXT', 0, 0, width - wt * 2, depth - wt * 2, 0);

  // Central Liwan spine walls
  for (const sx of [-1, 1]) {
    const lx = sx * (liwanWidth / 2);
    addLine('A-WALL-INT', lx - 0.14, -(hd - wt), lx - 0.14, hd - wt);
    addLine('A-WALL-INT', lx + 0.14, -(hd - wt), lx + 0.14, hd - wt);
  }

  // Flanking room partitions
  const roomD = (depth - wt * 2) / effectiveRoomsPerWing;
  for (let i = 1; i < effectiveRoomsPerWing; i++) {
    const ry = -(hd - wt) + i * roomD;
    addLine('A-WALL-INT', -(hw - wt), ry, -liwanWidth / 2, ry);
    addLine('A-WALL-INT', liwanWidth / 2, ry, hw - wt, ry);
  }

  // Front Liwan Triple/Multi-Arch Bays & Balcony / Portico
  const bayW = liwanWidth / centralArchCount;
  for (let i = 0; i <= centralArchCount; i++) {
    const bx = -liwanWidth / 2 + i * bayW;
    addCircle('A-LIWAN-ARCH', bx, -hd, 0.16);
  }
  if (config.hasBalcony) {
    addRect('A-LIWAN-ARCH', 0, -hd - 0.82, liwanWidth + 0.9, 1.65);
  }
  if (config.hasPorticoColumns) {
    addRect('A-LIWAN-ARCH', 0, -hd - 1.1, liwanWidth + 1.4, 2.2);
  }

  // External Staircase treads
  if (config.hasExternalStairs) {
    const stX = hw + 0.72;
    addRect('A-STAIRS', stX, -depth * 0.05, 1.25, depth * 0.68);
    for (let s = 0; s < 12; s++) {
      const sy = -depth * 0.34 + (s / 11) * (depth * 0.56);
      addLine('A-STAIRS', stX - 0.62, sy, stX + 0.62, sy);
    }
  }

  // 2) Courtyard & Site Features (respecting user objectOffsets)
  addRect('A-SITE-FEAT', 0, -2.0, width + 10.6, depth + 11.4);
  // Octagonal Faskiyeh Fountain
  addCircle('A-SITE-FEAT', 0, -(hd + 4.4), 1.38);

  if (config.hasWellAndCistern) {
    const wellPos = config.objectOffsets?.well ?? { x: hw + 4.3, z: hd + 3.4 };
    addCircle('A-SITE-FEAT', wellPos.x, -wellPos.z, 0.86);
    addText('A-SITE-FEAT', wellPos.x + 1.0, -wellPos.z, 'WELL', 0.36);

    const cisPos = config.objectOffsets?.cistern ?? { x: -width * 0.34, z: hd + 4.9 };
    addCircle('A-SITE-FEAT', cisPos.x, -cisPos.z, 1.42);
    addText('A-SITE-FEAT', cisPos.x + 1.5, -cisPos.z, 'CISTERN', 0.36);
  }
  if (config.hasVegetableGarden) {
    const gPos = config.objectOffsets?.garden ?? { x: -hw - 8.2, z: depth * 0.16 };
    addRect('A-SITE-FEAT', gPos.x, -gPos.z, 4.8, 5.2);
    addText('A-SITE-FEAT', gPos.x - 1.8, -gPos.z, 'BUSTAN GARDEN', 0.35);
  }
  if (config.hasCourtyardTabun) {
    const tPos = config.objectOffsets?.tabun ?? { x: -hw - 3.0, z: depth * 0.25 };
    addCircle('A-SITE-FEAT', tPos.x, -tPos.z, 1.2);
    addText('A-SITE-FEAT', tPos.x - 0.9, -tPos.z - 1.6, 'TABUN', 0.34);
  }

  // 3) True Topographic Contour Lines sampled from getTerrainHeight (Rhino Terrain Grid!)
  const gridN = 28;
  const span = 52;
  const step = span / gridN;
  for (let iz = 0; iz <= gridN; iz++) {
    const wz = -span / 2 + iz * step;
    for (let ix = 0; ix < gridN; ix++) {
      const wx1 = -span / 2 + ix * step;
      const wx2 = wx1 + step;
      const h1 = getTerrainHeight(wx1, wz, config);
      const h2 = getTerrainHeight(wx2, wz, config);
      addLine('A-SITE-TOPO', wx1, -wz, wx2, -wz, h1, h2);
    }
  }
  for (let ix = 0; ix <= gridN; ix++) {
    const wx = -span / 2 + ix * step;
    for (let iz = 0; iz < gridN; iz++) {
      const wz1 = -span / 2 + iz * step;
      const wz2 = wz1 + step;
      const h1 = getTerrainHeight(wx, wz1, config);
      const h2 = getTerrainHeight(wx, wz2, config);
      addLine('A-SITE-TOPO', wx, -wz1, wx, -wz2, h1, h2);
    }
  }

  // 4) CAD Dimensions & Labels
  const dimY = -(hd + 3.6);
  addLine('A-DIMS', -hw, dimY, hw, dimY);
  addLine('A-DIMS', -hw, -hd, -hw, dimY - 0.5);
  addLine('A-DIMS', hw, -hd, hw, dimY - 0.5);
  addText('A-DIMS', -1.8, dimY - 0.8, `W = ${width.toFixed(2)} m`, 0.48);

  const dimX = hw + 3.4;
  addLine('A-DIMS', dimX, -hd, dimX, hd);
  addLine('A-DIMS', hw, -hd, dimX + 0.5, -hd);
  addLine('A-DIMS', hw, hd, dimX + 0.5, hd);
  addText('A-DIMS', dimX + 0.6, 0, `D = ${depth.toFixed(2)} m`, 0.48);
  addText('A-DIMS', -liwanWidth * 0.38, 0, `LIWAN ${liwanWidth.toFixed(1)}m`, 0.45);
  addText(
    'A-DIMS',
    -hw,
    hd + 2.4,
    `${config.nameEn.toUpperCase()} | ${stories}F | H=${totalHeight.toFixed(1)}m | WING=${wingWidth.toFixed(1)}m`,
    0.46,
  );

  // 5) True 3D Architectural Massing 3DFACEs for Rhino 3D
  const wallH = stories * floorHeight;
  // 4 Outer Facade 3D Faces
  add3DFace('A-3D-MASS', [-hw, -hd, 0], [hw, -hd, 0], [hw, -hd, wallH], [-hw, -hd, wallH]);
  add3DFace('A-3D-MASS', [hw, -hd, 0], [hw, hd, 0], [hw, hd, wallH], [hw, -hd, wallH]);
  add3DFace('A-3D-MASS', [hw, hd, 0], [-hw, hd, 0], [-hw, hd, wallH], [hw, hd, wallH]);
  add3DFace('A-3D-MASS', [-hw, hd, 0], [-hw, -hd, 0], [-hw, -hd, wallH], [-hw, hd, wallH]);
  // Floor slabs per story
  for (let s = 0; s <= stories; s++) {
    const sz = s * floorHeight;
    add3DFace('A-3D-MASS', [-hw, -hd, sz], [hw, -hd, sz], [hw, hd, sz], [-hw, hd, sz]);
  }
  // Pitched roof faces if hip/gable
  if (config.roofStyle === 'marseilles-hip' || config.roofStyle === 'marseilles-gable') {
    const ridgeH = Math.min(width, depth) * 0.24;
    const peakZ = wallH + ridgeH;
    const hr = Math.max(0.6, Math.abs(width - depth) * 0.45);
    add3DFace('A-3D-MASS', [-hw, -hd, wallH], [hw, -hd, wallH], [hr, 0, peakZ], [-hr, 0, peakZ]);
    add3DFace('A-3D-MASS', [hw, hd, wallH], [-hw, hd, wallH], [-hr, 0, peakZ], [hr, 0, peakZ]);
    add3DFace('A-3D-MASS', [hw, -hd, wallH], [hw, hd, wallH], [hr, 0, peakZ], [hr, 0, peakZ]);
    add3DFace('A-3D-MASS', [-hw, hd, wallH], [-hw, -hd, wallH], [-hr, 0, peakZ], [-hr, 0, peakZ]);
  }

  push(0, 'ENDSEC');
  push(0, 'EOF');

  return new Blob([lines.join('\r\n')], { type: 'application/dxf' });
}

/**
 * Exports the full Three.js architectural scene to a clean, grouped Wavefront .OBJ file
 * optimized for direct import into Rhinoceros 3D (Rhino), Blender, SketchUp, and 3ds Max.
 */
export function exportSceneToObj(root: THREE.Object3D): Blob {
  const out: string[] = [
    '# Liwan Studio — Rhino 3D / CAD Wavefront OBJ Export',
    '# Units: Meters (Right-Handed Y-Up)',
  ];

  root.updateMatrixWorld(true);
  let vertexOffset = 1;
  let meshIndex = 0;
  const v = new THREE.Vector3();
  const matWorld = new THREE.Matrix4();
  const instMat = new THREE.Matrix4();

  const writeGeometry = (geo: THREE.BufferGeometry, transform: THREE.Matrix4, groupName: string) => {
    const pos = geo.getAttribute('position');
    if (!pos) return;
    out.push(`g ${groupName}`);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(transform);
      out.push(`v ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}`);
    }
    const idx = geo.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i) + vertexOffset;
        const b = idx.getX(i + 1) + vertexOffset;
        const c = idx.getX(i + 2) + vertexOffset;
        out.push(`f ${a} ${b} ${c}`);
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        const a = i + vertexOffset;
        const b = i + 1 + vertexOffset;
        const c = i + 2 + vertexOffset;
        out.push(`f ${a} ${b} ${c}`);
      }
    }
    vertexOffset += pos.count;
  };

  root.traverse((obj) => {
    if (!obj.visible) return;
    if (
      obj.name === '__stretch_handles__' ||
      obj.name === '__wireframe__' ||
      obj.userData?.stretchHandle
    ) {
      return;
    }
    // Skip invisible raycast hit volumes
    if (obj instanceof THREE.Mesh) {
      const m = obj.material as THREE.Material;
      if (m && m.visible === false) return;
      const gName = (obj.userData?.partId || obj.userData?.movableId || `Liwan_Mesh_${++meshIndex}`).replace(
        /[^a-zA-Z0-9_-]/g,
        '_',
      );

      if (obj instanceof THREE.InstancedMesh) {
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, instMat);
          matWorld.multiplyMatrices(obj.matrixWorld, instMat);
          writeGeometry(obj.geometry, matWorld, `${gName}_${i}`);
        }
      } else {
        writeGeometry(obj.geometry, obj.matrixWorld, gName);
      }
    }
  });

  return new Blob([out.join('\n')], { type: 'text/plain;charset=utf-8' });
}
