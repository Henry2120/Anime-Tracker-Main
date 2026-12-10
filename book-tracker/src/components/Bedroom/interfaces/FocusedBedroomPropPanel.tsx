import React, { useMemo } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Monitor,
  NotebookPen,
  PauseCircle,
  ScanBarcode,
} from 'lucide-react';
import type { EnrichedBookRecord } from '../../../hooks/useLibraryData';
import { updateCycleStatus } from '../../../services/libraryService';
import type { ComputerTab } from '../../ArchiveComputerModal';
import type { BedroomFocusTarget } from '../bedroomTypes';
import { BEDROOM_OBJECTS } from '../bedroomTypes';
import {
  getPrimaryStorageLocation,
  getUnassignedBooks,
} from '../../../utils/bookshelfPlacement';
import { StorageMoveControl } from './StorageMoveControl';

interface FocusedBedroomPropPanelProps {
  focusTarget: Exclude<BedroomFocusTarget, 'overview'>;
  books: EnrichedBookRecord[];
  shelves: import('../../../types/domain').Shelf[];
  onBackToRoom: () => void;
  onOpenComputer: (tab?: ComputerTab) => void;
  onOpenBook: (workId: string) => void;
  onOpenScanner: () => void;
  onOpenJournal: () => void;
}

export const FocusedBedroomPropPanel: React.FC<FocusedBedroomPropPanelProps> = ({
  focusTarget,
  books,
  shelves,
  onBackToRoom,
  onOpenComputer,
  onOpenBook,
  onOpenScanner,
  onOpenJournal,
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

  const focusedMeta = BEDROOM_OBJECTS[focusTarget];

  const stats = useMemo(() => {
    let reading = 0;
    let finished = 0;
    for (const b of books) {
      const s = b.activeCycle?.status;
      if (s === 'currently_reading') reading++;
      else if (s === 'finished') finished++;
    }
    return { total: books.length, reading, finished };
  }, [books]);

  const unassignedOrRecentBooks = useMemo(() => {
    const unassigned = getUnassignedBooks(books, shelves);
    if (unassigned.length > 0) return unassigned.slice(0, 6);
    return [...books]
      .sort((a, b) =>
        (b.work.updatedAt || b.work.createdAt).localeCompare(
          a.work.updatedAt || a.work.createdAt
        )
      )
      .slice(0, 5);
  }, [books, shelves]);

  const hasUnassigned = useMemo(
    () => getUnassignedBooks(books, shelves).length > 0,
    [books, shelves]
  );

  const wishlistBooks = useMemo(
    () =>
      books
        .filter(
          (b) =>
            b.activeCycle?.status === 'want_to_read' || b.wishlistCopiesCount > 0
        )
        .slice(0, 6),
    [books]
  );

  const currentlyReadingBooks = useMemo(
    () =>
      books
        .filter((b) => b.activeCycle?.status === 'currently_reading')
        .slice(0, 6),
    [books]
  );

  const handleUpdateReadingStatus = async (
    book: EnrichedBookRecord,
    nextStatus: 'finished' | 'on_hold'
  ) => {
    if (!book.activeCycle) return;
    await updateCycleStatus(book.activeCycle.id, nextStatus, {
      finishedAt:
        nextStatus === 'finished' ? new Date().toISOString().slice(0, 10) : null,
    });
  };

  return (
    <aside
      id="bedroom-focus-panel"
      style={cardSurfaceStyle}
      className="pointer-events-auto w-full sm:w-92 max-h-[65vh] overflow-y-auto rounded-2xl border p-4 space-y-3.5"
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
          onClick={onBackToRoom}
          style={subButtonStyle}
          className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer"
        >
          Back to Room
        </button>
      </div>

      {/* COMPUTER MONITOR -> ONLY OBJECT EXPOSING FULL WORKSTATION */}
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
                <div className="text-base font-bold tabular-nums">{item.val}</div>
                <div
                  className="text-[10px] font-semibold"
                  style={{ color: 'var(--bt-ink-muted)' }}
                >
                  {item.label}
                </div>
              </div>
            ))}
          </div>

          <button
            id="monitor-open-computer-btn"
            type="button"
            onClick={() => onOpenComputer('library')}
            style={primaryButtonStyle}
            className="w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Monitor className="h-4 w-4" />
            <span>Open Complete Library Workstation</span>
          </button>
        </div>
      )}

      {/* DESK SCANNER (if panel preview is visible) */}
      {focusTarget === 'desk_scanner' && (
        <div className="space-y-3">
          <p className="text-xs" style={{ color: 'var(--bt-ink-muted)' }}>
            Decode book barcodes via camera or photo, validate ISBN/EAN-13, and register editions directly into storage.
          </p>
          <button
            type="button"
            onClick={onOpenScanner}
            style={primaryButtonStyle}
            className="w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <ScanBarcode className="h-4 w-4" />
            <span>Open Desk Book Scanner</span>
          </button>
        </div>
      )}

      {/* DESK JOURNAL (if panel preview is visible) */}
      {focusTarget === 'desk_journal' && (
        <div className="space-y-3">
          <p className="text-xs" style={{ color: 'var(--bt-ink-muted)' }}>
            Read personal quotes, reflections, and book reviews.
          </p>
          <button
            type="button"
            onClick={onOpenJournal}
            style={primaryButtonStyle}
            className="w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <NotebookPen className="h-4 w-4" />
            <span>Open Journal &amp; Reviews</span>
          </button>
        </div>
      )}

      {/* STACKED DESK BOOKS -> RECENT & UNASSIGNED VOLUMES WITH DIRECT STORAGE PLACEMENT */}
      {focusTarget === 'desk_books' && (
        <div className="space-y-3">
          <p className="text-xs" style={{ color: 'var(--bt-ink-muted)' }}>
            {hasUnassigned
              ? 'Unassigned volumes waiting on your desk to be shelved or stored in a drawer:'
              : 'Recently updated books on your desk:'}
          </p>
          {unassignedOrRecentBooks.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
              {unassignedOrRecentBooks.map((book) => {
                const currentLoc = getPrimaryStorageLocation(book, shelves);
                return (
                  <div
                    key={book.work.id}
                    style={subButtonStyle}
                    className="rounded-xl border p-2.5 space-y-2"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBook(book.work.id)}
                      className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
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
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span
                        className="text-[10px] font-semibold"
                        style={{ color: 'var(--bt-ink-muted)' }}
                      >
                        Place:
                      </span>
                      <StorageMoveControl
                        workId={book.work.id}
                        editionId={book.primaryEdition.id}
                        currentLocation={currentLoc}
                        compact
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={subButtonStyle} className="rounded-xl border p-3 text-xs">
              Your desk stack is clear — all volumes are organized!
            </div>
          )}
        </div>
      )}

      {/* WISHLIST DISPLAY LEDGE -> STRICTLY SCOPED PINNED WISHLIST TITLES */}
      {focusTarget === 'wishlist_display' && (
        <div className="space-y-2.5">
          <p className="text-xs tabular-nums" style={{ color: 'var(--bt-ink-muted)' }}>
            {wishlistBooks.length} pinned wishlist title
            {wishlistBooks.length === 1 ? '' : 's'}
          </p>
          {wishlistBooks.length > 0 ? (
            <div className="space-y-1.5 max-h-52 overflow-y-auto">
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
            <div style={subButtonStyle} className="rounded-xl border p-3 text-xs">
              No titles on your wishlist ledge yet.
            </div>
          )}
        </div>
      )}

      {/* BED & BEDSIDE NIGHTSTAND -> STRICTLY SCOPED CURRENTLY READING */}
      {(focusTarget === 'bed' || focusTarget === 'bedside_table') && (
        <div className="space-y-2.5">
          <p className="text-xs tabular-nums" style={{ color: 'var(--bt-ink-muted)' }}>
            Currently reading ({currentlyReadingBooks.length} active)
          </p>
          {currentlyReadingBooks.length === 0 ? (
            <div style={subButtonStyle} className="rounded-xl border p-3 text-xs">
              No books marked as currently reading right now.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
              {currentlyReadingBooks.map((book) => (
                <div
                  key={book.work.id}
                  style={subButtonStyle}
                  className="rounded-xl border p-2.5 space-y-2"
                >
                  <button
                    type="button"
                    onClick={() => onOpenBook(book.work.id)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">
                        {book.work.title}
                      </div>
                      <div className="text-[10px]" style={{ color: 'var(--bt-ink-muted)' }}>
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

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleUpdateReadingStatus(book, 'finished')}
                      style={{
                        backgroundColor: 'var(--bt-surface)',
                        borderColor: 'var(--bt-border)',
                        color: 'var(--bt-sage)',
                      }}
                      className="flex-1 rounded-lg border px-2 py-1 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Finish</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUpdateReadingStatus(book, 'on_hold')}
                      style={{
                        backgroundColor: 'var(--bt-surface)',
                        borderColor: 'var(--bt-border)',
                        color: 'var(--bt-ink-muted)',
                      }}
                      className="flex-1 rounded-lg border px-2 py-1 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <PauseCircle className="h-3 w-3" />
                      <span>Pause</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
