import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type {
  ActiveStretchFeedback,
  ArchitecturalPartId,
  CameraPreset,
  CameraProjection,
  GraphicsQuality,
  Language,
  LiwanConfig,
  MeasurementReadout,
  RenderStyle,
  SectionPlaneAxis,
  StretchHandleAxis,
  SunSeason,
  ViewState,
  WeatherCondition,
} from '../types/liwan';
import {
  buildAirflowRig,
  buildSunPathRig,
  computeSolarPosition,
  type AirflowRig,
  type SunPathRig,
} from './buildAnalysisOverlays';
import {
  applyCutawayMode,
  applyWireframeVisibility,
  buildLiwanHouse,
  type BuiltLiwanHouse,
} from './buildLiwanHouse';
import {
  build3dDimensionRig,
  buildSubsurfaceFoundations,
  type DimensionRig,
  type SubsurfaceRig,
} from './buildSubsurfaceAndDims';
import { getTerrainHeight } from './buildEnvironment';
import { resolveSitePos } from './buildSiteFeatures';
import { exportSceneToObj } from '../utils/cadExport';
import { deriveParametricSpecs } from './parametricRules';
import { createMaterialPalette, type MaterialPalette } from './textures';

// Module-scoped reusable objects for zero GC inside render & drag loops
const _mouse = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _sunColor = new THREE.Color();
const _skyTop = new THREE.Color();
const _skyMid = new THREE.Color();
const _skyHorizon = new THREE.Color();
const _skyBottom = new THREE.Color();
const _hemiSky = new THREE.Color();
const _groundColor = new THREE.Color();
const _sunDirNorm = new THREE.Vector3();
const _dragPlane = new THREE.Plane();
const _dragNormal = new THREE.Vector3();
const _dragHit = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _secNorm = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _tmpCol1 = new THREE.Color();
const _tmpCol2 = new THREE.Color();

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uBottomColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunStrength;
  varying vec3 vDir;

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y;
    vec3 col;
    if (h >= 0.0) {
      float tMid = smoothstep(0.0, 0.24, h);
      float tTop = smoothstep(0.18, 0.78, h);
      col = mix(uHorizonColor, uMidColor, tMid);
      col = mix(col, uTopColor, tTop);
    } else {
      col = mix(uHorizonColor, uBottomColor, smoothstep(0.0, -0.22, h));
    }

    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 10.0) * 0.24 * uSunStrength;
    float disc = pow(sunDot, 110.0) * 0.72 * uSunStrength;
    col += uSunColor * (halo + disc);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class LiwanSceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private perspCamera: THREE.PerspectiveCamera;
  private orthoCamera: THREE.OrthographicCamera;
  private camera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  private orthoHalfH = 12;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private interiorLight: THREE.PointLight;
  private fog: THREE.FogExp2;
  private skyDome: THREE.Mesh;
  private skyMaterial: THREE.ShaderMaterial;
  private cloudGroup: THREE.Group;
  private cloudMat: THREE.MeshStandardMaterial;
  private cloudGeos: THREE.BufferGeometry[] = [];
  private rainLines: THREE.LineSegments;
  private rainGeo: THREE.BufferGeometry;
  private rainMat: THREE.LineBasicMaterial;
  private rainDrops: Array<{ x: number; y: number; z: number; speed: number }> = [];
  // Snowflakes (soft round radial sprites) & bouncing 3D Hailstones
  private snowPoints: THREE.Points;
  private snowGeo: THREE.BufferGeometry;
  private snowMat: THREE.PointsMaterial;
  private snowSpriteTex: THREE.CanvasTexture;
  private snowFlakes: Array<{ x: number; y: number; z: number; speed: number; phase: number }> = [];
  private hailInst: THREE.InstancedMesh;
  private hailGeo: THREE.BufferGeometry;
  private hailMat: THREE.MeshStandardMaterial;
  private hailStones: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; bounce: number }> = [];
  private hailDummy = new THREE.Object3D();
  private animTime = 0;
  private resizeObserver: ResizeObserver | null = null;
  private clayMat: THREE.MeshStandardMaterial;
  private penPaperMat: THREE.MeshStandardMaterial;
  private blueprintMat: THREE.MeshStandardMaterial;
  private toonGradientMap: THREE.DataTexture;
  private paintedMatCache = new Map<THREE.Material, THREE.Material>();
  private watercolorMatCache = new Map<THREE.Material, THREE.Material>();
  private snowOrigColors = new Map<THREE.MeshStandardMaterial, THREE.Color>();
  private lastSnowActive = false;
  private sectionPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
  private lastSectionActive = false;
  private sectionGuideGroup: THREE.Group;
  private sectionGuideMat: THREE.MeshBasicMaterial;
  private sectionGuideEdgeMat: THREE.LineBasicMaterial;
  private sectionDatumMat: THREE.LineBasicMaterial;
  private sectionDatumLine: THREE.Line;
  private sectionGuideGeos: THREE.BufferGeometry[] = [];
  private sunPathRig: SunPathRig | null = null;
  private airflowRig: AirflowRig | null = null;
  private subsurfaceRig: SubsurfaceRig | null = null;
  private dimensionRig: DimensionRig | null = null;
  private moveHighlightRing: THREE.Mesh;
  private moveRingGeo: THREE.RingGeometry;
  private moveRingMat: THREE.MeshBasicMaterial;
  private lastAppliedSeasonTint: SunSeason | null = null;
  private measureGroup: THREE.Group;
  private measurePointA: THREE.Vector3 | null = null;
  private measurePointB: THREE.Vector3 | null = null;
  private measureGeos: THREE.BufferGeometry[] = [];
  private measureMats: THREE.Material[] = [];
  private lastReportedAzimuth = -999;
  private lastSunTickEmit = 0;

  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private palette: MaterialPalette | null = null;
  private house: BuiltLiwanHouse | null = null;
  private currentConfig: LiwanConfig;
  private currentView: ViewState;
  private lang: Language = 'en';

  // Smoothly damped state
  private currentExploded = 0;
  private targetExploded = 0;
  private currentSunHour = 10.6;
  private targetSunHour = 10.6;
  private cameraTransitionActive = false;
  private lastFrameTime = performance.now();

  // Render-on-demand scheduler state
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private inRenderPass = false;
  private lastWidth = 0;
  private lastHeight = 0;
  private disposed = false;

  // Pointer, direct-manipulation 3D stretch & live object move drag state
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastHoverCheck = 0;
  private hoveredHandle: StretchHandleAxis | null = null;
  private activeDragAxis: StretchHandleAxis | null = null;
  private dragStartWorld = new THREE.Vector3();
  private dragStartConfig: LiwanConfig | null = null;
  private pendingDragPatch: Partial<LiwanConfig> | null = null;
  private lastDragEmit = 0;
  private dragMovableId: string | null = null;
  private dragMovableObj: THREE.Object3D | null = null;
  private dragMovableStartPos = new THREE.Vector3();

  private onSelectPart: (partId: ArchitecturalPartId | null) => void;
  private onStretchChange: (
    patch: Partial<LiwanConfig>,
    feedback: ActiveStretchFeedback | null,
  ) => void;
  private onContextLost?: () => void;
  private onAzimuthChange?: (deg: number) => void;
  private onSunHourTick?: (hour: number) => void;
  private onMeasureChange?: (readout: MeasurementReadout | null) => void;
  private onHoverHandle?: (axis: StretchHandleAxis | null) => void;

  constructor(
    container: HTMLElement,
    initialConfig: LiwanConfig,
    initialView: ViewState,
    onSelectPart: (partId: ArchitecturalPartId | null) => void,
    onStretchChange: (
      patch: Partial<LiwanConfig>,
      feedback: ActiveStretchFeedback | null,
    ) => void,
    onContextLost?: () => void,
    onAzimuthChange?: (deg: number) => void,
    onSunHourTick?: (hour: number) => void,
    onMeasureChange?: (readout: MeasurementReadout | null) => void,
    initialLang: Language = 'en',
    onHoverHandle?: (axis: StretchHandleAxis | null) => void,
  ) {
    this.container = container;
    this.currentConfig = initialConfig;
    this.currentView = initialView;
    this.lang = initialLang;
    this.targetExploded = initialView.exploded;
    this.currentExploded = initialView.exploded;
    this.targetSunHour = initialView.sunHour;
    this.currentSunHour = initialView.sunHour;
    this.onSelectPart = onSelectPart;
    this.onStretchChange = onStretchChange;
    this.onContextLost = onContextLost;
    this.onAzimuthChange = onAzimuthChange;
    this.onSunHourTick = onSunHourTick;
    this.onMeasureChange = onMeasureChange;
    this.onHoverHandle = onHoverHandle;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.lastWidth = w;
    this.lastHeight = h;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcde3f5);
    this.fog = new THREE.FogExp2(0xd8e8f2, 0.0052);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    // Balanced IBL intensity keeps glass & brass lively without washing out stone shadow depth
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    // Procedural Mediterranean Sky Dome (centered on camera every frame so it NEVER clips at any zoom!)
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x246bb3) },
        uMidColor: { value: new THREE.Color(0x63a6de) },
        uHorizonColor: { value: new THREE.Color(0xdeecf6) },
        uBottomColor: { value: new THREE.Color(0x8e936f) },
        uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.5).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1cc) },
        uSunStrength: { value: 1.0 },
      },
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 24), this.skyMaterial);
    this.skyDome.renderOrder = -100;
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    const aspect = w / Math.max(h, 1);
    this.perspCamera = new THREE.PerspectiveCamera(40, aspect, 0.5, 650);
    this.perspCamera.position.set(18.5, 11.8, 21.5);
    this.orthoCamera = new THREE.OrthographicCamera(
      -this.orthoHalfH * aspect,
      this.orthoHalfH * aspect,
      this.orthoHalfH,
      -this.orthoHalfH,
      -450,
      650,
    );
    this.orthoCamera.position.copy(this.perspCamera.position);
    this.camera =
      initialView.projection === 'orthographic' ? this.orthoCamera : this.perspCamera;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 135;
    this.controls.maxPolarAngle =
      initialView.showFoundations ||
      initialView.sectionPlaneAxis !== 'off' ||
      initialView.cutaway === 'section-z'
        ? Math.PI * 0.65
        : Math.PI * 0.485;
    this.controls.target.set(0, 3.6, 0.4);
    this.controls.enabled = !initialView.lockCamera;
    this.controls.update();

    // Sunlit Mediterranean Architectural Lighting Rig (warm key + azure sky fill + terracotta bounce)
    this.sunLight = new THREE.DirectionalLight(0xfff0d0, 2.55);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 85;
    this.sunLight.shadow.camera.left = -26;
    this.sunLight.shadow.camera.right = 26;
    this.sunLight.shadow.camera.top = 26;
    this.sunLight.shadow.camera.bottom = -26;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.032;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.HemisphereLight(0x7cb9ee, 0x8d724e, 0.68);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xaad1f4, 0.38);
    this.rimLight.position.set(-20, 13, -22);
    this.scene.add(this.rimLight);

    this.interiorLight = new THREE.PointLight(0xffb154, 0.5, 22, 1.5);
    this.interiorLight.position.set(0, 4.2, 0.4);
    this.scene.add(this.interiorLight);

    // Procedural 3D Mediterranean Cloud Deck (visible in partly-cloudy, overcast & rainy weather)
    this.cloudGroup = new THREE.Group();
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.9,
      fog: false,
    });
    const puffGeo = new THREE.SphereGeometry(3.2, 14, 10);
    this.cloudGeos.push(puffGeo);
    const cloudDefs: Array<[number, number, number, number]> = [
      [-34, 29, -32, 1.3],
      [-6, 33, -40, 1.5],
      [26, 30, -28, 1.25],
      [42, 27, 8, 1.15],
      [-40, 28, 14, 1.2],
      [4, 34, 32, 1.35],
      [-22, 31, 36, 1.1],
      [24, 32, -52, 1.45],
    ];
    for (const [cx, cy, cz, sc] of cloudDefs) {
      const cluster = new THREE.Group();
      cluster.position.set(cx, cy, cz);
      for (const [ox, oy, oz, r] of [
        [0, 0, 0, 1.15],
        [-3.2, -0.35, 0.8, 0.88],
        [3.4, -0.25, -0.6, 0.92],
        [0.6, 0.85, -1.2, 0.78],
        [-1.4, -0.45, -1.8, 0.8],
      ]) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMat);
        puff.position.set(ox * sc, oy * sc, oz * sc);
        puff.scale.set(r * sc * 1.35, r * sc * 0.52, r * sc * 1.05);
        cluster.add(puff);
      }
      this.cloudGroup.add(cluster);
    }
    this.scene.add(this.cloudGroup);

    // 3D Winter Rain Streaks (LineSegments — zero texture overhead, smooth on GPU & software GL)
    const dropCount = 460;
    const rainPositions = new Float32Array(dropCount * 6);
    for (let i = 0; i < dropCount; i++) {
      const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 56;
      const ry = Math.abs((Math.sin(i * 78.233) * 29431.12) % 1) * 28;
      const rz = ((Math.cos(i * 39.425) * 19283.71) % 1) * 56;
      const speed = 22 + (i % 7) * 2.2;
      this.rainDrops.push({ x: rx, y: ry, z: rz, speed });
      const idx = i * 6;
      rainPositions[idx] = rx;
      rainPositions[idx + 1] = ry;
      rainPositions[idx + 2] = rz;
      rainPositions[idx + 3] = rx - 0.16;
      rainPositions[idx + 4] = ry - 1.15;
      rainPositions[idx + 5] = rz + 0.08;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcfe0ee,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // 3D Swirling Soft Snowflakes (procedural circular radial gradient sprite)
    const sfCanvas = document.createElement('canvas');
    sfCanvas.width = 64;
    sfCanvas.height = 64;
    const sfCtx = sfCanvas.getContext('2d')!;
    const sfGrad = sfCtx.createRadialGradient(32, 32, 3, 32, 32, 30);
    sfGrad.addColorStop(0, 'rgba(255,255,255,1)');
    sfGrad.addColorStop(0.55, 'rgba(240,248,255,0.85)');
    sfGrad.addColorStop(1, 'rgba(255,255,255,0)');
    sfCtx.fillStyle = sfGrad;
    sfCtx.fillRect(0, 0, 64, 64);
    this.snowSpriteTex = new THREE.CanvasTexture(sfCanvas);
    this.snowSpriteTex.colorSpace = THREE.SRGBColorSpace;

    const snowCount = 560;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      const sx = ((Math.sin(i * 19.13) * 43758.54) % 1) * 58;
      const sy = Math.abs((Math.sin(i * 91.7) * 19384.2) % 1) * 28;
      const sz = ((Math.cos(i * 47.2) * 28471.6) % 1) * 58;
      this.snowFlakes.push({ x: sx, y: sy, z: sz, speed: 2.2 + (i % 6) * 0.42, phase: i * 0.7 });
      snowPositions[i * 3] = sx;
      snowPositions[i * 3 + 1] = sy;
      snowPositions[i * 3 + 2] = sz;
    }
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    this.snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: this.snowSpriteTex,
      size: 0.42,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);

    // 3D Fast-Falling & Bouncing Hailstones (InstancedMesh)
    const hailCount = 320;
    this.hailGeo = new THREE.IcosahedronGeometry(0.09, 0);
    this.hailMat = new THREE.MeshStandardMaterial({
      color: 0xeef6ff,
      roughness: 0.18,
      metalness: 0.08,
    });
    this.hailInst = new THREE.InstancedMesh(this.hailGeo, this.hailMat, hailCount);
    this.hailInst.frustumCulled = false;
    for (let i = 0; i < hailCount; i++) {
      const hx = ((Math.sin(i * 23.4) * 31928.5) % 1) * 52;
      const hy = Math.abs((Math.sin(i * 63.8) * 14928.1) % 1) * 28;
      const hz = ((Math.cos(i * 31.7) * 22819.3) % 1) * 52;
      this.hailStones.push({
        x: hx,
        y: hy,
        z: hz,
        vx: -4.2 - (i % 4) * 0.6,
        vy: -26 - (i % 6) * 2.5,
        vz: 1.4,
        bounce: 0,
      });
      this.hailDummy.position.set(hx, hy, hz);
      this.hailDummy.updateMatrix();
      this.hailInst.setMatrixAt(i, this.hailDummy.matrix);
    }
    this.hailInst.instanceMatrix.needsUpdate = true;
    this.hailInst.visible = false;
    this.scene.add(this.hailInst);

    // Soft 4-tone gradient map for Painterly Gouache / Storybook cel-shading
    const toonSteps = new Uint8Array([92, 152, 210, 255]);
    this.toonGradientMap = new THREE.DataTexture(toonSteps, 4, 1, THREE.RedFormat);
    this.toonGradientMap.minFilter = THREE.NearestFilter;
    this.toonGradientMap.magFilter = THREE.NearestFilter;
    this.toonGradientMap.needsUpdate = true;

    // Curated studio materials for architectural render style switching
    this.clayMat = new THREE.MeshStandardMaterial({
      color: 0xefe9de,
      roughness: 0.92,
      metalness: 0.0,
    });
    this.penPaperMat = new THREE.MeshStandardMaterial({
      color: 0xf8f5ee,
      roughness: 0.96,
      metalness: 0.0,
    });
    this.blueprintMat = new THREE.MeshStandardMaterial({
      color: 0x1b4578,
      roughness: 0.52,
      metalness: 0.06,
      transparent: true,
      opacity: 0.84,
    });

    // Architectural live section plane visual drafting frame + ground-level (±0.00m) datum line
    this.sectionGuideGroup = new THREE.Group();
    this.sectionGuideMat = new THREE.MeshBasicMaterial({
      color: 0xb85d38,
      transparent: true,
      opacity: 0.055,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.sectionGuideEdgeMat = new THREE.LineBasicMaterial({
      color: 0xb85d38,
      transparent: true,
      opacity: 0.78,
    });
    this.sectionDatumMat = new THREE.LineBasicMaterial({
      color: 0x1d6a7a,
      transparent: true,
      opacity: 0.88,
    });
    const planeGeo = new THREE.PlaneGeometry(1, 1);
    const edgeGeo = new THREE.EdgesGeometry(planeGeo);
    const datumGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.5, 0, 0.002),
      new THREE.Vector3(0.5, 0, 0.002),
    ]);
    this.sectionGuideGeos.push(planeGeo, edgeGeo, datumGeo);
    const guideQuad = new THREE.Mesh(planeGeo, this.sectionGuideMat);
    const guideBorder = new THREE.LineSegments(edgeGeo, this.sectionGuideEdgeMat);
    this.sectionDatumLine = new THREE.Line(datumGeo, this.sectionDatumMat);
    this.sectionDatumLine.name = '__section_datum__';
    this.sectionDatumLine.visible = false;
    this.sectionGuideGroup.add(guideQuad, guideBorder, this.sectionDatumLine);
    this.sectionGuideGroup.visible = false;
    this.scene.add(this.sectionGuideGroup);

    // 3D Tape Measure overlay group
    this.measureGroup = new THREE.Group();
    this.measureGroup.name = '__measure_overlay__';
    this.scene.add(this.measureGroup);

    // Subtle terracotta ground ring for hovering/dragging live movable objects
    this.moveRingGeo = new THREE.RingGeometry(1.18, 1.52, 28);
    this.moveRingGeo.rotateX(-Math.PI / 2);
    this.moveRingMat = new THREE.MeshBasicMaterial({
      color: 0xc85a32,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.moveHighlightRing = new THREE.Mesh(this.moveRingGeo, this.moveRingMat);
    this.moveHighlightRing.visible = false;
    this.moveHighlightRing.renderOrder = 20;
    this.scene.add(this.moveHighlightRing);

    this.rebuildHouse(initialConfig);
    this.applyGraphicsQuality(initialView.graphicsQuality);
    this.applySunAndWeather(this.currentSunHour, initialView.sunSeason, initialView.weather);
    this.applyRenderStyle(initialView.renderStyle);
    this.applySectionPlane(
      initialView.sectionPlaneAxis,
      initialView.sectionPlanePos,
      initialView.sectionPlaneFlipped,
      true,
    );
    this.emitAzimuthIfChanged();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.controls.addEventListener('change', this.handleControlsChange);
    this.controls.addEventListener('start', this.handleControlsStart);
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.requestRender();
  }

  private handleControlsChange = () => {
    this.emitAzimuthIfChanged();
    if (!this.inRenderPass) {
      this.requestRender();
    }
  };

  private emitAzimuthIfChanged() {
    if (!this.onAzimuthChange) return;
    const dx = this.camera.position.x - this.controls.target.x;
    const dz = this.camera.position.z - this.controls.target.z;
    // South (+Z) is 0 deg (camera facing North), West (-X) is 90 deg, North (-Z) is 180 deg
    const deg = ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;
    if (Math.abs(deg - this.lastReportedAzimuth) >= 0.8) {
      this.lastReportedAzimuth = deg;
      this.onAzimuthChange(deg);
    }
  }

  private handleControlsStart = () => {
    this.cameraTransitionActive = false;
  };

  private handleWheel = () => {
    this.cameraTransitionActive = false;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0 || (w === this.lastWidth && h === this.lastHeight)) return;
    this.lastWidth = w;
    this.lastHeight = h;
    const aspect = w / Math.max(h, 1);
    this.perspCamera.aspect = aspect;
    this.perspCamera.updateProjectionMatrix();
    this.orthoCamera.left = -this.orthoHalfH * aspect;
    this.orthoCamera.right = this.orthoHalfH * aspect;
    this.orthoCamera.top = this.orthoHalfH;
    this.orthoCamera.bottom = -this.orthoHalfH;
    this.orthoCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    // Synchronous paint eliminates blank-frame flash when ResizeObserver fires during layout changes
    this.skyDome.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  };

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    this.onContextLost?.();
  };

  private handleContextRestored = () => {
    this.requestRender();
  };

  private updateNormalizedMouse(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickStretchHandle(clientX: number, clientY: number): {
    axis: StretchHandleAxis;
    point: THREE.Vector3;
  } | null {
    if (!this.house || !this.house.stretchHandles.visible) return null;
    this.updateNormalizedMouse(clientX, clientY);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.house.stretchHandles.children, true);
    for (const hit of hits) {
      const axis = hit.object.userData?.stretchHandle as StretchHandleAxis | undefined;
      if (axis) {
        return { axis, point: hit.point.clone() };
      }
    }
    return null;
  }

  private pickPartAt(clientX: number, clientY: number): ArchitecturalPartId | null {
    if (!this.house) return null;
    this.updateNormalizedMouse(clientX, clientY);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.house.root.children, true);

    for (const hit of hits) {
      if (!hit.object.visible) continue;
      if (
        hit.object.name === '__wireframe__' ||
        hit.object instanceof THREE.LineSegments ||
        hit.object instanceof THREE.Line ||
        hit.object.userData?.stretchHandle
      ) {
        continue;
      }
      const pid = hit.object.userData?.partId as ArchitecturalPartId | undefined;
      if (pid) return pid;
    }
    return null;
  }

  private pickMovableAt(clientX: number, clientY: number): {
    id: string;
    rootObj: THREE.Object3D;
    point: THREE.Vector3;
  } | null {
    if (!this.house) return null;
    this.updateNormalizedMouse(clientX, clientY);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.house.root.children, true);
    for (const hit of hits) {
      if (!hit.object.visible) continue;
      if (
        hit.object.name === '__wireframe__' ||
        hit.object.name === '__outer_terrain__' ||
        hit.object.name === '__courtyard_skirt__' ||
        hit.object instanceof THREE.LineSegments ||
        hit.object instanceof THREE.Line ||
        hit.object.userData?.stretchHandle
      ) {
        continue;
      }
      const id = hit.object.userData?.movableId as string | undefined;
      if (id) {
        const rootObj = (hit.object.userData?.movableRoot as THREE.Object3D | undefined) ?? hit.object;
        return { id, rootObj, point: hit.point.clone() };
      }
    }
    return null;
  }

  private getStretchCursor(axis: StretchHandleAxis): string {
    if (axis === 'height') return 'ns-resize';
    if (axis === 'diagonal-fr' || axis === 'diagonal-bl') return 'nwse-resize';
    if (axis === 'diagonal-fl' || axis === 'diagonal-br') return 'nesw-resize';
    return 'ew-resize';
  }

  private highlightHandle(axis: StretchHandleAxis | null) {
    if (!this.house) return;
    this.house.handleMaterials.forEach((mat, key) => {
      const active = key === axis;
      mat.emissiveIntensity = active ? 0.85 : 0.18;
    });
    this.requestRender();
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.cameraTransitionActive = false;
    if (e.button !== 0) return;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;

    // 1. Live 3D Object Move Mode intercepts movable site objects first
    if (this.currentView.moveObjectsMode) {
      const pickedMovable = this.pickMovableAt(e.clientX, e.clientY);
      if (pickedMovable) {
        e.stopPropagation();
        this.dragMovableId = pickedMovable.id;
        this.dragMovableObj = pickedMovable.rootObj;
        this.dragMovableStartPos.copy(pickedMovable.rootObj.position);
        this.controls.enabled = false;
        _dragPlane.setFromNormalAndCoplanarPoint(_upAxis, pickedMovable.point);
        this.raycaster.ray.intersectPlane(_dragPlane, this.dragStartWorld);
        this.moveHighlightRing.position.set(
          pickedMovable.rootObj.position.x,
          pickedMovable.rootObj.position.y + 0.08,
          pickedMovable.rootObj.position.z,
        );
        this.moveHighlightRing.visible = true;
        this.renderer.domElement.style.cursor = 'grabbing';
        this.requestRender();
        return;
      }
    }

    // 2. Direct 3D Parametric Stretch Handles (Edge, Height, Liwan & Diagonal Corners)
    const pickedHandle = this.pickStretchHandle(e.clientX, e.clientY);
    if (pickedHandle) {
      e.stopPropagation();
      this.activeDragAxis = pickedHandle.axis;
      this.dragStartConfig = { ...this.currentConfig };
      if (this.hoveredHandle) {
        this.hoveredHandle = null;
        this.onHoverHandle?.(null);
      }
      this.controls.enabled = false;
      this.highlightHandle(pickedHandle.axis);

      // Build geometric drag plane
      if (pickedHandle.axis === 'height') {
        this.camera.getWorldDirection(_camDir);
        _dragNormal.set(_camDir.x, 0, _camDir.z).normalize();
        if (_dragNormal.lengthSq() < 0.01) _dragNormal.set(0, 0, 1);
        _dragPlane.setFromNormalAndCoplanarPoint(_dragNormal, pickedHandle.point);
      } else {
        _dragPlane.setFromNormalAndCoplanarPoint(_upAxis, pickedHandle.point);
      }

      this.raycaster.ray.intersectPlane(_dragPlane, this.dragStartWorld);
      this.renderer.domElement.style.cursor = this.getStretchCursor(pickedHandle.axis);
    }
  };

  private applyDragScalePreview(sx: number, sy: number, sz: number) {
    if (!this.house) return;
    const liftStep = 3.2 * this.currentExploded;
    this.house.layers.floors.forEach((fl, idx) => {
      fl.scale.set(sx, sy, sz);
      fl.position.y = this.house!.baseY.floors[idx] * sy + idx * liftStep;
    });
    this.house.layers.roof.scale.set(sx, sy, sz);
    this.house.layers.roof.position.y =
      this.house.baseY.roof * sy + this.house.layers.floors.length * liftStep;
    this.house.stretchHandles.scale.set(sx, sy, sz);
  }

  private resetDragScalePreview() {
    this.applyDragScalePreview(1, 1, 1);
  }

  /**
   * Cancels any in-progress 3D stretch rail drag or live object move (triggered by Esc),
   * immediately restoring the pre-drag geometry or site object position.
   */
  public cancelActiveDrag(): boolean {
    if (this.activeDragAxis && this.dragStartConfig) {
      const restore = this.dragStartConfig;
      this.activeDragAxis = null;
      this.dragStartConfig = null;
      this.pendingDragPatch = null;
      this.hoveredHandle = null;
      this.onHoverHandle?.(null);
      this.controls.enabled = !this.currentView.lockCamera;
      this.resetDragScalePreview();
      if (this.currentConfig !== restore) {
        this.rebuildHouse(restore);
      }
      this.highlightHandle(null);
      this.renderer.domElement.style.cursor = this.currentView.lockCamera ? 'default' : 'grab';
      this.onStretchChange({}, null);
      this.requestRender();
      return true;
    }

    if (this.dragMovableObj && this.dragMovableId) {
      this.dragMovableObj.position.copy(this.dragMovableStartPos);
      this.moveHighlightRing.visible = false;
      this.dragMovableId = null;
      this.dragMovableObj = null;
      this.controls.enabled = !this.currentView.lockCamera;
      this.renderer.domElement.style.cursor = this.currentView.moveObjectsMode ? 'move' : 'grab';
      this.requestRender();
      return true;
    }

    return false;
  }

  private handlePointerMove = (e: PointerEvent) => {
    // Active Live 3D Object Drag across terrain (with automatic ground Y snap & house avoidance!)
    if (this.dragMovableObj && this.dragMovableId) {
      this.updateNormalizedMouse(e.clientX, e.clientY);
      this.raycaster.setFromCamera(_mouse, this.camera);
      if (!this.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) return;

      const rawX = THREE.MathUtils.clamp(
        this.dragMovableStartPos.x + (_dragHit.x - this.dragStartWorld.x),
        -34,
        34,
      );
      const rawZ = THREE.MathUtils.clamp(
        this.dragMovableStartPos.z + (_dragHit.z - this.dragStartWorld.z),
        -34,
        34,
      );
      const safePos = resolveSitePos(
        '__live_drag__',
        rawX,
        rawZ,
        { ...this.currentConfig, objectOffsets: {} },
        1.65,
      );
      const snappedY = getTerrainHeight(safePos.x, safePos.z, this.currentConfig);
      this.dragMovableObj.position.set(safePos.x, snappedY, safePos.z);
      this.moveHighlightRing.position.set(safePos.x, snappedY + 0.08, safePos.z);
      this.moveHighlightRing.visible = true;
      this.requestRender();
      return;
    }

    // Active 3D Parametric Stretch Drag — 60fps GPU-instant scale preview with single parametric commit on release!
    if (this.activeDragAxis && this.dragStartConfig) {
      this.updateNormalizedMouse(e.clientX, e.clientY);
      this.raycaster.setFromCamera(_mouse, this.camera);
      if (!this.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) return;

      const deltaX = _dragHit.x - this.dragStartWorld.x;
      const deltaY = _dragHit.y - this.dragStartWorld.y;
      const deltaZ = _dragHit.z - this.dragStartWorld.z;

      const patch: Partial<LiwanConfig> = {};
      const start = this.dragStartConfig;
      // Holding Shift temporarily inverts lockProportions, just like Rhino / SketchUp / Figma
      const keepProp = e.shiftKey ? !start.lockProportions : start.lockProportions;

      let previewSx = 1;
      let previewSy = 1;
      let previewSz = 1;

      if (
        this.activeDragAxis === 'diagonal-fr' ||
        this.activeDragAxis === 'diagonal-fl' ||
        this.activeDragAxis === 'diagonal-br' ||
        this.activeDragAxis === 'diagonal-bl'
      ) {
        const sxSign = this.activeDragAxis.endsWith('r') ? 1 : -1;
        const szSign = this.activeDragAxis.includes('-f') ? 1 : -1;
        const signedW = deltaX * sxSign;
        const signedD = deltaZ * szSign;
        if (keepProp) {
          // Exact diagonal projection along corner vector for silky, intuitive proportional scaling
          const halfDiag = Math.hypot(start.width * 0.5, start.depth * 0.5);
          const ux = (start.width * 0.5) / halfDiag;
          const uz = (start.depth * 0.5) / halfDiag;
          const proj = signedW * ux + signedD * uz;
          const minRatio = Math.max(9.6 / start.width, 8.6 / start.depth);
          const maxRatio = Math.min(22.0 / start.width, 19.0 / start.depth);
          const rawRatio = THREE.MathUtils.clamp((halfDiag + proj) / halfDiag, minRatio, maxRatio);

          patch.width = Math.round(THREE.MathUtils.clamp(start.width * rawRatio, 9.6, 22.0) * 10) / 10;
          patch.depth = Math.round(THREE.MathUtils.clamp(start.depth * rawRatio, 8.6, 19.0) * 10) / 10;
          patch.floorHeight =
            Math.round(
              THREE.MathUtils.clamp(start.floorHeight * (1 + (rawRatio - 1) * 0.45), 3.2, 4.6) * 10,
            ) / 10;

          previewSx = rawRatio;
          previewSz = rawRatio;
          previewSy = THREE.MathUtils.clamp(1 + (rawRatio - 1) * 0.45, 3.2 / start.floorHeight, 4.6 / start.floorHeight);
        } else {
          const nextW = THREE.MathUtils.clamp(start.width + signedW * 2, 9.6, 22.0);
          const nextD = THREE.MathUtils.clamp(start.depth + signedD * 2, 8.6, 19.0);
          patch.width = Math.round(nextW * 10) / 10;
          patch.depth = Math.round(nextD * 10) / 10;
          previewSx = nextW / start.width;
          previewSz = nextD / start.depth;
        }
      } else if (this.activeDragAxis === 'width-pos' || this.activeDragAxis === 'width-neg') {
        const signed = this.activeDragAxis === 'width-pos' ? deltaX : -deltaX;
        const nextW = THREE.MathUtils.clamp(start.width + signed * 2, 9.6, 22.0);
        patch.width = Math.round(nextW * 10) / 10;
        previewSx = nextW / start.width;
        if (keepProp) {
          const ratio = nextW / start.width;
          const nextD = THREE.MathUtils.clamp(start.depth * ratio, 8.6, 19.0);
          const nextFH = THREE.MathUtils.clamp(start.floorHeight * (1 + (ratio - 1) * 0.45), 3.2, 4.6);
          patch.depth = Math.round(nextD * 10) / 10;
          patch.floorHeight = Math.round(nextFH * 10) / 10;
          previewSz = nextD / start.depth;
          previewSy = nextFH / start.floorHeight;
        }
      } else if (this.activeDragAxis === 'depth-pos' || this.activeDragAxis === 'depth-neg') {
        const signed = this.activeDragAxis === 'depth-pos' ? deltaZ : -deltaZ;
        const nextD = THREE.MathUtils.clamp(start.depth + signed * 2, 8.6, 19.0);
        patch.depth = Math.round(nextD * 10) / 10;
        previewSz = nextD / start.depth;
        if (keepProp) {
          const ratio = nextD / start.depth;
          const nextW = THREE.MathUtils.clamp(start.width * ratio, 9.6, 22.0);
          const nextFH = THREE.MathUtils.clamp(start.floorHeight * (1 + (ratio - 1) * 0.45), 3.2, 4.6);
          patch.width = Math.round(nextW * 10) / 10;
          patch.floorHeight = Math.round(nextFH * 10) / 10;
          previewSx = nextW / start.width;
          previewSy = nextFH / start.floorHeight;
        }
      } else if (this.activeDragAxis === 'liwan') {
        const startLiwanW = start.width * start.liwanWidthRatio;
        const nextLiwanW = THREE.MathUtils.clamp(
          startLiwanW + deltaX * 2,
          start.width * 0.24,
          start.width * 0.48,
        );
        patch.liwanWidthRatio = Math.round((nextLiwanW / start.width) * 100) / 100;
      } else if (this.activeDragAxis === 'height') {
        const startTotalH = start.stories * start.floorHeight;
        const nextTotalH = THREE.MathUtils.clamp(startTotalH + deltaY, 3.2, 13.5);
        let nextStories: 1 | 2 | 3 = 1;
        if (nextTotalH >= 9.4) nextStories = 3;
        else if (nextTotalH >= 5.5) nextStories = 2;
        else nextStories = 1;
        const nextFloorH = THREE.MathUtils.clamp(nextTotalH / nextStories, 3.2, 4.6);
        patch.stories = nextStories;
        patch.floorHeight = Math.round(nextFloorH * 10) / 10;
        previewSy = nextTotalH / startTotalH;
        if (keepProp) {
          const hRatio = nextTotalH / startTotalH;
          const planRatio = 1 + (hRatio - 1) * 0.42;
          const nextW = THREE.MathUtils.clamp(start.width * planRatio, 9.6, 22.0);
          const nextD = THREE.MathUtils.clamp(start.depth * planRatio, 8.6, 19.0);
          patch.width = Math.round(nextW * 10) / 10;
          patch.depth = Math.round(nextD * 10) / 10;
          previewSx = nextW / start.width;
          previewSz = nextD / start.depth;
        }
      }

      this.pendingDragPatch = patch;

      // Apply zero-cost GPU preview scale every frame (0 geometry rebuilds -> silky 60fps!)
      this.applyDragScalePreview(previewSx, previewSy, previewSz);
      this.requestRender();

      // Throttle lightweight floating HUD readout callback (empty patch -> zero heavy React/SVG rebuilds during drag!)
      const now = performance.now();
      if (now - this.lastDragEmit >= 28) {
        this.lastDragEmit = now;
        const previewConfig: LiwanConfig = { ...start, ...patch };
        const derived = deriveParametricSpecs(previewConfig);
        this.onStretchChange({}, {
          axis: this.activeDragAxis,
          screenX: e.clientX,
          screenY: e.clientY,
          width: previewConfig.width,
          depth: previewConfig.depth,
          totalHeight: derived.totalHeight,
          stories: previewConfig.stories,
          liwanWidth: derived.liwanWidth,
          derived,
        });
      }
      return;
    }

    // Idle Hover feedback (throttled)
    const now = performance.now();
    if (now - this.lastHoverCheck < 65 || !this.house) return;
    this.lastHoverCheck = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      return;
    }

    if (this.currentView.moveObjectsMode) {
      const movable = this.pickMovableAt(e.clientX, e.clientY);
      if (movable) {
        this.moveHighlightRing.position.set(
          movable.rootObj.position.x,
          movable.rootObj.position.y + 0.08,
          movable.rootObj.position.z,
        );
        this.moveHighlightRing.visible = true;
        this.renderer.domElement.style.cursor = 'move';
        this.requestRender();
        return;
      }
      if (this.moveHighlightRing.visible) {
        this.moveHighlightRing.visible = false;
        this.requestRender();
      }
    } else if (this.moveHighlightRing.visible) {
      this.moveHighlightRing.visible = false;
      this.requestRender();
    }

    const handle = this.pickStretchHandle(e.clientX, e.clientY);
    if (handle) {
      if (this.hoveredHandle !== handle.axis) {
        this.hoveredHandle = handle.axis;
        this.highlightHandle(handle.axis);
        this.onHoverHandle?.(handle.axis);
      }
      this.renderer.domElement.style.cursor = this.getStretchCursor(handle.axis);
      return;
    }

    if (this.hoveredHandle) {
      this.hoveredHandle = null;
      this.highlightHandle(null);
      this.onHoverHandle?.(null);
    }

    if (this.currentView.measureMode) {
      this.renderer.domElement.style.cursor = 'crosshair';
      return;
    }

    const part = this.pickPartAt(e.clientX, e.clientY);
    this.renderer.domElement.style.cursor = part
      ? 'pointer'
      : this.currentView.lockCamera
        ? 'default'
        : 'grab';
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.dragMovableObj && this.dragMovableId) {
      const id = this.dragMovableId;
      const finalPos = this.dragMovableObj.position;
      const nextOffsets = {
        ...(this.currentConfig.objectOffsets ?? {}),
        [id]: { x: Number(finalPos.x.toFixed(2)), z: Number(finalPos.z.toFixed(2)) },
      };
      this.currentConfig = { ...this.currentConfig, objectOffsets: nextOffsets };
      this.dragMovableId = null;
      this.dragMovableObj = null;
      this.controls.enabled = !this.currentView.lockCamera;
      this.renderer.domElement.style.cursor = this.currentView.moveObjectsMode ? 'move' : 'grab';
      this.onStretchChange({ objectOffsets: nextOffsets }, null);
      this.requestRender();
      return;
    }

    if (this.activeDragAxis) {
      const startCfg = this.dragStartConfig;
      const finalPatch = this.pendingDragPatch;
      this.activeDragAxis = null;
      this.dragStartConfig = null;
      this.pendingDragPatch = null;
      this.controls.enabled = !this.currentView.lockCamera;
      this.resetDragScalePreview();

      if (startCfg && finalPatch && Object.keys(finalPatch).length > 0) {
        const finalConfig: LiwanConfig = { ...startCfg, ...finalPatch };
        this.rebuildHouse(finalConfig);
        this.highlightHandle(null);
        this.renderer.domElement.style.cursor = this.currentView.lockCamera ? 'default' : 'grab';
        this.onStretchChange(finalPatch, null);
      } else {
        this.highlightHandle(null);
        this.renderer.domElement.style.cursor = this.currentView.lockCamera ? 'default' : 'grab';
        this.onStretchChange({}, null);
      }
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      return;
    }

    const dist = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    if (dist > 6 || !this.house) return;

    if (this.currentView.measureMode) {
      const worldPoint = this.pickWorldPointAt(e.clientX, e.clientY);
      if (worldPoint) {
        this.recordMeasurePoint(worldPoint);
      }
      return;
    }

    if (this.currentView.moveObjectsMode) return;

    const part = this.pickPartAt(e.clientX, e.clientY);
    this.onSelectPart(part);
  };

  private pickWorldPointAt(clientX: number, clientY: number): THREE.Vector3 | null {
    if (!this.house) return null;
    this.updateNormalizedMouse(clientX, clientY);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.house.root.children, true);
    for (const hit of hits) {
      if (!hit.object.visible) continue;
      if (
        hit.object.name === '__wireframe__' ||
        hit.object instanceof THREE.LineSegments ||
        hit.object instanceof THREE.Line ||
        hit.object.userData?.stretchHandle
      ) {
        continue;
      }
      return hit.point.clone();
    }
    return null;
  }

  private recordMeasurePoint(pt: THREE.Vector3) {
    if (!this.measurePointA || this.measurePointB) {
      this.measurePointA = pt;
      this.measurePointB = null;
      this.rebuildMeasureVisuals();
      this.onMeasureChange?.({
        pointA: [pt.x, pt.y, pt.z],
        pointB: null,
        distance: null,
        horizontal: null,
        vertical: null,
      });
    } else {
      this.measurePointB = pt;
      this.rebuildMeasureVisuals();
      const dx = pt.x - this.measurePointA.x;
      const dy = pt.y - this.measurePointA.y;
      const dz = pt.z - this.measurePointA.z;
      const distance = Math.hypot(dx, dy, dz);
      const horizontal = Math.hypot(dx, dz);
      const vertical = Math.abs(dy);
      this.onMeasureChange?.({
        pointA: [this.measurePointA.x, this.measurePointA.y, this.measurePointA.z],
        pointB: [pt.x, pt.y, pt.z],
        distance,
        horizontal,
        vertical,
      });
    }
  }

  public clearMeasurement() {
    this.measurePointA = null;
    this.measurePointB = null;
    this.rebuildMeasureVisuals();
    this.onMeasureChange?.(null);
  }

  private rebuildMeasureVisuals() {
    while (this.measureGroup.children.length > 0) {
      this.measureGroup.remove(this.measureGroup.children[0]);
    }
    for (const g of this.measureGeos) g.dispose();
    for (const m of this.measureMats) m.dispose();
    this.measureGeos = [];
    this.measureMats = [];

    if (!this.measurePointA) {
      this.requestRender();
      return;
    }

    const pinGeo = new THREE.SphereGeometry(0.16, 12, 10);
    const pinMat = new THREE.MeshBasicMaterial({ color: 0xd94b2b, depthTest: false });
    const ringGeo = new THREE.RingGeometry(0.22, 0.29, 18);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    this.measureGeos.push(pinGeo, ringGeo);
    this.measureMats.push(pinMat, ringMat);

    const pinA = new THREE.Mesh(pinGeo, pinMat);
    pinA.position.copy(this.measurePointA);
    pinA.renderOrder = 999;
    this.measureGroup.add(pinA);

    if (this.measurePointB) {
      const pinB = new THREE.Mesh(pinGeo, pinMat);
      pinB.position.copy(this.measurePointB);
      pinB.renderOrder = 999;
      this.measureGroup.add(pinB);

      // Direct 3D laser dimension line A -> B
      const mainGeo = new THREE.BufferGeometry().setFromPoints([
        this.measurePointA,
        this.measurePointB,
      ]);
      const mainMat = new THREE.LineBasicMaterial({ color: 0xd94b2b, depthTest: false });
      this.measureGeos.push(mainGeo);
      this.measureMats.push(mainMat);
      const mainLine = new THREE.Line(mainGeo, mainMat);
      mainLine.renderOrder = 998;
      this.measureGroup.add(mainLine);

      // Orthogonal ΔH & ΔHoriz helper legs
      const corner = new THREE.Vector3(
        this.measurePointB.x,
        this.measurePointA.y,
        this.measurePointB.z,
      );
      const legGeo = new THREE.BufferGeometry().setFromPoints([
        this.measurePointA,
        corner,
        this.measurePointB,
      ]);
      const legMat = new THREE.LineBasicMaterial({
        color: 0x246b82,
        transparent: true,
        opacity: 0.72,
        depthTest: false,
      });
      this.measureGeos.push(legGeo);
      this.measureMats.push(legMat);
      const legLine = new THREE.Line(legGeo, legMat);
      legLine.renderOrder = 997;
      this.measureGroup.add(legLine);
    }

    this.requestRender();
  }

  public rebuildHouse(config: LiwanConfig) {
    const stoneChanged = !this.palette || this.currentConfig.stoneFinish !== config.stoneFinish;
    this.currentConfig = config;

    if (this.house) {
      this.scene.remove(this.house.root);
      this.house.dispose();
      this.house = null;
    }
    if (stoneChanged) {
      this.clearStyleMaterialCaches();
      this.snowOrigColors.clear();
      if (this.palette) {
        this.palette.dispose();
        this.palette = null;
      }
      this.palette = createMaterialPalette(
        config.stoneFinish,
        this.maxAnisotropy,
        this.isSoftwareGl,
      );
      this.snapshotSnowBaseColors();
    }

    this.house = buildLiwanHouse(config, this.palette!, this.currentView.sunSeason);
    this.scene.add(this.house.root);

    this.house.stretchHandles.visible = this.currentView.showStretchHandles;
    applyCutawayMode(this.house, this.currentView.cutaway);
    applyWireframeVisibility(this.house, this.currentView.showWireframe);
    this.applyExplodedPositions(this.currentExploded);
    this.applySunAndWeather(
      this.currentSunHour,
      this.currentView.sunSeason,
      this.currentView.weather,
    );
    this.applyRenderStyle(this.currentView.renderStyle);

    // Rebuild parametric 3D Sun-Path Dome, Airflow, Geological Foundations Cutaway & 3D Dimensions
    if (this.sunPathRig) {
      this.scene.remove(this.sunPathRig.group);
      this.sunPathRig.dispose();
    }
    const domeRadius = Math.max(config.width, config.depth) * 1.05 + 6.5;
    this.sunPathRig = buildSunPathRig(domeRadius);
    this.sunPathRig.group.visible = this.currentView.showSunPath;
    this.sunPathRig.updateSun(this.currentSunHour, this.currentView.sunSeason);
    this.scene.add(this.sunPathRig.group);

    if (this.airflowRig) {
      this.scene.remove(this.airflowRig.group);
      this.airflowRig.dispose();
    }
    this.airflowRig = buildAirflowRig(config);
    this.airflowRig.group.visible = this.currentView.showAirflow;
    this.scene.add(this.airflowRig.group);

    const derived = deriveParametricSpecs(config);
    if (this.subsurfaceRig) {
      this.scene.remove(this.subsurfaceRig.group);
      this.subsurfaceRig.dispose();
    }
    this.subsurfaceRig = buildSubsurfaceFoundations(config, derived, this.palette!, this.lang);
    this.scene.add(this.subsurfaceRig.group);

    // Sync subsurface exposure & apply ground-inclusive section plane AFTER subsurface rig is built
    this.syncSubsurfaceVisibility(this.currentView);
    this.applySectionPlane(
      this.currentView.sectionPlaneAxis,
      this.currentView.sectionPlanePos,
      this.currentView.sectionPlaneFlipped,
      true,
    );

    if (this.dimensionRig) {
      this.scene.remove(this.dimensionRig.group);
      this.dimensionRig.dispose();
    }
    this.dimensionRig = build3dDimensionRig(config, derived, this.lang);
    this.dimensionRig.dimsGroup.visible = this.currentView.show3dDimensions;
    this.dimensionRig.labelsGroup.visible = this.currentView.showRoomLabels;
    this.dimensionRig.group.visible =
      this.currentView.show3dDimensions || this.currentView.showRoomLabels;
    this.scene.add(this.dimensionRig.group);

    this.interiorLight.position.set(0, (config.stories - 0.35) * config.floorHeight, 0.5);

    this.requestRender();
  }

  public setLanguage(lang: Language) {
    if (this.lang === lang) return;
    this.lang = lang;
    const derived = deriveParametricSpecs(this.currentConfig);

    if (this.subsurfaceRig && this.palette) {
      this.scene.remove(this.subsurfaceRig.group);
      this.subsurfaceRig.dispose();
      this.subsurfaceRig = buildSubsurfaceFoundations(
        this.currentConfig,
        derived,
        this.palette,
        this.lang,
      );
      this.scene.add(this.subsurfaceRig.group);
      this.syncSubsurfaceVisibility(this.currentView);
      this.applySectionPlane(
        this.currentView.sectionPlaneAxis,
        this.currentView.sectionPlanePos,
        this.currentView.sectionPlaneFlipped,
        true,
      );
    }

    if (this.dimensionRig) {
      this.scene.remove(this.dimensionRig.group);
      this.dimensionRig.dispose();
      this.dimensionRig = build3dDimensionRig(this.currentConfig, derived, this.lang);
      this.dimensionRig.dimsGroup.visible = this.currentView.show3dDimensions;
      this.dimensionRig.labelsGroup.visible = this.currentView.showRoomLabels;
      this.dimensionRig.group.visible =
        this.currentView.show3dDimensions || this.currentView.showRoomLabels;
      this.scene.add(this.dimensionRig.group);
    }

    this.requestRender();
  }

  private syncSubsurfaceVisibility(view: ViewState) {
    const showSub =
      view.showFoundations ||
      view.sectionPlaneAxis !== 'off' ||
      view.cutaway === 'section-z';
    if (this.subsurfaceRig) this.subsurfaceRig.group.visible = showSub;
    if (this.house) {
      this.house.outerTerrainMesh.visible = !showSub;
      this.house.courtyardSkirt.visible = !showSub;
    }
    this.controls.maxPolarAngle = showSub ? Math.PI * 0.65 : Math.PI * 0.56;
  }

  public updateView(view: ViewState, triggerCamera: boolean) {
    const prevExploded = this.currentView.exploded;
    const prevSunHour = this.currentView.sunHour;
    const prevSunPlaying = this.currentView.sunPlaying;
    const prevPauseMotion = this.currentView.pauseMotion;
    const prevCutaway = this.currentView.cutaway;
    const prevWire = this.currentView.showWireframe;
    const prevHandles = this.currentView.showStretchHandles;
    const prevWeather = this.currentView.weather;
    const prevSeason = this.currentView.sunSeason;
    const prevStyle = this.currentView.renderStyle;
    const prevQuality = this.currentView.graphicsQuality;
    const prevProj = this.currentView.projection;
    const prevSecAxis = this.currentView.sectionPlaneAxis;
    const prevSecPos = this.currentView.sectionPlanePos;
    const prevSecFlipped = this.currentView.sectionPlaneFlipped;
    const prevSunPath = this.currentView.showSunPath;
    const prevAirflow = this.currentView.showAirflow;
    const prevMeasure = this.currentView.measureMode;
    const prevFoundations = this.currentView.showFoundations;
    const prevDims3d = this.currentView.show3dDimensions;
    const prevRoomLabels = this.currentView.showRoomLabels;
    const prevMoveMode = this.currentView.moveObjectsMode;
    const prevLockCam = this.currentView.lockCamera;
    this.currentView = view;

    let visualChanged =
      triggerCamera ||
      prevExploded !== view.exploded ||
      prevSunPlaying !== view.sunPlaying ||
      prevPauseMotion !== view.pauseMotion ||
      (!view.sunPlaying && Math.abs(prevSunHour - view.sunHour) > 0.001);

    this.targetExploded = view.exploded;
    if (!view.sunPlaying) {
      this.targetSunHour = view.sunHour;
    }

    if (prevProj !== view.projection) {
      this.applyCameraProjection(view.projection);
      visualChanged = true;
    }
    if (prevQuality !== view.graphicsQuality) {
      this.applyGraphicsQuality(view.graphicsQuality);
      visualChanged = true;
    }
    if (prevLockCam !== view.lockCamera) {
      this.controls.enabled = !view.lockCamera;
      if (view.lockCamera) {
        this.cameraTransitionActive = false;
      }
      this.renderer.domElement.style.cursor = view.moveObjectsMode
        ? 'move'
        : view.lockCamera
          ? 'default'
          : 'grab';
      visualChanged = true;
    }
    if (prevSeason !== view.sunSeason) {
      // Rebuild seasonal flora (spring blossoms/wildflowers, summer ripe fruit, autumn leaves, winter bare twigs)
      this.rebuildHouse(this.currentConfig);
      visualChanged = true;
    }
    if (this.house && prevCutaway !== view.cutaway) {
      applyCutawayMode(this.house, view.cutaway);
      this.syncSubsurfaceVisibility(view);
      if (view.cutaway === 'section-z' && !view.lockCamera && !triggerCamera) {
        this.setCameraPresetTarget('cutaway');
        this.cameraTransitionActive = true;
      }
      visualChanged = true;
    }
    if (this.house && prevWire !== view.showWireframe) {
      applyWireframeVisibility(this.house, view.showWireframe);
      visualChanged = true;
    }
    if (this.house && prevHandles !== view.showStretchHandles) {
      this.house.stretchHandles.visible = view.showStretchHandles;
      visualChanged = true;
    }
    if (prevFoundations !== view.showFoundations) {
      this.syncSubsurfaceVisibility(view);
      if (view.showFoundations && !view.lockCamera && !triggerCamera) {
        this.setCameraPresetTarget('cutaway');
        this.cameraTransitionActive = true;
      }
      visualChanged = true;
    }
    if (
      this.dimensionRig &&
      (prevDims3d !== view.show3dDimensions || prevRoomLabels !== view.showRoomLabels)
    ) {
      this.dimensionRig.dimsGroup.visible = view.show3dDimensions;
      this.dimensionRig.labelsGroup.visible = view.showRoomLabels;
      this.dimensionRig.group.visible = view.show3dDimensions || view.showRoomLabels;
      visualChanged = true;
    }
    if (prevMoveMode !== view.moveObjectsMode) {
      if (!view.moveObjectsMode) {
        this.moveHighlightRing.visible = false;
        this.dragMovableId = null;
        this.dragMovableObj = null;
        this.controls.enabled = !view.lockCamera;
      }
      this.renderer.domElement.style.cursor = view.moveObjectsMode
        ? 'move'
        : view.measureMode
          ? 'crosshair'
          : view.lockCamera
            ? 'default'
            : 'grab';
      visualChanged = true;
    }
    if (this.sunPathRig && prevSunPath !== view.showSunPath) {
      this.sunPathRig.group.visible = view.showSunPath;
      visualChanged = true;
    }
    if (this.airflowRig && prevAirflow !== view.showAirflow) {
      this.airflowRig.group.visible = view.showAirflow;
      visualChanged = true;
    }
    if (prevMeasure !== view.measureMode) {
      this.renderer.domElement.style.cursor = view.measureMode
        ? 'crosshair'
        : view.moveObjectsMode
          ? 'move'
          : view.lockCamera
            ? 'default'
            : 'grab';
      if (!view.measureMode) {
        this.clearMeasurement();
      }
      visualChanged = true;
    }

    let styleMaterialsChanged = prevStyle !== view.renderStyle;
    if (prevWeather !== view.weather || prevSeason !== view.sunSeason || prevStyle !== view.renderStyle) {
      const cachesCleared = this.applySunAndWeather(this.currentSunHour, view.sunSeason, view.weather);
      if (styleMaterialsChanged || cachesCleared) {
        this.applyRenderStyleMaterials(view.renderStyle);
        styleMaterialsChanged = true;
      }
      this.applyRenderStyleAtmosphere(view.renderStyle);
      visualChanged = true;
    }
    if (
      prevSecAxis !== view.sectionPlaneAxis ||
      prevSecPos !== view.sectionPlanePos ||
      prevSecFlipped !== view.sectionPlaneFlipped ||
      styleMaterialsChanged ||
      prevCutaway !== view.cutaway
    ) {
      this.syncSubsurfaceVisibility(view);
      this.applySectionPlane(
        view.sectionPlaneAxis,
        view.sectionPlanePos,
        view.sectionPlaneFlipped,
        styleMaterialsChanged,
      );
      if (
        prevSecAxis === 'off' &&
        view.sectionPlaneAxis !== 'off' &&
        !view.lockCamera &&
        !triggerCamera
      ) {
        this.setCameraPresetTarget('cutaway');
        this.cameraTransitionActive = true;
      }
      visualChanged = true;
    }

    if (triggerCamera && !view.lockCamera) {
      this.setCameraPresetTarget(view.cameraPreset);
      this.cameraTransitionActive = true;
      visualChanged = true;
    }

    if (visualChanged) {
      this.requestRender();
    }
  }

  private applyCameraProjection(projection: CameraProjection) {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(h, 1);

    if (projection === 'orthographic' && this.camera !== this.orthoCamera) {
      const dist = this.perspCamera.position.distanceTo(this.controls.target);
      this.orthoHalfH = Math.max(
        4,
        dist * Math.tan(THREE.MathUtils.degToRad(this.perspCamera.fov * 0.5)),
      );
      this.orthoCamera.left = -this.orthoHalfH * aspect;
      this.orthoCamera.right = this.orthoHalfH * aspect;
      this.orthoCamera.top = this.orthoHalfH;
      this.orthoCamera.bottom = -this.orthoHalfH;
      this.orthoCamera.zoom = 1;
      this.orthoCamera.position.copy(this.perspCamera.position);
      this.orthoCamera.quaternion.copy(this.perspCamera.quaternion);
      this.orthoCamera.updateProjectionMatrix();
      this.camera = this.orthoCamera;
      this.controls.object = this.orthoCamera;
      this.inRenderPass = true;
      this.controls.update();
      this.inRenderPass = false;
    } else if (projection === 'perspective' && this.camera !== this.perspCamera) {
      const offset = this.orthoCamera.position.clone().sub(this.controls.target);
      const effectiveHalfH = this.orthoHalfH / Math.max(this.orthoCamera.zoom, 0.25);
      const targetDist = THREE.MathUtils.clamp(
        effectiveHalfH / Math.tan(THREE.MathUtils.degToRad(this.perspCamera.fov * 0.5)),
        6,
        135,
      );
      if (offset.lengthSq() > 0.001) {
        offset.setLength(targetDist);
      }
      this.perspCamera.position.copy(this.controls.target).add(offset);
      this.perspCamera.quaternion.copy(this.orthoCamera.quaternion);
      this.perspCamera.aspect = aspect;
      this.perspCamera.updateProjectionMatrix();
      this.camera = this.perspCamera;
      this.controls.object = this.perspCamera;
      this.inRenderPass = true;
      this.controls.update();
      this.inRenderPass = false;
    }
  }

  private applySectionPlane(
    axis: SectionPlaneAxis,
    pos: number,
    flipped: boolean,
    forceRefresh = false,
  ) {
    const active = axis !== 'off';
    const derived = deriveParametricSpecs(this.currentConfig);
    const { width, depth } = this.currentConfig;
    const groundDepth = 5.05;
    const topY = derived.totalHeight + 2.6;
    const verticalSpan = topY + groundDepth;
    const verticalCenterY = (topY - groundDepth) * 0.5;
    const datumLocalY = (0 - verticalCenterY) / verticalSpan;
    // Subtle 14mm offset keeps the section drafting guide plane crisp & free of coplanar z-fighting
    const guideOffset = 0.014;

    if (axis === 'horizontal') {
      const cutY = THREE.MathUtils.lerp(-4.6, topY, pos);
      const ny = flipped ? 1 : -1;
      _secNorm.set(0, ny, 0);
      this.sectionPlane.set(_secNorm, flipped ? -cutY : cutY);
      this.sectionGuideGroup.visible = true;
      this.sectionGuideGroup.rotation.set(-Math.PI / 2, 0, 0);
      this.sectionGuideGroup.position.set(0, cutY + ny * guideOffset, 0);
      this.sectionGuideGroup.scale.set(width + 24, depth + 24, 1);
      this.sectionDatumLine.visible = false;
    } else if (axis === 'longitudinal') {
      const halfD = depth * 0.5 + 8.5;
      const cutZ = THREE.MathUtils.lerp(-halfD, halfD, pos);
      const nz = flipped ? 1 : -1;
      _secNorm.set(0, 0, nz);
      this.sectionPlane.set(_secNorm, flipped ? -cutZ : cutZ);
      this.sectionGuideGroup.visible = true;
      this.sectionGuideGroup.rotation.set(0, 0, 0);
      this.sectionGuideGroup.position.set(0, verticalCenterY, cutZ + nz * guideOffset);
      this.sectionGuideGroup.scale.set(width + 24, verticalSpan, 1);
      this.sectionDatumLine.position.y = datumLocalY;
      this.sectionDatumLine.visible = true;
    } else if (axis === 'transverse') {
      const halfW = width * 0.5 + 8.5;
      const cutX = THREE.MathUtils.lerp(-halfW, halfW, pos);
      const nx = flipped ? 1 : -1;
      _secNorm.set(nx, 0, 0);
      this.sectionPlane.set(_secNorm, flipped ? -cutX : cutX);
      this.sectionGuideGroup.visible = true;
      this.sectionGuideGroup.rotation.set(0, Math.PI / 2, 0);
      this.sectionGuideGroup.position.set(cutX + nx * guideOffset, verticalCenterY, 0);
      this.sectionGuideGroup.scale.set(depth + 24, verticalSpan, 1);
      this.sectionDatumLine.position.y = datumLocalY;
      this.sectionDatumLine.visible = true;
    } else {
      this.sectionGuideGroup.visible = false;
      this.sectionDatumLine.visible = false;
    }

    // Critical performance fix: ONLY rebind material clippingPlanes & trigger shader recompile
    // when active state toggles or geometry/materials were rebuilt — NEVER during slider drag!
    if (active === this.lastSectionActive && !forceRefresh) {
      return;
    }
    this.lastSectionActive = active;

    const planes = active ? [this.sectionPlane] : [];
    const seen = new Set<THREE.Material>();
    const applySingleMat = (m: THREE.Material, forceDoubleSide: boolean) => {
      if (seen.has(m)) return;
      seen.add(m);
      m.clippingPlanes = planes;
      m.clipShadows = active;
      if (forceDoubleSide) {
        if (active) {
          if (m.userData.__origSide === undefined) {
            m.userData.__origSide = m.side;
          }
          m.side = THREE.DoubleSide;
        } else if (m.userData.__origSide !== undefined) {
          m.side = m.userData.__origSide as THREE.Side;
        }
      }
      m.needsUpdate = true;
    };
    const applyToMat = (mat: THREE.Material | THREE.Material[], forceDoubleSide: boolean) => {
      if (Array.isArray(mat)) {
        for (const m of mat) applySingleMat(m, forceDoubleSide);
      } else {
        applySingleMat(mat, forceDoubleSide);
      }
    };

    applyToMat(this.clayMat, true);
    applyToMat(this.penPaperMat, true);
    applyToMat(this.blueprintMat, true);
    for (const m of this.paintedMatCache.values()) applyToMat(m, true);
    for (const m of this.watercolorMatCache.values()) applyToMat(m, true);

    const clipRoots: THREE.Object3D[] = [];
    if (this.house) {
      clipRoots.push(...this.house.layers.floors, this.house.layers.roof, this.house.layers.terrain);
    }
    if (this.subsurfaceRig) {
      clipRoots.push(this.subsurfaceRig.group);
    }

    for (const grp of clipRoots) {
      grp.traverse((obj) => {
        if (
          obj.name === '__stretch_handles__' ||
          obj.name === '__outer_terrain__' ||
          obj.name === '__courtyard_skirt__' ||
          obj.userData?.stretchHandle
        ) {
          return;
        }
        if (obj instanceof THREE.Mesh) {
          applyToMat(obj.material, true);
        } else if (obj instanceof THREE.LineSegments || obj instanceof THREE.Line) {
          applyToMat(obj.material, false);
        }
      });
    }
  }

  /**
   * Keyboard-accessible 3D camera orbit & zoom (Arrow / WASD / +/-).
   */
  public nudgeCamera(dAzimuth: number, dPolar: number, zoomScale = 1) {
    this.cameraTransitionActive = false;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta += dAzimuth;
    spherical.phi = THREE.MathUtils.clamp(
      spherical.phi + dPolar,
      0.14,
      this.controls.maxPolarAngle,
    );
    if (this.camera instanceof THREE.OrthographicCamera) {
      if (zoomScale !== 1) {
        this.camera.zoom = THREE.MathUtils.clamp(this.camera.zoom / zoomScale, 0.22, 4.5);
        this.camera.updateProjectionMatrix();
      }
    } else {
      spherical.radius = THREE.MathUtils.clamp(spherical.radius * zoomScale, 6, 135);
    }
    offset.setFromSpherical(spherical);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.emitAzimuthIfChanged();
    this.requestRender();
  }

  private applyGraphicsQuality(quality: GraphicsQuality) {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      return;
    }
    if (quality === 'eco') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (quality === 'standard') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
    }
  }

  private clearStyleMaterialCaches() {
    for (const m of this.paintedMatCache.values()) m.dispose();
    for (const m of this.watercolorMatCache.values()) m.dispose();
    this.paintedMatCache.clear();
    this.watercolorMatCache.clear();
  }

  private snapshotSnowBaseColors() {
    this.snowOrigColors.clear();
    if (!this.palette) return;
    const mats: THREE.MeshStandardMaterial[] = [
      this.palette.roofTile,
      this.palette.domePlaster,
      this.palette.terrainMeadow,
      this.palette.terrainOrchard,
      this.palette.terrainWheat,
      this.palette.terrainSand,
      this.palette.terrainCobble,
      this.palette.courtyardPaver,
      this.palette.gardenSoil,
      this.palette.oliveFoliage,
      this.palette.cypressFoliage,
      this.palette.herbGreen,
      this.palette.stonePrimary,
      this.palette.stoneAccent,
      this.palette.stoneDark,
    ];
    for (const m of mats) {
      this.snowOrigColors.set(m, m.color.clone());
    }
  }

  private getPaintedMaterial(orig: THREE.Material): THREE.Material {
    if (
      orig instanceof THREE.MeshBasicMaterial ||
      orig === this.palette?.lanternEmissive ||
      orig === this.palette?.glass ||
      orig === this.palette?.stainedGlass ||
      orig === this.palette?.fountainWater ||
      orig === this.palette?.seaWater ||
      orig === this.palette?.streamWater ||
      orig === this.palette?.contactShadow
    ) {
      return orig;
    }
    const cached = this.paintedMatCache.get(orig);
    if (cached) return cached;

    const src = orig as THREE.MeshStandardMaterial;
    const baseCol = src.color ? src.color.clone() : new THREE.Color(0xdcd3c4);
    const hsl = { h: 0, s: 0, l: 0 };
    baseCol.getHSL(hsl);
    // Storybook / gouache boost: richer pigment saturation & slightly warmer sunlit lightness
    baseCol.setHSL(hsl.h, Math.min(1, hsl.s * 1.28 + 0.04), THREE.MathUtils.clamp(hsl.l * 1.04, 0.14, 0.94));

    const toon = new THREE.MeshToonMaterial({
      color: baseCol,
      map: src.map ?? null,
      gradientMap: this.toonGradientMap,
      side: src.side ?? THREE.FrontSide,
      transparent: Boolean(src.transparent),
      opacity: src.opacity ?? 1,
    });
    this.paintedMatCache.set(orig, toon);
    return toon;
  }

  private getWatercolorMaterial(orig: THREE.Material): THREE.Material {
    if (
      orig instanceof THREE.MeshBasicMaterial ||
      orig === this.palette?.lanternEmissive ||
      orig === this.palette?.contactShadow
    ) {
      return orig;
    }
    const cached = this.watercolorMatCache.get(orig);
    if (cached) return cached;

    const src = orig as THREE.MeshStandardMaterial;
    const paperCream = new THREE.Color(0xf6f0e2);
    const baseCol = src.color ? src.color.clone() : new THREE.Color(0xd8cfc0);
    // Soft pastel pigment lift toward warm cotton watercolor paper
    baseCol.lerp(paperCream, 0.34);

    const wash = new THREE.MeshLambertMaterial({
      color: baseCol,
      map: src.map ?? null,
      side: src.side ?? THREE.FrontSide,
      transparent: Boolean(src.transparent),
      opacity: src.opacity ?? 1,
    });
    this.watercolorMatCache.set(orig, wash);
    return wash;
  }

  private applyRenderStyle(style: RenderStyle) {
    this.applyRenderStyleMaterials(style);
    this.applyRenderStyleAtmosphere(style);
  }

  private applyRenderStyleMaterials(style: RenderStyle) {
    if (!this.house) return;

    this.house.root.traverse((obj) => {
      // Skip CAD stretch rails & wireframe edges
      if (obj.name === '__stretch_handles__' || obj.userData?.stretchHandle) return;

      if (obj instanceof THREE.LineSegments && obj.parent?.name === '__wireframe__') {
        const mat = obj.material as THREE.LineBasicMaterial;
        if (style === 'blueprint-cad') {
          mat.color.setHex(0xa8e2ff);
          mat.opacity = 0.86;
        } else if (style === 'architectural-pen') {
          mat.color.setHex(0x181b20);
          mat.opacity = 0.78;
        } else if (style === 'watercolor-soft') {
          mat.color.setHex(0x52453a);
          mat.opacity = 0.44;
        } else if (style === 'storybook-painted') {
          mat.color.setHex(0x28211a);
          mat.opacity = 0.28;
        } else {
          mat.color.setHex(0x181b20);
          mat.opacity = 0.42;
        }
        return;
      }

      if (obj instanceof THREE.Mesh) {
        if (!obj.userData.__origMat) {
          obj.userData.__origMat = obj.material;
        }
        const orig = obj.userData.__origMat as THREE.Material | THREE.Material[];
        if (style === 'realistic' || style === 'cinematic-dusk') {
          obj.material = orig;
        } else if (style === 'storybook-painted') {
          obj.material = Array.isArray(orig)
            ? orig.map((m) => this.getPaintedMaterial(m))
            : this.getPaintedMaterial(orig);
        } else if (style === 'watercolor-soft') {
          obj.material = Array.isArray(orig)
            ? orig.map((m) => this.getWatercolorMaterial(m))
            : this.getWatercolorMaterial(orig);
        } else if (style === 'clay-maquette') {
          obj.material = this.clayMat;
        } else if (style === 'architectural-pen') {
          obj.material = this.penPaperMat;
        } else if (style === 'blueprint-cad') {
          obj.material = this.blueprintMat;
        }
      }
    });

    const forceEdges =
      style === 'architectural-pen' ||
      style === 'blueprint-cad' ||
      style === 'watercolor-soft' ||
      style === 'storybook-painted';
    applyWireframeVisibility(this.house, forceEdges || this.currentView.showWireframe);
  }

  private setSceneBgHex(hex: number) {
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(hex);
    } else {
      this.scene.background = new THREE.Color(hex);
    }
    this.fog.color.setHex(hex);
  }

  private applyRenderStyleAtmosphere(style: RenderStyle) {
    const isPaperOrCad =
      style === 'watercolor-soft' ||
      style === 'clay-maquette' ||
      style === 'architectural-pen' ||
      style === 'blueprint-cad';

    if (style === 'realistic') {
      this.skyDome.visible = true;
      this.renderer.toneMappingExposure = 1.06;
      return;
    }

    if (style === 'storybook-painted') {
      this.skyDome.visible = true;
      this.renderer.toneMappingExposure = 1.12;
      this.fillLight.intensity = Math.max(this.fillLight.intensity, 0.72);
      this.sunLight.intensity = Math.max(this.sunLight.intensity, 1.85);
      return;
    }

    if (style === 'cinematic-dusk') {
      this.skyDome.visible = true;
      this.renderer.toneMappingExposure = 1.02;
      this.skyMaterial.uniforms.uTopColor.value.setHex(0x0c1733);
      this.skyMaterial.uniforms.uMidColor.value.setHex(0x2d3057);
      this.skyMaterial.uniforms.uHorizonColor.value.setHex(0xc96b47);
      this.skyMaterial.uniforms.uBottomColor.value.setHex(0x181c2c);
      this.skyMaterial.uniforms.uSunColor.value.setHex(0xffa95a);
      this.skyMaterial.uniforms.uSunStrength.value = 0.85;
      this.setSceneBgHex(0x2a2942);
      this.fog.density = 0.0072;
      this.sunLight.color.setHex(0xff9b52);
      this.sunLight.intensity = 1.15;
      this.fillLight.color.setHex(0x5068a8);
      this.fillLight.groundColor.setHex(0x261e24);
      this.fillLight.intensity = 0.56;
      this.rimLight.intensity = 0.52;
      this.interiorLight.intensity = 6.2;
      if (this.palette) {
        this.palette.lanternEmissive.emissiveIntensity = 3.2;
      }
      return;
    }

    if (isPaperOrCad) {
      this.skyDome.visible = false;
      this.cloudGroup.visible = false;
      this.rainLines.visible = false;
      this.snowPoints.visible = false;
      this.hailInst.visible = false;
      this.renderer.toneMappingExposure = 1.04;
    }

    if (style === 'watercolor-soft') {
      this.setSceneBgHex(0xf4eee2);
      this.fog.density = 0.0052;
      this.fillLight.color.setHex(0xfffbf2);
      this.fillLight.groundColor.setHex(0xddd2be);
      this.fillLight.intensity = 1.08;
      this.sunLight.color.setHex(0xfff4e0);
      this.sunLight.intensity = 1.38;
    } else if (style === 'clay-maquette') {
      this.setSceneBgHex(0xe6e1d7);
      this.fog.density = 0.0055;
      this.fillLight.color.setHex(0xffffff);
      this.fillLight.groundColor.setHex(0xbfb7a8);
      this.fillLight.intensity = 0.78;
      this.sunLight.color.setHex(0xfff5e4);
      this.sunLight.intensity = 1.95;
    } else if (style === 'architectural-pen') {
      this.setSceneBgHex(0xf6f3eb);
      this.fog.density = 0.0045;
      this.fillLight.color.setHex(0xffffff);
      this.fillLight.groundColor.setHex(0xeae6dc);
      this.fillLight.intensity = 1.15;
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 1.25;
    } else if (style === 'blueprint-cad') {
      this.setSceneBgHex(0x10243d);
      this.fog.density = 0.0065;
      this.fillLight.color.setHex(0x5da4e0);
      this.fillLight.groundColor.setHex(0x0c1b30);
      this.fillLight.intensity = 1.05;
      this.sunLight.color.setHex(0x8ecaff);
      this.sunLight.intensity = 1.3;
    }
  }

  private setCameraPresetTarget(preset: CameraPreset) {
    const { width, depth, floorHeight, stories } = this.currentConfig;
    const totalH = stories * floorHeight;
    const midY = totalH * 0.48;
    const span = Math.max(width, depth);

    switch (preset) {
      case 'hero':
        _targetCamPos.set(span * 1.18, totalH * 0.9 + 5.0, span * 1.42);
        _targetLookAt.set(0, midY, 0.4);
        break;
      case 'facade':
        _targetCamPos.set(0, midY + 1.2, span * 1.72);
        _targetLookAt.set(0, midY + 0.3, 0);
        break;
      case 'plan':
        _targetCamPos.set(0.01, span * 1.9 + totalH, 2.2);
        _targetLookAt.set(0, midY * 0.5, 0);
        break;
      case 'interior':
        _targetCamPos.set(0, (stories - 0.52) * floorHeight, depth * 0.62);
        _targetLookAt.set(0, (stories - 0.56) * floorHeight, -depth * 0.35);
        break;
      case 'courtyard':
        _targetCamPos.set(-span * 1.2, totalH * 0.6 + 3.2, span * 1.08);
        _targetLookAt.set(-1.2, midY * 0.65, 1.5);
        break;
      case 'north':
        _targetCamPos.set(0, midY + 1.2, -span * 1.72);
        _targetLookAt.set(0, midY + 0.3, 0);
        break;
      case 'east':
        _targetCamPos.set(span * 1.72, midY + 1.2, 0);
        _targetLookAt.set(0, midY + 0.3, 0);
        break;
      case 'west':
        _targetCamPos.set(-span * 1.72, midY + 1.2, 0);
        _targetLookAt.set(0, midY + 0.3, 0);
        break;
      case 'wide':
        _targetCamPos.set(span * 2.25, totalH * 1.2 + 9.5, span * 2.55);
        _targetLookAt.set(0, midY * 0.55, 1.8);
        break;
      case 'cutaway':
        _targetCamPos.set(span * 1.72, totalH * 0.55 + 4.4, span * 2.28);
        _targetLookAt.set(0, -0.45, 1.4);
        break;
    }
  }

  private applyExplodedPositions(amount: number) {
    if (!this.house) return;
    const liftStep = 3.2 * amount;
    this.house.layers.floors.forEach((fl, idx) => {
      fl.position.y = this.house!.baseY.floors[idx] + idx * liftStep;
    });
    this.house.layers.roof.position.y =
      this.house.baseY.roof + this.house.layers.floors.length * liftStep;
  }

  private applySunAndWeather(hour: number, season: SunSeason, weather: WeatherCondition): boolean {
    let cachesCleared = false;
    const t = THREE.MathUtils.clamp((hour - 5.75) / 14.25, 0, 1);
    computeSolarPosition(hour, season, 38, this.sunLight.position);
    this.sunPathRig?.updateSun(hour, season);

    const dayFactor = Math.sin(t * Math.PI);
    const goldenFactor = Math.pow(1 - dayFactor, 1.7);
    const duskFactor = THREE.MathUtils.clamp((0.26 - dayFactor) / 0.26, 0, 1);

    // Base clear Mediterranean sunlight & sky colors
    _sunColor.setRGB(
      1.0,
      THREE.MathUtils.lerp(0.95, 0.62, goldenFactor),
      THREE.MathUtils.lerp(0.83, 0.36, goldenFactor),
    );
    _skyTop.setRGB(
      THREE.MathUtils.lerp(0.08, 0.14, dayFactor),
      THREE.MathUtils.lerp(0.12, 0.43, dayFactor),
      THREE.MathUtils.lerp(0.24, 0.74, dayFactor),
    );
    _skyMid.setRGB(
      THREE.MathUtils.lerp(0.22, 0.38, dayFactor) + goldenFactor * (1 - duskFactor * 0.6) * 0.42,
      THREE.MathUtils.lerp(0.22, 0.66, dayFactor) + goldenFactor * (1 - duskFactor * 0.6) * 0.14,
      THREE.MathUtils.lerp(0.36, 0.89, dayFactor),
    );
    _skyHorizon.setRGB(
      THREE.MathUtils.lerp(0.2, 0.85, Math.pow(dayFactor, 0.62)) +
        goldenFactor * (1 - duskFactor * 0.55) * 0.26,
      THREE.MathUtils.lerp(0.24, 0.92, Math.pow(dayFactor, 0.62)) +
        goldenFactor * (1 - duskFactor * 0.55) * 0.05,
      THREE.MathUtils.lerp(0.36, 0.96, Math.pow(dayFactor, 0.58)) - goldenFactor * 0.12,
    );
    _skyBottom.setRGB(
      THREE.MathUtils.lerp(0.14, 0.55, dayFactor),
      THREE.MathUtils.lerp(0.16, 0.58, dayFactor),
      THREE.MathUtils.lerp(0.18, 0.43, dayFactor),
    );

    // Modulate atmosphere, shadows, clouds, rain & wet materials by weather condition
    let sunMul = 1.0;
    let sunDiscStrength = THREE.MathUtils.lerp(0.55, 1.05, dayFactor);
    let fogDensity = 0.0048;
    let hemiIntensity = THREE.MathUtils.lerp(0.42, 0.72, dayFactor);
    let extraLanternGlow = 0;

    this.rainLines.visible = false;
    this.snowPoints.visible = false;
    this.hailInst.visible = false;

    if (weather === 'partly-cloudy') {
      sunMul = 0.88;
      sunDiscStrength *= 0.82;
      fogDensity = 0.0056;
      this.cloudGroup.visible = true;
      this.cloudMat.color.setHex(0xffffff);
      this.cloudMat.opacity = 0.86;
    } else if (weather === 'overcast') {
      sunMul = 0.46;
      sunDiscStrength = 0.12;
      fogDensity = 0.0092;
      hemiIntensity = THREE.MathUtils.lerp(0.55, 0.95, dayFactor);
      extraLanternGlow = 0.35;
      _skyTop.lerp(_tmpCol1.setHex(0x6d7985), 0.74);
      _skyMid.lerp(_tmpCol1.setHex(0x9aa4ae), 0.72);
      _skyHorizon.lerp(_tmpCol1.setHex(0xc8cfd6), 0.78);
      _sunColor.lerp(_tmpCol1.setHex(0xe6ecf2), 0.55);
      this.cloudGroup.visible = true;
      this.cloudMat.color.setHex(0xbcc4cc);
      this.cloudMat.opacity = 0.94;
    } else if (weather === 'rainy') {
      sunMul = 0.34;
      sunDiscStrength = 0.04;
      fogDensity = 0.013;
      hemiIntensity = THREE.MathUtils.lerp(0.45, 0.78, dayFactor);
      extraLanternGlow = 0.95;
      _skyTop.lerp(_tmpCol1.setHex(0x3a4654), 0.84);
      _skyMid.lerp(_tmpCol1.setHex(0x5d6a78), 0.82);
      _skyHorizon.lerp(_tmpCol1.setHex(0x8894a1), 0.84);
      _sunColor.setHex(0xc8d8e8);
      this.cloudGroup.visible = true;
      this.cloudMat.color.setHex(0x6c7785);
      this.cloudMat.opacity = 0.96;
      this.rainLines.visible = true;
    } else if (weather === 'hail') {
      sunMul = 0.28;
      sunDiscStrength = 0.02;
      fogDensity = 0.0148;
      hemiIntensity = THREE.MathUtils.lerp(0.42, 0.72, dayFactor);
      extraLanternGlow = 1.25;
      _skyTop.lerp(_tmpCol1.setHex(0x273242), 0.88);
      _skyMid.lerp(_tmpCol1.setHex(0x475569), 0.86);
      _skyHorizon.lerp(_tmpCol1.setHex(0x748598), 0.86);
      _sunColor.setHex(0xbcd2ea);
      this.cloudGroup.visible = true;
      this.cloudMat.color.setHex(0x4b5666);
      this.cloudMat.opacity = 0.98;
      this.rainLines.visible = true;
      this.hailInst.visible = true;
    } else if (weather === 'snow') {
      sunMul = 0.44;
      sunDiscStrength = 0.16;
      fogDensity = 0.0115;
      hemiIntensity = THREE.MathUtils.lerp(0.68, 1.05, dayFactor);
      extraLanternGlow = 1.2;
      _skyTop.lerp(_tmpCol1.setHex(0x889bb2), 0.78);
      _skyMid.lerp(_tmpCol1.setHex(0xb9c7d8), 0.8);
      _skyHorizon.lerp(_tmpCol1.setHex(0xdfe8f2), 0.85);
      _sunColor.setHex(0xeef6ff);
      this.cloudGroup.visible = true;
      this.cloudMat.color.setHex(0xdce5f0);
      this.cloudMat.opacity = 0.95;
      this.snowPoints.visible = true;
    } else if (weather === 'hamsin') {
      sunMul = 0.82;
      sunDiscStrength = 0.62;
      fogDensity = 0.0155;
      _skyTop.lerp(_tmpCol1.setHex(0xb89668), 0.62);
      _skyMid.lerp(_tmpCol1.setHex(0xd9b884), 0.72);
      _skyHorizon.lerp(_tmpCol1.setHex(0xe8cba0), 0.85);
      _sunColor.lerp(_tmpCol1.setHex(0xffca7a), 0.6);
      this.cloudGroup.visible = false;
    } else {
      this.cloudGroup.visible = false;
    }

    this.sunLight.color.copy(_sunColor);
    this.sunLight.intensity = THREE.MathUtils.lerp(0.95, 2.7, dayFactor) * sunMul;

    _sunDirNorm.copy(this.sunLight.position).normalize();
    this.skyMaterial.uniforms.uTopColor.value.copy(_skyTop);
    this.skyMaterial.uniforms.uMidColor.value.copy(_skyMid);
    this.skyMaterial.uniforms.uHorizonColor.value.copy(_skyHorizon);
    this.skyMaterial.uniforms.uBottomColor.value.copy(_skyBottom);
    this.skyMaterial.uniforms.uSunDir.value.copy(_sunDirNorm);
    this.skyMaterial.uniforms.uSunColor.value.copy(_sunColor);
    this.skyMaterial.uniforms.uSunStrength.value = sunDiscStrength;

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_skyHorizon);
    } else {
      this.scene.background = _skyHorizon.clone();
    }
    this.fog.color.copy(_skyHorizon);
    this.fog.density = fogDensity;

    _hemiSky.setRGB(
      THREE.MathUtils.lerp(0.26, 0.52, dayFactor) + goldenFactor * 0.16,
      THREE.MathUtils.lerp(0.32, 0.74, dayFactor),
      THREE.MathUtils.lerp(0.48, 0.95, dayFactor),
    );
    if (weather === 'overcast' || weather === 'rainy' || weather === 'hail' || weather === 'snow') {
      _hemiSky.lerp(_skyHorizon, 0.68);
    } else if (weather === 'hamsin') {
      _hemiSky.lerp(_tmpCol1.setHex(0xe6c89a), 0.6);
    }
    _groundColor.setRGB(
      THREE.MathUtils.lerp(0.24, 0.58, dayFactor),
      THREE.MathUtils.lerp(0.2, 0.47, dayFactor),
      THREE.MathUtils.lerp(0.15, 0.32, dayFactor),
    );
    if (weather === 'snow') {
      _groundColor.lerp(_tmpCol1.setHex(0xdbe6f2), 0.72);
    }
    this.fillLight.color.copy(_hemiSky);
    this.fillLight.groundColor.copy(_groundColor);
    this.fillLight.intensity = hemiIntensity;

    this.rimLight.intensity = THREE.MathUtils.lerp(0.24, 0.42, dayFactor) * sunMul;
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.26, 0.44, dayFactor);

    const duskGlow = THREE.MathUtils.clamp((1 - dayFactor) * 1.45 + extraLanternGlow, 0.18, 2.2);
    this.interiorLight.intensity = duskGlow * 2.4;

    if (this.palette) {
      this.palette.lanternEmissive.emissiveIntensity = duskGlow * 1.45;
      // Wet rain & hail sheen on pavers, cobbles, roof tiles & stone
      const isWet = weather === 'rainy' || weather === 'hail';
      this.palette.courtyardPaver.roughness = isWet ? 0.3 : 0.84;
      this.palette.terrainCobble.roughness = isWet ? 0.28 : 0.86;
      this.palette.roofTile.roughness = isWet ? 0.28 : 0.68;
      this.palette.stonePrimary.roughness = isWet ? 0.54 : 0.84;

      // Live snow blanket / frost OR 4-season ground palette tinting
      const isSnow = weather === 'snow';
      if (isSnow !== this.lastSnowActive || (!isSnow && this.lastAppliedSeasonTint !== season)) {
        this.lastSnowActive = isSnow;
        this.lastAppliedSeasonTint = isSnow ? null : season;
        _tmpCol1.setHex(0xf2f7fc);
        _tmpCol2.setHex(
          season === 'spring'
            ? 0x7ca654
            : season === 'summer'
              ? 0xc2aa6e
              : season === 'autumn'
                ? 0xb68a4d
                : 0x527345,
        );

        for (const [mat, origCol] of this.snowOrigColors.entries()) {
          if (isSnow) {
            let frostAmount = 0.38;
            if (
              mat === this.palette.terrainMeadow ||
              mat === this.palette.terrainOrchard ||
              mat === this.palette.terrainWheat ||
              mat === this.palette.terrainSand ||
              mat === this.palette.gardenSoil
            ) {
              frostAmount = 0.74;
            } else if (
              mat === this.palette.roofTile ||
              mat === this.palette.domePlaster ||
              mat === this.palette.courtyardPaver ||
              mat === this.palette.terrainCobble
            ) {
              frostAmount = 0.62;
            } else if (
              mat === this.palette.oliveFoliage ||
              mat === this.palette.cypressFoliage ||
              mat === this.palette.herbGreen
            ) {
              frostAmount = 0.44;
            } else {
              frostAmount = 0.22;
            }
            mat.color.copy(origCol).lerp(_tmpCol1, frostAmount);
          } else {
            mat.color.copy(origCol);
            if (
              mat === this.palette.terrainMeadow ||
              mat === this.palette.terrainOrchard ||
              mat === this.palette.terrainWheat
            ) {
              mat.color.lerp(_tmpCol2, season === 'spring' ? 0.16 : 0.26);
            }
          }
        }
        // Clear cached painted/watercolor materials so they reflect frost/season transitions immediately
        this.clearStyleMaterialCaches();
        cachesCleared = true;
      }
    }
    return cachesCleared;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;

      const now = performance.now();
      const dt = Math.min(0.033, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      let needsMoreFrames = false;

      if (Math.abs(this.currentExploded - this.targetExploded) > 0.001) {
        this.currentExploded = this.isSoftwareGl
          ? this.targetExploded
          : THREE.MathUtils.damp(this.currentExploded, this.targetExploded, 8, dt);
        if (Math.abs(this.currentExploded - this.targetExploded) <= 0.002) {
          this.currentExploded = this.targetExploded;
        } else {
          needsMoreFrames = true;
        }
        this.applyExplodedPositions(this.currentExploded);
      }

      if (this.currentView.sunPlaying && !this.currentView.pauseMotion) {
        const step = (this.isSoftwareGl ? 0.14 : dt) * 0.85 * this.currentView.sunSpeed;
        this.currentSunHour += step;
        if (this.currentSunHour > 19.8) this.currentSunHour = 5.8;
        this.targetSunHour = this.currentSunHour;
        this.applySunAndWeather(
          this.currentSunHour,
          this.currentView.sunSeason,
          this.currentView.weather,
        );
        if (this.currentView.renderStyle !== 'realistic') {
          this.applyRenderStyleAtmosphere(this.currentView.renderStyle);
        }
        if (now - this.lastSunTickEmit > 180) {
          this.lastSunTickEmit = now;
          this.onSunHourTick?.(this.currentSunHour);
        }
        needsMoreFrames = true;
      } else if (Math.abs(this.currentSunHour - this.targetSunHour) > 0.005) {
        this.currentSunHour = this.isSoftwareGl
          ? this.targetSunHour
          : THREE.MathUtils.damp(this.currentSunHour, this.targetSunHour, 9, dt);
        if (Math.abs(this.currentSunHour - this.targetSunHour) <= 0.01) {
          this.currentSunHour = this.targetSunHour;
        } else {
          needsMoreFrames = true;
        }
        this.applySunAndWeather(
          this.currentSunHour,
          this.currentView.sunSeason,
          this.currentView.weather,
        );
        if (this.currentView.renderStyle !== 'realistic') {
          this.applyRenderStyleAtmosphere(this.currentView.renderStyle);
        }
      }

      if (this.cameraTransitionActive) {
        if (this.isSoftwareGl || this.currentView.reducedMotion) {
          this.camera.position.copy(_targetCamPos);
          this.controls.target.copy(_targetLookAt);
          this.cameraTransitionActive = false;
        } else {
          const factor = 1 - Math.exp(-6.5 * dt);
          this.camera.position.lerp(_targetCamPos, factor);
          this.controls.target.lerp(_targetLookAt, factor);
          if (
            this.camera.position.distanceTo(_targetCamPos) < 0.06 &&
            this.controls.target.distanceTo(_targetLookAt) < 0.06
          ) {
            this.camera.position.copy(_targetCamPos);
            this.controls.target.copy(_targetLookAt);
            this.cameraTransitionActive = false;
          } else {
            needsMoreFrames = true;
          }
        }
      }

      // Live ambient world life animation (respects Pause Motion, Reduced Motion & Eco mode)
      const allowAmbient =
        !this.isSoftwareGl &&
        !this.currentView.reducedMotion &&
        !this.currentView.pauseMotion &&
        this.currentView.graphicsQuality !== 'eco';
      if (allowAmbient && this.house) {
        this.animTime += dt;
        const { ships, birds, people, animals } = this.house.animatedEnv;
        const streamActive =
          this.currentConfig.hasStream && this.currentConfig.environment !== 'coastal-sea';
        const hasAmbientMotion =
          ships.length > 0 ||
          birds.length > 0 ||
          people.length > 0 ||
          animals.length > 0 ||
          this.cloudGroup.visible ||
          this.rainLines.visible ||
          this.snowPoints.visible ||
          this.hailInst.visible ||
          streamActive;

        if (ships.length > 0) {
          for (const ship of ships) {
            ship.mesh.position.y = ship.baseY + Math.sin(this.animTime * 1.35 + ship.phase) * 0.14;
            ship.mesh.rotation.z = Math.sin(this.animTime * 1.05 + ship.phase) * 0.045;
            ship.mesh.rotation.x = Math.cos(this.animTime * 0.85 + ship.phase) * 0.03;
          }
        }

        if (birds.length > 0) {
          for (const b of birds) {
            const ang = this.animTime * b.speed + b.phase;
            b.mesh.position.set(
              b.centerX + Math.cos(ang) * b.radius,
              b.baseY + Math.sin(ang * 2.1) * 0.45,
              b.centerZ + Math.sin(ang) * b.radius,
            );
            b.mesh.rotation.y = -ang;
            const flap = Math.sin(this.animTime * 6.8 + b.phase * 3) * 0.42;
            b.leftWing.rotation.z = flap;
            b.rightWing.rotation.z = -flap;
          }
        }

        if (people.length > 0) {
          for (const p of people) {
            const t = this.animTime * p.speed + p.phase;
            if (p.mode === 'stroll' && p.walkRadius > 0.05) {
              const nx = p.baseX + Math.sin(t) * p.walkRadius;
              const nz = p.baseZ + Math.sin(t * 2) * (p.walkRadius * 0.34);
              const vx = Math.cos(t) * p.walkRadius;
              const vz = Math.cos(t * 2) * (p.walkRadius * 0.68);
              const groundY = getTerrainHeight(nx, nz, this.currentConfig);
              const stepBob = Math.abs(Math.sin(t * 4.2)) * 0.045;
              p.mesh.position.set(nx, groundY + stepBob, nz);
              p.mesh.rotation.y = Math.atan2(vx, vz);
              const armSwing = Math.sin(t * 4.2) * 0.32;
              if (p.armL) p.armL.rotation.x = armSwing;
              if (p.armR) p.armR.rotation.x = -armSwing;
              if (p.head) p.head.rotation.y = Math.sin(t * 1.4) * 0.16;
            } else if (p.mode === 'converse') {
              const gesture = Math.sin(t * 2.3) * 0.24;
              if (p.armR) p.armR.rotation.x = -0.35 + gesture;
              if (p.armL) p.armL.rotation.x = -0.15 - gesture * 0.5;
              if (p.head) {
                p.head.rotation.y = Math.sin(t * 1.2) * 0.22;
                p.head.rotation.x = Math.sin(t * 2.8) * 0.08;
              }
              p.mesh.rotation.y = p.baseRotY + Math.sin(t * 0.7) * 0.06;
            } else {
              // Balcony resident enjoying the breeze
              if (p.head) p.head.rotation.y = Math.sin(t * 0.85) * 0.34;
              if (p.armR) p.armR.rotation.x = -0.2 + Math.sin(t * 1.1) * 0.12;
            }
          }
        }

        if (animals.length > 0) {
          for (const a of animals) {
            const t = this.animTime * a.speed + a.phase;
            if (a.kind === 'sheep') {
              const nx = a.baseX + Math.sin(t * 0.55) * a.roamRadius;
              const nz = a.baseZ + Math.cos(t * 0.42) * (a.roamRadius * 0.65);
              const vx = Math.cos(t * 0.55) * 0.55 * a.roamRadius;
              const vz = -Math.sin(t * 0.42) * 0.42 * a.roamRadius * 0.65;
              const gy = getTerrainHeight(nx, nz, this.currentConfig);
              a.mesh.position.set(nx, gy + Math.abs(Math.sin(t * 2.8)) * 0.025, nz);
              if (a.roamRadius > 0.05) {
                a.mesh.rotation.y = Math.atan2(vx, vz);
              }
              // Rhythmic grazing head nod down toward pasture
              if (a.head) {
                a.head.rotation.x = 0.22 + Math.sin(t * 1.9) * 0.32;
                a.head.rotation.y = Math.sin(t * 0.9) * 0.18;
              }
            } else if (a.kind === 'donkey') {
              if (a.head) {
                a.head.rotation.x = Math.sin(t * 1.35) * 0.18;
                a.head.rotation.y = Math.cos(t * 0.7) * 0.14;
              }
              if (a.tail) {
                a.tail.rotation.z = Math.sin(t * 3.8) * 0.28;
              }
            } else if (a.kind === 'cat') {
              if (a.tail) {
                a.tail.rotation.z = Math.sin(t * 2.6) * 0.36;
              }
              if (a.head) {
                a.head.rotation.y = Math.sin(t * 0.9) * 0.26;
              }
            }
          }
        }

        if (this.cloudGroup.visible) {
          this.cloudGroup.rotation.y = this.animTime * 0.012;
        }

        if (streamActive && this.palette?.streamWater.map) {
          this.palette.streamWater.map.offset.x -= dt * 0.36;
        }

        if (this.rainLines.visible) {
          const attr = this.rainGeo.attributes.position as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < this.rainDrops.length; i++) {
            const d = this.rainDrops[i];
            d.y -= d.speed * dt;
            d.x -= 2.8 * dt;
            if (d.y < -1) {
              d.y = 26 + (i % 4);
              d.x = ((i * 7.3) % 56) - 28;
            }
            const idx = i * 6;
            arr[idx] = d.x;
            arr[idx + 1] = d.y;
            arr[idx + 2] = d.z;
            arr[idx + 3] = d.x - 0.16;
            arr[idx + 4] = d.y - 1.15;
            arr[idx + 5] = d.z + 0.08;
          }
          attr.needsUpdate = true;
        }

        if (this.snowPoints.visible) {
          const attr = this.snowGeo.attributes.position as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < this.snowFlakes.length; i++) {
            const f = this.snowFlakes[i];
            f.y -= f.speed * dt;
            f.x += Math.sin(this.animTime * 1.1 + f.phase) * 0.65 * dt;
            f.z += Math.cos(this.animTime * 0.9 + f.phase) * 0.45 * dt;
            if (f.y < -0.5) {
              f.y = 25 + (i % 5);
              f.x = ((i * 11.7) % 60) - 30;
              f.z = ((i * 8.9) % 60) - 30;
            }
            const idx = i * 3;
            arr[idx] = f.x;
            arr[idx + 1] = f.y;
            arr[idx + 2] = f.z;
          }
          attr.needsUpdate = true;
        }

        if (this.hailInst.visible) {
          for (let i = 0; i < this.hailStones.length; i++) {
            const h = this.hailStones[i];
            h.vy -= 26 * dt;
            h.x += h.vx * dt;
            h.y += h.vy * dt;
            h.z += h.vz * dt;
            if (h.y <= 0.08 && h.bounce === 0) {
              // Crisp bounce off stone courtyard / ground
              h.y = 0.08;
              h.vy = 5.5 + (i % 4) * 1.1;
              h.vx = ((i % 5) - 2) * 1.1;
              h.vz = (((i * 3) % 5) - 2) * 1.1;
              h.bounce = 1;
            } else if (h.y < -0.6) {
              h.y = 24 + (i % 8);
              h.x = ((i * 9.1) % 52) - 26;
              h.z = ((i * 6.7) % 52) - 26;
              h.vx = -3.8;
              h.vy = -(22 + (i % 6) * 2.2);
              h.vz = 1.4;
              h.bounce = 0;
            }
            this.hailDummy.position.set(h.x, h.y, h.z);
            this.hailDummy.rotation.set(this.animTime * 6 + i, i, 0);
            const s = 0.72 + (i % 4) * 0.18;
            this.hailDummy.scale.setScalar(s);
            this.hailDummy.updateMatrix();
            this.hailInst.setMatrixAt(i, this.hailDummy.matrix);
          }
          this.hailInst.instanceMatrix.needsUpdate = true;
        }

        if (this.airflowRig && this.airflowRig.group.visible) {
          this.airflowRig.update(this.animTime);
          needsMoreFrames = true;
        }

        if (hasAmbientMotion) {
          needsMoreFrames = true;
        }
      }

      this.inRenderPass = true;
      const controlsMoved = this.controls.update();
      this.inRenderPass = false;
      if (controlsMoved) {
        needsMoreFrames = true;
      }
      // Keep skyDome centered on active camera so the horizon & sky NEVER clip against the far plane
      this.skyDome.position.copy(this.camera.position);
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty || needsMoreFrames) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public captureSnapshotDataUrl(): string {
    const prevHandles = this.house?.stretchHandles.visible ?? false;
    if (this.house) this.house.stretchHandles.visible = false;
    this.skyDome.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
    const url = this.renderer.domElement.toDataURL('image/png');
    if (this.house) this.house.stretchHandles.visible = prevHandles;
    this.requestRender();
    return url;
  }

  public async exportGlb(): Promise<Blob> {
    if (!this.house) throw new Error('Model not initialized');
    const exporter = new GLTFExporter();
    const prevWire = this.currentView.showWireframe;
    const prevHandles = this.house.stretchHandles.visible;
    applyWireframeVisibility(this.house, false);
    this.house.stretchHandles.visible = false;

    return new Promise((resolve, reject) => {
      exporter.parse(
        this.house!.root,
        (result) => {
          applyWireframeVisibility(this.house!, prevWire);
          this.house!.stretchHandles.visible = prevHandles;
          if (result instanceof ArrayBuffer) {
            resolve(new Blob([result], { type: 'model/gltf-binary' }));
          } else {
            resolve(new Blob([JSON.stringify(result)], { type: 'application/json' }));
          }
        },
        (err) => {
          applyWireframeVisibility(this.house!, prevWire);
          this.house!.stretchHandles.visible = prevHandles;
          reject(err);
        },
        { binary: true },
      );
    });
  }

  public exportObj(): Blob {
    if (!this.house) throw new Error('Model not initialized');
    const prevWire = this.currentView.showWireframe;
    const prevHandles = this.house.stretchHandles.visible;
    applyWireframeVisibility(this.house, false);
    this.house.stretchHandles.visible = false;
    const objText = exportSceneToObj(this.house.root);
    applyWireframeVisibility(this.house, prevWire);
    this.house.stretchHandles.visible = prevHandles;
    return new Blob([objText], { type: 'text/plain;charset=utf-8' });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.controls.removeEventListener('change', this.handleControlsChange);
    this.controls.removeEventListener('start', this.handleControlsStart);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    if (this.house) {
      this.house.dispose();
    }
    if (this.palette) {
      this.palette.dispose();
    }
    this.sunPathRig?.dispose();
    this.airflowRig?.dispose();
    this.subsurfaceRig?.dispose();
    this.dimensionRig?.dispose();
    this.moveRingGeo.dispose();
    this.moveRingMat.dispose();
    for (const g of this.measureGeos) g.dispose();
    for (const m of this.measureMats) m.dispose();
    this.skyDome.geometry.dispose();
    this.skyMaterial.dispose();
    this.clayMat.dispose();
    this.penPaperMat.dispose();
    this.blueprintMat.dispose();
    this.toonGradientMap.dispose();
    this.clearStyleMaterialCaches();
    for (const g of this.sectionGuideGeos) g.dispose();
    this.sectionGuideMat.dispose();
    this.sectionGuideEdgeMat.dispose();
    this.sectionDatumMat.dispose();
    for (const g of this.cloudGeos) g.dispose();
    this.cloudMat.dispose();
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.snowGeo.dispose();
    this.snowMat.dispose();
    this.snowSpriteTex.dispose();
    this.hailGeo.dispose();
    this.hailMat.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
