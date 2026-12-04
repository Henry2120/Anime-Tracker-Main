import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  BedDouble,
  BookOpen,
  CalendarDays,
  DoorOpen,
  FileSpreadsheet,
  FolderKanban,
  Library,
  Monitor,
  Music,
  Plus,
  Sparkles,
  Sun,
  Trophy,
  Tv,
} from 'lucide-react';
import type { MalListItem, MalUser } from '../../types';
import type { AppMode } from '../WorldSwitcher';
import type { BedroomAtmosphereProfile } from './bedroomAtmosphere';
import { BEDROOM_OBJECTS, BedroomFocusTarget } from './bedroomTypes';
import { MUSIC_LAB_ENABLED } from '../../config/features';

export type TrackerTabKey =
  | 'home'
  | 'season'
  | 'mal'
  | 'calendar'
  | 'status'
  | 'gemini'
  | 'review';

export type SeasonKey = 'spring' | 'summer' | 'fall';

interface BedroomInteractionManagerProps {
  atmosphere: BedroomAtmosphereProfile;
  malUser: MalUser;
  malList: MalListItem[];
  watchingItems: MalListItem[];
  completedItems: MalListItem[];
  selectedSeason: SeasonKey;
  seasonLabel: string;
  seasonItemCount: number;
  hoveredTarget: BedroomFocusTarget | null;
  focusTarget: BedroomFocusTarget;
  onSelectTarget: (target: BedroomFocusTarget) => void;
  onNavigateTab: (tab: TrackerTabKey) => void;
  onOpenLibraryFilter: (status: string) => void;
  onSelectSeasonAndOpen: (season: SeasonKey, openTab?: boolean) => void;
  onOpenDetailModal: (item: MalListItem) => void;
  onOpenEditModal: (item: MalListItem) => void;
  onQuickIncrement: (item: MalListItem) => void;
  onOpenExcelExport: () => void;
  onSelectWorld: (mode: AppMode) => void;
}

