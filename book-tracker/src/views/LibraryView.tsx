import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Edit3,
  LampDesk,
  Layers,
  Library,
  Plus,
  ScanBarcode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ArchiveTransitionStage } from '../components/ArchiveTransitionStage';
import { CoverImage } from '../components/CoverImage';
import { StorageMoveControl } from '../components/Bedroom/interfaces/StorageMoveControl';
import type { EnrichedBookRecord } from '../hooks/useLibraryData';
import { useI18n } from '../i18n/useI18n';
import { deleteShelf, saveShelf } from '../services/libraryService';
import type { BookFormat, BookStorageLocation, Shelf } from '../types/domain';
import {
  ALL_STORAGE_LOCATIONS,
  getBooksForStorageLocation,
  getPrimaryStorageLocation,
  getUnassignedBooks,
  normalizeStorageLocation,
  STORAGE_LOCATION_META,
} from '../utils/bookshelfPlacement';

export type ShelfBucketKey = '__all__' | '__unshelved__' | '__unassigned__' | `__loc:${BookStorageLocation}` | string;

interface LibraryViewProps {
  books: EnrichedBookRecord[];
  shelves: Shelf[];
  viewMode: 'shelves' | 'catalog';
  selectedShelfKey: ShelfBucketKey;
  initialQuery?: string;
  onChangeShelfKey: (key: ShelfBucketKey) => void;
  onChangeViewMode: (mode: 'shelves' | 'catalog') => void;
  onOpenBook: (workId: string) => void;
  onOpenAddBook: () => void;
  onOpenBatchScan: () => void;
}

