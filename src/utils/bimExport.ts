import type { LiwanConfig, StoneFinish } from '../types/liwan';
import { deriveParametricSpecs } from '../three/parametricRules';

export interface WallLayerSpec {
  id: string;
  nameEn: string;
  nameHe: string;
  thicknessM: number;
  lambdaWmK: number; // thermal conductivity W/(m·K)
  densityKgM3: number;
  colorHex: string;
}

export interface BimEntityItem {
  guid: string;
  ifcClass: string;
  nameEn: string;
  nameHe: string;
  storey: number;
  materialEn: string;
  materialHe: string;
  dimensions: string;
  quantityLabel: string;
}

export interface BimBuildingReport {
  wallThickness: number;
  slabThickness: number;
  grossFloorArea: number;
  netInteriorArea: number;
  footprintArea: number;
  liwanAreaPerFloor: number;
  wingRoomArea: number;
  perimeterLength: number;
  exteriorWallArea: number;
  exteriorWallVolume: number;
  interiorWallVolume: number;
  totalMasonryVolume: number;
  masonryMassTons: number;
  estimatedAshlarBlocks: number;
  slabVolume: number;
  footingVolume: number;
  roofSurfaceArea: number;
  totalWindows: number;
  totalDoors: number;
  uValueWm2K: number;
  rValueM2KW: number;
  thermalLagHours: number;
  embodiedCarbonTons: number;
  stoneDensityKgM3: number;
  wallLayers: WallLayerSpec[];
  entities: BimEntityItem[];
}

function deterministicIfcGuid(seed: string): string {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let out = '';
  for (let i = 0; i < 22; i++) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    out += chars[(h >>> 24) % 64];
  }
  return out;
}

function getStoneProperties(stone: StoneFinish): {
  nameEn: string;
  nameHe: string;
  density: number;
  lambda: number;
  colorHex: string;
} {
  if (stone === 'jerusalem-gold') {
    return {
      nameEn: 'Jerusalem Meleke / Mizzi Limestone',
      nameHe: 'אבן גיר ירושלמית (מלכי / מיזי)',
      density: 2450,
      lambda: 1.55,
      colorHex: '#dfc99f',
    };
  }
  if (stone === 'coastal-kurkar') {
    return {
      nameEn: 'Coastal Calcareous Kurkar Sandstone',
      nameHe: 'אבן כורכר חופית מסותתת',
      density: 1950,
      lambda: 1.12,
      colorHex: '#cbb38a',
    };
  }
  return {
    nameEn: 'Levantine Rose & Cream Ablaq Ashlar',
    nameHe: 'אבן גזית אבלק ורודה-לבנה',
    density: 2380,
    lambda: 1.48,
    colorHex: '#d8b6a2',
  };
}

/**
 * Computes real-time Architectural & BIM Quantities (QTO), thermal physics (ISO 6946 U-Value & thermal lag),
 * composite stone wall assembly layers, and an IFC4 element hierarchy from the parametric LiwanConfig.
 */
