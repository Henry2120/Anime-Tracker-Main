import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { BedroomAtmosphereProfile } from './bedroomAtmosphere';
import { ROOM_LAYOUT } from './bedroomTypes';
import {
  createFabricTexture,
  createFurnitureWoodTexture,
  createHardwoodFloorTexture,
  drawWindowSkyCanvas,
} from './bedroomMaterials';

interface BedroomArchitectureProps {
  atmosphere: BedroomAtmosphereProfile;
  reducedMotion: boolean;
  isSoftwareGl: boolean;
}

interface PetalSeed {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  speedY: number;
  swayPhase: number;
  swayAmp: number;
  zone: 'window' | 'door';
}

const PETAL_COUNT = 54;
const PETAL_COLORS = ['#FAD4DF', '#F7B7CA', '#FDE7EE', '#F39DB8'];

function createSakuraPetalGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.022);
  shape.bezierCurveTo(0.015, -0.014, 0.018, 0.006, 0.008, 0.021);
  // Signature delicate sakura notch at top tip
  shape.lineTo(0.001, 0.014);
  shape.lineTo(-0.008, 0.021);
  shape.bezierCurveTo(-0.018, 0.006, -0.015, -0.014, 0, -0.022);
  const geom = new THREE.ShapeGeometry(shape, 5);
  geom.center();
  return geom;
}

