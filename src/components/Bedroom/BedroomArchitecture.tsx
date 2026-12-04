import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useThree } from '@react-three/fiber';
import type { BedroomAtmosphereProfile } from './bedroomAtmosphere';
import type { BedroomFocusTarget } from './bedroomTypes';
import { ROOM_LAYOUT } from './bedroomTypes';
import {
  createFabricTexture,
  createFurnitureWoodTexture,
  createHardwoodFloorTexture,
  drawWindowSkyCanvas,
} from './bedroomMaterials';

interface BedroomArchitectureProps {
  atmosphere: BedroomAtmosphereProfile;
  hoveredTarget: BedroomFocusTarget | null;
  focusTarget: BedroomFocusTarget;
  reducedMotion: boolean;
  isSoftwareGl: boolean;
  onHoverTarget: (target: BedroomFocusTarget | null) => void;
  onSelectTarget: (target: Exclude<BedroomFocusTarget, 'overview'>) => void;
}

export const BedroomArchitecture: React.FC<BedroomArchitectureProps> = ({
  atmosphere,
  hoveredTarget,
  focusTarget,
  reducedMotion,
  isSoftwareGl,
  onHoverTarget,
  onSelectTarget,
}) => {
  const { invalidate } = useThree();

  // Floor & Rug textures
  const floorTex = useMemo(() => createHardwoodFloorTexture(), []);
  const rugTex = useMemo(() => createFabricTexture('#DDD6CB', '#BEB4A5'), []);
  const trimWoodTex = useMemo(() => createFurnitureWoodTexture('#8E6240', '#6E492D'), []);

  // Exterior Sky CanvasTexture updated when atmosphere changes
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

  // Weather particle system outside the window
  const weatherCount = 72;
  const weatherPositions = useMemo(() => {
    const arr = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      arr[i * 3 + 0] = ((i * 37) % 100) / 100 * 2.1 - 1.05;
      arr[i * 3 + 1] = ((i * 53) % 100) / 100 * 1.32 + 0.90;
      arr[i * 3 + 2] = -2.515 - (i % 3) * 0.012;
    }
    return arr;
  }, []);
  const weatherPointsRef = useRef<THREE.Points>(null);

  useEffect(() => {
    if (reducedMotion || atmosphere.weatherKind === 'none') return;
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
        if (atmosphere.weatherKind === 'rain') {
          arr[ix + 1] -= dt * 1.9 * speedFactor;
          arr[ix + 0] -= dt * 0.14;
          if (arr[ix + 1] < 0.90) {
            arr[ix + 1] = 2.22;
            arr[ix + 0] = (((i * 41) % 100) / 100) * 2.04 - 1.02;
          }
        } else if (
          atmosphere.weatherKind === 'petals' ||
          atmosphere.weatherKind === 'leaves' ||
          atmosphere.weatherKind === 'snow'
        ) {
          arr[ix + 1] -= dt * (atmosphere.weatherKind === 'snow' ? 0.26 : 0.32) * speedFactor;
          arr[ix + 0] += Math.sin(arr[ix + 1] * 4 + i) * dt * 0.16;
          if (arr[ix + 1] < 0.90) {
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
      case 'rain':
        return '#A5DBFF';
      case 'petals':
        return '#F9B8CB';
      case 'snow':
        return '#F0F9FF';
      case 'leaves':
        return '#F59E0B';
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

  const isDoorHighlighted = hoveredTarget === 'door' || focusTarget === 'door';

  const handleDoorPointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
    onHoverTarget('door');
  };

  const handleDoorPointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'auto';
    onHoverTarget(null);
  };

  const handleDoorClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelectTarget('door');
  };

  return (
    <group name="bedroom-architecture">
      {/* HARDWOOD FLOOR */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial map={floorTex} roughness={0.68} metalness={0.04} />
      </mesh>

      {/* WOVEN AREA RUG */}
      <mesh position={[0.14, 0.008, 0.28]} receiveShadow>
        <boxGeometry args={[2.16, 0.016, 1.66]} />
        <meshStandardMaterial map={rugTex} roughness={0.94} metalness={0.0} />
      </mesh>
      <mesh position={[0.14, 0.017, 0.28]} receiveShadow>
        <boxGeometry args={[1.98, 0.003, 1.48]} />
        <meshStandardMaterial color={atmosphere.isNight ? '#3B364A' : '#CFC7BC'} roughness={0.95} />
      </mesh>

      {/* LEFT WALL (x = -halfW) */}
      <mesh position={[-halfW, height / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[depth, height]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>

      {/* RIGHT WALL (x = +halfW) */}
      <mesh position={[halfW, height / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[depth, height]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>

      {/* CEILING */}
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={atmosphere.ceilingTint} roughness={0.92} />
      </mesh>

      {/* BACK WALL SPLIT AROUND LARGE WINDOW OPENING (z = -halfD) */}
      {/* Lower section beneath window */}
      <mesh position={[0, winBottom / 2, -halfD]} receiveShadow>
        <planeGeometry args={[width, winBottom]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>
      {/* Upper header above window */}
      <mesh position={[0, winTop + (height - winTop) / 2, -halfD]} receiveShadow>
        <planeGeometry args={[width, height - winTop]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>
      {/* Left pier beside window */}
      <mesh position={[(-halfW + winLeft) / 2, win.y, -halfD]} receiveShadow>
        <planeGeometry args={[winLeft - -halfW, win.height]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>
      {/* Right pier beside window */}
      <mesh position={[(winRight + halfW) / 2, win.y, -halfD]} receiveShadow>
        <planeGeometry args={[halfW - winRight, win.height]} />
        <meshStandardMaterial color={atmosphere.wallColor} roughness={0.88} />
      </mesh>

      {/* BASEBOARD TRIM (Left around door/shelves, Back, Right) */}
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

      {/* LARGE BACK WALL WINDOW (ENVIRONMENTAL) */}
      <group name="back-wall-window" position={[win.x, win.y, -halfD]}>
        {/* Exterior Sky Backdrop */}
        <mesh position={[0, 0, -0.09]}>
          <planeGeometry args={[win.width + 0.18, win.height + 0.14]} />
          <meshBasicMaterial map={skyBundle.texture} toneMapped={false} />
        </mesh>

        {/* Window Glass Pane */}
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

        {/* Outer Window Frame */}
        {/* Top casing */}
        <mesh position={[0, win.height / 2 + 0.02, 0.02]} castShadow>
          <boxGeometry args={[win.width + 0.12, 0.07, 0.08]} />
          <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.55} />
        </mesh>
        {/* Deep window sill */}
        <mesh position={[0, -win.height / 2 - 0.022, 0.05]} castShadow receiveShadow>
          <boxGeometry args={[win.width + 0.16, 0.05, 0.14]} />
          <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.52} />
        </mesh>
        {/* Left jamb */}
        <mesh position={[-win.width / 2 - 0.025, 0, 0.02]} castShadow>
          <boxGeometry args={[0.06, win.height, 0.08]} />
          <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.55} />
        </mesh>
        {/* Right jamb */}
        <mesh position={[win.width / 2 + 0.025, 0, 0.02]} castShadow>
          <boxGeometry args={[0.06, win.height, 0.08]} />
          <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.55} />
        </mesh>
        {/* Center & Side Mullions */}
        <mesh position={[0, 0, 0.008]}>
          <boxGeometry args={[0.036, win.height - 0.02, 0.04]} />
          <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.18, 0.008]}>
          <boxGeometry args={[win.width - 0.02, 0.028, 0.036]} />
          <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.55} />
        </mesh>

        {/* Curtain Rod & Tied-Back Side Curtains (Clean Framing) */}
        <mesh position={[0, win.height / 2 + 0.12, 0.075]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, win.width + 0.56, 12]} />
          <meshStandardMaterial color="#4B4854" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[-win.width / 2 - 0.16, -0.06, 0.068]} castShadow>
          <boxGeometry args={[0.24, win.height + 0.30, 0.05]} />
          <meshStandardMaterial color={atmosphere.isNight ? '#34364A' : '#C9C2BA'} roughness={0.92} />
        </mesh>
        <mesh position={[win.width / 2 + 0.16, -0.06, 0.068]} castShadow>
          <boxGeometry args={[0.24, win.height + 0.30, 0.05]} />
          <meshStandardMaterial color={atmosphere.isNight ? '#34364A' : '#C9C2BA'} roughness={0.92} />
        </mesh>
      </group>

      {/* EXTERIOR WINDOW WEATHER PARTICLES */}
      {atmosphere.weatherKind !== 'none' && (
        <points ref={weatherPointsRef}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[weatherPositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            color={weatherColor}
            size={atmosphere.weatherKind === 'rain' ? 0.022 : 0.03}
            transparent
            opacity={atmosphere.weatherKind === 'stars' ? 0.65 : 0.8}
            sizeAttenuation
            depthWrite={false}
          />
        </points>
      )}

      {/* DOOR ON UPPER PART OF LEFT WALL */}
      <group
        name="bedroom-door"
        position={[ROOM_LAYOUT.door.x, 0, ROOM_LAYOUT.door.z]}
        rotation={[0, Math.PI / 2, 0]}
        onPointerOver={handleDoorPointerOver}
        onPointerOut={handleDoorPointerOut}
        onClick={handleDoorClick}
      >
        {/* Timber Door Frame */}
        <mesh position={[-ROOM_LAYOUT.door.width / 2 - 0.03, ROOM_LAYOUT.door.height / 2, 0.02]} castShadow>
          <boxGeometry args={[0.06, ROOM_LAYOUT.door.height + 0.04, 0.07]} />
          <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.55} />
        </mesh>
        <mesh position={[ROOM_LAYOUT.door.width / 2 + 0.03, ROOM_LAYOUT.door.height / 2, 0.02]} castShadow>
          <boxGeometry args={[0.06, ROOM_LAYOUT.door.height + 0.04, 0.07]} />
          <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.55} />
        </mesh>
        <mesh position={[0, ROOM_LAYOUT.door.height + 0.03, 0.02]} castShadow>
          <boxGeometry args={[ROOM_LAYOUT.door.width + 0.12, 0.06, 0.07]} />
          <meshStandardMaterial color={atmosphere.wallTrimColor} roughness={0.55} />
        </mesh>

        {/* Door Leaf */}
        <mesh position={[0, ROOM_LAYOUT.door.height / 2, 0.015]} castShadow receiveShadow>
          <boxGeometry args={[ROOM_LAYOUT.door.width, ROOM_LAYOUT.door.height, 0.04]} />
          <meshStandardMaterial
            map={trimWoodTex}
            color={isDoorHighlighted ? '#E5CBB0' : '#D2B494'}
            emissive={isDoorHighlighted ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={isDoorHighlighted ? 0.18 : 0}
            roughness={0.62}
          />
        </mesh>

        {/* Recessed Door Panels */}
        <mesh position={[0, 1.48, 0.037]}>
          <boxGeometry args={[0.58, 0.68, 0.008]} />
          <meshStandardMaterial color="#B58E68" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.58, 0.037]}>
          <boxGeometry args={[0.58, 0.72, 0.008]} />
          <meshStandardMaterial color="#B58E68" roughness={0.68} />
        </mesh>

        {/* Door Lever Handle */}
        <mesh position={[0.32, 1.02, 0.048]} castShadow>
          <boxGeometry args={[0.045, 0.12, 0.016]} />
          <meshStandardMaterial color="#C8C4BC" metalness={0.82} roughness={0.26} />
        </mesh>
        <mesh position={[0.27, 1.02, 0.075]} castShadow>
          <boxGeometry args={[0.11, 0.022, 0.024]} />
          <meshStandardMaterial color="#D6D3CD" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
};
