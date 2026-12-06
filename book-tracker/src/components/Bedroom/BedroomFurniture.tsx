import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useThree } from '@react-three/fiber';
import type { BedroomAtmosphereProfile } from './bedroomAtmosphere';
import type { BedroomFocusTarget } from './bedroomTypes';
import { ROOM_LAYOUT } from './bedroomTypes';
import {
  BookMonitorScreenPayload,
  createFabricTexture,
  createFurnitureWoodTexture,
  drawBookMonitorScreenCanvas,
} from './bedroomMaterials';

interface BedroomFurnitureProps {
  atmosphere: BedroomAtmosphereProfile;
  monitorData: BookMonitorScreenPayload;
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

  const deskWoodTex = useMemo(() => createFurnitureWoodTexture('#B6895E', '#8F6540'), []);
  const shelfWoodTex = useMemo(() => createFurnitureWoodTexture('#AC7E54', '#865C38'), []);
  const duvetTex = useMemo(
    () =>
      createFabricTexture(
        atmosphere.isNight ? '#3D425B' : '#E9E6F2',
        atmosphere.isNight ? '#2B2F42' : '#CFCADE'
      ),
    [atmosphere.isNight]
  );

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
    drawBookMonitorScreenCanvas(monitorBundle.canvas, monitorData);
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

  // Instanced books inside the two wall-mounted 6-compartment bookshelves (12 compartments total)
  const booksInstancedRef = useRef<THREE.InstancedMesh>(null);
  const totalBookInstances = useMemo(() => 12 * 7, []);