export const BedroomInteractionManager: React.FC<BedroomInteractionManagerProps> = ({
  atmosphere,
  malUser,
  malList,
  watchingItems,
  completedItems,
  selectedSeason,
  seasonLabel,
  seasonItemCount,
  hoveredTarget,
  focusTarget,
  onSelectTarget,
  onNavigateTab,
  onOpenLibraryFilter,
  onSelectSeasonAndOpen,
  onOpenDetailModal,
  onOpenEditModal,
  onQuickIncrement,
  onOpenExcelExport,
  onSelectWorld,
}) => {
  const isNight = atmosphere.isNight;
  const surfaceClass = isNight
    ? 'bg-[#171722]/95 text-[#F4F2F7] border-[#2E2D42]'
    : 'bg-white/95 text-[#25242A] border-[#E7E3DF]';
  const mutedText = isNight ? 'text-[#A4A1B5]' : 'text-[#77747D]';
  const subSurface = isNight
    ? 'bg-[#222233] border-[#313049] hover:bg-[#2A2A3E]'
    : 'bg-[#F7F5F2] border-[#E7E3DF] hover:bg-[#EFECE8]';

  const hoveredMeta =
    hoveredTarget && hoveredTarget !== 'overview'
      ? BEDROOM_OBJECTS[hoveredTarget]
      : null;
  const focusedMeta =
    focusTarget !== 'overview' ? BEDROOM_OBJECTS[focusTarget] : null;

  // Compute real MAL counts for Left Bookshelf
  const libraryCounts = React.useMemo(() => {
    let watching = 0;
    let completed = 0;
    let planToWatch = 0;
    for (const entry of malList) {
      const s = entry.list_status?.status;
      if (s === 'watching') watching++;
      else if (s === 'completed') completed++;
      else if (s === 'plan_to_watch') planToWatch++;
    }
    return { watching, completed, planToWatch, total: malList.length };
  }, [malList]);

  // All watching titles from live MAL list for Bed & Monitor
  const allWatching = React.useMemo(
    () =>
      malList
        .filter((item) => item.list_status?.status === 'watching')
        .slice(0, 5),
    [malList]
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* TOP BAR: Room context or persistent Back to Room button */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-2">
          {focusTarget !== 'overview' ? (
            <button
              id="bedroom-back-btn"
              type="button"
              onClick={() => onSelectTarget('overview')}
              className={`px-3.5 py-2 rounded-xl border shadow-md text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${surfaceClass}`}
            >
              <ArrowLeft className="h-4 w-4" style={{ color: atmosphere.accentHex }} />
              <span>Back to Room</span>
              <span className={`hidden sm:inline text-[10px] font-medium ${mutedText}`}>
                (Esc)
              </span>
            </button>
          ) : (
            <div
              className={`px-3.5 py-2 rounded-xl border shadow-sm flex items-center gap-2.5 ${surfaceClass}`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: atmosphere.accentHex }}
              />
              <div className="leading-tight">
                <div className="text-xs font-bold tracking-tight">
                  {malUser.name}&apos;s Room
                </div>
                <div className={`text-[10px] font-medium ${mutedText}`}>
                  {atmosphere.weatherLabel} · Click any object to explore
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MIDDLE AREA: Right-aligned focused drawer when zoomed on furniture (never covers center) */}
      <div className="flex-1 flex items-end justify-end my-2 pointer-events-none">
        {focusedMeta && (
          <aside
            id="bedroom-focus-panel"
            className={`pointer-events-auto w-full sm:w-88 max-h-[62vh] overflow-y-auto rounded-2xl border shadow-xl p-4 space-y-3.5 ${surfaceClass}`}
          >
            <div className="flex items-start justify-between gap-3 border-b pb-2.5 border-current/10">
              <div>
                <div
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: atmosphere.accentHex }}
                >
                  {focusedMeta.subtitle}
                </div>
                <h3 className="text-sm font-bold mt-0.5">{focusedMeta.label}</h3>
              </div>
              <button
                type="button"
                onClick={() => onSelectTarget('overview')}
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer ${subSurface}`}
              >
                Overview
              </button>
            </div>

            {/* COMPUTER MONITOR */}
            {focusTarget === 'monitor' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className={`rounded-xl border p-2 ${subSurface}`}>
                    <div className="text-base font-bold">{watchingItems.length}</div>
                    <div className={`text-[10px] font-semibold ${mutedText}`}>SEASON</div>
                  </div>
                  <div className={`rounded-xl border p-2 ${subSurface}`}>
                    <div className="text-base font-bold">{completedItems.length}</div>
                    <div className={`text-[10px] font-semibold ${mutedText}`}>FINISHED</div>
                  </div>
                  <div className={`rounded-xl border p-2 ${subSurface}`}>
                    <div className="text-base font-bold">{malList.length}</div>
                    <div className={`text-[10px] font-semibold ${mutedText}`}>MY LIST</div>
                  </div>
                </div>

                {allWatching.length > 0 && (
                  <div className="space-y-1.5">
                    <div className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
                      Quick Resume Watching
                    </div>
                    {allWatching.slice(0, 3).map((item) => {
                      const watched = item.list_status?.num_episodes_watched ?? 0;
                      const total = item.node?.num_episodes || '?';
                      return (
                        <div
                          key={item.node.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${subSurface}`}
                        >
                          <button
                            type="button"
                            onClick={() => onOpenDetailModal(item)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="text-xs font-semibold truncate">
                              {item.node.title}
                            </div>
                            <div className={`text-[10px] ${mutedText}`}>
                              Ep {watched} / {total}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickIncrement(item)}
                            title="Increment episode"
                            className="px-2 py-1 rounded-lg text-[11px] font-bold text-white shrink-0 cursor-pointer flex items-center gap-0.5"
                            style={{ backgroundColor: atmosphere.accentHex }}
                          >
                            <Plus className="h-3 w-3" />
                            <span>1</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    id="monitor-open-season-btn"
                    type="button"
                    onClick={() => onNavigateTab('season')}
                    className="col-span-2 py-2.5 px-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    style={{ backgroundColor: atmosphere.accentHex }}
                  >
                    <Monitor className="h-4 w-4" />
                    <span>Open Anime Tracker (My Season)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('mal')}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${subSurface}`}
                  >
                    <Tv className="h-3.5 w-3.5" />
                    <span>My List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('calendar')}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${subSurface}`}
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    <span>Releases</span>
                  </button>
                </div>
              </div>
            )}

            {/* LEFT BOOKSHELF -> ANIME COLLECTION / LIBRARY */}
            {focusTarget === 'bookshelf_library' && (
              <div className="space-y-3">
                <p className={`text-xs ${mutedText}`}>
                  Your complete MyAnimeList archive organized across 6 shelf compartments.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'all', label: 'All Titles', count: libraryCounts.total },
                    { key: 'watching', label: 'Watching', count: libraryCounts.watching },
                    { key: 'completed', label: 'Completed', count: libraryCounts.completed },
                    { key: 'plan_to_watch', label: 'Plan to Watch', count: libraryCounts.planToWatch },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onOpenLibraryFilter(opt.key)}
                      className={`rounded-xl border p-2.5 text-left cursor-pointer transition-colors ${subSurface}`}
                    >
                      <div className="text-sm font-bold">{opt.count}</div>
                      <div className={`text-[11px] font-semibold ${mutedText}`}>{opt.label}</div>
                    </button>
                  ))}
                </div>
                <button
                  id="bookshelf-open-library-btn"
                  type="button"
                  onClick={() => onOpenLibraryFilter('all')}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                  style={{ backgroundColor: atmosphere.accentHex }}
                >
                  <Library className="h-4 w-4" />
                  <span>Open Full Anime Library</span>
                </button>
              </div>
            )}

            {/* RIGHT BOOKSHELF -> SEASONAL COLLECTION */}
            {focusTarget === 'bookshelf_season' && (
              <div className="space-y-3">
                <p className={`text-xs ${mutedText}`}>
                  Active Season: <strong className="font-semibold">{seasonLabel}</strong> ({seasonItemCount} series tracked)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['spring', 'summer', 'fall'] as SeasonKey[]).map((s) => {
                    const active = selectedSeason === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => onSelectSeasonAndOpen(s, false)}
                        className={`py-2 px-2 rounded-xl border text-xs font-bold capitalize cursor-pointer transition-colors ${
                          active ? 'text-white border-transparent' : subSurface
                        }`}
                        style={active ? { backgroundColor: atmosphere.accentHex } : undefined}
                      >
                        {s} 2026
                      </button>
                    );
                  })}
                </div>
                <button
                  id="bookshelf-open-season-btn"
                  type="button"
                  onClick={() => onSelectSeasonAndOpen(selectedSeason, true)}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                  style={{ backgroundColor: atmosphere.accentHex }}
                >
                  <Sun className="h-4 w-4" />
                  <span>Open {seasonLabel} Catalogue</span>
                </button>
              </div>
            )}

            {/* LEFT & RIGHT DRAWER CABINETS (UPPER + LOWER DRAWERS) */}
            {(focusTarget === 'drawer_left_upper' || focusTarget === 'drawer_left_lower') && (
              <div className="space-y-2.5">
                <p className={`text-xs ${mutedText}`}>
                  Left desk cabinet drawers store your analytics and weekly airing schedule.
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('status')}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                      focusTarget === 'drawer_left_upper' ? 'ring-2' : ''
                    } ${subSurface}`}
                    style={
                      focusTarget === 'drawer_left_upper'
                        ? ({ '--tw-ring-color': atmosphere.accentHex } as React.CSSProperties)
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-2.5">
                      <BarChart3 className="h-4 w-4" style={{ color: atmosphere.accentHex }} />
                      <div>
                        <div className="text-xs font-bold">Upper Drawer · Statistics</div>
                        <div className={`text-[10px] ${mutedText}`}>Score curves & completion metrics</div>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateTab('calendar')}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                      focusTarget === 'drawer_left_lower' ? 'ring-2' : ''
                    } ${subSurface}`}
                    style={
                      focusTarget === 'drawer_left_lower'
                        ? ({ '--tw-ring-color': atmosphere.accentHex } as React.CSSProperties)
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-2.5">
                      <CalendarDays className="h-4 w-4" style={{ color: atmosphere.accentHex }} />
                      <div>
                        <div className="text-xs font-bold">Lower Drawer · Release Calendar</div>
                        <div className={`text-[10px] ${mutedText}`}>Weekly simulcast broadcast grid</div>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {(focusTarget === 'drawer_right_upper' || focusTarget === 'drawer_right_lower') && (
              <div className="space-y-2.5">
                <p className={`text-xs ${mutedText}`}>
                  Right desk cabinet drawers hold your season yearbook, AI insights, and Excel exports.
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('review')}
                    className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                      focusTarget === 'drawer_right_upper' ? 'ring-2' : ''
                    } ${subSurface}`}
                    style={
                      focusTarget === 'drawer_right_upper'
                        ? ({ '--tw-ring-color': atmosphere.accentHex } as React.CSSProperties)
                        : undefined
                    }
                  >
                    <Trophy className="h-4 w-4 text-[#E5B869]" />
                    <div>
                      <div className="text-xs font-bold">Upper Drawer · Season Review</div>
                      <div className={`text-[10px] ${mutedText}`}>Yearbook highlights & awards</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateTab('gemini')}
                    className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                      focusTarget === 'drawer_right_lower' ? 'ring-2' : ''
                    } ${subSurface}`}
                    style={
                      focusTarget === 'drawer_right_lower'
                        ? ({ '--tw-ring-color': atmosphere.accentHex } as React.CSSProperties)
                        : undefined
                    }
                  >
                    <Sparkles className="h-4 w-4" style={{ color: atmosphere.accentHex }} />
                    <div>
                      <div className="text-xs font-bold">Lower Drawer · AI Insights</div>
                      <div className={`text-[10px] ${mutedText}`}>Gemini viewing analysis</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenExcelExport}
                    className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${subSurface}`}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" style={{ color: atmosphere.accentHex }} />
                    <span>Export Anime Data (.xlsx)</span>
                  </button>
                </div>
              </div>
            )}

            {/* BED -> CURRENTLY WATCHING OVERVIEW */}
            {focusTarget === 'bed' && (
              <div className="space-y-2.5">
                <p className={`text-xs ${mutedText}`}>
                  Currently watching ({allWatching.length} active)
                </p>
                {allWatching.length === 0 ? (
                  <div className={`rounded-xl border p-3 text-xs ${mutedText} ${subSurface}`}>
                    No currently watching titles yet. Open My Season or My List to start tracking.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {allWatching.map((item) => {
                      const watched = item.list_status?.num_episodes_watched ?? 0;
                      const total = item.node?.num_episodes || '?';
                      return (
                        <div
                          key={item.node.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${subSurface}`}
                        >
                          <button
                            type="button"
                            onClick={() => onOpenDetailModal(item)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="text-xs font-semibold truncate">{item.node.title}</div>
                            <div className={`text-[10px] ${mutedText}`}>
                              Ep {watched} / {total}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(item)}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${subSurface}`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickIncrement(item)}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold text-white cursor-pointer"
                            style={{ backgroundColor: atmosphere.accentHex }}
                          >
                            +1
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* DOOR -> ANIVERSE NAVIGATION & WORLDS */}
            {focusTarget === 'door' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'season', label: 'My Season', icon: Sun },
                      { id: 'mal', label: 'My List', icon: Tv },
                      { id: 'calendar', label: 'Calendar', icon: CalendarDays },
                      { id: 'status', label: 'Statistics', icon: BarChart3 },
                      { id: 'gemini', label: 'AI Insights', icon: Sparkles },
                      { id: 'review', label: 'Season Review', icon: Trophy },
                    ] as const
                  ).map((nav) => {
                    const Icon = nav.icon;
                    return (
                      <button
                        key={nav.id}
                        type="button"
                        onClick={() => onNavigateTab(nav.id)}
                        className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${subSurface}`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: atmosphere.accentHex }} />
                        <span className="truncate">{nav.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t pt-2.5 border-current/10 space-y-1.5">
                  <div className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
                    Switch AniVerse World
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectWorld('books')}
                      className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${subSurface}`}
                    >
                      <BookOpen className="h-3.5 w-3.5" style={{ color: atmosphere.accentHex }} />
                      <span>Book Tracker</span>
                    </button>
                    {MUSIC_LAB_ENABLED && (
                      <button
                        type="button"
                        onClick={() => onSelectWorld('music')}
                        className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${subSurface}`}
                      >
                        <Music className="h-3.5 w-3.5" style={{ color: atmosphere.accentHex }} />
                        <span>Music Lab</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* BOTTOM AREA: Hover tooltip + Quick room navigation dock */}
      <div className="flex flex-col items-center gap-2">
        {hoveredMeta && focusTarget === 'overview' && (
          <div
            className={`pointer-events-none px-3.5 py-1.5 rounded-xl border shadow-md text-xs flex items-center gap-2 ${surfaceClass}`}
          >
            <span className="font-bold">{hoveredMeta.label}</span>
            <span className={mutedText}>·</span>
            <span className={mutedText}>{hoveredMeta.hint}</span>
          </div>
        )}

        <nav
          aria-label="Bedroom hotspots"
          className={`pointer-events-auto flex items-center gap-1 p-1.5 rounded-2xl border shadow-lg max-w-full overflow-x-auto ${surfaceClass}`}
        >
          {(
            [
              { id: 'overview', label: 'Room', icon: FolderKanban },
              { id: 'monitor', label: 'Computer', icon: Monitor },
              { id: 'bookshelf_library', label: 'Library Shelf', icon: Library },
              { id: 'bookshelf_season', label: 'Season Shelf', icon: Sun },
              { id: 'drawer_left_upper', label: 'Drawers', icon: BarChart3 },
              { id: 'bed', label: 'Bed', icon: BedDouble },
              { id: 'door', label: 'Door', icon: DoorOpen },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const selected =
              focusTarget === item.id ||
              (item.id === 'drawer_left_upper' && focusTarget.startsWith('drawer_'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTarget(item.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  selected ? 'text-white' : `${mutedText} hover:text-current`
                }`}
                style={selected ? { backgroundColor: atmosphere.accentHex } : undefined}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