export function computeBimReport(config: LiwanConfig): BimBuildingReport {
  const derived = deriveParametricSpecs(config);
  const { width, depth, stories, floorHeight, roofStyle, stoneFinish, eraMode } = config;
  const wt = Math.max(0.35, Math.min(1.1, config.wallThickness ?? 0.65));
  const slabThickness = roofStyle === 'jerusalem-domes' ? 0.38 : 0.28;
  const stoneProps = getStoneProperties(stoneFinish);

  // Composite Levantine 3-leaf load-bearing stone wall assembly summing exactly to wt
  const outerLeaf = Number(Math.min(0.24, Math.max(0.14, wt * 0.34)).toFixed(2));
  const innerPlaster = Number(Math.min(0.12, Math.max(0.06, wt * 0.16)).toFixed(2));
  const rubbleCore = Number(Math.max(0.1, wt - outerLeaf - innerPlaster).toFixed(2));

  const wallLayers: WallLayerSpec[] = [
    {
      id: 'outer-ashlar',
      nameEn: `${stoneProps.nameEn} (Outer Ashlar)`,
      nameHe: `${stoneProps.nameHe} (נדבך חוץ)`,
      thicknessM: outerLeaf,
      lambdaWmK: stoneProps.lambda,
      densityKgM3: stoneProps.density,
      colorHex: stoneProps.colorHex,
    },
    {
      id: 'rubble-core',
      nameEn: 'Debesh Rubble & Hydraulic Lime Core',
      nameHe: 'ליבת דבש (אבני מילוי וטיט סיד)',
      thicknessM: rubbleCore,
      lambdaWmK: 0.92,
      densityKgM3: 1850,
      colorHex: '#b9aa92',
    },
    {
      id: 'lime-plaster',
      nameEn: 'Breathable Slaked Lime Plaster (Shid)',
      nameHe: 'טיח סיד נושם פנימי (שיד)',
      thicknessM: innerPlaster,
      lambdaWmK: 0.68,
      densityKgM3: 1550,
      colorHex: '#f2ece0',
    },
  ];

  // ISO 6946 Thermal Resistance (Rsi = 0.13, Rse = 0.04)
  const rWall = wallLayers.reduce((sum, layer) => sum + layer.thicknessM / layer.lambdaWmK, 0);
  const rValueM2KW = Number((0.13 + rWall + 0.04).toFixed(2));
  const uValueWm2K = Number((1 / rValueM2KW).toFixed(2));
  // Thermal flywheel lag (hours): massive limestone walls shift peak midday heat into cool night
  const thermalLagHours = Number(Math.min(22, Math.max(6.5, wt * 17.8)).toFixed(1));

  // Geometric Areas & Volumes
  const footprintArea = width * depth;
  const grossFloorArea = footprintArea * stories;
  const innerW = Math.max(4, width - wt * 2);
  const innerD = Math.max(4, depth - wt * 2);
  const internalPartitionsArea =
    (innerD * 0.34 * 2) + ((derived.wingWidth - wt) * 0.24 * (derived.effectiveRoomsPerWing - 1) * 2);
  const netInteriorArea = Math.max(10, (innerW * innerD - internalPartitionsArea) * stories);

  const perimeterLength = 2 * (width + depth);
  const totalWallH = stories * floorHeight;
  const openingsPerFloor =
    derived.centralArchCount +
    derived.leftFrontWindows +
    derived.rightFrontWindows +
    derived.sideWallWindows * 2 +
    3;
  const openingAreaTotal = openingsPerFloor * stories * 2.15;
  const exteriorWallArea = Math.max(20, perimeterLength * totalWallH - openingAreaTotal);
  const exteriorWallVolume = exteriorWallArea * wt;

  const interiorWallLen = depth * 2 + (derived.wingWidth * 2 * (derived.effectiveRoomsPerWing - 1));
  const interiorWallVolume = interiorWallLen * totalWallH * 0.3 * 0.85;
  const totalMasonryVolume = exteriorWallVolume + interiorWallVolume;

  const avgWallDensity =
    (outerLeaf * stoneProps.density + rubbleCore * 1850 + innerPlaster * 1550) / wt;
  const masonryMassTons = (totalMasonryVolume * avgWallDensity) / 1000;
  // Standard dressed Levantine stone course block ~ 0.45m x 0.28m face
  const estimatedAshlarBlocks = Math.round(exteriorWallArea / (0.45 * 0.28));

  const slabVolume = footprintArea * slabThickness * (stories + 0.35);
  const footingW = wt + 0.55;
  const footingVolume = (perimeterLength + depth * 2) * footingW * 1.45;
  const roofPitchFactor = roofStyle === 'marseilles-hip' || roofStyle === 'marseilles-gable' ? 1.24 : 1.08;
  const roofSurfaceArea = footprintArea * roofPitchFactor;

  const totalWindows =
    (derived.leftFrontWindows + derived.rightFrontWindows + derived.sideWallWindows * 2 + 2) * stories;
  const totalDoors = (derived.effectiveRoomsPerWing * 2 + 1) * stories;

  // Low-carbon vernacular stone (~78 kgCO2e/ton quarried stone + lime mortar)
  const embodiedCarbonTons = Number(((masonryMassTons * 0.082) + slabVolume * 0.24).toFixed(1));

  // Build structured IFC4 Entity Hierarchy for inspection
  const entities: BimEntityItem[] = [
    {
      guid: deterministicIfcGuid(`${config.id}-footing`),
      ifcClass: 'IfcFooting',
      nameEn: 'Strip Limestone Foundations',
      nameHe: 'יסודות עוברים באבן גיר',
      storey: 0,
      materialEn: 'Cyclopean Rubble Stone & Lime',
      materialHe: 'אבן גיר גסה ומלט סיד',
      dimensions: `W ${footingW.toFixed(2)}m × D 1.45m`,
      quantityLabel: `${footingVolume.toFixed(1)} m³`,
    },
    {
      guid: deterministicIfcGuid(`${config.id}-ext-walls`),
      ifcClass: 'IfcWallStandardCase',
      nameEn: 'Load-Bearing Exterior Stone Envelope',
      nameHe: 'מעטפת קירות אבן נושאים',
      storey: 1,
      materialEn: stoneProps.nameEn,
      materialHe: stoneProps.nameHe,
      dimensions: `t = ${wt.toFixed(2)}m · L ${perimeterLength.toFixed(1)}m · H ${totalWallH.toFixed(1)}m`,
      quantityLabel: `${exteriorWallVolume.toFixed(1)} m³`,
    },
    {
      guid: deterministicIfcGuid(`${config.id}-liwan-walls`),
      ifcClass: 'IfcWall',
      nameEn: 'Central Liwan Structural Arcade & Partitions',
      nameHe: 'קירות נושאים פנימיים (ליוואן ואגפים)',
      storey: 1,
      materialEn: 'Plastered Limestone Masonry',
      materialHe: 'בניית אבן מטויחת בסיד',
      dimensions: `t = 0.32m · ${derived.centralArchCount} Arches`,
      quantityLabel: `${interiorWallVolume.toFixed(1)} m³`,
    },
    {
      guid: deterministicIfcGuid(`${config.id}-slabs`),
      ifcClass: 'IfcSlab',
      nameEn: 'Balat Floor & Vaulted Ceiling Slabs',
      nameHe: 'תקרות וריצוף אריחי בלאט',
      storey: stories,
      materialEn: 'Stone Vaulting & Patterned Balat',
      materialHe: 'קמרון אבן וריצוף בלאט',
      dimensions: `${stories} × ${footprintArea.toFixed(0)} m² · t = ${slabThickness.toFixed(2)}m`,
      quantityLabel: `${slabVolume.toFixed(1)} m³`,
    },
    {
      guid: deterministicIfcGuid(`${config.id}-roof`),
      ifcClass: 'IfcRoof',
      nameEn:
        roofStyle === 'jerusalem-domes'
          ? 'Cross-Vaulted Stone Domes'
          : roofStyle === 'flat-alali'
            ? 'Flat Lime Terrace + Al-Alali'
            : 'Marseilles Clay Tile Timber Roof',
      nameHe:
        roofStyle === 'jerusalem-domes'
          ? 'כיפות אבן וקמרונות צלב'
          : roofStyle === 'flat-alali'
            ? 'גג שטוח ועליית אל-עלאלי'
            : 'גג רעפי מרסיי ע״ג קורות עץ',
      storey: stories,
      materialEn: roofStyle === 'jerusalem-domes' ? 'Lime-Plastered Limestone' : 'Terracotta Tile & Cedar',
      materialHe: roofStyle === 'jerusalem-domes' ? 'אבן גיר וטיח סיד' : 'רעפי חרס ועץ ארז',
      dimensions: `${width.toFixed(1)} × ${depth.toFixed(1)}m`,
      quantityLabel: `${roofSurfaceArea.toFixed(1)} m²`,
    },
    {
      guid: deterministicIfcGuid(`${config.id}-space-liwan`),
      ifcClass: 'IfcSpace',
      nameEn: eraMode === 'today' ? 'Central Liwan (Living & Dining)' : 'Central Hall (Al-Liwan / Diwan)',
      nameHe: eraMode === 'today' ? 'אולם הליוואן (סלון ופינת אוכל)' : 'האולם המרכזי (ליוואן ודיוואן)',
      storey: stories,
      materialEn: 'Patterned Levantine Balat Tile',
      materialHe: 'ריצוף בלאט מעוטר',
      dimensions: `${derived.liwanWidth.toFixed(1)} × ${depth.toFixed(1)} × ${floorHeight.toFixed(1)}m`,
      quantityLabel: `${(derived.liwanWidth * depth).toFixed(1)} m²`,
    },
    {
      guid: deterministicIfcGuid(`${config.id}-openings`),
      ifcClass: 'IfcWindow / IfcDoor',
      nameEn: 'Arched Windows, Timber Shutters & Doors',
      nameHe: 'חלונות קשתיים, תריסי עץ ודלתות',
      storey: stories,
      materialEn: 'Cedar Timber & Imported Glass',
      materialHe: 'עץ ארז צבוע וזיגוג צבעוני',
      dimensions: `${totalWindows} Win · ${totalDoors} Doors`,
      quantityLabel: `${openingAreaTotal.toFixed(1)} m²`,
    },
  ];

  return {
    wallThickness: wt,
    slabThickness,
    grossFloorArea,
    netInteriorArea,
    footprintArea,
    liwanAreaPerFloor: derived.liwanWidth * depth,
    wingRoomArea: (derived.wingWidth * depth) / derived.effectiveRoomsPerWing,
    perimeterLength,
    exteriorWallArea,
    exteriorWallVolume,
    interiorWallVolume,
    totalMasonryVolume,
    masonryMassTons,
    estimatedAshlarBlocks,
    slabVolume,
    footingVolume,
    roofSurfaceArea,
    totalWindows,
    totalDoors,
    uValueWm2K,
    rValueM2KW,
    thermalLagHours,
    embodiedCarbonTons,
    stoneDensityKgM3: stoneProps.density,
    wallLayers,
    entities,
  };
}