const SakuraPetalsParticles: React.FC<{
  reducedMotion: boolean;
  isSoftwareGl: boolean;
}> = ({ reducedMotion, isSoftwareGl }) => {
  const { invalidate } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const petalGeom = useMemo(() => createSakuraPetalGeometry(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const seeds = useMemo<PetalSeed[]>(() => {
    const list: PetalSeed[] = [];
    for (let i = 0; i < PETAL_COUNT; i++) {
      const isDoor = i >= 42;
      if (isDoor) {
        const dIdx = i - 42;
        list.push({
          x: -2.76 - (dIdx % 3) * 0.06,
          y: 1.24 + ((dIdx * 19) % 100) / 100 * 0.92,
          z: -2.14 + ((dIdx * 37) % 100) / 100 * 0.60,
          rotX: (dIdx * 0.7) % Math.PI,
          rotY: (dIdx * 1.1) % Math.PI,
          rotZ: (dIdx * 0.5) % Math.PI,
          scale: 0.85 + (dIdx % 4) * 0.14,
          speedY: 0.19 + (dIdx % 3) * 0.05,
          swayPhase: dIdx * 0.9,
          swayAmp: 0.05 + (dIdx % 3) * 0.02,
          zone: 'door',
        });
      } else {
        list.push({
          x: -1.06 + ((i * 29) % 100) / 100 * 2.12,
          y: 0.86 + ((i * 53) % 100) / 100 * 1.48,
          z: -2.54 - (i % 5) * 0.11,
          rotX: (i * 0.6) % Math.PI,
          rotY: (i * 0.9) % Math.PI,
          rotZ: (i * 0.4) % Math.PI,
          scale: 0.9 + (i % 5) * 0.16,
          speedY: 0.22 + (i % 4) * 0.05,
          swayPhase: i * 0.65,
          swayAmp: 0.08 + (i % 4) * 0.025,
          zone: 'window',
        });
      }
    }
    return list;
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const color = new THREE.Color();
    for (let i = 0; i < PETAL_COUNT; i++) {
      const s = seeds[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.rotX, s.rotY, s.rotZ);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(PETAL_COLORS[i % PETAL_COLORS.length]);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [seeds, dummy, invalidate]);

  useEffect(() => {
    return () => {
      petalGeom.dispose();
    };
  }, [petalGeom]);

  useEffect(() => {
    if (reducedMotion) return;
    const stepMs = isSoftwareGl ? 170 : 42;
    let elapsed = 0;
    const timer = window.setInterval(() => {
      const mesh = meshRef.current;
      if (!mesh) return;
      const dt = stepMs / 1000;
      elapsed += dt;

      for (let i = 0; i < PETAL_COUNT; i++) {
        const s = seeds[i];
        s.y -= dt * s.speedY;
        s.rotX += dt * 0.85;
        s.rotY += dt * 0.65;
        s.rotZ += dt * 0.52;

        if (s.zone === 'window') {
          if (s.y < 0.84) {
            s.y = 2.34;
            s.x = -1.04 + ((i * 31 + Math.floor(elapsed * 13)) % 100) / 100 * 2.08;
          }
          const swayX = Math.sin(elapsed * 1.4 + s.swayPhase) * s.swayAmp;
          dummy.position.set(s.x + swayX, s.y, s.z);
        } else {
          if (s.y < 1.18) {
            s.y = 2.16;
          }
          const swayZ = Math.sin(elapsed * 1.3 + s.swayPhase) * s.swayAmp;
          dummy.position.set(s.x, s.y, s.z + swayZ);
        }

        dummy.rotation.set(s.rotX, s.rotY, s.rotZ);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      invalidate();
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [reducedMotion, isSoftwareGl, seeds, dummy, invalidate]);

  return (
    <instancedMesh ref={meshRef} args={[petalGeom, undefined, PETAL_COUNT]}>
      <meshStandardMaterial
        side={THREE.DoubleSide}
        roughness={0.62}
        metalness={0.02}
        emissive="#FADAE4"
        emissiveIntensity={0.22}
      />
    </instancedMesh>
  );
};

// ============================================================================
// EXTERIOR 3D RAIN STREAKS, VERANDA SPLASHES & FAINT GLASS DROPLETS
// ============================================================================

const MAX_RAIN_STREAKS = 180;
const SPLASH_COUNT = 26;
const GLASS_DRIP_COUNT = 16;

interface RainStreakSeed {
  x: number;
  y: number;
  z: number;
  length: number;
  thickness: number;
  speedY: number;
  slantZ: number;
  zone: 'window' | 'door';
  phase: number;
}

interface SplashSeed {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
  radius: number;
}

interface GlassDripSeed {
  x: number;
  y: number;
  speed: number;
  length: number;
  wobble: number;
}

const RainWeatherEffect: React.FC<{
  intensity: number; // 0..4
  isNight: boolean;
  reducedMotion: boolean;
  isSoftwareGl: boolean;
}> = ({ intensity, isNight, reducedMotion, isSoftwareGl }) => {
  const { invalidate } = useThree();
  const streakMeshRef = useRef<THREE.InstancedMesh>(null);
  const splashMeshRef = useRef<THREE.InstancedMesh>(null);
  const dripMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const accumRef = useRef(0);
  const elapsedRef = useRef(0);

  const streakGeom = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const splashGeom = useMemo(() => new THREE.RingGeometry(0.42, 1, 10), []);
  const dripGeom = useMemo(() => new THREE.PlaneGeometry(1, 1), []);

  useEffect(() => {
    return () => {
      streakGeom.dispose();
      splashGeom.dispose();
      dripGeom.dispose();
    };
  }, [streakGeom, splashGeom, dripGeom]);

  const level = Math.max(1, Math.min(4, Math.round(intensity || 2)));
  const activeStreaks =
    level === 1 ? 60 : level === 2 ? 105 : level === 3 ? 145 : MAX_RAIN_STREAKS;
  const speedScale = 0.72 + level * 0.22;

  const streakSeeds = useMemo<RainStreakSeed[]>(() => {
    const arr: RainStreakSeed[] = [];
    for (let i = 0; i < MAX_RAIN_STREAKS; i++) {
      const isDoor = i % 9 === 0;
      const depthLayer = (i % 7) / 6; // 0 (near glass) -> 1 (further exterior)
      if (isDoor) {
        arr.push({
          x: -2.74 - depthLayer * 0.22,
          y: 1.1 + (((i * 47) % 100) / 100) * 1.18,
          z: -2.18 + (((i * 31) % 100) / 100) * 0.68,
          length: 0.11 + (i % 4) * 0.032,
          thickness: 0.0028 + (i % 3) * 0.0008,
          speedY: 3.1 + (i % 5) * 0.42,
          slantZ: 0.14 + (i % 3) * 0.03,
          zone: 'door',
          phase: i * 0.43,
        });
      } else {
        arr.push({
          x: -1.45 + (((i * 37) % 1000) / 1000) * 2.9,
          y: 0.72 + (((i * 61) % 1000) / 1000) * 1.78,
          z: -2.545 - depthLayer * 0.56,
          length: 0.10 + (1 - depthLayer * 0.35) * (0.04 + (i % 4) * 0.034),
          thickness: 0.0024 + (1 - depthLayer * 0.4) * (0.0014 + (i % 3) * 0.0006),
          speedY: (3.2 + (i % 6) * 0.45) * (1.05 - depthLayer * 0.24),
          slantZ: -0.13 - (i % 3) * 0.025,
          zone: 'window',
          phase: i * 0.31,
        });
      }
    }
    return arr;
  }, []);

  const splashSeeds = useMemo<SplashSeed[]>(() => {
    const arr: SplashSeed[] = [];
    for (let i = 0; i < SPLASH_COUNT; i++) {
      const onRail = i % 2 === 0;
      arr.push({
        x: -1.06 + (((i * 29 + 11) % 100) / 100) * 2.12,
        y: onRail ? 0.946 : 0.875,
        z: onRail ? -2.84 : -2.535,
        phase: (i / SPLASH_COUNT) * Math.PI * 2,
        speed: 2.8 + (i % 4) * 0.65,
        radius: 0.015 + (i % 3) * 0.006,
      });
    }
    return arr;
  }, []);

  const dripSeeds = useMemo<GlassDripSeed[]>(() => {
    const arr: GlassDripSeed[] = [];
    for (let i = 0; i < GLASS_DRIP_COUNT; i++) {
      arr.push({
        x: -0.96 + (((i * 41 + 7) % 100) / 100) * 1.92,
        y: 0.95 + (((i * 67) % 100) / 100) * 1.2,
        speed: 0.09 + (i % 4) * 0.035,
        length: 0.035 + (i % 3) * 0.018,
        wobble: i * 1.3,
      });
    }
    return arr;
  }, []);

  // Initial static placement (also covers reducedMotion)
  useEffect(() => {
    const streaks = streakMeshRef.current;
    const splashes = splashMeshRef.current;
    const drips = dripMeshRef.current;
    const streakColor = new THREE.Color();

    if (streaks) {
      for (let i = 0; i < MAX_RAIN_STREAKS; i++) {
        if (i >= activeStreaks) {
          dummy.position.set(0, -10, -5);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          streaks.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const s = streakSeeds[i];
        dummy.position.set(s.x, s.y, s.z);
        if (s.zone === 'door') {
          dummy.rotation.set(s.slantZ, Math.PI / 2, 0);
        } else {
          dummy.rotation.set(0, 0, s.slantZ);
        }
        dummy.scale.set(s.thickness, s.length, 1);
        dummy.updateMatrix();
        streaks.setMatrixAt(i, dummy.matrix);

        streakColor.set(
          isNight
            ? i % 3 === 0
              ? '#9FD0F8'
              : '#7BB6EB'
            : i % 3 === 0
              ? '#E2F1FF'
              : '#B7DAF7'
        );
        streaks.setColorAt(i, streakColor);
      }
      streaks.instanceMatrix.needsUpdate = true;
      if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true;
    }

    if (splashes) {
      for (let i = 0; i < SPLASH_COUNT; i++) {
        const sp = splashSeeds[i];
        dummy.position.set(sp.x, sp.y, sp.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(sp.radius);
        dummy.updateMatrix();
        splashes.setMatrixAt(i, dummy.matrix);
      }
      splashes.instanceMatrix.needsUpdate = true;
    }

    if (drips) {
      for (let i = 0; i < GLASS_DRIP_COUNT; i++) {
        const d = dripSeeds[i];
        dummy.position.set(d.x, d.y, -2.502);
        dummy.rotation.set(0, 0, -0.04);
        dummy.scale.set(0.004, d.length, 1);
        dummy.updateMatrix();
        drips.setMatrixAt(i, dummy.matrix);
      }
      drips.instanceMatrix.needsUpdate = true;
    }

    invalidate();
  }, [
    activeStreaks,
    streakSeeds,
    splashSeeds,
    dripSeeds,
    isNight,
    dummy,
    invalidate,
  ]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    const safeDelta = Math.min(delta, 0.1);
    accumRef.current += safeDelta;
    const minStep = isSoftwareGl ? 0.085 : 0.016;
    if (accumRef.current < minStep) return;

    const dt = accumRef.current;
    accumRef.current = 0;
    elapsedRef.current += dt;
    const t = elapsedRef.current;

    const windGust = -0.34 - Math.sin(t * 0.7) * 0.14;

    const streaks = streakMeshRef.current;
    if (streaks) {
      for (let i = 0; i < activeStreaks; i++) {
        const s = streakSeeds[i];
        s.y -= dt * s.speedY * speedScale;
        if (s.zone === 'door') {
          s.z += dt * windGust * 0.55;
          if (s.y < 1.05 || s.z < -2.35 || s.z > -1.35) {
            s.y = 2.25;
            s.z = -2.18 + (((i * 31 + Math.floor(t * 17)) % 100) / 100) * 0.68;
          }
          dummy.rotation.set(s.slantZ, Math.PI / 2, 0);
        } else {
          s.x += dt * windGust;
          if (s.y < 0.76 || s.x < -1.65) {
            s.y = 2.42;
            s.x = -1.35 + (((i * 43 + Math.floor(t * 19)) % 1000) / 1000) * 2.85;
          }
          dummy.rotation.set(0, 0, s.slantZ);
        }
        dummy.position.set(s.x, s.y, s.z);
        dummy.scale.set(s.thickness, s.length, 1);
        dummy.updateMatrix();
        streaks.setMatrixAt(i, dummy.matrix);
      }
      streaks.instanceMatrix.needsUpdate = true;
    }

    const splashes = splashMeshRef.current;
    if (splashes) {
      for (let i = 0; i < SPLASH_COUNT; i++) {
        const sp = splashSeeds[i];
        const cycle = (t * sp.speed + sp.phase) % 1;
        const scale = sp.radius * (0.25 + cycle * 1.15);
        const hopY = sp.y + Math.sin(cycle * Math.PI) * 0.012;
        dummy.position.set(sp.x, hopY, sp.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(scale * (1 - cycle * 0.45));
        dummy.updateMatrix();
        splashes.setMatrixAt(i, dummy.matrix);
      }
      splashes.instanceMatrix.needsUpdate = true;
    }

    const drips = dripMeshRef.current;
    if (drips) {
      const showDrips = level >= 2;
      for (let i = 0; i < GLASS_DRIP_COUNT; i++) {
        if (!showDrips) {
          dummy.position.set(0, -10, -5);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          drips.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const d = dripSeeds[i];
        d.y -= dt * d.speed * (0.7 + level * 0.15);
        if (d.y < 0.90) {
          d.y = 2.18;
          d.x = -0.98 + (((i * 37 + Math.floor(t * 7)) % 100) / 100) * 1.96;
        }
        const sway = Math.sin(t * 1.8 + d.wobble) * 0.006;
        dummy.position.set(d.x + sway, d.y, -2.502);
        dummy.rotation.set(0, 0, -0.05);
        dummy.scale.set(0.0045, d.length, 1);
        dummy.updateMatrix();
        drips.setMatrixAt(i, dummy.matrix);
      }
      drips.instanceMatrix.needsUpdate = true;
    }

    invalidate();
  });

  return (
    <group name="exterior-rain-weather">
      {/* Slanted exterior 3D rain streaks with depth parallax */}
      <instancedMesh
        ref={streakMeshRef}
        args={[streakGeom, undefined, MAX_RAIN_STREAKS]}
        frustumCulled={false}
      >
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={isNight ? 0.48 : 0.56}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Exterior window sill & veranda rail rain splashes */}
      <instancedMesh
        ref={splashMeshRef}
        args={[splashGeom, undefined, SPLASH_COUNT]}
        frustumCulled={false}
      >
        <meshBasicMaterial
          color={isNight ? '#A8D8FF' : '#E2F2FF'}
          transparent
          opacity={0.44}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Subtle exterior glass runoff streaks */}
      <instancedMesh
        ref={dripMeshRef}
        args={[dripGeom, undefined, GLASS_DRIP_COUNT]}
        frustumCulled={false}
      >
        <meshBasicMaterial
          color={isNight ? '#CBE7FF' : '#F0F8FF'}
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
};

export const BedroomArchitecture: React.FC<BedroomArchitectureProps> = ({
  atmosphere,
  reducedMotion,
  isSoftwareGl,
}) => {
  const { invalidate } = useThree();

  const floorTex = useMemo(() => createHardwoodFloorTexture(), []);
  const rugTex = useMemo(() => createFabricTexture('#E6DDD2', '#C9BBA8'), []);
  const trimWoodTex = useMemo(
    () => createFurnitureWoodTexture('#B4865C', '#8C623D'),
    []
  );

  const skyBundle = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, texture };
  }, []);

  useEffect(() => {
    drawWindowSkyCanvas(skyBundle.canvas, atmosphere);
    skyBundle.texture.needsUpdate = true;
    invalidate();
  }, [atmosphere, skyBundle, invalidate]);

  useEffect(() => {
    return () => {
      floorTex.dispose();
      rugTex.dispose();
      trimWoodTex.dispose();
      skyBundle.texture.dispose();
    };
  }, [floorTex, rugTex, trimWoodTex, skyBundle]);

  // Ambient exterior points for snow, leaves, and stars (rain uses dedicated 3D RainWeatherEffect)
  const weatherCount = 72;
  const weatherPositions = useMemo(() => {
    const arr = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      arr[i * 3 + 0] = (((i * 37) % 100) / 100) * 2.1 - 1.05;
      arr[i * 3 + 1] = (((i * 53) % 100) / 100) * 1.32 + 0.9;
      arr[i * 3 + 2] = -2.515 - (i % 3) * 0.012;
    }
    return arr;
  }, []);
  const weatherPointsRef = useRef<THREE.Points>(null);

  useEffect(() => {
    if (
      reducedMotion ||
      atmosphere.weatherKind === 'none' ||
      atmosphere.weatherKind === 'petals' ||
      atmosphere.weatherKind === 'rain'
    ) {
      return;
    }
    const stepMs = isSoftwareGl ? 180 : 40;
    const timer = window.setInterval(() => {
      if (!weatherPointsRef.current) return;
      const dt = stepMs / 1000;
      const geom = weatherPointsRef.current.geometry;
      const pos = geom.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const speedFactor = 0.35 + atmosphere.weatherIntensity * 0.25;

      for (let i = 0; i < weatherCount; i++) {
        const ix = i * 3;
        if (
          atmosphere.weatherKind === 'leaves' ||
          atmosphere.weatherKind === 'snow'
        ) {
          arr[ix + 1] -=
            dt * (atmosphere.weatherKind === 'snow' ? 0.26 : 0.32) * speedFactor;
          arr[ix + 0] += Math.sin(arr[ix + 1] * 4 + i) * dt * 0.16;
          if (arr[ix + 1] < 0.9) {
            arr[ix + 1] = 2.22;
            arr[ix + 0] = (((i * 29) % 100) / 100) * 2.04 - 1.02;
          }
        } else if (atmosphere.weatherKind === 'stars') {
          arr[ix + 0] += Math.sin(i + arr[ix + 1]) * dt * 0.004;
        }
      }
      pos.needsUpdate = true;
      invalidate();
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [
    reducedMotion,
    isSoftwareGl,
    atmosphere.weatherKind,
    atmosphere.weatherIntensity,
    invalidate,
  ]);

  const weatherColor = useMemo(() => {
    switch (atmosphere.weatherKind) {
      case 'snow':
        return '#F0F9FF';
      case 'leaves':
        return '#D97706';
      case 'stars':
      default:
        return '#EEF2FF';
    }
  }, [atmosphere.weatherKind]);

  const { halfW, halfD, width, depth, height } = ROOM_LAYOUT;
  const win = ROOM_LAYOUT.window;
  const winLeft = win.x - win.width / 2;
  const winRight = win.x + win.width / 2;
  const winBottom = win.y - win.height / 2;
  const winTop = win.y + win.height / 2;

  const woodWindowFrame = atmosphere.isNight ? '#5C4A40' : '#BE956B';
  const doorWoodColor = '#CEAA84';

  return (
    <group name="bedroom-architecture">
      {/* HARDWOOD FLOOR */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial map={floorTex} roughness={0.68} metalness={0.04} />
      </mesh>

      {/* WOVEN AREA RUG WITH MATCHA / SLATE BORDER */}
      <mesh position={[-0.14, 0.008, 0.25]} receiveShadow>
        <boxGeometry args={[1.92, 0.016, 1.56]} />
        <meshStandardMaterial
          map={rugTex}
          color={atmosphere.isNight ? '#44465A' : '#EFE6DA'}
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>
      <mesh position={[-0.14, 0.017, 0.25]} receiveShadow>
        <boxGeometry args={[1.74, 0.003, 1.38]} />
        <meshStandardMaterial
          color={atmosphere.isNight ? '#34364A' : '#DCE2D9'}
          roughness={0.95}
        />
      </mesh>

      {/* LEFT WALL (x = -halfW) */}
      <mesh
        position={[-halfW, height / 2, 0]}
        rotation={[0, Math.PI / 2, 0]}
        receiveShadow
      >
        <planeGeometry args={[depth, height]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>

      {/* RIGHT WALL (x = +halfW) */}
      <mesh
        position={[halfW, height / 2, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        receiveShadow
      >
        <planeGeometry args={[depth, height]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>

      {/* CEILING */}
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={atmosphere.ceilingTint} roughness={0.92} />
      </mesh>

      {/* BACK WALL SPLIT AROUND LARGE WINDOW OPENING */}
      <mesh position={[0, winBottom / 2, -halfD]} receiveShadow>
        <planeGeometry args={[width, winBottom]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>
      <mesh position={[0, winTop + (height - winTop) / 2, -halfD]} receiveShadow>
        <planeGeometry args={[width, height - winTop]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>
      <mesh position={[(-halfW + winLeft) / 2, win.y, -halfD]} receiveShadow>
        <planeGeometry args={[winLeft - -halfW, win.height]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>
      <mesh position={[(winRight + halfW) / 2, win.y, -halfD]} receiveShadow>
        <planeGeometry args={[halfW - winRight, win.height]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>

      {/* BASEBOARD TRIM */}
      <mesh position={[0, 0.055, -halfD + 0.012]} receiveShadow>
        <boxGeometry args={[width, 0.11, 0.024]} />
        <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.62} />
      </mesh>
      <mesh position={[halfW - 0.012, 0.055, 0]} receiveShadow>
        <boxGeometry args={[0.024, 0.11, depth]} />
        <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.62} />
      </mesh>
      <mesh position={[-halfW + 0.012, 0.055, 0.56]} receiveShadow>
        <boxGeometry args={[0.024, 0.11, 3.84]} />
        <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.62} />
      </mesh>

      {/* LARGE BACK WALL WINDOW (WARM TIMBER MULLIONS + ENGAWA SILL) */}
      <group name="back-wall-window" position={[win.x, win.y, -halfD]}>
        <mesh position={[0, 0, -0.82]}>
          <planeGeometry args={[win.width + 1.1, win.height + 0.72]} />
          <meshBasicMaterial map={skyBundle.texture} toneMapped={false} />
        </mesh>

        {/* Subtle exterior engawa wooden veranda rail outside window */}
        <mesh position={[0, -win.height / 2 + 0.06, -0.34]}>
          <boxGeometry args={[win.width + 0.36, 0.028, 0.04]} />
          <meshStandardMaterial color={woodWindowFrame} roughness={0.7} />
        </mesh>

        <mesh position={[0, 0, -0.015]}>
          <planeGeometry args={[win.width - 0.08, win.height - 0.08]} />
          <meshPhysicalMaterial
            color={atmosphere.glassTint}
            transparent
            opacity={atmosphere.glassOpacity}
            roughness={0.08}
            metalness={0.05}
            reflectivity={0.65}
          />
        </mesh>

        {/* Natural Cedar/Oak Window Casing & Sill */}
        <mesh position={[0, win.height / 2 + 0.02, 0.02]} castShadow>
          <boxGeometry args={[win.width + 0.12, 0.07, 0.08]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={woodWindowFrame}
            roughness={0.58}
          />
        </mesh>
        <mesh position={[0, -win.height / 2 - 0.022, 0.05]} castShadow receiveShadow>
          <boxGeometry args={[win.width + 0.18, 0.05, 0.15]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={woodWindowFrame}
            roughness={0.55}
          />
        </mesh>
        <mesh position={[-win.width / 2 - 0.025, 0, 0.02]} castShadow>
          <boxGeometry args={[0.06, win.height, 0.08]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={woodWindowFrame}
            roughness={0.58}
          />
        </mesh>
        <mesh position={[win.width / 2 + 0.025, 0, 0.02]} castShadow>
          <boxGeometry args={[0.06, win.height, 0.08]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={woodWindowFrame}
            roughness={0.58}
          />
        </mesh>
        <mesh position={[0, 0, 0.008]}>
          <boxGeometry args={[0.032, win.height - 0.02, 0.038]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={woodWindowFrame}
            roughness={0.58}
          />
        </mesh>
        <mesh position={[0, 0.20, 0.008]}>
          <boxGeometry args={[win.width - 0.02, 0.026, 0.034]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={woodWindowFrame}
            roughness={0.58}
          />
        </mesh>

        {/* Curtain Rail + Flowing Linen Drapes */}
        <mesh
          position={[0, win.height / 2 + 0.12, 0.075]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.011, 0.011, win.width + 0.56, 12]} />
          <meshStandardMaterial color="#4B433E" metalness={0.55} roughness={0.38} />
        </mesh>
        <mesh position={[-win.width / 2 - 0.16, -0.06, 0.068]} castShadow>
          <boxGeometry args={[0.24, win.height + 0.3, 0.048]} />
          <meshStandardMaterial
            color={atmosphere.isNight ? '#34364A' : '#EAE0D4'}
            roughness={0.92}
          />
        </mesh>
        <mesh position={[win.width / 2 + 0.16, -0.06, 0.068]} castShadow>
          <boxGeometry args={[0.24, win.height + 0.3, 0.048]} />
          <meshStandardMaterial
            color={atmosphere.isNight ? '#34364A' : '#EAE0D4'}
            roughness={0.92}
          />
        </mesh>
      </group>

      {/* EXTERIOR WEATHER: SAKURA PETALS, INSTANCED 3D RAIN STREAKS, OR SNOW/LEAVES/STARS */}
      {atmosphere.weatherKind === 'petals' && (
        <SakuraPetalsParticles
          reducedMotion={reducedMotion}
          isSoftwareGl={isSoftwareGl}
        />
      )}

      {atmosphere.weatherKind === 'rain' && (
        <RainWeatherEffect
          intensity={atmosphere.weatherIntensity}
          isNight={atmosphere.isNight}
          reducedMotion={reducedMotion}
          isSoftwareGl={isSoftwareGl}
        />
      )}

      {atmosphere.weatherKind !== 'none' &&
        atmosphere.weatherKind !== 'petals' &&
        atmosphere.weatherKind !== 'rain' && (
          <points ref={weatherPointsRef}>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[weatherPositions, 3]}
              />
            </bufferGeometry>
            <pointsMaterial
              color={weatherColor}
              size={0.03}
              transparent
              opacity={atmosphere.weatherKind === 'stars' ? 0.65 : 0.8}
              sizeAttenuation
              depthWrite={false}
            />
          </points>
        )}

      {/* PURELY DECORATIVE JAPANESE SHOJI-LATTICE BEDROOM DOOR (NON-INTERACTIVE) */}
      <group
        name="bedroom-door"
        position={[ROOM_LAYOUT.door.x, 0, ROOM_LAYOUT.door.z]}
        rotation={[0, Math.PI / 2, 0]}
      >
        {/* Subtle Exterior Sky / Veranda Glow Behind Door Shoji Glass */}
        <mesh position={[0, 1.58, -0.26]}>
          <planeGeometry args={[0.72, 0.82]} />
          <meshBasicMaterial map={skyBundle.texture} toneMapped={false} />
        </mesh>

        {/* Door Frame Casing */}
        <mesh
          position={[
            -ROOM_LAYOUT.door.width / 2 - 0.03,
            ROOM_LAYOUT.door.height / 2,
            0.02,
          ]}
          castShadow
        >
          <boxGeometry args={[0.06, ROOM_LAYOUT.door.height + 0.04, 0.07]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={woodWindowFrame}
            roughness={0.58}
          />
        </mesh>
        <mesh
          position={[
            ROOM_LAYOUT.door.width / 2 + 0.03,
            ROOM_LAYOUT.door.height / 2,
            0.02,
          ]}
          castShadow
        >
          <boxGeometry args={[0.06, ROOM_LAYOUT.door.height + 0.04, 0.07]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={woodWindowFrame}
            roughness={0.58}
          />
        </mesh>
        <mesh position={[0, ROOM_LAYOUT.door.height + 0.03, 0.02]} castShadow>
          <boxGeometry args={[ROOM_LAYOUT.door.width + 0.12, 0.06, 0.07]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={woodWindowFrame}
            roughness={0.58}
          />
        </mesh>

        {/* Lower Solid Wood Door Section & Framing Stiles */}
        <mesh position={[0, 0.56, 0.015]} castShadow receiveShadow>
          <boxGeometry args={[ROOM_LAYOUT.door.width, 1.12, 0.04]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={doorWoodColor}
            roughness={0.64}
          />
        </mesh>
        <mesh
          position={[-ROOM_LAYOUT.door.width / 2 + 0.065, 1.62, 0.015]}
          castShadow
        >
          <boxGeometry args={[0.13, 1.0, 0.04]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={doorWoodColor}
            roughness={0.64}
          />
        </mesh>
        <mesh
          position={[ROOM_LAYOUT.door.width / 2 - 0.065, 1.62, 0.015]}
          castShadow
        >
          <boxGeometry args={[0.13, 1.0, 0.04]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={doorWoodColor}
            roughness={0.64}
          />
        </mesh>
        <mesh position={[0, 2.04, 0.015]} castShadow>
          <boxGeometry args={[ROOM_LAYOUT.door.width, 0.16, 0.04]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={doorWoodColor}
            roughness={0.64}
          />
        </mesh>

        {/* Upper Translucent Frosted Shoji Glass Pane */}
        <mesh position={[0, 1.54, 0.012]}>
          <planeGeometry args={[0.60, 0.84]} />
          <meshPhysicalMaterial
            color={atmosphere.isNight ? '#9FA8C7' : '#FFF7EE'}
            transparent
            opacity={0.48}
            roughness={0.55}
            metalness={0.0}
          />
        </mesh>

        {/* Kumiko Wooden Lattice Grid over Shoji Glass */}
        {[-0.15, 0, 0.15].map((kx) => (
          <mesh key={`v-${kx}`} position={[kx, 1.54, 0.022]}>
            <boxGeometry args={[0.014, 0.84, 0.016]} />
            <meshStandardMaterial
              map={trimWoodTex}
              color={doorWoodColor}
              roughness={0.62}
            />
          </mesh>
        ))}
        {[1.32, 1.54, 1.76].map((ky) => (
          <mesh key={`h-${ky}`} position={[0, ky, 0.022]}>
            <boxGeometry args={[0.60, 0.014, 0.016]} />
            <meshStandardMaterial
              map={trimWoodTex}
              color={doorWoodColor}
              roughness={0.62}
            />
          </mesh>
        ))}

        {/* Lower Recessed Wood Kick Panel */}
        <mesh position={[0, 0.56, 0.036]}>
          <boxGeometry args={[0.58, 0.72, 0.008]} />
          <meshStandardMaterial color="#B58D66" roughness={0.68} />
        </mesh>

        {/* Brass Lever Handle */}
        <mesh position={[0.32, 1.0, 0.046]} castShadow>
          <boxGeometry args={[0.042, 0.12, 0.016]} />
          <meshStandardMaterial color="#C8A96E" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0.27, 1.0, 0.072]} castShadow>
          <boxGeometry args={[0.105, 0.02, 0.022]} />
          <meshStandardMaterial color="#D6BA82" metalness={0.82} roughness={0.24} />
        </mesh>
      </group>
    </group>
  );
};
