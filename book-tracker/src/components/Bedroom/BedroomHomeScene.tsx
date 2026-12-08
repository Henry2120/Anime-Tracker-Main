import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { BarChart3, BookOpen, DoorOpen, Library, Monitor } from 'lucide-react';
import type { EnrichedBookRecord } from '../../hooks/useLibraryData';
import type { BookshelfPosition, Shelf } from '../../types/domain';
import type { ShelfBucketKey } from '../../views/LibraryView';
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
  onOpenComputer: (
    tab?: ComputerTab,
    options?: { shelfKey?: ShelfBucketKey }
  ) => void;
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
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
      return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
      return;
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
      isNight: atmosphere.isNight,
      recentTitles,
    };
  }, [books, atmosphere.accentHex, atmosphere.isNight]);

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
      <section
        style={{
          backgroundColor: 'var(--bt-surface)',
          borderColor: 'var(--bt-border)',
          color: 'var(--bt-ink)',
        }}
        className="mx-auto my-6 w-full max-w-5xl rounded-2xl border p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div>
          <h2
            className="font-archive-display text-xl font-bold"
            style={{ color: 'var(--bt-ink-strong)' }}
          >
            Personal Study &amp; Library
          </h2>
          <p className="text-xs mt-1" style={{ color: 'var(--bt-ink-muted)' }}>
            3D WebGL view is unavailable in this browser. Room library shortcuts remain active below.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => onOpenComputer('library')}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
            }}
            className="p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Monitor className="h-4 w-4" style={{ color: 'var(--bt-accent)' }} />
            <span>Computer</span>
          </button>
          <button
            type="button"
            onClick={() => onInspectShelfView('left')}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
            }}
            className="p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Library className="h-4 w-4" style={{ color: 'var(--bt-accent)' }} />
            <span>Left Shelf</span>
          </button>
          <button
            type="button"
            onClick={() => onInspectShelfView('middle')}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
            }}
            className="p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <BookOpen className="h-4 w-4" style={{ color: 'var(--bt-accent)' }} />
            <span>Middle Shelf</span>
          </button>
          <button
            type="button"
            onClick={() => onInspectShelfView('right')}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
            }}
            className="p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Library className="h-4 w-4" style={{ color: 'var(--bt-accent)' }} />
            <span>Right Shelf</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenComputer('stats')}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
            }}
            className="p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <BarChart3 className="h-4 w-4" style={{ color: 'var(--bt-accent)' }} />
            <span>Stats</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAddBook('single', 'middle')}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
            }}
            className="p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <DoorOpen className="h-4 w-4" style={{ color: 'var(--bt-accent)' }} />
            <span>Add Book</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      id="book-bedroom-environment"
      aria-label="Interactive 3D Book Tracker Room"
      style={{ backgroundColor: atmosphere.fogColor }}
      className="relative w-full h-[calc(100vh-52px)] min-h-[540px] overflow-hidden"
    >
      <Canvas
        frameloop="demand"
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        shadows={!isSoftwareGl}
        camera={{ position: [0.18, 3.12, 4.72], fov: 46, near: 0.1, far: 45 }}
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
          <div
            className="w-full h-full flex items-center justify-center text-xs font-medium"
            style={{ color: 'var(--bt-ink-muted)' }}
          >
            Preparing your reading room...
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