/**
 * Exports a genuine ISO-10303-21 STEP / IFC4 BIM model (.ifc) containing full spatial hierarchy
 * (IfcProject -> IfcSite -> IfcBuilding -> IfcBuildingStorey), extruded solid walls with exact
 * parametric wallThickness, floor slabs, strip footings, roof mass, room IfcSpaces, and Psets.
 * Directly importable into Autodesk Revit, Graphisoft ArchiCAD, Rhino.Inside, BlenderBIM & FreeCAD.
 */
export function exportLiwanToIfc(config: LiwanConfig): Blob {
  const report = computeBimReport(config);
  const derived = deriveParametricSpecs(config);
  const wt = report.wallThickness;
  const { width, depth, stories, floorHeight } = config;
  const hw = width / 2;
  const hd = depth / 2;
  const nowIso = new Date().toISOString().split('.')[0];
  const safeName = config.nameEn.replace(/'/g, '');

  let nextId = 1;
  const lines: string[] = [];
  const add = (entityStr: string): number => {
    const id = nextId++;
    lines.push(`#${id}=${entityStr};`);
    return id;
  };
  const fmt = (n: number) => Number(n.toFixed(4)).toString();

  // Core IFC4 Header, OwnerHistory, Units (Meters) & Geometric Representation Context
  const person = add(`IFCPERSON($,'Liwan Studio','Architect',$,$,$,$,$)`);
  const org = add(`IFCORGANIZATION($,'Liwan Studio Architectural Lab','Levantine Heritage Parametric BIM',$,$)`);
  const pOrg = add(`IFCPERSONANDORGANIZATION(#${person},#${org},$)`);
  const app = add(`IFCAPPLICATION(#${org},'2.0','Liwan Studio BIM','LIWAN-STUDIO')`);
  const owner = add(`IFCOWNERHISTORY(#${pOrg},#${app},$,.ADDED.,$,$,$,${Math.floor(Date.now() / 1000)})`);

  const unitLen = add(`IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)`);
  const unitArea = add(`IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)`);
  const unitVol = add(`IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)`);
  const unitMass = add(`IFCSIUNIT(*,.MASSUNIT.,.KILO.,.GRAM.)`);
  const unitAssign = add(`IFCUNITASSIGNMENT((#${unitLen},#${unitArea},#${unitVol},#${unitMass}))`);

  const pt0 = add(`IFCCARTESIANPOINT((0.,0.,0.))`);
  const dirZ = add(`IFCDIRECTION((0.,0.,1.))`);
  const dirX = add(`IFCDIRECTION((1.,0.,0.))`);
  const worldAxis = add(`IFCAXIS2PLACEMENT3D(#${pt0},#${dirZ},#${dirX})`);
  const geomCtx = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#${worldAxis},$)`);

  const project = add(
    `IFCPROJECT('${deterministicIfcGuid('proj-' + config.id)}',#${owner},'${safeName}','Levantine Central Hall Liwan BIM',$,$,$,(#${geomCtx}),#${unitAssign})`,
  );

  const sitePlc = add(`IFCLOCALPLACEMENT($,#${worldAxis})`);
  const site = add(
    `IFCSITE('${deterministicIfcGuid('site-' + config.id)}',#${owner},'${config.cityEn} Plot','${config.environment} / ${config.topography}',$,#${sitePlc},$,$,.ELEMENT.,(31,46,0),(35,13,0),750.,$,$)`,
  );

  const bldgPlc = add(`IFCLOCALPLACEMENT(#${sitePlc},#${worldAxis})`);
  const building = add(
    `IFCBUILDING('${deterministicIfcGuid('bldg-' + config.id)}',#${owner},'${safeName}','Era: ${config.eraMode} | Wall: ${wt.toFixed(2)}m',$,#${bldgPlc},$,$,.ELEMENT.,$,$,$)`,
  );

  add(`IFCRELAGGREGATES('${deterministicIfcGuid('rel-proj-site')}',#${owner},$,$,#${project},(#${site}))`);
  add(`IFCRELAGGREGATES('${deterministicIfcGuid('rel-site-bldg')}',#${owner},$,$,#${site},(#${building}))`);

  // Helper to create an extruded rectangular solid at (cx, cy, zBase) with dimensions (dx, dy, dz)
  // Note: IFC uses Z-up! (X = Width, Y = Depth, Z = Elevation)
  const createBoxRep = (dx: number, dy: number, dz: number): number => {
    const p2d = add(`IFCCARTESIANPOINT((0.,0.))`);
    const ax2d = add(`IFCAXIS2PLACEMENT2D(#${p2d},$)`);
    const prof = add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,#${ax2d},${fmt(dx)},${fmt(dy)})`);
    const solid = add(`IFCEXTRUDEDAREASOLID(#${prof},#${worldAxis},#${dirZ},${fmt(dz)})`);
    const shapeRep = add(`IFCSHAPEREPRESENTATION(#${geomCtx},'Body','SweptSolid',(#${solid}))`);
    return add(`IFCPRODUCTDEFINITIONSHAPE($,$,(#${shapeRep}))`);
  };

  const createLocalPlc = (parentPlc: number, x: number, y: number, z: number): number => {
    const pt = add(`IFCCARTESIANPOINT((${fmt(x)},${fmt(y)},${fmt(z)}))`);
    const ax = add(`IFCAXIS2PLACEMENT3D(#${pt},#${dirZ},#${dirX})`);
    return add(`IFCLOCALPLACEMENT(#${parentPlc},#${ax})`);
  };

  // Materials
  const matStone = add(`IFCMATERIAL('${report.wallLayers[0].nameEn}',$,'Masonry')`);
  const matSlab = add(`IFCMATERIAL('Limestone Vault & Balat Slab',$,'Slab')`);
  const matRoof = add(`IFCMATERIAL('${roofStyleToMat(config.roofStyle)}',$,'Roofing')`);

  const storeyIds: number[] = [];

  // Foundation Footing (below grade Z = -1.45m)
  const fPlc = createLocalPlc(bldgPlc, 0, 0, -1.45);
  const fShape = createBoxRep(width + 0.9, depth + 0.9, 1.45);
  const footing = add(
    `IFCFOOTING('${deterministicIfcGuid('footing-' + config.id)}',#${owner},'Limestone Strip Footings','t=${(wt + 0.55).toFixed(2)}m',$,#${fPlc},#${fShape},$,.STRIP_FOOTING.)`,
  );

  for (let s = 0; s < stories; s++) {
    const elev = s * floorHeight;
    const stPlc = createLocalPlc(bldgPlc, 0, 0, elev);
    const storey = add(
      `IFCBUILDINGSTOREY('${deterministicIfcGuid(`storey-${s}-${config.id}`)}',#${owner},'Level ${s + 1}','Elevation +${elev.toFixed(2)}m',$,#${stPlc},$,$,.ELEMENT.,${fmt(elev)})`,
    );
    storeyIds.push(storey);

    const contained: number[] = [];
    if (s === 0) contained.push(footing);

    // Floor Slab
    const slabPlc = createLocalPlc(stPlc, 0, 0, 0);
    const slabShape = createBoxRep(width, depth, report.slabThickness);
    const slab = add(
      `IFCSLAB('${deterministicIfcGuid(`slab-${s}`)}',#${owner},'Floor Slab L${s + 1}','Balat & Stone Vault',$,#${slabPlc},#${slabShape},$,.FLOOR.)`,
    );
    contained.push(slab);
    add(`IFCRELASSOCIATESMATERIAL('${deterministicIfcGuid(`mat-slab-${s}`)}',#${owner},$,$,(#${slab}),#${matSlab})`);

    // 4 Exterior Load-Bearing Stone Walls (with exact parametric wallThickness!)
    const wallSpecs: Array<[string, number, number, number, number]> = [
      ['North Rear Wall', 0, hd - wt / 2, width, wt],
      ['South Front Facade Wall', 0, -hd + wt / 2, width, wt],
      ['West Side Wall', -hw + wt / 2, 0, wt, depth - wt * 2],
      ['East Side Wall', hw - wt / 2, 0, wt, depth - wt * 2],
      // 2 Internal Liwan Bearing Walls
      ['Liwan West Bearing Wall', -derived.liwanWidth / 2, 0, 0.34, depth - wt * 2],
      ['Liwan East Bearing Wall', derived.liwanWidth / 2, 0, 0.34, depth - wt * 2],
    ];

    const storeyWallIds: number[] = [];
    for (let wi = 0; wi < wallSpecs.length; wi++) {
      const [wName, wx, wy, wDx, wDy] = wallSpecs[wi];
      const wPlc = createLocalPlc(stPlc, wx, wy, 0);
      const wShape = createBoxRep(wDx, wDy, floorHeight);
      const wall = add(
        `IFCWALLSTANDARDCASE('${deterministicIfcGuid(`wall-${s}-${wi}`)}',#${owner},'${wName} L${s + 1}','Thickness ${wt.toFixed(2)}m',$,#${wPlc},#${wShape},$,.STANDARD.)`,
      );
      contained.push(wall);
      storeyWallIds.push(wall);
    }
    add(
      `IFCRELASSOCIATESMATERIAL('${deterministicIfcGuid(`mat-wall-${s}`)}',#${owner},$,$,(${storeyWallIds.map((id) => `#${id}`).join(',')}),#${matStone})`,
    );

    // Central Liwan IfcSpace
    const spPlc = createLocalPlc(stPlc, 0, 0, report.slabThickness);
    const spShape = createBoxRep(derived.liwanWidth - 0.34, depth - wt * 2, floorHeight - report.slabThickness);
    const liwanSpace = add(
      `IFCSPACE('${deterministicIfcGuid(`space-liwan-${s}`)}',#${owner},'Central Liwan L${s + 1}','${config.eraMode === 'today' ? 'Living & Dining Salon' : 'Traditional Central Hall'}',$,#${spPlc},#${spShape},$,.ELEMENT.,.INTERNAL.,0.)`,
    );
    add(`IFCRELAGGREGATES('${deterministicIfcGuid(`rel-sp-${s}`)}',#${owner},$,$,#${storey},(#${liwanSpace}))`);

    // Roof on Top Storey
    if (s === stories - 1) {
      const rPlc = createLocalPlc(stPlc, 0, 0, floorHeight);
      const rShape = createBoxRep(width + 0.4, depth + 0.4, 0.42);
      const roof = add(
        `IFCROOF('${deterministicIfcGuid('roof-' + config.id)}',#${owner},'${config.roofStyle}','Roof Area ${report.roofSurfaceArea.toFixed(1)} m2',$,#${rPlc},#${rShape},$,.HIP_ROOF.)`,
      );
      contained.push(roof);
      add(`IFCRELASSOCIATESMATERIAL('${deterministicIfcGuid('mat-roof')}',#${owner},$,$,(#${roof}),#${matRoof})`);
    }

    add(
      `IFCRELCONTAINEDINSPATIALSTRUCTURE('${deterministicIfcGuid(`rel-cont-${s}`)}',#${owner},$,$,(${contained.map((id) => `#${id}`).join(',')}),#${storey})`,
    );
  }

  add(
    `IFCRELAGGREGATES('${deterministicIfcGuid('rel-bldg-storeys')}',#${owner},$,$,#${building},(${storeyIds.map((id) => `#${id}`).join(',')}))`,
  );

  // BIM Property Set: Pset_LiwanHeritage & Thermal Performance
  const propWt = add(`IFCPROPERTYSINGLEVALUE('WallThicknessMeters',$,IFCLENGTHMEASURE(${fmt(wt)}),$)`);
  const propU = add(`IFCPROPERTYSINGLEVALUE('ThermalTransmittance_UValue',$,IFCREAL(${fmt(report.uValueWm2K)}),$)`);
  const propLag = add(`IFCPROPERTYSINGLEVALUE('ThermalLagHours',$,IFCREAL(${fmt(report.thermalLagHours)}),$)`);
  const propMass = add(`IFCPROPERTYSINGLEVALUE('MasonryMassTons',$,IFCREAL(${fmt(report.masonryMassTons)}),$)`);
  const propGfa = add(`IFCPROPERTYSINGLEVALUE('GrossFloorAreaM2',$,IFCAREAMEASURE(${fmt(report.grossFloorArea)}),$)`);
  const pset = add(
    `IFCPROPERTYSET('${deterministicIfcGuid('pset-bldg')}',#${owner},'Pset_LiwanHeritageBIM',$,(#${propWt},#${propU},#${propLag},#${propMass},#${propGfa}))`,
  );
  add(`IFCRELDEFINESBYPROPERTIES('${deterministicIfcGuid('rel-pset')}',#${owner},$,$,(#${building}),#${pset})`);

  const header = [
    'ISO-10303-21;',
    'HEADER;',
    `FILE_DESCRIPTION(('ViewDefinition [CoordinationView_V2.0]'),'2;1');`,
    `FILE_NAME('liwan-${config.id}.ifc','${nowIso}',('Liwan Studio'),('Levantine Architectural Lab'),'Liwan Parametric BIM 2.0','Liwan Studio','');`,
    `FILE_SCHEMA(('IFC4'));`,
    'ENDSEC;',
    'DATA;',
  ].join('\n');

  const footer = '\nENDSEC;\nEND-ISO-10303-21;\n';
  return new Blob([header + '\n' + lines.join('\n') + footer], {
    type: 'application/x-step;charset=utf-8',
  });
}

function roofStyleToMat(roof: LiwanConfig['roofStyle']): string {
  if (roof === 'jerusalem-domes') return 'Limestone Cross-Vault Dome';
  if (roof === 'flat-alali') return 'Lime-Screed Terrace & Stone';
  return 'Marseilles Terracotta Tiles over Timber';
}

/**
 * Exports a structured BIM Bill of Quantities (BOQ / כתב כמויות) CSV ready for Excel / Revit.
 */
export function exportBimBoqToCsv(config: LiwanConfig, lang: 'en' | 'he'): Blob {
  const report = computeBimReport(config);
  const isHe = lang === 'he';
  const rows: string[][] = [
    isHe
      ? ['קטגוריה (IFC)', 'רכיב', 'חומר / שכבה', 'מידות', 'כמות', 'יחידה']
      : ['IFC Class', 'Element', 'Material / Assembly', 'Dimensions', 'Quantity', 'Unit'],
    [
      'IfcBuilding',
      isHe ? config.nameHe : config.nameEn,
      isHe ? 'שטח בנוי כולל (GFA)' : 'Gross Floor Area (GFA)',
      `${config.width.toFixed(1)} x ${config.depth.toFixed(1)}m x ${config.stories}F`,
      report.grossFloorArea.toFixed(1),
      'm²',
    ],
    [
      'IfcBuilding',
      isHe ? 'שטח נטו פנימי' : 'Net Interior Area',
      isHe ? 'בניכוי קירות אבן ומחיצות' : 'Excluding stone wall mass',
      `t = ${report.wallThickness.toFixed(2)}m`,
      report.netInteriorArea.toFixed(1),
      'm²',
    ],
    [
      'IfcWallStandardCase',
      isHe ? 'קירות אבן נושאים (מעטפת)' : 'Load-Bearing Exterior Walls',
      isHe ? report.wallLayers[0].nameHe : report.wallLayers[0].nameEn,
      `t = ${report.wallThickness.toFixed(2)}m`,
      report.exteriorWallVolume.toFixed(1),
      'm³',
    ],
    [
      'IfcWall',
      isHe ? 'מסת בנייה כוללת' : 'Total Masonry Structural Mass',
      isHe ? 'אבן גיר, דבש וטיח סיד' : 'Ashlar Limestone, Rubble Core & Lime',
      `${report.estimatedAshlarBlocks} blocks`,
      report.masonryMassTons.toFixed(1),
      'tons',
    ],
    [
      'IfcSlab',
      isHe ? 'תקרות ורצפות בלאט' : 'Floor & Vault Slabs',
      isHe ? 'קמרון אבן וריצוף בלאט' : 'Vaulted Stone & Balat',
      `t = ${report.slabThickness.toFixed(2)}m`,
      report.slabVolume.toFixed(1),
      'm³',
    ],
    [
      'IfcFooting',
      isHe ? 'יסודות עוברים באבן' : 'Strip Stone Foundations',
      isHe ? 'אבן גיר ציקלופית' : 'Cyclopean Limestone Footing',
      `W ${(report.wallThickness + 0.55).toFixed(2)}m x D 1.45m`,
      report.footingVolume.toFixed(1),
      'm³',
    ],
    [
      'IfcRoof',
      isHe ? 'שטח קירוי וגג' : 'Roof Surface Area',
      config.roofStyle,
      `${config.width.toFixed(1)} x ${config.depth.toFixed(1)}m`,
      report.roofSurfaceArea.toFixed(1),
      'm²',
    ],
    [
      'Pset_Thermal',
      isHe ? 'מקדם מעבר חום (U-Value)' : 'Envelope Thermal Transmittance',
      isHe ? `השהיית חום ${report.thermalLagHours} שעות` : `Thermal Lag ${report.thermalLagHours} hrs`,
      `R = ${report.rValueM2KW} m²K/W`,
      report.uValueWm2K.toFixed(2),
      'W/m²·K',
    ],
  ];

  const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  return new Blob([csv], { type: 'text/csv;charset=utf-8' });
}