  useEffect(() => {
    const mesh = booksInstancedRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const shelves = [
      { unit: ROOM_LAYOUT.bookshelfLeft, seed: 1 },
      { unit: ROOM_LAYOUT.bookshelfRight, seed: 19 },
    ];

    // Wall shelf center Y = 1.34, height = 0.78 ->
    // Bottom shelf inner surface Y = 1.34 - 0.39 + 0.024 = 0.974
    // Upper shelf inner surface Y = 1.34 + 0.012 = 1.352
    const rowSurfaceY = [0.974, 1.352];
    const colOffsetZ = [-0.365, 0, 0.365];

    let idx = 0;
    shelves.forEach(({ unit, seed }) => {
      rowSurfaceY.forEach((surfaceY, rIdx) => {
        colOffsetZ.forEach((offsetZ, cIdx) => {
          const countInCompartment = 7;
          for (let b = 0; b < countInCompartment; b++) {
            const h = 0.21 + ((b * 13 + seed + rIdx * 5 + cIdx * 7) % 6) * 0.015;
            const thick = 0.028;
            const depth = 0.19 + ((b + cIdx) % 3) * 0.014;
            const startZ = unit.z + offsetZ - 0.105;
            const posZ = startZ + b * 0.032;
            const posX = unit.x + 0.015;

            dummy.position.set(posX, surfaceY + h / 2, posZ);
            const lean = b === countInCompartment - 1 && (rIdx + cIdx) % 2 === 0 ? -0.10 : 0;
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

  /**
   * Renders a WALL-MOUNTED horizontal landscape bookshelf with:
   * - width (1.14m) > height (0.78m)
   * - NO floor contact (bottom sits at y = 0.95m on the left wall)
   * - 6 compartments: 3 horizontally across top row + 3 horizontally across bottom row
   * - Visible steel wall-mounting brackets beneath the unit anchored to left wall
   */
  const renderWallMountedBookshelf = (
    cfg: { x: number; y: number; z: number; width: number; height: number; depth: number },
    target: 'bookshelf_left' | 'bookshelf_right',
    name: string
  ) => {
    const highlighted = isActive(target);
    const tint = highlighted ? '#DEC2A2' : '#C69E76';
    const emissive = highlighted ? atmosphere.accentHex : '#000000';
    const emissiveIntensity = highlighted ? 0.16 : 0;
    const halfH = cfg.height / 2;
    const halfW = cfg.width / 2;
    const halfD = cfg.depth / 2;

    return (
      <group
        name={name}
        position={[cfg.x, cfg.y, cfg.z]}
        {...bindInteractive(target)}
      >
        {/* Solid Back Board flush with Left Wall */}
        <mesh position={[-halfD + 0.01, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.02, cfg.height, cfg.width]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.7}
          />
        </mesh>

        {/* Top Horizontal Board */}
        <mesh position={[0, halfH - 0.012, 0]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth, 0.024, cfg.width]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.62}
          />
        </mesh>

        {/* Bottom Horizontal Board */}
        <mesh position={[0, -halfH + 0.012, 0]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth, 0.024, cfg.width]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.62}
          />
        </mesh>

        {/* Center Horizontal Divider splitting Top Row (3 compartments) & Bottom Row (3 compartments) */}
        <mesh position={[0.004, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth - 0.012, 0.024, cfg.width - 0.04]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.64}
          />
        </mesh>

        {/* Outer Left & Right Vertical Frame Sides */}
        <mesh position={[0, 0, -halfW + 0.012]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth, cfg.height, 0.024]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.62}
          />
        </mesh>
        <mesh position={[0, 0, halfW - 0.012]} castShadow receiveShadow>
          <boxGeometry args={[cfg.depth, cfg.height, 0.024]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.62}
          />
        </mesh>

        {/* 2 Interior Vertical Dividers -> 3 Top Compartments + 3 Bottom Compartments = 6 Total */}
        {[-0.185, 0.185].map((divZ) => (
          <React.Fragment key={divZ}>
            {/* Bottom Row Vertical Divider */}
            <mesh position={[0.004, -halfH / 2 + 0.006, divZ]} castShadow receiveShadow>
              <boxGeometry args={[cfg.depth - 0.02, halfH - 0.024, 0.022]} />
              <meshStandardMaterial
                map={shelfWoodTex}
                color={tint}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
                roughness={0.65}
              />
            </mesh>
            {/* Top Row Vertical Divider */}
            <mesh position={[0.004, halfH / 2 - 0.006, divZ]} castShadow receiveShadow>
              <boxGeometry args={[cfg.depth - 0.02, halfH - 0.024, 0.022]} />
              <meshStandardMaterial
                map={shelfWoodTex}
                color={tint}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
                roughness={0.65}
              />
            </mesh>
          </React.Fragment>
        ))}

        {/* Realistic L-Shaped Steel Wall-Mounting Brackets Anchored to Left Wall Underneath Unit */}
        {[-0.41, 0.41].map((bz) => (
          <group key={bz} position={[-halfD + 0.01, -halfH - 0.002, bz]}>
            {/* Vertical wall plate */}
            <mesh position={[0.008, -0.055, 0]} castShadow>
              <boxGeometry args={[0.016, 0.11, 0.032]} />
              <meshStandardMaterial color="#3B3D47" metalness={0.78} roughness={0.32} />
            </mesh>
            {/* Horizontal support arm */}
            <mesh position={[0.10, -0.01, 0]} castShadow>
              <boxGeometry args={[0.20, 0.016, 0.032]} />
              <meshStandardMaterial color="#3B3D47" metalness={0.78} roughness={0.32} />
            </mesh>
            {/* Diagonal gusset strut */}
            <mesh position={[0.065, -0.045, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
              <boxGeometry args={[0.014, 0.11, 0.024]} />
              <meshStandardMaterial color="#4B4E5B" metalness={0.75} roughness={0.35} />
            </mesh>
          </group>
        ))}

        {/* Invisible unified hit volume for crisp clicking */}
        <mesh position={[0.02, 0, 0]} visible={false}>
          <boxGeometry args={[cfg.depth + 0.06, cfg.height + 0.04, cfg.width + 0.04]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </group>
    );
  };

  // Drawer cabinet with EXACTLY two drawers (upper + lower)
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
          BACK WALL DESK DIRECTLY UNDERNEATH WINDOW
          - Large Tabletop
          - Left & Right Drawer Cabinets (2 drawers each: upper + lower)
          - Central Computer Monitor + Keyboard + Mouse + Lamp + Chair
         ===================================================================== */}
      <group name="bedroom-desk">
        <mesh position={[desk.x, desk.topY, desk.z]} castShadow receiveShadow>
          <boxGeometry args={[desk.topWidth, desk.topThickness, desk.topDepth]} />
          <meshStandardMaterial map={deskWoodTex} color="#C79E74" roughness={0.56} />
        </mesh>

        {renderDrawerCabinet(desk.leftCabinetX, 'drawer_left_upper', 'drawer_left_lower', 'left-drawer-cabinet')}
        {renderDrawerCabinet(desk.rightCabinetX, 'drawer_right_upper', 'drawer_right_lower', 'right-drawer-cabinet')}

        <mesh position={[0, desk.topY + desk.topThickness / 2 + 0.003, desk.z + 0.14]} receiveShadow>
          <boxGeometry args={[0.74, 0.006, 0.34]} />
          <meshStandardMaterial color={atmosphere.isNight ? '#2B2B3A' : '#3C3D4A'} roughness={0.86} />
        </mesh>

        <mesh position={[-0.06, desk.topY + desk.topThickness / 2 + 0.013, desk.z + 0.13]} castShadow>
          <boxGeometry args={[0.34, 0.014, 0.12]} />
          <meshStandardMaterial color="#252630" roughness={0.45} metalness={0.25} />
        </mesh>

        <mesh position={[0.22, desk.topY + desk.topThickness / 2 + 0.016, desk.z + 0.14]} castShadow>
          <boxGeometry args={[0.06, 0.022, 0.095]} />
          <meshStandardMaterial color="#252630" roughness={0.42} metalness={0.25} />
        </mesh>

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

        <group
          name="desk-computer-monitor"
          position={[monitor.x, monitor.y, monitor.z]}
          {...bindInteractive('monitor')}
        >
          <mesh position={[0, 0.01, -0.02]} castShadow>
            <boxGeometry args={[0.24, 0.016, 0.16]} />
            <meshStandardMaterial color="#B9BDC7" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.14, -0.06]} rotation={[-0.1, 0, 0]} castShadow>
            <boxGeometry args={[0.055, 0.25, 0.024]} />
            <meshStandardMaterial color="#9EA3AF" metalness={0.72} roughness={0.32} />
          </mesh>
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
          <mesh position={[0, 0.30, 0.026]}>
            <planeGeometry args={[0.70, 0.40]} />
            <meshBasicMaterial map={monitorBundle.texture} toneMapped={false} />
          </mesh>
        </group>

        <group position={[0.08, 0, desk.z + 0.56]} rotation={[0, Math.PI - 0.22, 0]}>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.06, 0.44]} />
            <meshStandardMaterial color={atmosphere.isNight ? '#373A4B' : '#4C4E5E'} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.72, -0.19]} rotation={[-0.1, 0, 0]} castShadow>
            <boxGeometry args={[0.42, 0.44, 0.05]} />
            <meshStandardMaterial color={atmosphere.isNight ? '#373A4B' : '#4C4E5E'} roughness={0.85} />
          </mesh>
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
          TWO SEPARATE WALL-MOUNTED LANDSCAPE BOOKSHELVES ON LEFT WALL
          - Floating cleanly above floor (bottomY = 0.95m)
          - Landscape orientation: width (1.14m) > height (0.78m)
          - 6 compartments each (3 upper horizontal + 3 lower horizontal)
         ===================================================================== */}
      {renderWallMountedBookshelf(bookshelfLeft, 'bookshelf_left', 'left-wall-bookshelf')}
      {renderWallMountedBookshelf(bookshelfRight, 'bookshelf_right', 'right-wall-bookshelf')}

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
          DESK (-Z) -> FEET (z = +0.07) -> BED -> PILLOWS & HEADBOARD (z = +2.05)
         ===================================================================== */}
      <group
        name="bedroom-bed"
        position={[bed.x, 0, bed.z]}
        {...bindInteractive('bed')}
      >
        {/* Four Solid Timber Legs */}
        {[
          [-bed.widthX / 2 + 0.07, -bed.lengthZ / 2 + 0.07],
          [bed.widthX / 2 - 0.07, -bed.lengthZ / 2 + 0.07],
          [-bed.widthX / 2 + 0.07, bed.lengthZ / 2 - 0.07],
          [bed.widthX / 2 - 0.07, bed.lengthZ / 2 - 0.07],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.11, lz]} castShadow>
            <boxGeometry args={[0.07, 0.22, 0.07]} />
            <meshStandardMaterial map={deskWoodTex} color="#9E744E" roughness={0.62} />
          </mesh>
        ))}

        {/* Bed Platform Frame */}
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[bed.widthX, 0.10, bed.lengthZ]} />
          <meshStandardMaterial
            map={deskWoodTex}
            color={bedActive ? '#D9BA99' : '#B48860'}
            emissive={bedActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={bedActive ? 0.14 : 0}
            roughness={0.62}
          />
        </mesh>

        {/* Slatted Headboard at FAR END (+Z, furthest away from desk) */}
        <group name="bed-headboard" position={[0, 0, bed.lengthZ / 2 - 0.035]}>
          {/* Left & Right Headboard Posts */}
          <mesh position={[-bed.widthX / 2 + 0.035, 0.42, 0]} castShadow>
            <boxGeometry args={[0.065, 0.84, 0.065]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={bedActive ? '#D9BA99' : '#AD8158'}
              emissive={bedActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={bedActive ? 0.16 : 0}
              roughness={0.6}
            />
          </mesh>
          <mesh position={[bed.widthX / 2 - 0.035, 0.42, 0]} castShadow>
            <boxGeometry args={[0.065, 0.84, 0.065]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={bedActive ? '#D9BA99' : '#AD8158'}
              emissive={bedActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={bedActive ? 0.16 : 0}
              roughness={0.6}
            />
          </mesh>
          {/* Top & Mid Horizontal Headboard Rails (slatted so pillows/mattress read clearly) */}
          <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
            <boxGeometry args={[bed.widthX, 0.11, 0.055]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={bedActive ? '#D9BA99' : '#AD8158'}
              emissive={bedActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={bedActive ? 0.16 : 0}
              roughness={0.6}
            />
          </mesh>
          <mesh position={[0, 0.59, 0]} castShadow receiveShadow>
            <boxGeometry args={[bed.widthX - 0.08, 0.09, 0.042]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={bedActive ? '#D9BA99' : '#AD8158'}
              emissive={bedActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={bedActive ? 0.16 : 0}
              roughness={0.62}
            />
          </mesh>
        </group>

        {/* Mattress spanning toward Desk (-Z) */}
        <mesh position={[0, 0.39, -0.025]} castShadow receiveShadow>
          <boxGeometry args={[bed.widthX - 0.08, 0.20, bed.lengthZ - 0.11]} />
          <meshStandardMaterial color="#F4F1EC" roughness={0.9} />
        </mesh>

        {/* Folded Duvet / Comforter on Foot / Mid Side facing Desk (-Z) */}
        <mesh position={[0, 0.43, -0.32]} castShadow receiveShadow>
          <boxGeometry args={[bed.widthX - 0.04, 0.16, bed.lengthZ * 0.65]} />
          <meshStandardMaterial
            map={duvetTex}
            emissive={bedActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={bedActive ? 0.12 : 0}
            roughness={0.92}
          />
        </mesh>

        {/* Two Cozy Pillows Against Headboard at Far End (+Z, furthest from Desk) */}
        {[-0.33, 0.33].map((px, idx) => (
          <mesh
            key={idx}
            position={[px, 0.54, bed.lengthZ / 2 - 0.30]}
            rotation={[0.24, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.52, 0.11, 0.34]} />
            <meshStandardMaterial color={atmosphere.isNight ? '#E7E5F0' : '#FAF8F5'} roughness={0.92} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
