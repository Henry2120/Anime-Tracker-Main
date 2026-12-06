import React, { useMemo } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BedDouble,
  Bookmark,
  BookOpen,
  DoorOpen,
  FolderKanban,
  History,
  Library,
  Monitor,
  Plus,
  Quote,
  RefreshCw,
  ScanBarcode,
  Settings,
} from 'lucide-react';
import type { EnrichedBookRecord } from '../../hooks/useLibraryData';
import type { BookshelfPosition, Shelf } from '../../types/domain';
import { getBooksForShelfPosition } from '../../utils/bookshelfPlacement';
import type { ComputerTab } from '../ArchiveComputerModal';
import type { BedroomAtmosphereProfile } from './bedroomAtmosphere';
import { BEDROOM_OBJECTS, BedroomFocusTarget } from './bedroomTypes';

interface BedroomInteractionManagerProps {
  atmosphere: BedroomAtmosphereProfile;
  books: EnrichedBookRecord[];
  shelves: Shelf[];
  hoveredTarget: BedroomFocusTarget | null;
  focusTarget: BedroomFocusTarget;
  syncing: boolean;
  isOnline: boolean;
  onSelectTarget: (target: BedroomFocusTarget) => void;
  onOpenComputer: (tab?: ComputerTab) => void;
  onInspectShelfView: (pos: BookshelfPosition) => void;
  onOpenBook: (workId: string) => void;
  onQuickAddBook: (mode: 'single' | 'batch', shelf?: BookshelfPosition) => void;
  onTriggerSync: () => void;
}

