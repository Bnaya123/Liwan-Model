import * as THREE from 'three';
import type { LiwanConfig, SunSeason } from '../types/liwan';
import { deriveParametricSpecs } from './parametricRules';

/**
 * Shared Levantine solar position formula used by both DirectionalLight & 3D Sun-Path Dome.
 */
export function computeSolarPosition(
  hour: number,
  season: SunSeason,
  dist: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const t = THREE.MathUtils.clamp((hour - 5.75) / 14.25, 0, 1);
  const azimuthRange =
    season === 'summer'
      ? Math.PI * 0.92
      : season === 'winter'
        ? Math.PI * 0.68
        : season === 'spring'
          ? Math.PI * 0.84
          : Math.PI * 0.79;
  const maxElev =
    season === 'summer' ? 1.28 : season === 'winter' ? 0.68 : season === 'spring' ? 1.08 : 0.98;
  const azimuth = THREE.MathUtils.lerp(azimuthRange, -azimuthRange, t);
  const elevation = Math.sin(t * Math.PI) * maxElev + 0.08;
  const southOffset =
    (season === 'winter' ? 14 : season === 'summer' ? 4 : season === 'spring' ? 8.5 : 10) *
    (dist / 38);

  out.set(
    Math.cos(elevation) * Math.sin(azimuth) * dist,
    Math.max(1.2, Math.sin(elevation) * dist),
    Math.cos(elevation) * Math.cos(azimuth) * dist * 0.72 + southOffset,
  );
  return out;
}

export interface SunPathRig {
  group: THREE.Group;
  updateSun: (hour: number, season: SunSeason) => void;
  dispose: () => void;
}

/**
 * 3D Architectural Stereographic Sun-Path Heliodon Dome (inspired by solar-lab & Andrew Marsh).
 * Displays Summer, Equinox, and Winter solar arcs, cardinal compass ground ring,
 * live glowing 3D Sun orb, and direct solar incidence vector ray to the Liwan roof.
 */
