import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Compass,
  FolderPlus,
  LampDesk,
  Monitor,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import type { EnrichedBookRecord } from '../hooks/useLibraryData';
import { useI18n } from '../i18n/useI18n';
import { assignBookToStorageLocation } from '../services/libraryService';
import type { BookshelfPosition, Shelf } from '../types/domain';
import {
  BOOKSHELF_META,
  BOOKSHELF_POSITIONS,
  countCopiesOnShelfPosition,
  getBooksForShelfPosition,
  getCopyStorageLocation,
  getUnassignedBooks,
} from '../utils/bookshelfPlacement';
import { getDeterministicBookSpineStyle } from '../utils/bookSpine';
import { CoverImage } from './CoverImage';
import { StorageMoveControl } from './Bedroom/interfaces/StorageMoveControl';

interface PhysicalBookshelfViewProps {
  position: BookshelfPosition;
  books: EnrichedBookRecord[];
  shelves: Shelf[];
  dedicatedMode?: boolean;
  onReturnToLibrary: () => void;
  onSwitchShelf?: (position: BookshelfPosition) => void;
  onOpenComputer?: () => void;
  onAddBookToShelf: (position: BookshelfPosition) => void;
  onOpenBook: (workId: string) => void;
}

export function PhysicalBookshelfView({
  position,
  books,
  shelves,
  dedicatedMode = true,
  onReturnToLibrary,
  onSwitchShelf,
  onOpenComputer,
  onAddBookToShelf,
  onOpenBook,
}: PhysicalBookshelfViewProps) {
  const { t } = useI18n();
  const [displayMode, setDisplayMode] = useState<'spines' | 'covers'>('spines');
  const [query, setQuery] = useState('');
  const [showPlacePicker, setShowPlacePicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [placingId, setPlacingId] = useState<string | null>(null);
  const [inspectedWorkId, setInspectedWorkId] = useState<string | null>(null);
  const [pullingWorkId, setPullingWorkId] = useState<string | null>(null);
  const pullTimerRef = useRef<number | null>(null);

  const meta = BOOKSHELF_META[position];

  useEffect(() => {
    setQuery('');
    setInspectedWorkId(null);
    setShowPlacePicker(false);
    setPickerSearch('');
  }, [position]);

  useEffect(() => {
    return () => {
      if (pullTimerRef.current !== null) {
        window.clearTimeout(pullTimerRef.current);
      }
    };
  }, []);

  const shelfBooks = useMemo(
    () => getBooksForShelfPosition(books, shelves, position),
    [books, shelves, position]
  );

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return shelfBooks;
    return shelfBooks.filter((b) =>
      [
        b.work.title,
        b.work.originalTitle ?? '',
        b.work.authors.join(' '),
        b.isbns.map((i) => `${i.isbn13} ${i.isbn10 ?? ''}`).join(' '),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [shelfBooks, query]);

  const placeableBooks = useMemo(() => {
    const unassigned = getUnassignedBooks(books, shelves);
    const notHere = books.filter(
      (b) => !shelfBooks.some((sb) => sb.work.id === b.work.id)
    );
    const seen = new Set<string>();
    const combined: Array<{ book: EnrichedBookRecord; isUnassigned: boolean }> = [];
    for (const b of unassigned) {
      seen.add(b.work.id);
      combined.push({ book: b, isUnassigned: true });
    }
    for (const b of notHere) {
      if (!seen.has(b.work.id)) {
        combined.push({ book: b, isUnassigned: false });
      }
    }
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return combined.slice(0, 20);
    return combined
      .filter(({ book }) =>
        `${book.work.title} ${book.work.authors.join(' ')}`.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [books, shelves, shelfBooks, pickerSearch]);

  const rows = useMemo(() => {
    const perRow = displayMode === 'spines' ? 11 : 6;
    const chunks: EnrichedBookRecord[][] = [];
    for (let i = 0; i < filteredBooks.length; i += perRow) {
      chunks.push(filteredBooks.slice(i, i + perRow));
    }
    return chunks;
  }, [filteredBooks, displayMode]);

  const inspectedBook =
    filteredBooks.find((b) => b.work.id === inspectedWorkId) ??
    filteredBooks[0] ??
    null;

  const handlePullAndOpen = (workId: string) => {
    setInspectedWorkId(workId);
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      onOpenBook(workId);
      return;
    }

    if (pullTimerRef.current !== null) {
      window.clearTimeout(pullTimerRef.current);
    }
    setPullingWorkId(workId);
    pullTimerRef.current = window.setTimeout(() => {
      setPullingWorkId(null);
      pullTimerRef.current = null;
      onOpenBook(workId);
    }, 170);
  };

  return (
    <div className="archive-transition-zoom-shelf mx-auto w-full max-w-6xl space-y-4">
      {/* Top Shelf Turning & Action Strip */}
      <div className="archive-panel flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReturnToLibrary}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft
              className="h-4 w-4"
              style={{ color: 'var(--bt-accent)' }}
            />
            <span>{t('room.returnLibrary')}</span>
          </button>

          {!dedicatedMode && onSwitchShelf && (
            <div
              role="group"
              aria-label="Turn toward another bookshelf"
              style={{
                backgroundColor: 'var(--bt-surface-soft)',
                borderColor: 'var(--bt-border)',
              }}
              className="inline-flex items-center gap-1 rounded-xl border p-1"
            >
              <Compass
                className="ml-1.5 mr-0.5 hidden h-3.5 w-3.5 sm:inline"
                style={{ color: 'var(--bt-gold)' }}
              />
              {BOOKSHELF_POSITIONS.map((pos) => {
                const active = pos === position;
                return (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => onSwitchShelf(pos)}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--bt-accent)',
                            color: 'var(--bt-accent-ink)',
                          }
                        : { color: 'var(--bt-ink-muted)' }
                    }
                    className="min-h-[34px] rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                  >
                    {BOOKSHELF_META[pos].shortLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!dedicatedMode && onOpenComputer && (
            <button
              type="button"
              onClick={onOpenComputer}
              style={{
                backgroundColor: 'var(--bt-surface-soft)',
                borderColor: 'var(--bt-border-strong)',
                color: 'var(--bt-ink-strong)',
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Monitor
                className="h-3.5 w-3.5"
                style={{ color: 'var(--bt-sage)' }}
              />
              <span>Desk Computer</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowPlacePicker((prev) => !prev)}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus
              className="h-3.5 w-3.5"
              style={{ color: 'var(--bt-accent)' }}
            />
            <span>{showPlacePicker ? 'Hide Picker' : 'Place Existing Book'}</span>
          </button>
          <button
            type="button"
            onClick={() => onAddBookToShelf(position)}
            style={{
              backgroundColor: 'var(--bt-accent)',
              color: 'var(--bt-accent-ink)',
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Book Here</span>
          </button>
        </div>
      </div>

      {/* Place Existing Book Picker */}
      {showPlacePicker && (
        <div className="archive-panel rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="text-xs font-bold"
              style={{ color: 'var(--bt-ink-strong)' }}
            >
              Shelve an existing volume onto {meta.label}
            </span>
            <input
              type="search"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Search library volumes..."
              className="archive-input w-full sm:w-64 rounded-xl border px-3 py-1.5 text-xs"
            />
          </div>
          {placeableBooks.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--bt-ink-muted)' }}>
              No matching books outside this shelf.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
              {placeableBooks.map(({ book, isUnassigned }) => (
                <div
                  key={book.work.id}
                  style={{
                    backgroundColor: 'var(--bt-surface)',
                    borderColor: 'var(--bt-border)',
                  }}
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-xs font-semibold truncate"
                      style={{ color: 'var(--bt-ink-strong)' }}
                    >
                      {book.work.title}
                    </div>
                    <div
                      className="text-[10px] truncate"
                      style={{ color: 'var(--bt-ink-muted)' }}
                    >
                      {book.work.authors[0] || 'Unknown Author'} ·{' '}
                      {isUnassigned ? 'Unassigned' : 'Stored elsewhere'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={placingId === book.work.id}
                    onClick={async () => {
                      setPlacingId(book.work.id);
                      try {
                        await assignBookToStorageLocation({
                          workId: book.work.id,
                          editionId: book.primaryEdition.id,
                          location: position,
                        });
                      } finally {
                        setPlacingId(null);
                      }
                    }}
                    style={{
                      backgroundColor: 'var(--bt-accent-soft)',
                      color: 'var(--bt-accent)',
                    }}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    Shelve
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Physical Bookcase Frame */}
      <section
        aria-label={meta.label}
        className="archive-bookcase-frame relative overflow-hidden rounded-3xl p-4 sm:p-6 space-y-5"
      >
        {/* Bookcase Crown Header */}
        <div
          className="relative z-10 flex flex-col gap-3 border-b pb-3.5 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: 'var(--bt-border-strong)' }}
        >
          <div className="space-y-0.5">
            <p
              className="flex items-center gap-1.5 font-archive-display text-[11px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--bt-gold)' }}
            >
              <LampDesk className="h-3.5 w-3.5" />
              {meta.subtitle}
            </p>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2
                className="font-archive-display text-xl font-bold"
                style={{ color: 'var(--bt-ink-strong)' }}
              >
                {meta.label}
              </h2>
              <span
                className="font-mono text-xs font-semibold tabular-nums"
                style={{ color: 'var(--bt-accent)' }}
              >
                {shelfBooks.length} volume{shelfBooks.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5"
                style={{ color: 'var(--bt-ink-muted)' }}
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter this shelf..."
                className="archive-input w-full min-h-[36px] rounded-lg border pl-8 pr-3 text-xs"
              />
            </div>

            <div
              style={{
                backgroundColor: 'var(--bt-surface)',
                borderColor: 'var(--bt-border)',
              }}
              className="inline-flex rounded-lg border p-0.5 text-[11px]"
            >
              <button
                type="button"
                onClick={() => setDisplayMode('spines')}
                style={
                  displayMode === 'spines'
                    ? {
                        backgroundColor: 'var(--bt-accent)',
                        color: 'var(--bt-accent-ink)',
                      }
                    : { color: 'var(--bt-ink-muted)' }
                }
                className="min-h-[32px] rounded-md px-3 font-semibold cursor-pointer"
              >
                Spines
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('covers')}
                style={
                  displayMode === 'covers'
                    ? {
                        backgroundColor: 'var(--bt-accent)',
                        color: 'var(--bt-accent-ink)',
                      }
                    : { color: 'var(--bt-ink-muted)' }
                }
                className="min-h-[32px] rounded-md px-3 font-semibold cursor-pointer"
              >
                Covers
              </button>
            </div>
          </div>
        </div>

        {/* Physical Books on Shelf Ledges */}
        {filteredBooks.length === 0 ? (
          <div
            style={{
              backgroundColor: 'var(--bt-surface)',
              borderColor: 'var(--bt-border-strong)',
            }}
            className="rounded-2xl border border-dashed p-10 text-center space-y-3"
          >
            <p className="text-sm" style={{ color: 'var(--bt-ink-muted)' }}>
              {shelfBooks.length === 0
                ? `${meta.label} is currently waiting for its first volume.`
                : 'No books on this shelf match that filter.'}
            </p>
            <button
              type="button"
              onClick={() => onAddBookToShelf(position)}
              style={{
                backgroundColor: 'var(--bt-accent)',
                color: 'var(--bt-accent-ink)',
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Register a Book onto {meta.label}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {rows.map((row, rowIdx) => (
              <div key={rowIdx} className="archive-shelf-alcove rounded-xl pt-3">
                {displayMode === 'spines' ? (
                  <div className="flex flex-wrap items-end gap-1.5 sm:gap-2 px-3 sm:px-4 pt-3 min-h-[224px]">
                    <div
                      aria-hidden="true"
                      className="hidden sm:block h-28 w-2.5 rounded-t-sm opacity-75 shadow"
                      style={{ backgroundColor: 'var(--bt-gold)' }}
                    />
                    {row.map((b) => {
                      const spine = getDeterministicBookSpineStyle({
                        workId: b.work.id,
                        pageCount: b.primaryEdition.pageCount,
                        format: b.primaryEdition.format,
                      });
                      const isSelected = inspectedBook?.work.id === b.work.id;
                      const isPulling = pullingWorkId === b.work.id;
                      const isReading =
                        b.activeCycle?.status === 'currently_reading';

                      return (
                        <button
                          key={b.work.id}
                          type="button"
                          onMouseEnter={() => setInspectedWorkId(b.work.id)}
                          onFocus={() => setInspectedWorkId(b.work.id)}
                          onClick={() => handlePullAndOpen(b.work.id)}
                          title={`${b.work.title} — ${b.work.authors[0] || 'Unknown Author'}`}
                          aria-label={`Open ${b.work.title} from ${meta.label}`}
                          className={`archive-spine-item group relative flex flex-col items-center justify-between rounded-t-sm px-1 py-2.5 text-center select-none cursor-pointer ${
                            isPulling
                              ? 'archive-spine-pulling'
                              : isSelected
                                ? '-translate-y-1.5 ring-2'
                                : ''
                          }`}
                          style={{
                            background: spine.leatherBg,
                            width: `${spine.widthPx}px`,
                            height: `${spine.heightPx}px`,
                            ...(isSelected
                              ? ({
                                  '--tw-ring-color': 'var(--bt-accent)',
                                } as React.CSSProperties)
                              : {}),
                          }}
                        >
                          <div className="w-full space-y-1.5">
                            <div
                              className="h-1 w-full rounded-full opacity-85"
                              style={{ backgroundColor: spine.accentBand }}
                            />
                            <div
                              className="h-[3px] w-full rounded-full"
                              style={{
                                backgroundColor: spine.ribShadow,
                                boxShadow: '0 1px 0 rgba(255,255,255,0.16)',
                              }}
                            />
                            {spine.bandingVariant !== 'classic' && (
                              <div
                                className="mx-auto h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: spine.foilColor }}
                              />
                            )}
                          </div>

                          <span
                            className="font-editorial text-[11px] font-semibold leading-tight tracking-wide line-clamp-2 overflow-hidden"
                            style={{
                              color: spine.foilColor,
                              writingMode: 'vertical-rl',
                              textOrientation: 'mixed',
                              maxHeight: `${spine.heightPx - 68}px`,
                            }}
                          >
                            {b.work.title}
                          </span>

                          <div className="w-full space-y-1.5 flex flex-col items-center">
                            {isReading && (
                              <Sparkles
                                className="h-3 w-3"
                                style={{ color: '#FDE68A' }}
                              />
                            )}
                            <div
                              className="h-[3px] w-full rounded-full"
                              style={{
                                backgroundColor: spine.ribShadow,
                                boxShadow: '0 1px 0 rgba(255,255,255,0.16)',
                              }}
                            />
                            <div
                              className="h-1 w-full rounded-full opacity-80"
                              style={{ backgroundColor: spine.accentBand }}
                            />
                          </div>
                        </button>
                      );
                    })}
                    <div
                      aria-hidden="true"
                      className="hidden sm:block h-24 w-2.5 rounded-t-sm opacity-75 shadow"
                      style={{ backgroundColor: 'var(--bt-gold)' }}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 px-3 sm:px-4 pt-3 pb-2">
                    {row.map((b) => (
                      <button
                        key={b.work.id}
                        type="button"
                        onMouseEnter={() => setInspectedWorkId(b.work.id)}
                        onClick={() => handlePullAndOpen(b.work.id)}
                        className="group text-left space-y-1.5 transition-transform hover:-translate-y-1.5 cursor-pointer"
                      >
                        <CoverImage
                          title={b.work.title}
                          author={b.work.authors[0]}
                          edition={b.primaryEdition}
                        />
                        <p
                          className="font-editorial text-xs font-semibold line-clamp-1"
                          style={{ color: 'var(--bt-ink-strong)' }}
                        >
                          {b.work.title}
                        </p>
                      </button>
                    ))}
                  </div>
                )}

                <div className="archive-shelf-ledge rounded-b-md" />
              </div>
            ))}
          </div>
        )}

        {/* Touch-Friendly Lectern Bar & Shelf Relocation */}
        {inspectedBook && (
          <div className="archive-panel rounded-2xl p-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-14 shrink-0">
                <CoverImage
                  title={inspectedBook.work.title}
                  author={inspectedBook.work.authors[0]}
                  edition={inspectedBook.primaryEdition}
                />
              </div>
              <div className="min-w-0 space-y-1">
                <p
                  className="text-[10px] font-mono uppercase tracking-widest"
                  style={{ color: 'var(--bt-gold)' }}
                >
                  Selected on {meta.label}
                </p>
                <h3
                  className="font-editorial text-base font-bold truncate"
                  style={{ color: 'var(--bt-ink-strong)' }}
                >
                  {inspectedBook.work.title}
                </h3>
                <p
                  className="text-xs truncate"
                  style={{ color: 'var(--bt-ink-muted)' }}
                >
                  {inspectedBook.work.authors.join(', ') || 'Unknown Author'}
                  {inspectedBook.primaryEdition.publishers[0]
                    ? ` · ${inspectedBook.primaryEdition.publishers[0]}`
                    : ''}
                </p>
                <div
                  className="flex flex-wrap items-center gap-2 text-[11px] font-mono"
                  style={{ color: 'var(--bt-ink-muted)' }}
                >
                  <span>
                    {countCopiesOnShelfPosition(inspectedBook, position) ||
                      inspectedBook.ownedCopiesCount}{' '}
                    cop{inspectedBook.ownedCopiesCount === 1 ? 'y' : 'ies'}
                  </span>
                  {inspectedBook.isbns[0] && (
                    <span>· ID {inspectedBook.isbns[0].isbn13}</span>
                  )}
                  {inspectedBook.activeCycle && (
                    <span
                      style={{
                        backgroundColor: 'var(--bt-sage-soft)',
                        color: 'var(--bt-sage)',
                        borderColor: 'var(--bt-border)',
                      }}
                      className="rounded border px-2 py-0.5 capitalize font-semibold"
                    >
                      {inspectedBook.activeCycle.status.replace('_', ' ')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-end">
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--bt-ink-muted)' }}
                >
                  Move to:
                </span>
                <StorageMoveControl
                  workId={inspectedBook.work.id}
                  editionId={inspectedBook.primaryEdition.id}
                  copyId={
                    inspectedBook.copies.find(
                      (c) => !c.deletedAt && getCopyStorageLocation(c) === position
                    )?.id
                  }
                  currentLocation={position}
                  sourceLocation={position}
                  compact
                />
              </div>

              <button
                type="button"
                onClick={() => handlePullAndOpen(inspectedBook.work.id)}
                style={{
                  backgroundColor: 'var(--bt-accent)',
                  color: 'var(--bt-accent-ink)',
                }}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Open Details</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
