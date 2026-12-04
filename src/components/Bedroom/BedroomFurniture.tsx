import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useThree } from '@react-three/fiber';
import type { BedroomAtmosphereProfile } from './bedroomAtmosphere';
import type { BedroomFocusTarget } from './bedroomTypes';
import { ROOM_LAYOUT } from './bedroomTypes';
import {
  createFabricTexture,
  createFurnitureWoodTexture,
  drawMonitorScreenCanvas,
  MonitorScreenPayload,
} from './bedroomMaterials';

interface BedroomFurnitureProps {
  atmosphere: BedroomAtmosphereProfile;
  monitorData: MonitorScreenPayload;
  hoveredTarget: BedroomFocusTarget | null;
  focusTarget: BedroomFocusTarget;
  onHoverTarget: (target: BedroomFocusTarget | null) => void;
  onSelectTarget: (target: Exclude<BedroomFocusTarget, 'overview'>) => void;
}

const BOOK_PALETTE = [
  '#7567C7',
  '#5D8AA8',
  '#C77B82',
  '#6D9B7C',
  '#D49B54',
  '#4A5568',
  '#9C6B98',
  '#E07A5F',
  '#3D5A80',
  '#81B29A',
];

export const BedroomFurniture: React.FC<BedroomFurnitureProps> = ({
  atmosphere,
  monitorData,
  hoveredTarget,
  focusTarget,
  onHoverTarget,
  onSelectTarget,
}) => {
  const { invalidate } = useThree();

  // Shared wood & textile textures
  const deskWoodTex = useMemo(() => createFurnitureWoodTexture('#B6895E', '#8F6540'), []);
  const shelfWoodTex = useMemo(() => createFurnitureWoodTexture('#AC7E54', '#865C38'), []);
  const duvetTex = useMemo(
    () => createFabricTexture(atmosphere.isNight ? '#3D425B' : '#E9E6F2', atmosphere.isNight ? '#2B2F42' : '#CFCADE'),
    [atmosphere.isNight]
  );

  // Live Monitor Screen CanvasTexture
  const monitorBundle = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 312;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { canvas, texture };
  }, []);

  useEffect(() => {
    drawMonitorScreenCanvas(monitorBundle.canvas, monitorData);
    monitorBundle.texture.needsUpdate = true;
    invalidate();
  }, [monitorData, monitorBundle, invalidate]);

  useEffect(() => {
    return () => {
      deskWoodTex.dispose();
      shelfWoodTex.dispose();
      duvetTex.dispose();
      monitorBundle.texture.dispose();
    };
  }, [deskWoodTex, shelfWoodTex, duvetTex, monitorBundle]);

  // Helper interaction bind
  const bindInteractive = (target: Exclude<BedroomFocusTarget, 'overview'>) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'pointer';
      onHoverTarget(target);
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'auto';
      onHoverTarget(null);
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onSelectTarget(target);
    },
  });

  const isActive = (target: Exclude<BedroomFocusTarget, 'overview'>) =>
    hoveredTarget === target || focusTarget === target;

  // Instanced anime/manga books across BOTH 6-compartment bookshelves (12 compartments total)
  const booksInstancedRef = useRef<THREE.InstancedMesh>(null);
  const totalBookInstances = useMemo(() => 12 * 8, []);

  useEffect(() => {
    const mesh = booksInstancedRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const shelves = [
      { unit: ROOM_LAYOUT.bookshelfLeft, seed: 1 },
      { unit: ROOM_LAYOUT.bookshelfRight, seed: 17 },
    ];

    // Each shelf has 2 rows (lower yBase=0.125, upper yBase=0.90) x 3 compartments along Z
    const rowY = [0.125, 0.90];
    const colZ = [-0.285, 0, 0.285];

    let idx = 0;
    shelves.forEach(({ unit, seed }) => {
      rowY.forEach((baseY, rIdx) => {
        colZ.forEach((offsetZ, cIdx) => {
          const countInCompartment = 8;
          for (let b = 0; b < countInCompartment; b++) {
            const h = 0.23 + ((b * 13 + seed + rIdx * 5 + cIdx * 7) % 7) * 0.015;
            const thick = 0.025;
            const depth = 0.19 + ((b + cIdx) % 3) * 0.014;
            const startZ = unit.z + offsetZ - 0.10;
            const posZ = startZ + b * 0.027;
            const posX = unit.x + 0.02;

            dummy.position.set(posX, baseY + h / 2, posZ);
            // Slight natural lean on the last book of alternating compartments
            const lean = b === countInCompartment - 1 && (rIdx + cIdx) % 2 === 0 ? -0.11 : 0;
            dummy.rotation.set(lean, 0, 0);
            dummy.scale.set(depth, h, thick);
            dummy.updateMatrix();
            mesh.setMatrixAt(idx, dummy.matrix);

            const hex = BOOK_PALETTE[(idx * 3 + seed + cIdx) % BOOK_PALETTE.length];
            color.set(hex);
            mesh.setColorAt(idx, color);
            idx++;
          }
        });
      });
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [invalidate]);

  const { desk, monitor, bookshelfLeft, bookshelfRight, bed } = ROOM_LAYOUT;

  // Render a single tall 6-compartment bookshelf (3 upper, 3 lower) facing +X
  const renderBookshelf = (
    cfg: { x: number; z: number; width: number; depth: number; height: number },
    target: 'bookshelf_library' | 'bookshelf_season',
    name: string
  ) => {
    const highlighted = isActive(target);
    const tint = highlighted ? '#DEC2A2' : '#C69E76';
    const emissive = highlighted ? atmosphere.accentHex : '#000000';
    const emissiveIntensity = highlighted ? 0.16 : 0;

    return (
      <group
        name={name}
        position={[cfg.x, 0, cfg.z]}
        {...bindInteractive(target)}
      >
        {/* Back panel */}
        <mesh position={[-cfg.depth / 2 + 0.012, cfg.height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.022, cfg.height, cfg.width]} />
          <meshStandardMaterial map={shelfWoodTex} color={tint} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.7} />
        </mesh>

        {/* Left & right outer side walls */}
        <mesh position={[0, cfg.height / 2, -cfg.width / 2 + 0.014]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth, cfg.height, 0.028]} />
          <meshStandardMaterial map={shelfWoodTex} color={tint} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.64} />
        </mesh>
        <mesh position={[0, cfg.height / 2, cfg.width / 2 - 0.014]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth, cfg.height, 0.028]} />
          <meshStandardMaterial map={shelfWoodTex} color={tint} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.64} />
        </mesh>

        {/* Bottom plinth base, Middle horizontal shelf, Top crown board */}
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth, 0.12, cfg.width - 0.02]} />
          <meshStandardMaterial map={shelfWoodTex} color={tint} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.64} />
        </mesh>
        <mesh position={[0, 0.885, 0]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth - 0.01, 0.03, cfg.width - 0.04]} />
          <meshStandardMaterial map={shelfWoodTex} color={tint} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.64} />
        </mesh>
        <mesh position={[0, cfg.height - 0.016, 0]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth + 0.01, 0.032, cfg.width + 0.01]} />
          <meshStandardMaterial map={shelfWoodTex} color={tint} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.64} />
        </mesh>

        {/* 2 Vertical interior dividers creating 3 upper + 3 lower = 6 compartments */}
        {[-0.142, 0.142].map((divZ) => (
          <React.Fragment key={divZ}>
            {/* Lower compartment divider */}
            <mesh position={[0.005, 0.495, divZ]} castShadow receiveShadow>
              <boxGeometry args={[cfg.depth - 0.03, 0.75, 0.022]} />
              <meshStandardMaterial map={shelfWoodTex} color={tint} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.65} />
            </mesh>
            {/* Upper compartment divider */}
            <mesh position={[0.005, 1.295, divZ]} castShadow receiveShadow>
              <boxGeometry args={[cfg.depth - 0.03, 0.79, 0.022]} />
              <meshStandardMaterial map={shelfWoodTex} color={tint} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.65} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Invisible raycast hit helper across compartment front for easy clicking */}
        <mesh position={[0.04, cfg.height / 2, 0]} visible={false}>
          <boxGeometry args={[cfg.depth + 0.05, cfg.height, cfg.width]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </group>
    );
  };

  // Render drawer cabinet with EXACTLY two drawers (upper + lower)
  const renderDrawerCabinet = (
    xPos: number,
    upperTarget: 'drawer_left_upper' | 'drawer_right_upper',
    lowerTarget: 'drawer_left_lower' | 'drawer_right_lower',
    name: string
  ) => {
    const upperHovered = isActive(upperTarget);
    const lowerHovered = isActive(lowerTarget);
    const upperPullOut = upperHovered ? 0.038 : 0;
    const lowerPullOut = lowerHovered ? 0.038 : 0;

    return (
      <group name={name} position={[xPos, 0, desk.z]}>
        {/* Outer Cabinet Shell */}
        <mesh position={[0, desk.cabinetHeight / 2, -0.01]} castShadow receiveShadow>
          <boxGeometry args={[desk.cabinetWidth, desk.cabinetHeight, desk.cabinetDepth]} />
          <meshStandardMaterial map={deskWoodTex} color="#BA8F66" roughness={0.65} />
        </mesh>

        {/* UPPER DRAWER (1 of 2) */}
        <group
          name={upperTarget}
          position={[0, 0.52, desk.cabinetDepth / 2 + 0.006 + upperPullOut]}
          {...bindInteractive(upperTarget)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[desk.cabinetWidth - 0.036, 0.27, 0.028]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={upperHovered ? '#DFC1A0' : '#CCA47C'}
              emissive={upperHovered ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={upperHovered ? 0.22 : 0}
              roughness={0.58}
            />
          </mesh>
          {/* Drawer handle */}
          <mesh position={[0, 0.03, 0.024]} castShadow>
            <boxGeometry args={[0.13, 0.018, 0.022]} />
            <meshStandardMaterial color="#D6D3CD" metalness={0.82} roughness={0.26} />
          </mesh>
        </group>

        {/* LOWER DRAWER (2 of 2) */}
        <group
          name={lowerTarget}
          position={[0, 0.21, desk.cabinetDepth / 2 + 0.006 + lowerPullOut]}
          {...bindInteractive(lowerTarget)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[desk.cabinetWidth - 0.036, 0.27, 0.028]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={lowerHovered ? '#DFC1A0' : '#CCA47C'}
              emissive={lowerHovered ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={lowerHovered ? 0.22 : 0}
              roughness={0.58}
            />
          </mesh>
          {/* Drawer handle */}
          <mesh position={[0, 0.03, 0.024]} castShadow>
            <boxGeometry args={[0.13, 0.018, 0.022]} />
            <meshStandardMaterial color="#D6D3CD" metalness={0.82} roughness={0.26} />
          </mesh>
        </group>
      </group>
    );
  };

  const monitorActive = isActive('monitor');
  const bedActive = isActive('bed');

  return (
    <group name="bedroom-furniture">
      {/* =====================================================================
          BACK WALL DESK UNDER WINDOW
          - Large Tabletop
          - Left Drawer Cabinet (2 drawers: upper + lower)
          - Right Drawer Cabinet (2 drawers: upper + lower)
          - Central Computer Monitor + Keyboard + Mouse + Lamp + Chair
         ===================================================================== */}
      <group name="bedroom-desk">
        {/* Large Tabletop */}
        <mesh position={[desk.x, desk.topY, desk.z]} castShadow receiveShadow>
          <boxGeometry args={[desk.topWidth, desk.topThickness, desk.topDepth]} />
          <meshStandardMaterial map={deskWoodTex} color="#C79E74" roughness={0.56} />
        </mesh>

        {/* Left & Right Drawer Cabinets (each with exactly 2 drawers) */}
        {renderDrawerCabinet(desk.leftCabinetX, 'drawer_left_upper', 'drawer_left_lower', 'left-drawer-cabinet')}
        {renderDrawerCabinet(desk.rightCabinetX, 'drawer_right_upper', 'drawer_right_lower', 'right-drawer-cabinet')}

        {/* Desk Mat */}
        <mesh position={[0, desk.topY + desk.topThickness / 2 + 0.003, desk.z + 0.14]} receiveShadow>
          <boxGeometry args={[0.74, 0.006, 0.34]} />
          <meshStandardMaterial color={atmosphere.isNight ? '#2B2B3A' : '#3C3D4A'} roughness={0.86} />
        </mesh>

        {/* Keyboard */}
        <mesh position={[-0.06, desk.topY + desk.topThickness / 2 + 0.013, desk.z + 0.13]} castShadow>
          <boxGeometry args={[0.34, 0.014, 0.12]} />
          <meshStandardMaterial color="#252630" roughness={0.45} metalness={0.25} />
        </mesh>

        {/* Mouse */}
        <mesh position={[0.22, desk.topY + desk.topThickness / 2 + 0.016, desk.z + 0.14]} castShadow>
          <boxGeometry args={[0.06, 0.022, 0.095]} />
          <meshStandardMaterial color="#252630" roughness={0.42} metalness={0.25} />
        </mesh>

        {/* Compact Desk Lamp (Back-left corner) */}
        <group position={[-0.76, desk.topY + desk.topThickness / 2, desk.z - 0.19]}>
          <mesh position={[0, 0.012, 0]} castShadow>
            <cylinderGeometry args={[0.065, 0.072, 0.024, 16]} />
            <meshStandardMaterial color="#3A3844" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.15, -0.02]} rotation={[0.18, 0, 0]} castShadow>
            <cylinderGeometry args={[0.009, 0.009, 0.28, 8]} />
            <meshStandardMaterial color="#3A3844" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0.02, 0.27, 0.03]} rotation={[0.55, 0, -0.15]} castShadow>
            <coneGeometry args={[0.068, 0.10, 16]} />
            <meshStandardMaterial
              color="#4B4759"
              emissive="#FFD093"
              emissiveIntensity={atmosphere.lampGlowIntensity * 0.25}
              roughness={0.48}
            />
          </mesh>
        </group>

        {/* CENTRAL COMPUTER MONITOR */}
        <group
          name="desk-computer-monitor"
          position={[monitor.x, monitor.y, monitor.z]}
          {...bindInteractive('monitor')}
        >
          {/* Aluminum Base */}
          <mesh position={[0, 0.01, -0.02]} castShadow>
            <boxGeometry args={[0.24, 0.016, 0.16]} />
            <meshStandardMaterial color="#B9BDC7" metalness={0.75} roughness={0.3} />
          </mesh>
          {/* Stand Neck */}
          <mesh position={[0, 0.14, -0.06]} rotation={[-0.1, 0, 0]} castShadow>
            <boxGeometry args={[0.055, 0.25, 0.024]} />
            <meshStandardMaterial color="#9EA3AF" metalness={0.72} roughness={0.32} />
          </mesh>
          {/* Display Bezel Chassis */}
          <mesh position={[0, 0.30, 0.01]} castShadow>
            <boxGeometry args={[0.74, 0.44, 0.028]} />
            <meshStandardMaterial
              color={monitorActive ? '#26293B' : '#1B1C24'}
              emissive={monitorActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={monitorActive ? 0.28 : 0}
              roughness={0.35}
              metalness={0.45}
            />
          </mesh>
          {/* Live Anime Tracker Screen Plane */}
          <mesh position={[0, 0.30, 0.026]}>
            <planeGeometry args={[0.70, 0.40]} />
            <meshBasicMaterial map={monitorBundle.texture} toneMapped={false} />
          </mesh>
        </group>

        {/* Tucked Ergonomic Bedroom Desk Chair */}
        <group position={[0.08, 0, desk.z + 0.56]} rotation={[0, Math.PI - 0.22, 0]}>
          {/* Seat */}
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.06, 0.44]} />
            <meshStandardMaterial color={atmosphere.isNight ? '#373A4B' : '#4C4E5E'} roughness={0.85} />
          </mesh>
          {/* Backrest */}
          <mesh position={[0, 0.72, -0.19]} rotation={[-0.1, 0, 0]} castShadow>
            <boxGeometry args={[0.42, 0.44, 0.05]} />
            <meshStandardMaterial color={atmosphere.isNight ? '#373A4B' : '#4C4E5E'} roughness={0.85} />
          </mesh>
          {/* Center Stem & Base */}
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.026, 0.026, 0.34, 10]} />
            <meshStandardMaterial color="#2C2D36" metalness={0.7} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.06, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.26, 0.032, 5]} />
            <meshStandardMaterial color="#2C2D36" metalness={0.7} roughness={0.32} />
          </mesh>
        </group>
      </group>

      {/* =====================================================================
          TWO SEPARATE TALL BOOKSHELVES ALONG LEFT SIDE (6 COMPARTMENTS EACH)
          - Left Bookshelf: Anime Collection / Library
          - Right Bookshelf: Seasonal Collection
         ===================================================================== */}
      {renderBookshelf(bookshelfLeft, 'bookshelf_library', 'left-bookshelf-unit')}
      {renderBookshelf(bookshelfRight, 'bookshelf_season', 'right-bookshelf-unit')}

      {/* Single InstancedMesh for all anime/manga volumes across the 12 compartments */}
      <instancedMesh
        ref={booksInstancedRef}
        args={[undefined, undefined, totalBookInstances]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.72} metalness={0.05} />
      </instancedMesh>

      {/* =====================================================================
          LARGE BED IN LOWER-RIGHT AREA
         ===================================================================== */}
      <group
        name="bedroom-bed"
        position={[bed.x, 0, bed.z]}
        {...bindInteractive('bed')}
      >
        {/* Solid Wood Legs */}
        {[
          [-bed.length / 2 + 0.07, -bed.width / 2 + 0.07],
          [bed.length / 2 - 0.07, -bed.width / 2 + 0.07],
          [-bed.length / 2 + 0.07, bed.width / 2 - 0.07],
          [bed.length / 2 - 0.07, bed.width / 2 - 0.07],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.11, lz]} castShadow>
            <boxGeometry args={[0.07, 0.22, 0.07]} />
            <meshStandardMaterial map={deskWoodTex} color="#9E744E" roughness={0.62} />
          </mesh>
        ))}

        {/* Platform Frame */}
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[bed.length, 0.10, bed.width]} />
          <meshStandardMaterial
            map={deskWoodTex}
            color={bedActive ? '#D9BA99' : '#B48860'}
            emissive={bedActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={bedActive ? 0.14 : 0}
            roughness={0.62}
          />
        </mesh>

        {/* Tall Headboard Against Right Wall */}
        <mesh position={[bed.length / 2 - 0.04, 0.62, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.07, 0.92, bed.width + 0.04]} />
          <meshStandardMaterial
            map={deskWoodTex}
            color={bedActive ? '#D9BA99' : '#AD8158'}
            emissive={bedActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={bedActive ? 0.16 : 0}
            roughness={0.60}
          />
        </mesh>

        {/* Mattress */}
        <mesh position={[-0.03, 0.39, 0]} castShadow receiveShadow>
          <boxGeometry args={[bed.length - 0.10, 0.20, bed.width - 0.08]} />
          <meshStandardMaterial color="#F4F1EC" roughness={0.90} />
        </mesh>

        {/* Folded Duvet / Comforter Cover */}
        <mesh position={[-0.24, 0.43, 0]} castShadow receiveShadow>
          <boxGeometry args={[bed.length * 0.68, 0.16, bed.width - 0.04]} />
          <meshStandardMaterial
            map={duvetTex}
            emissive={bedActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={bedActive ? 0.12 : 0}
            roughness={0.92}
          />
        </mesh>

        {/* Two Cozy Pillows near Headboard */}
        {[-0.35, 0.35].map((pz, idx) => (
          <mesh
            key={idx}
            position={[bed.length / 2 - 0.30, 0.54, pz]}
            rotation={[0, 0, -0.22]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.36, 0.11, 0.56]} />
            <meshStandardMaterial color={atmosphere.isNight ? '#E7E5F0' : '#FAF8F5'} roughness={0.92} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