export function buildSunPathRig(radius: number): SunPathRig {
  const group = new THREE.Group();
  group.name = '__sun_path_rig__';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // Ground compass azimuth circle
  const ringPts: THREE.Vector3[] = [];
  const segs = 72;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(a) * radius, 0.08, Math.sin(a) * radius));
  }
  const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
  const ringMat = new THREE.LineBasicMaterial({
    color: 0x3b424d,
    transparent: true,
    opacity: 0.42,
  });
  geos.push(ringGeo);
  mats.push(ringMat);
  group.add(new THREE.Line(ringGeo, ringMat));

  // Cardinal axis ticks (N/S/E/W)
  const tickPts: THREE.Vector3[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isCardinal = i % 3 === 0;
    const r0 = radius - (isCardinal ? 1.4 : 0.55);
    const r1 = radius + (isCardinal ? 0.6 : 0.2);
    tickPts.push(
      new THREE.Vector3(Math.cos(a) * r0, 0.09, Math.sin(a) * r0),
      new THREE.Vector3(Math.cos(a) * r1, 0.09, Math.sin(a) * r1),
    );
  }
  const tickGeo = new THREE.BufferGeometry().setFromPoints(tickPts);
  const tickMat = new THREE.LineBasicMaterial({
    color: 0xb85d38,
    transparent: true,
    opacity: 0.58,
  });
  geos.push(tickGeo);
  mats.push(tickMat);
  group.add(new THREE.LineSegments(tickGeo, tickMat));

  // Four seasonal solar arcs (Spring, Summer, Autumn, Winter)
  const seasonColors: Record<SunSeason, number> = {
    spring: 0x62a866,
    summer: 0xe69f38,
    autumn: 0xc25d36,
    winter: 0x4580b0,
  };
  const arcMats: Record<SunSeason, THREE.LineBasicMaterial> = {} as Record<
    SunSeason,
    THREE.LineBasicMaterial
  >;

  (['spring', 'summer', 'autumn', 'winter'] as SunSeason[]).forEach((season) => {
    const pts: THREE.Vector3[] = [];
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const h = THREE.MathUtils.lerp(5.75, 20.0, i / steps);
      pts.push(computeSolarPosition(h, season, radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: seasonColors[season],
      transparent: true,
      opacity: 0.45,
    });
    geos.push(geo);
    mats.push(mat);
    arcMats[season] = mat;
    group.add(new THREE.Line(geo, mat));
  });

  // Live 3D Sun Orb + Halo
  const orbGeo = new THREE.SphereGeometry(0.82, 16, 12);
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
  const haloGeo = new THREE.SphereGeometry(1.38, 16, 12);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffd77a,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  geos.push(orbGeo, haloGeo);
  mats.push(orbMat, haloMat);
  const sunOrb = new THREE.Group();
  sunOrb.add(new THREE.Mesh(orbGeo, orbMat), new THREE.Mesh(haloGeo, haloMat));
  group.add(sunOrb);

  // Direct Solar Ray from Sun Orb to House Center
  const rayPositions = new Float32Array([0, 10, 10, 0, 2.5, 0]);
  const rayGeo = new THREE.BufferGeometry();
  rayGeo.setAttribute('position', new THREE.BufferAttribute(rayPositions, 3));
  const rayMat = new THREE.LineBasicMaterial({
    color: 0xebb144,
    transparent: true,
    opacity: 0.65,
  });
  geos.push(rayGeo);
  mats.push(rayMat);
  const sunRay = new THREE.Line(rayGeo, rayMat);
  group.add(sunRay);

  const tmpPos = new THREE.Vector3();

  return {
    group,
    updateSun(hour: number, season: SunSeason) {
      computeSolarPosition(hour, season, radius, tmpPos);
      sunOrb.position.copy(tmpPos);
      const attr = rayGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      arr[0] = tmpPos.x;
      arr[1] = tmpPos.y;
      arr[2] = tmpPos.z;
      attr.needsUpdate = true;

      (['spring', 'summer', 'autumn', 'winter'] as SunSeason[]).forEach((s) => {
        arcMats[s].opacity = s === season ? 0.96 : 0.24;
      });
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export interface AirflowRig {
  group: THREE.Group;
  update: (timeSec: number) => void;
  dispose: () => void;
}

/**
 * 3D Passive Cross-Ventilation & Stack-Effect Streamlines through the Central Liwan.
 * Adapts dynamically to parametric width, depth, stories, liwan span, and roof system.
 */
export function buildAirflowRig(config: LiwanConfig): AirflowRig {
  const group = new THREE.Group();
  group.name = '__airflow_rig__';
  const derived = deriveParametricSpecs(config);
  const { width, depth, stories, floorHeight, roofStyle } = config;
  const totalH = derived.totalHeight;
  const halfD = depth * 0.5;
  const liwanHalfW = derived.liwanWidth * 0.34;
  const topStoryY = (stories - 0.52) * floorHeight;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const coolMat = new THREE.MeshBasicMaterial({
    color: 0x2b9dc4,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const warmMat = new THREE.MeshBasicMaterial({
    color: 0xd9733c,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const arrowCoolMat = new THREE.MeshBasicMaterial({ color: 0x3ec6ed });
  const arrowWarmMat = new THREE.MeshBasicMaterial({ color: 0xf28d52 });
  mats.push(coolMat, warmMat, arrowCoolMat, arrowWarmMat);

  const arrowGeo = new THREE.ConeGeometry(0.22, 0.65, 8);
  arrowGeo.rotateX(Math.PI / 2);
  geos.push(arrowGeo);

  const streams: Array<{
    curve: THREE.CatmullRomCurve3;
    arrows: Array<{ mesh: THREE.Mesh; offset: number }>;
    speed: number;
  }> = [];

  const addStream = (points: THREE.Vector3[], isWarm: boolean, speed: number, count = 3) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.055, 6, false);
    geos.push(tubeGeo);
    const tube = new THREE.Mesh(tubeGeo, isWarm ? warmMat : coolMat);
    group.add(tube);

    const arrows: Array<{ mesh: THREE.Mesh; offset: number }> = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(arrowGeo, isWarm ? arrowWarmMat : arrowCoolMat);
      group.add(m);
      arrows.push({ mesh: m, offset: i / count });
    }
    streams.push({ curve, arrows, speed });
  };

  // 1. Primary Mediterranean breeze entering South triple-arch & sweeping through Central Liwan
  for (const xFrac of [-0.65, 0, 0.65]) {
    const x = xFrac * liwanHalfW;
    addStream(
      [
        new THREE.Vector3(x * 1.25, topStoryY - 0.35, halfD + 4.8),
        new THREE.Vector3(x, topStoryY - 0.1, halfD + 1.2),
        new THREE.Vector3(x * 0.9, topStoryY + 0.1, 0),
        new THREE.Vector3(x * 1.1, topStoryY + 0.35, -halfD - 1.2),
        new THREE.Vector3(x * 1.35, topStoryY + 0.85, -halfD - 4.5),
      ],
      false,
      0.24,
      3,
    );
  }

  // 2. Lateral ventilation branches feeding left & right flanking rooms from the Liwan
  for (const side of [-1, 1]) {
    addStream(
      [
        new THREE.Vector3(side * liwanHalfW * 0.4, topStoryY - 0.25, halfD + 3.2),
        new THREE.Vector3(side * liwanHalfW * 0.7, topStoryY, halfD * 0.35),
        new THREE.Vector3(side * (width * 0.34), topStoryY + 0.2, 0),
        new THREE.Vector3(side * (width * 0.5 + 2.4), topStoryY + 0.65, -halfD * 0.25),
      ],
      false,
      0.21,
      2,
    );
  }

  // 3. Thermal stack-effect buoyancy rising upward through central Liwan & roof domes / Al-Alali
  const exhaustH =
    roofStyle === 'jerusalem-domes'
      ? totalH + 3.6
      : roofStyle === 'flat-alali'
        ? totalH + 3.9
        : totalH + 3.2;
  for (const zOff of [-halfD * 0.22, halfD * 0.22]) {
    addStream(
      [
        new THREE.Vector3(0, floorHeight * 0.45, zOff + 1.2),
        new THREE.Vector3(0, totalH * 0.65, zOff),
        new THREE.Vector3(0.35 * Math.sign(zOff || 1), totalH + 1.0, zOff * 0.6),
        new THREE.Vector3(0.9 * Math.sign(zOff || 1), exhaustH + 1.4, zOff * 0.2 - 1.2),
      ],
      true,
      0.2,
      2,
    );
  }

  const posTmp = new THREE.Vector3();
  const tanTmp = new THREE.Vector3();
  const lookTmp = new THREE.Vector3();

  const update = (timeSec: number) => {
    for (const s of streams) {
      for (const a of s.arrows) {
        const u = (a.offset + timeSec * s.speed) % 1;
        s.curve.getPointAt(u, posTmp);
        s.curve.getTangentAt(u, tanTmp);
        a.mesh.position.copy(posTmp);
        lookTmp.copy(posTmp).add(tanTmp);
        a.mesh.lookAt(lookTmp);
      }
    }
  };

  update(0);

  return {
    group,
    update,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
