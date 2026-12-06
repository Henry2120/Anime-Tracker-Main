import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { BarChart3, BookOpen, DoorOpen, Library, Monitor } from 'lucide-react';
import type { EnrichedBookRecord } from '../../hooks/useLibraryData';
import type { BookshelfPosition, Shelf } from '../../types/domain';
import type { ComputerTab } from '../ArchiveComputerModal';
import type {
  AppTheme,
  CustomThemeConfig,
  RainIntensityLevel,
} from '../../../../src/types/theme';
import { resolveBedroomAtmosphere } from './bedroomAtmosphere';
import type { BedroomFocusTarget } from './bedroomTypes';
import { BedroomCameraRig } from './BedroomCameraRig';
import { BedroomLighting } from './BedroomLighting';
import { BedroomArchitecture } from './BedroomArchitecture';
import { BedroomFurniture } from './BedroomFurniture';
import { BedroomInteractionManager } from './BedroomInteractionManager';

export interface BedroomHomeSceneProps {
  books: EnrichedBookRecord[];
  shelves: Shelf[];
  activeTheme: AppTheme;
  customThemeConfig: CustomThemeConfig;
  rainIntensity: RainIntensityLevel;
  isOnline: boolean;
  syncing: boolean;
  onOpenComputer: (tab?: ComputerTab) => void;
  onInspectShelfView: (pos: BookshelfPosition) => void;
  onOpenBook: (workId: string) => void;
  onQuickAddBook: (mode: 'single' | 'batch', shelf?: BookshelfPosition) => void;
  onTriggerSync: () => void;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return false;
    const renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

export const BedroomHomeScene: React.FC<BedroomHomeSceneProps> = ({
  books,
  shelves,
  activeTheme,
  customThemeConfig,
  rainIntensity,
  isOnline,
  syncing,
  onOpenComputer,
  onInspectShelfView,
  onOpenBook,
  onQuickAddBook,
  onTriggerSync,
}) => {
  const [focusTarget, setFocusTarget] = useState<BedroomFocusTarget>('overview');
  const [hoveredTarget, setHoveredTarget] = useState<BedroomFocusTarget | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && focusTarget !== 'overview') {
        setFocusTarget('overview');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusTarget]);

  const atmosphere = useMemo(
    () => resolveBedroomAtmosphere(activeTheme, rainIntensity, customThemeConfig),
    [activeTheme, rainIntensity, customThemeConfig]
  );

  const monitorData = useMemo(() => {
    let readingCount = 0;
    let completedCount = 0;
    let wishlistCount = 0;
    for (const b of books) {
      const s = b.activeCycle?.status;
      if (s === 'currently_reading') readingCount++;
      else if (s === 'finished') completedCount++;
      else if (s === 'want_to_read' || b.wishlistCopiesCount > 0) wishlistCount++;
    }
    const recentTitles = books.slice(0, 3).map((b) => b.work.title);
    return {
      totalBooks: books.length,
      readingCount,
      completedCount,
      wishlistCount,
      accentHex: atmosphere.accentHex,
      recentTitles,
    };
  }, [books, atmosphere.accentHex]);

  const handleCreated = useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      gl.toneMapping = THREE.ACESFilmicToneMapping;
      gl.toneMappingExposure = atmosphere.isNight ? 1.04 : 1.0;

      const dom = gl.domElement;
      const onLost = (event: Event) => {
        event.preventDefault();
        setContextLost(true);
      };
      const onRestored = () => {
        setContextLost(false);
      };
      dom.addEventListener('webglcontextlost', onLost, false);
      dom.addEventListener('webglcontextrestored', onRestored, false);
    },
    [atmosphere.isNight]
  );

  if (webglUnavailable) {
    return (
      <section className="mx-auto my-6 w-full max-w-5xl rounded-2xl border border-[#E7E3DF]/20 bg-[#141A29] p-6 sm:p-8 text-[#F4EFE6] shadow-sm space-y-5">
        <div>
          <h2 className="text-xl font-bold">Personal Book Archive</h2>
          <p className="text-xs text-[#AEB9C9] mt-1">
            3D WebGL view is unavailable in this browser. Quick bedroom archive shortcuts remain active below.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => onOpenComputer('library')}
            className="p-3 rounded-xl border border-[#B49A67]/30 bg-[#1B2336] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Monitor className="h-4 w-4 text-[#D6BD8A]" />
            <span>Computer · Archive</span>
          </button>
          <button
            type="button"
            onClick={() => onInspectShelfView('left')}
            className="p-3 rounded-xl border border-[#B49A67]/30 bg-[#1B2336] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Library className="h-4 w-4 text-[#D6BD8A]" />
            <span>Left Shelf</span>
          </button>
          <button
            type="button"
            onClick={() => onInspectShelfView('right')}
            className="p-3 rounded-xl border border-[#B49A67]/30 bg-[#1B2336] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <BookOpen className="h-4 w-4 text-[#D6BD8A]" />
            <span>Right Shelf</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenComputer('stats')}
            className="p-3 rounded-xl border border-[#B49A67]/30 bg-[#1B2336] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <BarChart3 className="h-4 w-4 text-[#D6BD8A]" />
            <span>Drawers · Stats</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAddBook('single', 'middle')}
            className="p-3 rounded-xl border border-[#B49A67]/30 bg-[#1B2336] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <DoorOpen className="h-4 w-4 text-[#D6BD8A]" />
            <span>Add Book</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      id="book-bedroom-environment"
      aria-label="Interactive 3D Book Tracker Bedroom"
      className="relative w-full h-[calc(100vh-52px)] min-h-[540px] overflow-hidden bg-[#14131D]"
    >
      <Canvas
        frameloop="demand"
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        shadows={!isSoftwareGl}
        camera={{ position: [0.20, 3.16, 4.74], fov: 46, near: 0.1, far: 45 }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
        onCreated={handleCreated}
        onPointerMissed={() => {
          setHoveredTarget(null);
          if (focusTarget !== 'overview') {
            setFocusTarget('overview');
          }
        }}
        fallback={
          <div className="w-full h-full flex items-center justify-center text-xs text-slate-300">
            Initializing 3D Bedroom...
          </div>
        }
        onError={() => setWebglUnavailable(true)}
      >
        <BedroomCameraRig focusTarget={focusTarget} reducedMotion={reducedMotion} />
        <BedroomLighting atmosphere={atmosphere} isSoftwareGl={isSoftwareGl} />
        <BedroomArchitecture
          atmosphere={atmosphere}
          hoveredTarget={hoveredTarget}
          focusTarget={focusTarget}
          reducedMotion={reducedMotion}
          isSoftwareGl={isSoftwareGl}
          onHoverTarget={setHoveredTarget}
          onSelectTarget={setFocusTarget}
        />
        <BedroomFurniture
          atmosphere={atmosphere}
          monitorData={monitorData}
          hoveredTarget={hoveredTarget}
          focusTarget={focusTarget}
          onHoverTarget={setHoveredTarget}
          onSelectTarget={setFocusTarget}
        />
      </Canvas>

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 text-white text-xs font-semibold">
          Restoring 3D graphics context...
        </div>
      )}

      <BedroomInteractionManager
        atmosphere={atmosphere}
        books={books}
        shelves={shelves}
        hoveredTarget={hoveredTarget}
        focusTarget={focusTarget}
        syncing={syncing}
        isOnline={isOnline}
        onSelectTarget={setFocusTarget}
        onOpenComputer={onOpenComputer}
        onInspectShelfView={onInspectShelfView}
        onOpenBook={onOpenBook}
        onQuickAddBook={onQuickAddBook}
        onTriggerSync={onTriggerSync}
      />
    </section>
  );
};