export const BedroomInteractionManager: React.FC<BedroomInteractionManagerProps> = ({
  atmosphere,
  books,
  shelves,
  hoveredTarget,
  focusTarget,
  syncing,
  isOnline,
  onSelectTarget,
  onOpenComputer,
  onInspectShelfView,
  onOpenBook,
  onQuickAddBook,
  onTriggerSync,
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

  const stats = useMemo(() => {
    let reading = 0;
    let finished = 0;
    let wishlist = 0;
    for (const b of books) {
      const s = b.activeCycle?.status;
      if (s === 'currently_reading') reading++;
      else if (s === 'finished') finished++;
      else if (s === 'want_to_read' || b.wishlistCopiesCount > 0) wishlist++;
    }
    return { total: books.length, reading, finished, wishlist };
  }, [books]);

  const currentlyReadingBooks = useMemo(
    () => books.filter((b) => b.activeCycle?.status === 'currently_reading').slice(0, 5),
    [books]
  );

  const leftShelfBooks = useMemo(
    () => getBooksForShelfPosition(books, shelves, 'left'),
    [books, shelves]
  );
  const middleShelfBooks = useMemo(
    () => getBooksForShelfPosition(books, shelves, 'middle'),
    [books, shelves]
  );
  const rightShelfBooks = useMemo(
    () => getBooksForShelfPosition(books, shelves, 'right'),
    [books, shelves]
  );

  const activeShelfBooks =
    focusTarget === 'bookshelf_left'
      ? [...leftShelfBooks, ...middleShelfBooks]
      : [...rightShelfBooks];
  const activeShelfPos: BookshelfPosition =
    focusTarget === 'bookshelf_left' ? 'left' : 'right';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* TOP BAR */}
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
                  Personal Book Archive
                </div>
                <div className={`text-[10px] font-medium ${mutedText}`}>
                  {atmosphere.weatherLabel} · {stats.total} volumes · Click any object
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT-SIDE FOCUSED INTERACTION PANEL (NEVER CLUTTERS CENTER) */}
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
                    <div className="text-base font-bold">{stats.reading}</div>
                    <div className={`text-[10px] font-semibold ${mutedText}`}>READING</div>
                  </div>
                  <div className={`rounded-xl border p-2 ${subSurface}`}>
                    <div className="text-base font-bold">{stats.finished}</div>
                    <div className={`text-[10px] font-semibold ${mutedText}`}>FINISHED</div>
                  </div>
                  <div className={`rounded-xl border p-2 ${subSurface}`}>
                    <div className="text-base font-bold">{stats.total}</div>
                    <div className={`text-[10px] font-semibold ${mutedText}`}>VOLUMES</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="monitor-open-computer-btn"
                    type="button"
                    onClick={() => onOpenComputer('library')}
                    className="col-span-2 py-2.5 px-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    style={{ backgroundColor: atmosphere.accentHex }}
                  >
                    <Monitor className="h-4 w-4" />
                    <span>Open Book Archive Computer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddBook('single', 'middle')}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${subSurface}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Book</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddBook('batch', 'middle')}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${subSurface}`}
                  >
                    <ScanBarcode className="h-3.5 w-3.5" />
                    <span>ISBN Scan</span>
                  </button>
                </div>
              </div>
            )}

            {/* TWO WALL-MOUNTED BOOKSHELVES */}
            {(focusTarget === 'bookshelf_left' || focusTarget === 'bookshelf_right') && (
              <div className="space-y-3">
                <p className={`text-xs ${mutedText}`}>
                  Wall-mounted 6-compartment shelf · {activeShelfBooks.length} volume(s)
                </p>

                {activeShelfBooks.length > 0 ? (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                    {activeShelfBooks.slice(0, 6).map((book) => (
                      <button
                        key={book.work.id}
                        type="button"
                        onClick={() => onOpenBook(book.work.id)}
                        className={`w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left cursor-pointer ${subSurface}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{book.work.title}</div>
                          <div className={`text-[10px] truncate ${mutedText}`}>
                            {book.work.authors?.join(', ') || 'Unknown Author'}
                          </div>
                        </div>
                        <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: atmosphere.accentHex }} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className={`rounded-xl border p-3 text-xs ${mutedText} ${subSurface}`}>
                    No books shelved on this unit yet.
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="shelf-inspect-view-btn"
                    type="button"
                    onClick={() => onInspectShelfView(activeShelfPos)}
                    className="py-2 px-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: atmosphere.accentHex }}
                  >
                    <Library className="h-3.5 w-3.5" />
                    <span>Shelf View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddBook('single', activeShelfPos)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${subSurface}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Here</span>
                  </button>
                </div>

                {focusTarget === 'bookshelf_left' && (
                  <button
                    type="button"
                    onClick={() => onInspectShelfView('middle')}
                    className={`w-full py-1.5 px-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer ${subSurface}`}
                  >
                    Also browse Middle Shelf ({middleShelfBooks.length} volumes)
                  </button>
                )}
              </div>
            )}

            {/* LEFT & RIGHT DRAWER CABINETS */}
            {(focusTarget === 'drawer_left_upper' || focusTarget === 'drawer_left_lower') && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenComputer('stats')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                    focusTarget === 'drawer_left_upper' ? 'ring-2' : ''
                  } ${subSurface}`}
                  style={
                    focusTarget === 'drawer_left_upper'
                      ? ({ '--tw-ring-color': atmosphere.accentHex } as React.CSSProperties)
                      : undefined
                  }
                >
                  <BarChart3 className="h-4 w-4" style={{ color: atmosphere.accentHex }} />
                  <div>
                    <div className="text-xs font-bold">Upper Drawer · Reading Statistics</div>
                    <div className={`text-[10px] ${mutedText}`}>Pace, pages read & completion metrics</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenComputer('history')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                    focusTarget === 'drawer_left_lower' ? 'ring-2' : ''
                  } ${subSurface}`}
                  style={
                    focusTarget === 'drawer_left_lower'
                      ? ({ '--tw-ring-color': atmosphere.accentHex } as React.CSSProperties)
                      : undefined
                  }
                >
                  <History className="h-4 w-4" style={{ color: atmosphere.accentHex }} />
                  <div>
                    <div className="text-xs font-bold">Lower Drawer · Reading History</div>
                    <div className={`text-[10px] ${mutedText}`}>Completed works & past cycles</div>
                  </div>
                </button>
              </div>
            )}

            {(focusTarget === 'drawer_right_upper' || focusTarget === 'drawer_right_lower') && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenComputer('journal')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                    focusTarget === 'drawer_right_upper' ? 'ring-2' : ''
                  } ${subSurface}`}
                  style={
                    focusTarget === 'drawer_right_upper'
                      ? ({ '--tw-ring-color': atmosphere.accentHex } as React.CSSProperties)
                      : undefined
                  }
                >
                  <Quote className="h-4 w-4" style={{ color: atmosphere.accentHex }} />
                  <div>
                    <div className="text-xs font-bold">Upper Drawer · Reading Journal</div>
                    <div className={`text-[10px] ${mutedText}`}>Quotes, notes & reflections</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenComputer('wishlist')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                    focusTarget === 'drawer_right_lower' ? 'ring-2' : ''
                  } ${subSurface}`}
                  style={
                    focusTarget === 'drawer_right_lower'
                      ? ({ '--tw-ring-color': atmosphere.accentHex } as React.CSSProperties)
                      : undefined
                  }
                >
                  <Bookmark className="h-4 w-4 text-[#E5B869]" />
                  <div>
                    <div className="text-xs font-bold">Lower Drawer · Want to Read</div>
                    <div className={`text-[10px] ${mutedText}`}>Wishlist & planned acquisitions</div>
                  </div>
                </button>
              </div>
            )}

            {/* BED -> CURRENTLY READING OVERVIEW */}
            {focusTarget === 'bed' && (
              <div className="space-y-2.5">
                <p className={`text-xs ${mutedText}`}>
                  Currently reading ({currentlyReadingBooks.length} active)
                </p>
                {currentlyReadingBooks.length === 0 ? (
                  <div className={`rounded-xl border p-3 text-xs ${mutedText} ${subSurface}`}>
                    No books marked as currently reading yet.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {currentlyReadingBooks.map((book) => (
                      <button
                        key={book.work.id}
                        type="button"
                        onClick={() => onOpenBook(book.work.id)}
                        className={`w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left cursor-pointer ${subSurface}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{book.work.title}</div>
                          <div className={`text-[10px] ${mutedText}`}>
                            {book.work.authors?.join(', ') || 'Unknown Author'}
                            {book.primaryEdition.pageCount ? ` · ${book.primaryEdition.pageCount} pp` : ''}
                          </div>
                        </div>
                        <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: atmosphere.accentHex }} />
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onOpenComputer('reading')}
                  className="w-full py-2 px-3 rounded-xl text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: atmosphere.accentHex }}
                >
                  Open Reading Log
                </button>
              </div>
            )}

            {/* DOOR -> ARCHIVE NAVIGATION & TOOLS */}
            {focusTarget === 'door' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'library', label: 'Library Catalog', icon: Library },
                      { id: 'reading', label: 'Reading', icon: BookOpen },
                      { id: 'wishlist', label: 'Wishlist', icon: Bookmark },
                      { id: 'stats', label: 'Statistics', icon: BarChart3 },
                      { id: 'journal', label: 'Journal', icon: Quote },
                      { id: 'settings', label: 'Settings', icon: Settings },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onOpenComputer(item.id)}
                        className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${subSurface}`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: atmosphere.accentHex }} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-2 border-t pt-2 border-current/10">
                  <button
                    type="button"
                    onClick={() => onQuickAddBook('single', 'middle')}
                    className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${subSurface}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Book</span>
                  </button>
                  <button
                    type="button"
                    onClick={onTriggerSync}
                    disabled={!isOnline || syncing}
                    className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${subSurface}`}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                    <span>{syncing ? 'Syncing' : 'Sync'}</span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* BOTTOM HOVER TOOLTIP + DOCK */}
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
              { id: 'bookshelf_left', label: 'Left Shelf', icon: Library },
              { id: 'bookshelf_right', label: 'Right Shelf', icon: BookOpen },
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
