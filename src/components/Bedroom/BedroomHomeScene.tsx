import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Monitor, Library, Sun, BarChart3, DoorOpen } from 'lucide-react';
import type { MalListItem, MalUser } from '../../types';
import type { AppTheme, CustomThemeConfig, RainIntensityLevel } from '../../types/theme';
import type { AppMode } from '../WorldSwitcher';
import { resolveBedroomAtmosphere } from './bedroomAtmosphere';
import type { BedroomFocusTarget } from './bedroomTypes';
import { BedroomCameraRig } from './BedroomCameraRig';
import { BedroomLighting } from './BedroomLighting';
import { BedroomArchitecture } from './BedroomArchitecture';
import { BedroomFurniture } from './BedroomFurniture';
import {
  BedroomInteractionManager,
  SeasonKey,
  TrackerTabKey,
} from './BedroomInteractionManager';

export interface BedroomHomeSceneProps {
  malUser: MalUser;
  malList: MalListItem[];
  watchingItems: MalListItem[];
  completedItems: MalListItem[];
  selectedSeason: SeasonKey;
  seasonLabel: string;
  seasonItemCount: number;
  theme: AppTheme;
  customThemeConfig: CustomThemeConfig;
  rainIntensity: RainIntensityLevel;
  isLiveWeather: boolean;
  onNavigateTab: (tab: TrackerTabKey) => void;
  onOpenLibraryFilter: (status: string) => void;
  onSelectSeasonAndOpen: (season: SeasonKey, openTab?: boolean) => void;
  onOpenDetailModal: (item: MalListItem) => void;
  onOpenEditModal: (item: MalListItem) => void;
  onQuickIncrement: (item: MalListItem) => void;
  onOpenExcelExport: () => void;
  onSelectWorld: (mode: AppMode) => void;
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
  malUser,
  malList,
  watchingItems,
  completedItems,
  selectedSeason,
  seasonLabel,
  seasonItemCount,
  theme,
  customThemeConfig,
  rainIntensity,
  isLiveWeather,
  onNavigateTab,
  onOpenLibraryFilter,
  onSelectSeasonAndOpen,
  onOpenDetailModal,
  onOpenEditModal,
  onQuickIncrement,
  onOpenExcelExport,
  onSelectWorld,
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

  // Esc key returns camera to full-room overview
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
    () => resolveBedroomAtmosphere(theme, rainIntensity, customThemeConfig, isLiveWeather),
    [theme, rainIntensity, customThemeConfig, isLiveWeather]
  );

  const monitorData = useMemo(() => {
    const topWatchingTitles = malList
      .filter((item) => item.list_status?.status === 'watching')
      .slice(0, 3)
      .map((item) => item.node.title);

    return {
      username: malUser.name,
      watchingCount: watchingItems.length,
      completedCount: completedItems.length,
      totalCount: malList.length,
      seasonLabel,
      accentHex: atmosphere.accentHex,
      isNight: atmosphere.isNight,
      topWatchingTitles,
    };
  }, [
    malUser.name,
    watchingItems.length,
    completedItems.length,
    malList,
    seasonLabel,
    atmosphere.accentHex,
    atmosphere.isNight,
  ]);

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

  const handleSelectTarget = useCallback((target: BedroomFocusTarget) => {
    setFocusTarget(target);
  }, []);

  if (webglUnavailable) {
    return (
      <section className="w-full rounded-2xl border border-[#E7E3DF] dark:border-[#2E2C37] bg-white dark:bg-[#1E1D24] p-6 sm:p-8 shadow-sm space-y-5">
        <div>
          <h2 className="text-xl font-bold">{malUser.name}&apos;s Room</h2>
          <p className="text-xs text-[#77747D] dark:text-[#9E9AA6] mt-1">
            3D WebGL view is unavailable in this browser. Quick room shortcuts remain ready below.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => onNavigateTab('season')}
            className="p-3 rounded-xl border border-[#E7E3DF] dark:border-[#2E2C37] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Monitor className="h-4 w-4 text-[#7567C7]" />
            <span>Computer · Tracker</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenLibraryFilter('all')}
            className="p-3 rounded-xl border border-[#E7E3DF] dark:border-[#2E2C37] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Library className="h-4 w-4 text-[#7567C7]" />
            <span>Left Shelf · Library</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSeasonAndOpen(selectedSeason, true)}
            className="p-3 rounded-xl border border-[#E7E3DF] dark:border-[#2E2C37] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Sun className="h-4 w-4 text-[#C69A55]" />
            <span>Right Shelf · Season</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('status')}
            className="p-3 rounded-xl border border-[#E7E3DF] dark:border-[#2E2C37] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <BarChart3 className="h-4 w-4 text-[#6D9B7C]" />
            <span>Drawers · Stats</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('calendar')}
            className="p-3 rounded-xl border border-[#E7E3DF] dark:border-[#2E2C37] text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <DoorOpen className="h-4 w-4 text-[#7567C7]" />
            <span>Door · Calendar</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      id="bedroom-home-environment"
      aria-label="Interactive 3D Bedroom Home"
      className="relative w-full h-[calc(100vh-118px)] min-h-[540px] max-h-[860px] rounded-2xl overflow-hidden border border-[#E7E3DF] dark:border-[#2E2C37] shadow-lg bg-[#14131D]"
    >
      <Canvas
        frameloop="demand"
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        shadows={!isSoftwareGl}
        camera={{ position: [0.22, 3.12, 4.68], fov: 46, near: 0.1, far: 45 }}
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
          onSelectTarget={handleSelectTarget}
        />
        <BedroomFurniture
          atmosphere={atmosphere}
          monitorData={monitorData}
          hoveredTarget={hoveredTarget}
          focusTarget={focusTarget}
          onHoverTarget={setHoveredTarget}
          onSelectTarget={handleSelectTarget}
        />
      </Canvas>

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 text-white text-xs font-semibold">
          Restoring 3D graphics context...
        </div>
      )}

      <BedroomInteractionManager
        atmosphere={atmosphere}
        malUser={malUser}
        malList={malList}
        watchingItems={watchingItems}
        completedItems={completedItems}
        selectedSeason={selectedSeason}
        seasonLabel={seasonLabel}
        seasonItemCount={seasonItemCount}
        hoveredTarget={hoveredTarget}
        focusTarget={focusTarget}
        onSelectTarget={handleSelectTarget}
        onNavigateTab={onNavigateTab}
        onOpenLibraryFilter={onOpenLibraryFilter}
        onSelectSeasonAndOpen={onSelectSeasonAndOpen}
        onOpenDetailModal={onOpenDetailModal}
        onOpenEditModal={onOpenEditModal}
        onQuickIncrement={onQuickIncrement}
        onOpenExcelExport={onOpenExcelExport}
        onSelectWorld={onSelectWorld}
      />
    </section>
  );
};
