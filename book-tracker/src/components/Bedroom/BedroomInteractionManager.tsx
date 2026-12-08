import React, { useMemo } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BedDouble,
  Bookmark,
  BookOpen,
  DoorOpen,
  History,
  Home,
  LampFloor,
  Library,
  Monitor,
  NotebookPen,
  Plus,
  Quote,
  RefreshCw,
  ScanBarcode,
  Settings,
} from 'lucide-react';
import type { EnrichedBookRecord } from '../../hooks/useLibraryData';
import type { BookshelfPosition, Shelf } from '../../types/domain';
import { getBooksForShelfPosition } from '../../utils/bookshelfPlacement';
import type { ShelfBucketKey } from '../../views/LibraryView';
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
  onOpenComputer: (
    tab?: ComputerTab,
    options?: { shelfKey?: ShelfBucketKey }
  ) => void;
  onInspectShelfView: (pos: BookshelfPosition) => void;
  onOpenBook: (workId: string) => void;
  onQuickAddBook: (mode: 'single' | 'batch', shelf?: BookshelfPosition) => void;
  onTriggerSync: () => void;
}

export const BedroomInteractionManager: React.FC<
  BedroomInteractionManagerProps
> = ({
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
  const cardSurfaceStyle: React.CSSProperties = {
    backgroundColor: 'var(--bt-surface)',
    color: 'var(--bt-ink)',
    borderColor: 'var(--bt-border)',
    boxShadow: 'var(--bt-shadow)',
  };

  const subButtonStyle: React.CSSProperties = {
    backgroundColor: 'var(--bt-surface-soft)',
    color: 'var(--bt-ink-strong)',
    borderColor: 'var(--bt-border)',
  };

  const primaryButtonStyle: React.CSSProperties = {
    backgroundColor: 'var(--bt-accent)',
    color: 'var(--bt-accent-ink)',
  };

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
    () =>
      books
        .filter((b) => b.activeCycle?.status === 'currently_reading')
        .slice(0, 5),
    [books]
  );

  const wishlistBooks = useMemo(
    () =>
      books
        .filter(
          (b) =>
            b.activeCycle?.status === 'want_to_read' || b.wishlistCopiesCount > 0
        )
        .slice(0, 5),
    [books]
  );

  const recentOrUncatalogedBooks = useMemo(() => {
    const sorted = [...books].sort((a, b) =>
      (b.work.updatedAt || b.work.createdAt).localeCompare(
        a.work.updatedAt || a.work.createdAt
      )
    );
    return sorted.slice(0, 5);
  }, [books]);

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

  const isShelfTarget =
    focusTarget === 'bookshelf_left' ||
    focusTarget === 'bookshelf_middle' ||
    focusTarget === 'bookshelf_right';

  const activeShelfPos: BookshelfPosition =
    focusTarget === 'bookshelf_left'
      ? 'left'
      : focusTarget === 'bookshelf_right'
        ? 'right'
        : 'middle';

  const activeShelfBooks =
    activeShelfPos === 'left'
      ? leftShelfBooks
      : activeShelfPos === 'right'
        ? rightShelfBooks
        : middleShelfBooks;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* TOP CONTEXT BAR */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-2">
          {focusTarget !== 'overview' ? (
            <button
              id="bedroom-back-btn"
              type="button"
              onClick={() => onSelectTarget('overview')}
              style={cardSurfaceStyle}
              className="px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-opacity hover:opacity-95 cursor-pointer"
            >
              <ArrowLeft
                className="h-4 w-4"
                style={{ color: 'var(--bt-accent)' }}
              />
              <span>Back to Room</span>
              <span
                className="hidden sm:inline text-[10px] font-medium"
                style={{ color: 'var(--bt-ink-muted)' }}
              >
                (Esc)
              </span>
            </button>
          ) : (
            <div
              style={cardSurfaceStyle}
              className="px-4 py-2 rounded-xl border leading-tight"
            >
              <div
                className="font-archive-display text-sm font-semibold tracking-tight"
                style={{ color: 'var(--bt-ink-strong)' }}
              >
                Personal Study &amp; Library
              </div>
              <div
                className="text-[11px] font-medium mt-0.5 tabular-nums"
                style={{ color: 'var(--bt-ink-muted)' }}
              >
                {atmosphere.weatherLabel} · {stats.total} volumes · Click any
                object to explore
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT-SIDE FOCUSED INTERACTION INSPECTOR */}
      <div className="flex-1 flex items-end justify-end my-2 pointer-events-none">
        {focusedMeta && (
          <aside
            id="bedroom-focus-panel"
            style={cardSurfaceStyle}
            className="pointer-events-auto w-full sm:w-88 max-h-[62vh] overflow-y-auto rounded-2xl border p-4 space-y-3.5"
          >
            <div
              className="flex items-start justify-between gap-3 border-b pb-2.5"
              style={{ borderColor: 'var(--bt-border)' }}
            >
              <div>
                <div
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--bt-accent)' }}
                >
                  {focusedMeta.subtitle}
                </div>
                <h3
                  className="font-archive-display text-base font-bold mt-0.5"
                  style={{ color: 'var(--bt-ink-strong)' }}
                >
                  {focusedMeta.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSelectTarget('overview')}
                style={subButtonStyle}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer"
              >
                Overview
              </button>
            </div>

            {/* DESK COMPUTER */}
            {focusTarget === 'monitor' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: 'READING', val: stats.reading },
                    { label: 'FINISHED', val: stats.finished },
                    { label: 'VOLUMES', val: stats.total },
                  ].map((item) => (
                    <div
                      key={item.label}
                      style={subButtonStyle}
                      className="rounded-xl border p-2"
                    >
                      <div className="text-base font-bold tabular-nums">
                        {item.val}
                      </div>
                      <div
                        className="text-[10px] font-semibold"
                        style={{ color: 'var(--bt-ink-muted)' }}
                      >
                        {item.label}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="monitor-open-computer-btn"
                    type="button"
                    onClick={() => onOpenComputer('library')}
                    style={primaryButtonStyle}
                    className="col-span-2 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Monitor className="h-4 w-4" />
                    <span>Open Library Workstation</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddBook('single', 'middle')}
                    style={subButtonStyle}
                    className="py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Book</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddBook('batch', 'middle')}
                    style={subButtonStyle}
                    className="py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ScanBarcode className="h-3.5 w-3.5" />
                    <span>ISBN Scan</span>
                  </button>
                </div>
              </div>
            )}

            {/* BOOKSHELVES (1-TO-1: LEFT, MIDDLE, RIGHT) */}
            {isShelfTarget && (
              <div className="space-y-3">
                <p
                  className="text-xs tabular-nums"
                  style={{ color: 'var(--bt-ink-muted)' }}
                >
                  {activeShelfBooks.length} shelved volume
                  {activeShelfBooks.length === 1 ? '' : 's'}
                </p>

                {activeShelfBooks.length > 0 ? (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                    {activeShelfBooks.slice(0, 6).map((book) => (
                      <button
                        key={book.work.id}
                        type="button"
                        onClick={() => onOpenBook(book.work.id)}
                        style={subButtonStyle}
                        className="w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">
                            {book.work.title}
                          </div>
                          <div
                            className="text-[10px] truncate"
                            style={{ color: 'var(--bt-ink-muted)' }}
                          >
                            {book.work.authors?.join(', ') || 'Unknown Author'}
                          </div>
                        </div>
                        <BookOpen
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--bt-accent)' }}
                        />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div
                    style={subButtonStyle}
                    className="rounded-xl border p-3 text-xs"
                  >
                    No books shelved on this section yet.
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="shelf-inspect-view-btn"
                    type="button"
                    onClick={() => onInspectShelfView(activeShelfPos)}
                    style={primaryButtonStyle}
                    className="py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Library className="h-3.5 w-3.5" />
                    <span>Shelf View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddBook('single', activeShelfPos)}
                    style={subButtonStyle}
                    className="py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Here</span>
                  </button>
                </div>
              </div>
            )}

            {/* DESK BOOKS -> RECENT & UNCATALOGED */}
            {focusTarget === 'desk_books' && (
              <div className="space-y-3">
                <p className="text-xs" style={{ color: 'var(--bt-ink-muted)' }}>
                  Recently updated or acquired books on your desk
                </p>
                {recentOrUncatalogedBooks.length > 0 ? (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {recentOrUncatalogedBooks.map((book) => (
                      <button
                        key={book.work.id}
                        type="button"
                        onClick={() => onOpenBook(book.work.id)}
                        style={subButtonStyle}
                        className="w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">
                            {book.work.title}
                          </div>
                          <div
                            className="text-[10px] truncate"
                            style={{ color: 'var(--bt-ink-muted)' }}
                          >
                            {book.work.authors?.join(', ') || 'Unknown Author'}
                          </div>
                        </div>
                        <BookOpen
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--bt-accent)' }}
                        />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div
                    style={subButtonStyle}
                    className="rounded-xl border p-3 text-xs"
                  >
                    Your desk stack is empty. Register your first volume.
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenComputer('library')}
                    style={primaryButtonStyle}
                    className="py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Library className="h-3.5 w-3.5" />
                    <span>Catalog</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddBook('single', 'middle')}
                    style={subButtonStyle}
                    className="py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Book</span>
                  </button>
                </div>
              </div>
            )}

            {/* DESK JOURNAL -> JOURNAL & REVIEWS */}
            {focusTarget === 'desk_journal' && (
              <div className="space-y-3">
                <p className="text-xs" style={{ color: 'var(--bt-ink-muted)' }}>
                  Keep personal reading reflections, quotes, and reviews beside
                  your workspace.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenComputer('journal')}
                  style={primaryButtonStyle}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <NotebookPen className="h-4 w-4" />
                  <span>Open Journal &amp; Reviews</span>
                </button>
              </div>
            )}

            {/* DRAWER CABINETS */}
            {(focusTarget === 'drawer_left_upper' ||
              focusTarget === 'drawer_left_lower') && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenComputer('stats')}
                  style={{
                    ...subButtonStyle,
                    borderColor:
                      focusTarget === 'drawer_left_upper'
                        ? 'var(--bt-accent)'
                        : 'var(--bt-border)',
                  }}
                  className="w-full p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer"
                >
                  <BarChart3
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--bt-accent)' }}
                  />
                  <div>
                    <div className="text-xs font-bold">
                      Upper Drawer · Reading Statistics
                    </div>
                    <div
                      className="text-[10px]"
                      style={{ color: 'var(--bt-ink-muted)' }}
                    >
                      Pace, pages read &amp; completion metrics
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenComputer('history')}
                  style={{
                    ...subButtonStyle,
                    borderColor:
                      focusTarget === 'drawer_left_lower'
                        ? 'var(--bt-accent)'
                        : 'var(--bt-border)',
                  }}
                  className="w-full p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer"
                >
                  <History
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--bt-accent)' }}
                  />
                  <div>
                    <div className="text-xs font-bold">
                      Lower Drawer · Reading History
                    </div>
                    <div
                      className="text-[10px]"
                      style={{ color: 'var(--bt-ink-muted)' }}
                    >
                      Completed works &amp; past cycles
                    </div>
                  </div>
                </button>
              </div>
            )}

            {(focusTarget === 'drawer_right_upper' ||
              focusTarget === 'drawer_right_lower') && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenComputer('journal')}
                  style={{
                    ...subButtonStyle,
                    borderColor:
                      focusTarget === 'drawer_right_upper'
                        ? 'var(--bt-accent)'
                        : 'var(--bt-border)',
                  }}
                  className="w-full p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer"
                >
                  <Quote
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--bt-accent)' }}
                  />
                  <div>
                    <div className="text-xs font-bold">
                      Upper Drawer · Reading Journal
                    </div>
                    <div
                      className="text-[10px]"
                      style={{ color: 'var(--bt-ink-muted)' }}
                    >
                      Quotes, notes &amp; reflections
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenComputer('wishlist')}
                  style={{
                    ...subButtonStyle,
                    borderColor:
                      focusTarget === 'drawer_right_lower'
                        ? 'var(--bt-accent)'
                        : 'var(--bt-border)',
                  }}
                  className="w-full p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer"
                >
                  <Bookmark
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--bt-gold)' }}
                  />
                  <div>
                    <div className="text-xs font-bold">
                      Lower Drawer · Want to Read
                    </div>
                    <div
                      className="text-[10px]"
                      style={{ color: 'var(--bt-ink-muted)' }}
                    >
                      Wishlist &amp; planned acquisitions
                    </div>
                  </div>
                </button>
              </div>
            )}

            {/* WISHLIST DISPLAY LEDGE */}
            {focusTarget === 'wishlist_display' && (
              <div className="space-y-2.5">
                <p
                  className="text-xs tabular-nums"
                  style={{ color: 'var(--bt-ink-muted)' }}
                >
                  {wishlistBooks.length} pinned wishlist title
                  {wishlistBooks.length === 1 ? '' : 's'}
                </p>
                {wishlistBooks.length > 0 ? (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {wishlistBooks.map((book) => (
                      <button
                        key={book.work.id}
                        type="button"
                        onClick={() => onOpenBook(book.work.id)}
                        style={subButtonStyle}
                        className="w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">
                            {book.work.title}
                          </div>
                          <div
                            className="text-[10px] truncate"
                            style={{ color: 'var(--bt-ink-muted)' }}
                          >
                            {book.work.authors?.join(', ') || 'Unknown Author'}
                          </div>
                        </div>
                        <Bookmark
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--bt-gold)' }}
                        />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div
                    style={subButtonStyle}
                    className="rounded-xl border p-3 text-xs"
                  >
                    No wishlist books yet. Lookup titles to plan next reads.
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onOpenComputer('wishlist')}
                  style={primaryButtonStyle}
                  className="w-full py-2 px-3 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Open Wishlist &amp; Lookup
                </button>
              </div>
            )}

            {/* BED & BEDSIDE NIGHTSTAND -> CURRENTLY READING & HISTORY */}
            {(focusTarget === 'bed' || focusTarget === 'bedside_table') && (
              <div className="space-y-2.5">
                <p
                  className="text-xs tabular-nums"
                  style={{ color: 'var(--bt-ink-muted)' }}
                >
                  Currently reading ({currentlyReadingBooks.length} active)
                </p>
                {currentlyReadingBooks.length === 0 ? (
                  <div
                    style={subButtonStyle}
                    className="rounded-xl border p-3 text-xs"
                  >
                    No books marked as currently reading yet.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {currentlyReadingBooks.map((book) => (
                      <button
                        key={book.work.id}
                        type="button"
                        onClick={() => onOpenBook(book.work.id)}
                        style={subButtonStyle}
                        className="w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">
                            {book.work.title}
                          </div>
                          <div
                            className="text-[10px]"
                            style={{ color: 'var(--bt-ink-muted)' }}
                          >
                            {book.work.authors?.join(', ') || 'Unknown Author'}
                            {book.primaryEdition.pageCount
                              ? ` · ${book.primaryEdition.pageCount} pp`
                              : ''}
                          </div>
                        </div>
                        <BookOpen
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--bt-accent)' }}
                        />
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenComputer('reading')}
                    style={primaryButtonStyle}
                    className="py-2 px-2.5 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Reading Log
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenComputer('history')}
                    style={subButtonStyle}
                    className="py-2 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
                  >
                    History ({stats.finished})
                  </button>
                </div>
              </div>
            )}

            {/* SHOJI DOOR -> QUICK ACTIONS & SYNC */}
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
                        style={subButtonStyle}
                        className="p-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer"
                      >
                        <Icon
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--bt-accent)' }}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div
                  className="grid grid-cols-2 gap-2 border-t pt-2"
                  style={{ borderColor: 'var(--bt-border)' }}
                >
                  <button
                    type="button"
                    onClick={() => onQuickAddBook('single', 'middle')}
                    style={subButtonStyle}
                    className="p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Book</span>
                  </button>
                  <button
                    type="button"
                    onClick={onTriggerSync}
                    disabled={!isOnline || syncing}
                    style={subButtonStyle}
                    className="p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                    />
                    <span>{syncing ? 'Syncing' : 'Sync'}</span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* BOTTOM HOVER LABEL + ROOM NAVIGATION DOCK */}
      <div className="flex flex-col items-center gap-2">
        {hoveredMeta && focusTarget === 'overview' && (
          <div
            style={cardSurfaceStyle}
            className="pointer-events-none px-3.5 py-1.5 rounded-xl border text-xs flex items-center gap-2"
          >
            <span
              className="font-bold"
              style={{ color: 'var(--bt-ink-strong)' }}
            >
              {hoveredMeta.label}
            </span>
            <span style={{ color: 'var(--bt-ink-muted)' }}>·</span>
            <span style={{ color: 'var(--bt-ink-muted)' }}>
              {hoveredMeta.hint}
            </span>
          </div>
        )}

        <nav
          aria-label="Room hotspots"
          style={cardSurfaceStyle}
          className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-2xl border max-w-full overflow-x-auto"
        >
          {(
            [
              { id: 'overview', label: 'Room', icon: Home },
              { id: 'monitor', label: 'Computer', icon: Monitor },
              { id: 'bookshelf_left', label: 'Left Shelf', icon: Library },
              { id: 'bookshelf_middle', label: 'Middle Shelf', icon: BookOpen },
              { id: 'bookshelf_right', label: 'Right Shelf', icon: Library },
              { id: 'desk_journal', label: 'Journal', icon: NotebookPen },
              { id: 'bedside_table', label: 'Bedside', icon: LampFloor },
              { id: 'bed', label: 'Bed', icon: BedDouble },
              { id: 'wishlist_display', label: 'Wishlist', icon: Bookmark },
              { id: 'door', label: 'Door', icon: DoorOpen },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const selected =
              focusTarget === item.id ||
              (item.id === 'desk_journal' &&
                (focusTarget === 'desk_books' ||
                  focusTarget.startsWith('drawer_')));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTarget(item.id)}
                style={
                  selected
                    ? primaryButtonStyle
                    : { color: 'var(--bt-ink-muted)' }
                }
                className="px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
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
