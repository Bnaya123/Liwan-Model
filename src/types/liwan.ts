export type Language = 'he' | 'en';

export type OpeningStyle = 'triple-arch' | 'double-arch' | 'jerusalem-door' | 'open-portico';

export type RoofStyle = 'marseilles-hip' | 'marseilles-gable' | 'jerusalem-domes' | 'flat-alali';

export type StoneFinish = 'ablaq-rose' | 'jerusalem-gold' | 'coastal-kurkar';

export type EntryPattern = 'rear-direct' | 'side-corridor' | 'dual-side';

export type SiteTopography = 'flat' | 'hillside' | 'coastal-cliff';

export type EnvironmentSetting =
  | 'galilee-jerusalem'
  | 'coastal-sea'
  | 'citrus-orchard'
  | 'old-city'
  | 'open-field';

export type WeatherCondition =
  | 'clear'
  | 'partly-cloudy'
  | 'overcast'
  | 'rainy'
  | 'hail'
  | 'snow'
  | 'hamsin';

export type SunSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export type RenderStyle =
  | 'realistic'
  | 'storybook-painted'
  | 'watercolor-soft'
  | 'cinematic-dusk'
  | 'clay-maquette'
  | 'architectural-pen'
  | 'blueprint-cad';

export type EraMode = 'then' | 'today';

export type GraphicsQuality = 'high' | 'standard' | 'eco';

export type BlueprintLayout = 'hidden' | 'split' | 'modal';

export interface AccessibilitySettings {
  reducedMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
}

export type CutawayMode = 'full' | 'no-roof' | 'section-z' | 'floor-cut';

export type CameraProjection = 'perspective' | 'orthographic';

export type SectionPlaneAxis = 'off' | 'horizontal' | 'longitudinal' | 'transverse';

export type CameraPreset =
  | 'hero'
  | 'facade'
  | 'plan'
  | 'interior'
  | 'courtyard'
  | 'wide'
  | 'cutaway'
  | 'north'
  | 'east'
  | 'west';

export type StretchHandleAxis =
  | 'width-pos'
  | 'width-neg'
  | 'depth-pos'
  | 'depth-neg'
  | 'height'
  | 'liwan'
  | 'diagonal-fl'
  | 'diagonal-fr'
  | 'diagonal-bl'
  | 'diagonal-br';

export interface LiwanConfig {
  id: string;
  nameHe: string;
  nameEn: string;
  cityHe: string;
  cityEn: string;
  era: string;
  // Spatial & Typological Parameters (Ragette 1974 / Fuchs 1996)
  stories: 1 | 2 | 3;
  width: number; // meters (9.6 - 22)
  depth: number; // meters (8.6 - 19)
  floorHeight: number; // meters (3.2 - 4.6)
  wallThickness: number; // load-bearing limestone masonry thickness in meters (0.35 - 1.10)
  liwanWidthRatio: number; // 0.24 - 0.48 of total width
  roomsPerWing: 2 | 3 | 4; // flanking rooms on each side of the central hall
  autoParametric: boolean; // Automatically adapt bays, arches, rooms, columns & domes on stretch
  lockProportions: boolean; // Uniformly preserve width:depth:height ratios when stretching
  entryPattern: EntryPattern;
  topography: SiteTopography;
  environment: EnvironmentSetting;
  eraMode: EraMode; // 'then' (19th-20th c. historic life) vs 'today' (contemporary restored heritage)
  hasVegetableGarden: boolean; // Raised Bustan vegetable garden beds & vine trellis
  hasOrchardGroves: boolean; // Additional lush citrus, olive, pomegranate & almond groves
  hasStream: boolean; // Winding natural wadi brook / stream with arched stone footbridge
  hasWellAndCistern: boolean; // Traditional stone well (Bi'r) & courtyard rainwater cistern (Bor Mayim)
  showLife: boolean; // People, animals, boats & courtyard activity
  // Architectural Vocabulary
  openingStyle: OpeningStyle;
  asymmetricWindows: boolean; // Haifa II pattern: double right, single left
  roofStyle: RoofStyle;
  stoneFinish: StoneFinish;
  hasBalcony: boolean;
  hasExternalStairs: boolean;
  hasPorticoColumns: boolean;
  hasCourtyardTabun: boolean;
  hasInteriorDiwan: boolean;
  hasGroundRiwaq: boolean;
  objectOffsets?: Record<string, { x: number; z: number }>;
}

export interface ParametricDerivedSpecs {
  liwanWidth: number;
  wingWidth: number;
  effectiveRoomsPerWing: 2 | 3 | 4;
  leftFrontWindows: number;
  rightFrontWindows: number;
  sideWallWindows: number;
  centralArchCount: number;
  porticoColumnCount: number;
  balconyCorbelCount: number;
  innerLiwanArches: number; // 0, 1, or 2 transverse arches dividing long central hall
  lanternCount: number;
  wingDomeRows: number;
  totalHeight: number;
}

export interface ActiveStretchFeedback {
  axis: StretchHandleAxis;
  screenX: number;
  screenY: number;
  width: number;
  depth: number;
  totalHeight: number;
  stories: 1 | 2 | 3;
  liwanWidth: number;
  derived: ParametricDerivedSpecs;
}

export interface HistoricalPreset {
  id: string;
  figureRef: string;
  summaryHe: string;
  summaryEn: string;
  config: LiwanConfig;
}

export type ArchitecturalPartId =
  | 'central-liwan'
  | 'triple-arch'
  | 'roof-system'
  | 'ablaq-masonry'
  | 'veranda-balcony'
  | 'external-stairs'
  | 'flanking-rooms'
  | 'diwan-seating'
  | 'tabun-courtyard'
  | 'ground-riwaq';

export interface PartAnnotation {
  id: ArchitecturalPartId;
  arabicTerm: string;
  titleHe: string;
  titleEn: string;
  descriptionHe: string;
  descriptionEn: string;
  paperReference: string;
}

export interface MeasurementReadout {
  pointA: [number, number, number];
  pointB: [number, number, number] | null;
  distance: number | null;
  horizontal: number | null;
  vertical: number | null;
}

export interface DesignSnapshot {
  id: string;
  label: string;
  capturedAt: string;
  imageDataUrl: string;
  config: LiwanConfig;
  sunHour: number;
  renderStyle: RenderStyle;
}

export interface ViewState {
  exploded: number; // 0..1
  cutaway: CutawayMode;
  sectionPlaneAxis: SectionPlaneAxis;
  sectionPlanePos: number; // 0..1 slider along active axis
  sectionPlaneFlipped: boolean; // flip which side of the section cut is kept
  projection: CameraProjection;
  sunHour: number; // 5.75..20
  sunPlaying: boolean;
  sunSpeed: 1 | 2 | 4;
  showSunPath: boolean;
  showAirflow: boolean;
  measureMode: boolean;
  sunSeason: SunSeason;
  weather: WeatherCondition;
  renderStyle: RenderStyle;
  graphicsQuality: GraphicsQuality;
  reducedMotion: boolean;
  showWireframe: boolean;
  showStretchHandles: boolean;
  showFoundations: boolean;
  show3dDimensions: boolean;
  showRoomLabels: boolean;
  pauseMotion: boolean;
  moveObjectsMode: boolean;
  lockCamera: boolean;
  cameraPreset: CameraPreset;
  cameraNonce: number;
}
