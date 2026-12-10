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
  '#C75B78', // dusty sakura
  '#6D8B74', // matcha sage
  '#5D7C99', // slate indigo
  '#C49855', // warm brass
  '#B66E53', // terracotta
  '#7D6B91', // muted plum
  '#4A6058', // deep pine
  '#D4A574', // linen tan
  '#8C5863', // plum bark
  '#81A18F', // celadon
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

  const deskWoodTex = useMemo(
    () => createFurnitureWoodTexture('#BD9064', '#946942'),
    []
  );
  const shelfWoodTex = useMemo(
    () => createFurnitureWoodTexture('#B5865B', '#8E623C'),
    []
  );
  const duvetTex = useMemo(
    () =>
      createFabricTexture(
        atmosphere.isNight ? '#3D425B' : '#F4ECE2',
        atmosphere.isNight ? '#2B2F42' : '#DED2C4'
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

  // Instanced books across the 4 Left-Wall independent shelves:
  // (2 columns * 2 tiers * 6 compartments * 6 books = 144 instanced books in a single draw call)
  const booksInstancedRef = useRef<THREE.InstancedMesh>(null);
  const totalBookInstances = useMemo(() => 24 * 6, []);

  useEffect(() => {
    const mesh = booksInstancedRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const { bookshelfLeftColumn, bookshelfRightColumn } = ROOM_LAYOUT;
    let idx = 0;

    // Populate Left Wall 2x2 Connected Bookshelf Installation
    const leftColumns = [
      { cfg: bookshelfLeftColumn, seed: 3 },
      { cfg: bookshelfRightColumn, seed: 23 },
    ];
    const colOffsetsLeft = [-0.365, 0, 0.365];

    leftColumns.forEach(({ cfg, seed }) => {
      [cfg.lowerY, cfg.upperY].forEach((tierCenterY, tIdx) => {
        const halfH = cfg.tierHeight / 2;
        const innerRowSurfaceY = [
          tierCenterY - halfH + 0.024,
          tierCenterY + 0.011,
        ];
        innerRowSurfaceY.forEach((surfaceY, rIdx) => {
          colOffsetsLeft.forEach((offsetZ, cIdx) => {
            const count = 6;
            for (let b = 0; b < count; b++) {
              const h =
                0.20 + ((b * 13 + seed + tIdx * 11 + rIdx * 5 + cIdx * 7) % 6) * 0.014;
              const thick = 0.03;
              const depth = 0.185 + ((b + cIdx) % 3) * 0.014;
              const startZ = cfg.z + offsetZ - 0.095;
              const posZ = startZ + b * 0.034;
              const posX = cfg.x + 0.014;

              dummy.position.set(posX, surfaceY + h / 2, posZ);
              const lean =
                b === count - 1 && (rIdx + cIdx + tIdx) % 2 === 0 ? -0.09 : 0;
              dummy.rotation.set(lean, 0, 0);
              dummy.scale.set(depth, h, thick);
              dummy.updateMatrix();
              mesh.setMatrixAt(idx, dummy.matrix);

              color.set(BOOK_PALETTE[(idx * 3 + seed + tIdx) % BOOK_PALETTE.length]);
              mesh.setColorAt(idx, color);
              idx++;
            }
          });
        });
      });
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [invalidate]);

  const {
    desk,
    monitor,
    deskScanner,
    deskBooks,
    deskJournal,
    bookshelfLeftColumn,
    bookshelfRightColumn,
    wishlistDisplay,
    bed,
    bedsideTable,
  } = ROOM_LAYOUT;

  /**
   * Renders a single 6-compartment (3×2) wall-mounted bookshelf box
   */
  const renderShelfTierBox = (
    centerY: number,
    height: number,
    width: number,
    depth: number,
    tint: string,
    emissive: string,
    emissiveIntensity: number,
    options: { showBrackets?: boolean; showCrown?: boolean; wallSide: 'left' | 'right' }
  ) => {
    const halfH = height / 2;
    const halfW = width / 2;
    const halfD = depth / 2;
    const wallX = options.wallSide === 'left' ? -halfD + 0.01 : halfD - 0.01;
    const frontBias = options.wallSide === 'left' ? 0.004 : -0.004;
    const colDivOffset = width > 1.08 ? 0.185 : 0.168;

    return (
      <group position={[0, centerY, 0]}>
        {/* Solid Back Board flush with wall */}
        <mesh position={[wallX, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.02, height, width]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.7}
          />
        </mesh>

        {/* Top Board */}
        <mesh position={[0, halfH - 0.012, 0]} castShadow receiveShadow>
          <boxGeometry args={[depth, 0.024, width]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.62}
          />
        </mesh>

        {/* Optional Subtle Crown Molding Ledge on Upper Tier */}
        {options.showCrown && (
          <mesh position={[frontBias * 1.5, halfH + 0.008, 0]} castShadow>
            <boxGeometry args={[depth + 0.022, 0.016, width + 0.006]} />
            <meshStandardMaterial
              map={shelfWoodTex}
              color={tint}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
              roughness={0.58}
            />
          </mesh>
        )}

        {/* Bottom Board */}
        <mesh position={[0, -halfH + 0.012, 0]} castShadow receiveShadow>
          <boxGeometry args={[depth, 0.024, width]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.62}
          />
        </mesh>

        {/* Center Horizontal Divider */}
        <mesh position={[frontBias, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[depth - 0.012, 0.022, width - 0.04]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.64}
          />
        </mesh>

        {/* Outer Vertical Ends */}
        <mesh position={[0, 0, -halfW + 0.012]} castShadow receiveShadow>
          <boxGeometry args={[depth, height, 0.024]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.62}
          />
        </mesh>
        <mesh position={[0, 0, halfW - 0.012]} castShadow receiveShadow>
          <boxGeometry args={[depth, height, 0.024]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={tint}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            roughness={0.62}
          />
        </mesh>

        {/* Interior Vertical Dividers -> 3 Top + 3 Bottom Compartments */}
        {[-colDivOffset, colDivOffset].map((divZ) => (
          <React.Fragment key={divZ}>
            <mesh position={[frontBias, -halfH / 2 + 0.006, divZ]} castShadow>
              <boxGeometry args={[depth - 0.02, halfH - 0.024, 0.02]} />
              <meshStandardMaterial
                map={shelfWoodTex}
                color={tint}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
                roughness={0.65}
              />
            </mesh>
            <mesh position={[frontBias, halfH / 2 - 0.006, divZ]} castShadow>
              <boxGeometry args={[depth - 0.02, halfH - 0.024, 0.02]} />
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

        {/* Wall-Mounting Steel Brackets Underneath */}
        {options.showBrackets &&
          [-halfW * 0.72, halfW * 0.72].map((bz) => {
            const dir = options.wallSide === 'left' ? 1 : -1;
            return (
              <group key={bz} position={[wallX, -halfH - 0.002, bz]}>
                <mesh position={[0.008 * dir, -0.055, 0]} castShadow>
                  <boxGeometry args={[0.016, 0.11, 0.03]} />
                  <meshStandardMaterial color="#4A4542" metalness={0.75} roughness={0.34} />
                </mesh>
                <mesh position={[0.095 * dir, -0.01, 0]} castShadow>
                  <boxGeometry args={[0.19, 0.016, 0.03]} />
                  <meshStandardMaterial color="#4A4542" metalness={0.75} roughness={0.34} />
                </mesh>
                <mesh
                  position={[0.062 * dir, -0.045, 0]}
                  rotation={[0, 0, (Math.PI / 4) * dir]}
                  castShadow
                >
                  <boxGeometry args={[0.014, 0.11, 0.022]} />
                  <meshStandardMaterial color="#59534F" metalness={0.72} roughness={0.36} />
                </mesh>
              </group>
            );
          })}
      </group>
    );
  };

  /**
   * Renders a Left-Wall Connected Two-Tier Bookshelf Column where Upper and Lower tiers
   * remain visually cohesive while acting as independent selectable shelves.
   */
  const renderConnectedTwoTierColumn = (
    cfg: {
      x: number;
      upperY: number;
      lowerY: number;
      tierHeight: number;
      tierGap: number;
      z: number;
      width: number;
      depth: number;
    },
    upperTarget: 'bookshelf_top_left' | 'bookshelf_top_right',
    lowerTarget: 'bookshelf_bottom_left' | 'bookshelf_bottom_right',
    name: string
  ) => {
    const upperHighlighted = isActive(upperTarget);
    const lowerHighlighted = isActive(lowerTarget);

    return (
      <group name={name} position={[cfg.x, 0, cfg.z]}>
        {/* UPPER SHELF UNIT */}
        <group name={upperTarget} {...bindInteractive(upperTarget)}>
          {renderShelfTierBox(
            cfg.upperY,
            cfg.tierHeight,
            cfg.width,
            cfg.depth,
            upperHighlighted ? '#E5CBAE' : '#CEA780',
            upperHighlighted ? atmosphere.accentHex : '#000000',
            upperHighlighted ? 0.18 : 0,
            { showBrackets: true, showCrown: true, wallSide: 'left' }
          )}
          <mesh position={[0.02, cfg.upperY, 0]} visible={false}>
            <boxGeometry args={[cfg.depth + 0.06, cfg.tierHeight + 0.05, cfg.width]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>
        </group>

        {/* LOWER SHELF UNIT */}
        <group name={lowerTarget} {...bindInteractive(lowerTarget)}>
          {renderShelfTierBox(
            cfg.lowerY,
            cfg.tierHeight,
            cfg.width,
            cfg.depth,
            lowerHighlighted ? '#E5CBAE' : '#CEA780',
            lowerHighlighted ? atmosphere.accentHex : '#000000',
            lowerHighlighted ? 0.18 : 0,
            { showBrackets: true, showCrown: false, wallSide: 'left' }
          )}
          <mesh position={[0.02, cfg.lowerY, 0]} visible={false}>
            <boxGeometry args={[cfg.depth + 0.06, cfg.tierHeight + 0.05, cfg.width]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>
        </group>
      </group>
    );
  };

  /**
   * Renders a Drawer Cabinet with exactly two drawers (upper + lower)
   */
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
          <meshStandardMaterial map={deskWoodTex} color="#BD9268" roughness={0.64} />
        </mesh>

        {/* UPPER DRAWER */}
        <group
          name={upperTarget}
          position={[0, 0.52, desk.cabinetDepth / 2 + 0.006 + upperPullOut]}
          {...bindInteractive(upperTarget)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[desk.cabinetWidth - 0.036, 0.27, 0.028]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={upperHovered ? '#E5C6A4' : '#CFA880'}
              emissive={upperHovered ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={upperHovered ? 0.2 : 0}
              roughness={0.58}
            />
          </mesh>
          <mesh position={[0, 0.03, 0.024]} castShadow>
            <boxGeometry args={[0.13, 0.018, 0.022]} />
            <meshStandardMaterial color="#C8A96E" metalness={0.78} roughness={0.28} />
          </mesh>
        </group>

        {/* LOWER DRAWER */}
        <group
          name={lowerTarget}
          position={[0, 0.21, desk.cabinetDepth / 2 + 0.006 + lowerPullOut]}
          {...bindInteractive(lowerTarget)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[desk.cabinetWidth - 0.036, 0.27, 0.028]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={lowerHovered ? '#E5C6A4' : '#CFA880'}
              emissive={lowerHovered ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={lowerHovered ? 0.2 : 0}
              roughness={0.58}
            />
          </mesh>
          <mesh position={[0, 0.03, 0.024]} castShadow>
            <boxGeometry args={[0.13, 0.018, 0.022]} />
            <meshStandardMaterial color="#C8A96E" metalness={0.78} roughness={0.28} />
          </mesh>
        </group>
      </group>
    );
  };

  const monitorActive = isActive('monitor');
  const scannerActive = isActive('desk_scanner');
  const deskBooksActive = isActive('desk_books');
  const deskJournalActive = isActive('desk_journal');
  const wishlistActive = isActive('wishlist_display');
  const bedsideActive = isActive('bedside_table');
  const bedActive = isActive('bed');

  return (
    <group name="bedroom-furniture">
      {/* =====================================================================
          BACK WALL DESK DIRECTLY UNDERNEATH WINDOW
         ===================================================================== */}
      <group name="bedroom-desk">
        <mesh position={[desk.x, desk.topY, desk.z]} castShadow receiveShadow>
          <boxGeometry args={[desk.topWidth, desk.topThickness, desk.topDepth]} />
          <meshStandardMaterial map={deskWoodTex} color="#CBA37A" roughness={0.55} />
        </mesh>

        {renderDrawerCabinet(
          desk.leftCabinetX,
          'drawer_left_upper',
          'drawer_left_lower',
          'left-drawer-cabinet'
        )}
        {renderDrawerCabinet(
          desk.rightCabinetX,
          'drawer_right_upper',
          'drawer_right_lower',
          'right-drawer-cabinet'
        )}

        {/* Woven Desk Blotter */}
        <mesh position={[0, desk.topY + desk.topThickness / 2 + 0.003, desk.z + 0.13]} receiveShadow>
          <boxGeometry args={[0.72, 0.006, 0.34]} />
          <meshStandardMaterial
            color={atmosphere.isNight ? '#2B2B3A' : '#586B5D'}
            roughness={0.88}
          />
        </mesh>

        {/* Mechanical Keyboard & Mouse */}
        <mesh position={[-0.06, desk.topY + desk.topThickness / 2 + 0.013, desk.z + 0.12]} castShadow>
          <boxGeometry args={[0.34, 0.014, 0.12]} />
          <meshStandardMaterial
            color={atmosphere.isNight ? '#252630' : '#EAE4DC'}
            roughness={0.45}
            metalness={0.2}
          />
        </mesh>
        <mesh position={[0.22, desk.topY + desk.topThickness / 2 + 0.016, desk.z + 0.13]} castShadow>
          <boxGeometry args={[0.06, 0.022, 0.095]} />
          <meshStandardMaterial
            color={atmosphere.isNight ? '#252630' : '#EAE4DC'}
            roughness={0.42}
            metalness={0.2}
          />
        </mesh>

        {/* Brass Task Lamp */}
        <group position={[-0.78, desk.topY + desk.topThickness / 2, desk.z - 0.19]}>
          <mesh position={[0, 0.012, 0]} castShadow>
            <cylinderGeometry args={[0.062, 0.07, 0.024, 16]} />
            <meshStandardMaterial color="#B58E58" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.15, -0.02]} rotation={[0.18, 0, 0]} castShadow>
            <cylinderGeometry args={[0.009, 0.009, 0.28, 8]} />
            <meshStandardMaterial color="#B58E58" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0.02, 0.27, 0.03]} rotation={[0.55, 0, -0.15]} castShadow>
            <coneGeometry args={[0.068, 0.1, 16]} />
            <meshStandardMaterial
              color="#6E8272"
              emissive="#FFD6A0"
              emissiveIntensity={atmosphere.lampGlowIntensity * 0.28}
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
          <mesh position={[0, 0.01, -0.02]} castShadow>
            <boxGeometry args={[0.24, 0.016, 0.16]} />
            <meshStandardMaterial color="#C8C2BA" metalness={0.68} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.14, -0.06]} rotation={[-0.1, 0, 0]} castShadow>
            <boxGeometry args={[0.055, 0.25, 0.024]} />
            <meshStandardMaterial color="#B0AAA2" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.30, 0.01]} castShadow>
            <boxGeometry args={[0.74, 0.44, 0.028]} />
            <meshStandardMaterial
              color={monitorActive ? '#343038' : '#252229'}
              emissive={monitorActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={monitorActive ? 0.26 : 0}
              roughness={0.36}
              metalness={0.42}
            />
          </mesh>
          <mesh position={[0, 0.30, 0.026]}>
            <planeGeometry args={[0.7, 0.4]} />
            <meshBasicMaterial map={monitorBundle.texture} toneMapped={false} />
          </mesh>
        </group>

        {/* DESK BOOK SCANNER -> DEDICATED BARCODE & ISBN REGISTRATION STATION */}
        <group
          name="desk-book-scanner"
          position={[deskScanner.x, deskScanner.y, deskScanner.z]}
          rotation={[0, -0.26, 0]}
          {...bindInteractive('desk_scanner')}
        >
          {/* Weighted Cradle Base */}
          <mesh position={[0, 0.011, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.14, 0.022, 0.16]} />
            <meshStandardMaterial
              color={scannerActive ? '#3F3C46' : '#2C2A32'}
              emissive={scannerActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={scannerActive ? 0.2 : 0}
              roughness={0.44}
              metalness={0.35}
            />
          </mesh>
          {/* Matte Scan Platen Glass Insert */}
          <mesh position={[0, 0.023, 0.012]}>
            <boxGeometry args={[0.105, 0.004, 0.11]} />
            <meshStandardMaterial
              color={atmosphere.isNight ? '#384654' : '#DCE6EE'}
              roughness={0.22}
              metalness={0.18}
            />
          </mesh>
          {/* Angled Rear Neck Pillar */}
          <mesh position={[0, 0.088, -0.052]} rotation={[0.14, 0, 0]} castShadow>
            <boxGeometry args={[0.042, 0.135, 0.044]} />
            <meshStandardMaterial
              color={scannerActive ? '#47434F' : '#323039'}
              emissive={scannerActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={scannerActive ? 0.18 : 0}
              roughness={0.42}
              metalness={0.38}
            />
          </mesh>
          {/* Forward Overhang Scanner Head */}
          <mesh position={[0, 0.155, -0.008]} rotation={[0.18, 0, 0]} castShadow>
            <boxGeometry args={[0.068, 0.032, 0.112]} />
            <meshStandardMaterial
              color={scannerActive ? '#4E4958' : '#383540'}
              emissive={scannerActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={scannerActive ? 0.24 : 0}
              roughness={0.38}
              metalness={0.42}
            />
          </mesh>
          {/* Warm Crimson Laser Emitter Lens & Subtle Scan Line */}
          <mesh position={[0, 0.138, 0.025]}>
            <boxGeometry args={[0.046, 0.005, 0.018]} />
            <meshStandardMaterial
              color="#FF6B8A"
              emissive="#F43F5E"
              emissiveIntensity={scannerActive ? 1.15 : 0.45}
              roughness={0.2}
            />
          </mesh>
          {/* Subtle Brass Status Trim */}
          <mesh position={[0, 0.165, 0.044]}>
            <boxGeometry args={[0.048, 0.005, 0.006]} />
            <meshStandardMaterial color="#D6BA82" metalness={0.78} roughness={0.26} />
          </mesh>
          {/* Comfortable Hit Box */}
          <mesh position={[0, 0.09, 0]} visible={false}>
            <boxGeometry args={[0.20, 0.20, 0.22]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>
        </group>

        {/* STACKED BOOKS ON RIGHT SIDE OF DESK -> RECENT / UNASSIGNED VOLUMES */}
        <group
          name="desk-stacked-books"
          position={[deskBooks.x, deskBooks.y, deskBooks.z]}
          {...bindInteractive('desk_books')}
        >
          <mesh position={[0, 0.018, 0]} rotation={[0, 0.14, 0]} castShadow>
            <boxGeometry args={[0.24, 0.036, 0.17]} />
            <meshStandardMaterial
              color="#6D8B74"
              emissive={deskBooksActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={deskBooksActive ? 0.22 : 0}
              roughness={0.72}
            />
          </mesh>
          <mesh position={[-0.01, 0.052, 0.01]} rotation={[0, -0.08, 0]} castShadow>
            <boxGeometry args={[0.22, 0.032, 0.155]} />
            <meshStandardMaterial
              color="#C75B78"
              emissive={deskBooksActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={deskBooksActive ? 0.24 : 0}
              roughness={0.72}
            />
          </mesh>
          <mesh position={[0.01, 0.082, -0.005]} rotation={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[0.19, 0.028, 0.14]} />
            <meshStandardMaterial
              color="#FAF2E6"
              emissive={deskBooksActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={deskBooksActive ? 0.22 : 0}
              roughness={0.75}
            />
          </mesh>
          {/* Invisible comfortable click pad */}
          <mesh position={[0, 0.06, 0]} visible={false}>
            <boxGeometry args={[0.30, 0.14, 0.24]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>
        </group>

        {/* OPEN JOURNAL + CERAMIC CUP ON LEFT FRONT OF DESK -> JOURNAL & REVIEWS */}
        <group
          name="desk-reading-journal"
          position={[deskJournal.x, deskJournal.y, deskJournal.z]}
          {...bindInteractive('desk_journal')}
        >
          {/* Open Linen Cover */}
          <mesh position={[0, 0.005, 0]} rotation={[0, -0.18, 0]} castShadow>
            <boxGeometry args={[0.26, 0.01, 0.19]} />
            <meshStandardMaterial
              color="#8C6B4F"
              emissive={deskJournalActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={deskJournalActive ? 0.2 : 0}
              roughness={0.76}
            />
          </mesh>
          {/* Open Ivory Pages */}
          <mesh position={[-0.06, 0.013, 0]} rotation={[0, -0.18, 0.04]} castShadow>
            <boxGeometry args={[0.115, 0.012, 0.175]} />
            <meshStandardMaterial
              color="#FCF6EB"
              emissive={deskJournalActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={deskJournalActive ? 0.18 : 0}
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0.06, 0.013, 0.02]} rotation={[0, -0.18, -0.04]} castShadow>
            <boxGeometry args={[0.115, 0.012, 0.175]} />
            <meshStandardMaterial
              color="#FAF1E2"
              emissive={deskJournalActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={deskJournalActive ? 0.18 : 0}
              roughness={0.88}
            />
          </mesh>
          {/* Sakura Ribbon Bookmark */}
          <mesh position={[0.015, 0.02, 0.08]} rotation={[0, -0.18, 0]}>
            <boxGeometry args={[0.012, 0.004, 0.09]} />
            <meshStandardMaterial color="#C75B78" roughness={0.7} />
          </mesh>
          {/* Ceramic Matcha Teacup */}
          <mesh position={[-0.21, 0.036, -0.05]} castShadow>
            <cylinderGeometry args={[0.034, 0.026, 0.072, 14]} />
            <meshStandardMaterial color="#EFE7DB" roughness={0.48} />
          </mesh>
          <mesh position={[-0.04, 0.04, 0]} visible={false}>
            <boxGeometry args={[0.42, 0.12, 0.26]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>
        </group>

        {/* Wooden & Linen Desk Chair */}
        <group position={[0.08, 0, desk.z + 0.56]} rotation={[0, Math.PI - 0.22, 0]}>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.06, 0.44]} />
            <meshStandardMaterial
              color={atmosphere.isNight ? '#373A4B' : '#7D6A60'}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 0.72, -0.19]} rotation={[-0.1, 0, 0]} castShadow>
            <boxGeometry args={[0.42, 0.44, 0.05]} />
            <meshStandardMaterial
              color={atmosphere.isNight ? '#373A4B' : '#7D6A60'}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.026, 0.026, 0.34, 10]} />
            <meshStandardMaterial color="#3A3533" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.06, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.26, 0.032, 5]} />
            <meshStandardMaterial color="#3A3533" metalness={0.65} roughness={0.35} />
          </mesh>
        </group>
      </group>

      {/* =====================================================================
          LEFT-WALL 4 INDEPENDENT BOOKSHELVES (2x2 TIERED CABINETRY)
          Top-Left (z=+0.58 upper), Bottom-Left (z=+0.58 lower),
          Top-Right (z=-0.56 upper), Bottom-Right (z=-0.56 lower)
         ===================================================================== */}
      {renderConnectedTwoTierColumn(
        bookshelfLeftColumn,
        'bookshelf_top_left',
        'bookshelf_bottom_left',
        'left-wall-bookshelf-left-col'
      )}
      {renderConnectedTwoTierColumn(
        bookshelfRightColumn,
        'bookshelf_top_right',
        'bookshelf_bottom_right',
        'left-wall-bookshelf-right-col'
      )}

      {/* INSTANCED BOOKS ACROSS ALL 4 PHYSICAL BOOKSHELVES */}
      <instancedMesh
        ref={booksInstancedRef}
        args={[undefined, undefined, totalBookInstances]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.74} metalness={0.04} />
      </instancedMesh>

      {/* =====================================================================
          BACK-RIGHT WALL WISHLIST DISPLAY LEDGE -> WISHLIST & LOOKUP
         ===================================================================== */}
      <group
        name="wishlist-display-ledge"
        position={[wishlistDisplay.x, wishlistDisplay.y, wishlistDisplay.z]}
        {...bindInteractive('wishlist_display')}
      >
        {/* Oak Floating Picture Ledge */}
        <mesh position={[0, -0.11, 0]} castShadow receiveShadow>
          <boxGeometry args={[wishlistDisplay.width, 0.024, wishlistDisplay.depth]} />
          <meshStandardMaterial
            map={shelfWoodTex}
            color={wishlistActive ? '#E5CBAE' : '#C99F76'}
            emissive={wishlistActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={wishlistActive ? 0.18 : 0}
            roughness={0.62}
          />
        </mesh>
        <mesh position={[0, -0.09, wishlistDisplay.depth / 2 - 0.01]} castShadow>
          <boxGeometry args={[wishlistDisplay.width, 0.032, 0.016]} />
          <meshStandardMaterial map={shelfWoodTex} color="#B88E65" roughness={0.62} />
        </mesh>
        {/* 3 Upright Wishlist Volume Cards Resting on the Ledge */}
        {[-0.21, 0, 0.21].map((wx, i) => (
          <mesh
            key={wx}
            position={[wx, 0.02, -0.01]}
            rotation={[-0.12, 0, 0]}
            castShadow
          >
            <boxGeometry args={[0.16, 0.23, 0.016]} />
            <meshStandardMaterial
              color={i === 0 ? '#E8B8C6' : i === 1 ? '#6D8B74' : '#C49855'}
              emissive={wishlistActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={wishlistActive ? 0.22 : 0}
              roughness={0.68}
            />
          </mesh>
        ))}
        <mesh position={[0, 0, 0.02]} visible={false}>
          <boxGeometry
            args={[wishlistDisplay.width + 0.08, wishlistDisplay.height + 0.08, 0.22]}
          />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </group>

      {/* =====================================================================
          LOW OAK BEDSIDE NIGHTSTAND + CERAMIC LAMP -> ACTIVE READING & HISTORY
         ===================================================================== */}
      <group
        name="bedside-table"
        position={[bedsideTable.x, 0, bedsideTable.z]}
        {...bindInteractive('bedside_table')}
      >
        {/* Nightstand Legs */}
        {[
          [-0.17, -0.16],
          [0.17, -0.16],
          [-0.17, 0.16],
          [0.17, 0.16],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.11, lz]} castShadow>
            <boxGeometry args={[0.04, 0.22, 0.04]} />
            <meshStandardMaterial map={deskWoodTex} color="#A67C56" roughness={0.64} />
          </mesh>
        ))}
        {/* Cabinet Body */}
        <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
          <boxGeometry args={[bedsideTable.width, 0.26, bedsideTable.depth]} />
          <meshStandardMaterial
            map={deskWoodTex}
            color={bedsideActive ? '#E2C5A5' : '#C49A71'}
            emissive={bedsideActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={bedsideActive ? 0.16 : 0}
            roughness={0.62}
          />
        </mesh>
        {/* Ceramic Bedside Lamp */}
        <mesh position={[-0.08, 0.52, -0.06]} castShadow>
          <cylinderGeometry args={[0.046, 0.056, 0.10, 14]} />
          <meshStandardMaterial color="#EAE1D5" roughness={0.5} />
        </mesh>
        <mesh position={[-0.08, 0.64, -0.06]} castShadow>
          <cylinderGeometry args={[0.075, 0.105, 0.14, 16]} />
          <meshStandardMaterial
            color="#FCF5EA"
            emissive="#FFE1AC"
            emissiveIntensity={atmosphere.lampGlowIntensity * 0.42}
            roughness={0.85}
          />
        </mesh>
        {/* Bedside Reading Paperback */}
        <mesh position={[0.08, 0.484, 0.06]} rotation={[0, 0.26, 0]} castShadow>
          <boxGeometry args={[0.14, 0.026, 0.19]} />
          <meshStandardMaterial
            color="#C75B78"
            emissive={bedsideActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={bedsideActive ? 0.22 : 0}
            roughness={0.72}
          />
        </mesh>
        <mesh position={[0, 0.38, 0]} visible={false}>
          <boxGeometry args={[bedsideTable.width + 0.08, 0.76, bedsideTable.depth + 0.08]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </group>

      {/* =====================================================================
          LARGE BED IN LOWER-RIGHT AREA
         ===================================================================== */}
      <group
        name="bedroom-bed"
        position={[bed.x, 0, bed.z]}
        {...bindInteractive('bed')}
      >
        {[
          [-bed.widthX / 2 + 0.07, -bed.lengthZ / 2 + 0.07],
          [bed.widthX / 2 - 0.07, -bed.lengthZ / 2 + 0.07],
          [-bed.widthX / 2 + 0.07, bed.lengthZ / 2 - 0.07],
          [bed.widthX / 2 - 0.07, bed.lengthZ / 2 - 0.07],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.11, lz]} castShadow>
            <boxGeometry args={[0.07, 0.22, 0.07]} />
            <meshStandardMaterial map={deskWoodTex} color="#A67C56" roughness={0.62} />
          </mesh>
        ))}

        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[bed.widthX, 0.1, bed.lengthZ]} />
          <meshStandardMaterial
            map={deskWoodTex}
            color={bedActive ? '#DFC1A0' : '#BC9169'}
            emissive={bedActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={bedActive ? 0.14 : 0}
            roughness={0.62}
          />
        </mesh>

        {/* Slatted Oak Headboard */}
        <group name="bed-headboard" position={[0, 0, bed.lengthZ / 2 - 0.035]}>
          <mesh position={[-bed.widthX / 2 + 0.035, 0.42, 0]} castShadow>
            <boxGeometry args={[0.065, 0.84, 0.065]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={bedActive ? '#DFC1A0' : '#B58960'}
              emissive={bedActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={bedActive ? 0.16 : 0}
              roughness={0.6}
            />
          </mesh>
          <mesh position={[bed.widthX / 2 - 0.035, 0.42, 0]} castShadow>
            <boxGeometry args={[0.065, 0.84, 0.065]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={bedActive ? '#DFC1A0' : '#B58960'}
              emissive={bedActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={bedActive ? 0.16 : 0}
              roughness={0.6}
            />
          </mesh>
          <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
            <boxGeometry args={[bed.widthX, 0.11, 0.055]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={bedActive ? '#DFC1A0' : '#B58960'}
              emissive={bedActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={bedActive ? 0.16 : 0}
              roughness={0.6}
            />
          </mesh>
          <mesh position={[0, 0.59, 0]} castShadow receiveShadow>
            <boxGeometry args={[bed.widthX - 0.08, 0.09, 0.042]} />
            <meshStandardMaterial
              map={deskWoodTex}
              color={bedActive ? '#DFC1A0' : '#B58960'}
              emissive={bedActive ? atmosphere.accentHex : '#000000'}
              emissiveIntensity={bedActive ? 0.16 : 0}
              roughness={0.62}
            />
          </mesh>
        </group>

        {/* Mattress */}
        <mesh position={[0, 0.39, -0.025]} castShadow receiveShadow>
          <boxGeometry args={[bed.widthX - 0.08, 0.2, bed.lengthZ - 0.11]} />
          <meshStandardMaterial color="#FAF6F0" roughness={0.9} />
        </mesh>

        {/* Quilted Duvet */}
        <mesh position={[0, 0.43, -0.32]} castShadow receiveShadow>
          <boxGeometry args={[bed.widthX - 0.04, 0.16, bed.lengthZ * 0.65]} />
          <meshStandardMaterial
            map={duvetTex}
            emissive={bedActive ? atmosphere.accentHex : '#000000'}
            emissiveIntensity={bedActive ? 0.12 : 0}
            roughness={0.92}
          />
        </mesh>

        {/* Soft Accent Throw Blanket */}
        <mesh position={[0, 0.44, -0.76]} castShadow receiveShadow>
          <boxGeometry args={[bed.widthX - 0.02, 0.165, 0.38]} />
          <meshStandardMaterial
            color={atmosphere.isNight ? '#535A7A' : '#E3B8C5'}
            roughness={0.92}
          />
        </mesh>

        {/* Pillows */}
        {[-0.33, 0.33].map((px, idx) => (
          <mesh
            key={idx}
            position={[px, 0.54, bed.lengthZ / 2 - 0.3]}
            rotation={[0.24, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.52, 0.11, 0.34]} />
            <meshStandardMaterial
              color={atmosphere.isNight ? '#E7E5F0' : '#FFFBF5'}
              roughness={0.92}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};