export function LibraryView({
  books,
  shelves,
  viewMode,
  selectedShelfKey,
  initialQuery,
  onChangeShelfKey,
  onChangeViewMode,
  onOpenBook,
  onOpenAddBook,
  onOpenBatchScan,
}: LibraryViewProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState(initialQuery ?? '');
  const [ownershipFilter, setOwnershipFilter] = useState<'all' | 'owned' | 'wishlist'>('all');
  const [formatFilter, setFormatFilter] = useState<BookFormat | 'all'>('all');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [shelfFilter, setShelfFilter] = useState<string>('all');

  // Visual Bookshelves aisle state
  const [inspectedWorkId, setInspectedWorkId] = useState<string | null>(null);

  // Existing custom shelf rename/delete state
  const [renamingShelfId, setRenamingShelfId] = useState<string | null>(null);
  const [renameShelfText, setRenameShelfText] = useState('');
  const [confirmDeleteShelfId, setConfirmDeleteShelfId] = useState<string | null>(null);

  useEffect(() => {
    if (initialQuery !== undefined) {
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  const languages = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => b.editions.forEach((e) => set.add(e.language.toUpperCase())));
    return Array.from(set).sort();
  }, [books]);

  const customShelves = useMemo(
    () =>
      shelves.filter(
        (s) => !s.position && !normalizeStorageLocation(s.name)
      ),
    [shelves]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => {
      if (ownershipFilter === 'owned' && b.ownedCopiesCount === 0) return false;
      if (ownershipFilter === 'wishlist' && b.wishlistCopiesCount === 0) return false;
      if (shelfFilter === '__unassigned__') {
        const isUnassigned = getUnassignedBooks([b], shelves).length > 0;
        if (!isUnassigned) return false;
      } else if (shelfFilter.startsWith('__loc:')) {
        const loc = shelfFilter.slice(6) as BookStorageLocation;
        if (getBooksForStorageLocation([b], shelves, loc).length === 0) return false;
      } else if (shelfFilter !== 'all' && !b.shelfIds.includes(shelfFilter)) {
        return false;
      }
      if (formatFilter !== 'all' && !b.editions.some((e) => e.format === formatFilter)) return false;
      if (langFilter !== 'all' && !b.editions.some((e) => e.language.toUpperCase() === langFilter)) {
        return false;
      }
      if (!q) return true;
      const hay = [
        b.work.title,
        b.work.originalTitle ?? '',
        b.work.authors.join(' '),
        b.editions.map((e) => e.publishers.join(' ')).join(' '),
        b.isbns.map((i) => `${i.isbn13} ${i.isbn10 ?? ''}`).join(' '),
        b.work.genres.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [books, shelves, query, ownershipFilter, formatFilter, langFilter, shelfFilter]);

  const bookcaseBays = useMemo(
    () =>
      [
        {
          key: '__all__' as ShelfBucketKey,
          label: 'All Volumes',
          bayBooks: filtered,
        },
        ...ALL_STORAGE_LOCATIONS.map((loc) => ({
          key: `__loc:${loc}` as ShelfBucketKey,
          label: STORAGE_LOCATION_META[loc].label,
          bayBooks: getBooksForStorageLocation(filtered, shelves, loc),
        })),
        {
          key: '__unassigned__' as ShelfBucketKey,
          label: 'Unassigned Storage',
          bayBooks: getUnassignedBooks(filtered, shelves),
        },
        ...customShelves.map((s) => ({
          key: s.id as ShelfBucketKey,
          label: s.name,
          bayBooks: filtered.filter((b) => b.shelfIds.includes(s.id)),
        })),
      ],
    [filtered, shelves, customShelves]
  );

  // Books displayed inside the focused Bookcase
  const aisleBooks = useMemo(() => {
    if (selectedShelfKey === '__all__') return filtered;
    if (selectedShelfKey === '__unshelved__' || selectedShelfKey === '__unassigned__') {
      return getUnassignedBooks(filtered, shelves);
    }
    if (selectedShelfKey.startsWith('__loc:')) {
      const loc = selectedShelfKey.slice(6) as BookStorageLocation;
      return getBooksForStorageLocation(filtered, shelves, loc);
    }
    return filtered.filter((b) => b.shelfIds.includes(selectedShelfKey));
  }, [filtered, shelves, selectedShelfKey]);

  const shelfRows = useMemo(() => {
    const chunkSize = 6;
    const rows: EnrichedBookRecord[][] = [];
    for (let i = 0; i < aisleBooks.length; i += chunkSize) {
      rows.push(aisleBooks.slice(i, i + chunkSize));
    }
    return rows;
  }, [aisleBooks]);

  const inspectedBook =
    aisleBooks.find((b) => b.work.id === inspectedWorkId) ?? aisleBooks[0] ?? null;

  const activeShelfObj = customShelves.find((s) => s.id === selectedShelfKey) ?? null;
  const activeStorageLoc: BookStorageLocation | null = selectedShelfKey.startsWith('__loc:')
    ? (selectedShelfKey.slice(6) as BookStorageLocation)
    : null;

  const handlePullAndOpenBook = (workId: string) => {
    setInspectedWorkId(workId);
    onOpenBook(workId);
  };

  const handleRenameShelf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingShelfId || !renameShelfText.trim()) return;
    await saveShelf({ id: renamingShelfId, name: renameShelfText.trim() });
    setRenamingShelfId(null);
    setRenameShelfText('');
  };

  const handleDeleteShelf = async (shelfId: string) => {
    await deleteShelf(shelfId);
    if (selectedShelfKey === shelfId) {
      onChangeShelfKey('__all__');
    }
    setConfirmDeleteShelfId(null);
  };

  return (
    <div className="space-y-5">
      {/* Shelf Directory & Search Bar */}
      <div className="archive-panel rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--bt-ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('library.searchPlaceholder')}
              className="archive-input w-full min-h-[44px] rounded-xl border pl-10 pr-4 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface-soft)] p-1">
              <button
                type="button"
                onClick={() => onChangeViewMode('shelves')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  viewMode === 'shelves'
                    ? 'bg-[var(--bt-surface)] text-[var(--bt-ink-strong)] border border-[var(--bt-border-strong)] shadow-sm'
                    : 'text-[var(--bt-ink-muted)] hover:text-[var(--bt-ink-strong)]'
                }`}
              >
                <Library className="h-3.5 w-3.5" />
                {t('library.shelvesView')}
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('catalog')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  viewMode === 'catalog'
                    ? 'bg-[var(--bt-surface)] text-[var(--bt-ink-strong)] border border-[var(--bt-border-strong)] shadow-sm'
                    : 'text-[var(--bt-ink-muted)] hover:text-[var(--bt-ink-strong)]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                {t('library.catalogView')}
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenBatchScan}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--bt-border-strong)] bg-[var(--bt-surface-soft)] px-3 text-xs font-semibold text-[var(--bt-ink-strong)] hover:border-[var(--bt-sage)]"
            >
              <ScanBarcode className="h-4 w-4 text-[var(--bt-sage)]" />
              {t('action.batchScan')}
            </button>

            <button
              type="button"
              onClick={onOpenAddBook}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--bt-accent)] px-3.5 text-xs font-semibold text-[var(--bt-accent-ink)] hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              {t('action.addBook')}
            </button>
          </div>
        </div>

        {/* Facet Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(['all', 'owned', 'wishlist'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setOwnershipFilter(f)}
              className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                ownershipFilter === f
                  ? 'border-[var(--bt-accent)] bg-[var(--bt-accent-soft)] text-[var(--bt-ink-strong)]'
                  : 'border-[var(--bt-border)] bg-[var(--bt-surface-soft)] text-[var(--bt-ink-muted)] hover:text-[var(--bt-ink-strong)]'
              }`}
            >
              {f}
            </button>
          ))}

          {viewMode === 'catalog' && (
            <select
              value={shelfFilter}
              onChange={(e) => setShelfFilter(e.target.value)}
              className="archive-input min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium"
            >
              <option value="all">All Storage &amp; Shelves</option>
              <option value="__unassigned__">Unassigned Storage</option>
              <optgroup label="Bedroom Bookshelves">
                {ALL_STORAGE_LOCATIONS.filter((loc) =>
                  loc.startsWith('top_') || loc.startsWith('bottom_')
                ).map((loc) => (
                  <option key={loc} value={`__loc:${loc}`}>
                    {STORAGE_LOCATION_META[loc].label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Desk Cabinet Drawers">
                {ALL_STORAGE_LOCATIONS.filter((loc) =>
                  loc.startsWith('drawer_')
                ).map((loc) => (
                  <option key={loc} value={`__loc:${loc}`}>
                    {STORAGE_LOCATION_META[loc].label}
                  </option>
                ))}
              </optgroup>
              {customShelves.length > 0 && (
                <optgroup label="Custom Shelves">
                  {customShelves.map((s) => (
                    <option key={s.id} value={s.id}>
                      Shelf: {s.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          )}

          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value as BookFormat | 'all')}
            className="archive-input min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium"
          >
            <option value="all">All Formats</option>
            <option value="paperback">Paperback</option>
            <option value="hardcover">Hardcover</option>
            <option value="bunko">Bunko</option>
            <option value="tankobon">Tankobon</option>
            <option value="box_set">Box Set</option>
            <option value="ebook">E-book</option>
          </select>

          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="archive-input min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium"
          >
            <option value="all">All Languages</option>
            {languages.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <span className="ml-auto font-mono text-[11px] text-[var(--bt-ink-muted)] tabular-nums">
            {viewMode === 'shelves' ? aisleBooks.length : filtered.length} book(s)
          </span>
        </div>
      </div>

      {/* MODE 1: PHYSICAL WOODEN BOOKCASES */}
      {viewMode === 'shelves' && (
        <div className="space-y-5">
          {/* Row of Custom Shelf Bays */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {bookcaseBays.map((bay) => {
              const active = selectedShelfKey === bay.key;
              return (
                <button
                  key={bay.key}
                  type="button"
                  onClick={() => {
                    onChangeShelfKey(bay.key);
                    setRenamingShelfId(null);
                    setConfirmDeleteShelfId(null);
                  }}
                  className={`archive-bookcase-frame rounded-2xl p-3 text-left transition-all flex flex-col justify-between min-h-[84px] ${
                    active
                      ? 'ring-2 ring-[var(--bt-accent)] border-[var(--bt-accent)] shadow-md'
                      : 'opacity-85 hover:opacity-100 hover:border-[var(--bt-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="archive-brass-plaque rounded px-2 py-0.5 font-archive-display text-[10px] font-bold truncate max-w-[135px]">
                      {bay.label}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[var(--bt-ink-strong)] tabular-nums">
                      {bay.bayBooks.length}
                    </span>
                  </div>

                  <div className="mt-2 pt-1.5 border-t border-[var(--bt-border)] text-[11px] text-[var(--bt-ink-muted)] truncate">
                    {bay.bayBooks.length === 0
                      ? 'Empty shelf'
                      : `${bay.bayBooks.length} volume${bay.bayBooks.length === 1 ? '' : 's'}`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Focused Bookcase Frame with Zoom Transition */}
          <ArchiveTransitionStage transitionKey={selectedShelfKey} kind="zoom-shelf">
            <section className="archive-bookcase-frame rounded-3xl p-4 sm:p-6 space-y-5 relative overflow-hidden">
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--bt-border)] pb-3.5">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-archive-display text-[11px] uppercase tracking-[0.18em] text-[var(--bt-gold)] flex items-center gap-1.5">
                    <LampDesk className="h-3.5 w-3.5" />
                    Bookshelves · Collection Directory
                  </p>
                  {renamingShelfId && activeShelfObj && renamingShelfId === activeShelfObj.id ? (
                    <form onSubmit={handleRenameShelf} className="flex items-center gap-2 pt-1">
                      <input
                        value={renameShelfText}
                        onChange={(e) => setRenameShelfText(e.target.value)}
                        className="archive-input rounded-lg border px-2.5 py-1 text-xs"
                      />
                      <button
                        type="submit"
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[var(--bt-accent)] px-2.5 text-xs font-semibold text-[var(--bt-accent-ink)]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingShelfId(null)}
                        className="min-h-[32px] px-2 text-xs text-[var(--bt-ink-muted)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <h2 className="font-archive-display text-lg sm:text-xl font-bold text-[var(--bt-ink-strong)] truncate">
                      {selectedShelfKey === '__all__'
                        ? 'Complete Library'
                        : selectedShelfKey === '__unshelved__' || selectedShelfKey === '__unassigned__'
                          ? 'Unassigned Storage'
                          : activeStorageLoc
                            ? STORAGE_LOCATION_META[activeStorageLoc].label
                            : activeShelfObj?.name ?? 'Shelf'}
                    </h2>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">

                  {activeShelfObj && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingShelfId(activeShelfObj.id);
                          setRenameShelfText(activeShelfObj.name);
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--bt-border-strong)] bg-[var(--bt-surface)] px-2.5 text-xs font-medium text-[var(--bt-ink-strong)]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Rename
                      </button>
                      {confirmDeleteShelfId === activeShelfObj.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteShelf(activeShelfObj.id)}
                            className="min-h-[34px] rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white"
                          >
                            Confirm Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteShelfId(null)}
                            className="min-h-[34px] rounded-lg border border-[var(--bt-border)] px-2 text-xs text-[var(--bt-ink-muted)]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteShelfId(activeShelfObj.id)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-500/40 bg-[var(--bt-danger-soft)] px-2.5 text-xs font-medium text-[var(--bt-danger)]"
                          title="Delete Shelf (keeps all books)"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete Shelf
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Bookcase Shelves with Wooden Ledges & Bookends */}
              {aisleBooks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--bt-border-strong)] bg-[var(--bt-surface)]/80 p-10 text-center space-y-2">
                  <p className="text-sm text-[var(--bt-ink-muted)]">{t('library.empty')}</p>
                  <button
                    type="button"
                    onClick={onOpenAddBook}
                    className="text-xs font-semibold text-[var(--bt-accent)] hover:underline"
                  >
                    Add a book to this shelf →
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {shelfRows.map((row, rowIdx) => (
                    <div key={rowIdx} className="archive-shelf-alcove rounded-xl pt-3">
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 px-3 sm:px-4 pt-3 pb-3 items-stretch">
                        {row.map((b) => {
                          const isSelected = inspectedBook?.work.id === b.work.id;
                          return (
                            <button
                              key={b.work.id}
                              type="button"
                              onMouseEnter={() => setInspectedWorkId(b.work.id)}
                              onFocus={() => setInspectedWorkId(b.work.id)}
                              onClick={() => handlePullAndOpenBook(b.work.id)}
                              className={`group flex flex-col justify-between rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface)] p-2.5 text-left gap-2 transition-transform hover:-translate-y-1 cursor-pointer ${
                                isSelected ? 'ring-2 ring-[var(--bt-accent)] border-[var(--bt-accent)]' : ''
                              }`}
                            >
                              <div className="w-full empty:hidden">
                                <CoverImage
                                  title={b.work.title}
                                  author={b.work.authors[0]}
                                  edition={b.primaryEdition}
                                />
                              </div>
                              <div className="space-y-1">
                                <p className="font-editorial text-xs font-semibold text-[var(--bt-ink-strong)] line-clamp-2 group-hover:text-[var(--bt-accent)]">
                                  {b.work.title}
                                </p>
                                <p className="text-[11px] text-[var(--bt-ink-muted)] truncate">
                                  {b.work.authors[0] || 'Unknown Author'}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Wooden Shelf Ledge */}
                      <div className="archive-shelf-ledge rounded-b-md" />
                    </div>
                  ))}
                </div>
              )}

              {/* Focused Book Preview Strip */}
              {inspectedBook && (
                <div className="archive-panel rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-[var(--bt-border-strong)]">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 shrink-0 empty:hidden">
                      <CoverImage
                        title={inspectedBook.work.title}
                        author={inspectedBook.work.authors[0]}
                        edition={inspectedBook.primaryEdition}
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-[10px] font-mono uppercase tracking-widest text-[var(--bt-gold)]">
                        Selected Book · Tap any book to open
                      </p>
                      <h3 className="font-editorial text-base font-bold text-[var(--bt-ink-strong)] truncate">
                        {inspectedBook.work.title}
                      </h3>
                      <p className="text-xs text-[var(--bt-ink-muted)] truncate">
                        {inspectedBook.work.authors.join(', ') || 'Unknown Author'}
                        {inspectedBook.primaryEdition.publishers[0]
                          ? ` · ${inspectedBook.primaryEdition.publishers[0]}`
                          : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--bt-ink-muted)]">
                        <span>{inspectedBook.ownedCopiesCount} owned</span>
                        {inspectedBook.isbns[0] && (
                          <span>· ID {inspectedBook.isbns[0].isbn13}</span>
                        )}
                        {inspectedBook.activeCycle && (
                          <span className="rounded bg-[var(--bt-sage-soft)] border border-[var(--bt-border)] px-2 py-0.5 text-[var(--bt-sage)] font-semibold capitalize">
                            {inspectedBook.activeCycle.status.replace('_', ' ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <StorageMoveControl
                      workId={inspectedBook.work.id}
                      editionId={inspectedBook.primaryEdition.id}
                      currentLocation={getPrimaryStorageLocation(inspectedBook, shelves)}
                      compact
                    />
                    <button
                      type="button"
                      onClick={() => handlePullAndOpenBook(inspectedBook.work.id)}
                      className="inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[var(--bt-accent)] px-4 text-xs font-semibold text-[var(--bt-accent-ink)] hover:opacity-90 shrink-0"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Open Book
                    </button>
                  </div>
                </div>
              )}
            </section>
          </ArchiveTransitionStage>
        </div>
      )}

      {/* MODE 2: CATALOG VIEW (FAST SEARCH / GRID) */}
      {viewMode === 'catalog' && (
        <>
          {filtered.length === 0 ? (
            <div className="archive-panel rounded-2xl border-dashed p-10 text-center text-sm text-[var(--bt-ink-muted)]">
              {t('library.empty')}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
              {filtered.map((b) => {
                const storageLoc = getPrimaryStorageLocation(b, shelves);
                return (
                  <button
                    key={b.work.id}
                    type="button"
                    onClick={() => onOpenBook(b.work.id)}
                    className="archive-panel group flex flex-col rounded-2xl p-3 text-left transition-all hover:border-[var(--bt-accent)] hover:-translate-y-0.5"
                  >
                    <CoverImage
                      title={b.work.title}
                      author={b.work.authors[0]}
                      edition={b.primaryEdition}
                    />
                    <div className="mt-2.5 space-y-1 flex-1">
                      <h3 className="font-editorial text-sm font-semibold text-[var(--bt-ink-strong)] line-clamp-2 group-hover:text-[var(--bt-accent)]">
                        {b.work.title}
                      </h3>
                      <p className="text-xs text-[var(--bt-ink-muted)] truncate">
                        {b.work.authors.join(', ') || 'Unknown Author'}
                      </p>
                      <p className="text-[10px] font-mono text-[var(--bt-gold)] truncate">
                        {storageLoc
                          ? STORAGE_LOCATION_META[storageLoc].shortLabel
                          : 'Unassigned'}
                      </p>
                    </div>
                    <div className="mt-2 pt-2 border-t border-[var(--bt-border)] flex items-center justify-between text-[11px] font-mono text-[var(--bt-ink-muted)]">
                      <span>
                        {b.ownedCopiesCount > 0 ? `${b.ownedCopiesCount} owned` : '0 owned'}
                      </span>
                      {b.activeCycle && (
                        <span className="text-[var(--bt-gold)] font-semibold capitalize">
                          {b.activeCycle.status.replace('_', ' ')}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
