import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  BookOpen,
  FolderPlus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { EnrichedBookRecord } from '../../../hooks/useLibraryData';
import {
  assignBookToStorageLocation,
  unassignBookFromStorage,
} from '../../../services/libraryService';
import type { CabinetDrawerPosition, Shelf } from '../../../types/domain';
import {
  CABINET_DRAWER_META,
  countCopiesInStorageLocation,
  getBooksForDrawerPosition,
  getCopyStorageLocation,
  getUnassignedBooks,
} from '../../../utils/bookshelfPlacement';
import { StorageMoveControl } from './StorageMoveControl';

interface DedicatedDrawerInterfaceProps {
  drawer: CabinetDrawerPosition;
  books: EnrichedBookRecord[];
  shelves: Shelf[];
  onBackToRoom: () => void;
  onOpenBook: (workId: string) => void;
  onAddBookHere: (drawer: CabinetDrawerPosition) => void;
}

export const DedicatedDrawerInterface: React.FC<DedicatedDrawerInterfaceProps> = ({
  drawer,
  books,
  shelves,
  onBackToRoom,
  onOpenBook,
  onAddBookHere,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showPlacePicker, setShowPlacePicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const meta = CABINET_DRAWER_META[drawer];

  const drawerBooks = useMemo(
    () => getBooksForDrawerPosition(books, shelves, drawer),
    [books, shelves, drawer]
  );

  const filteredDrawerBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return drawerBooks;
    return drawerBooks.filter((b) =>
      `${b.work.title} ${b.work.authors?.join(' ') ?? ''} ${b.primaryEdition.publishers?.join(' ') ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [drawerBooks, searchQuery]);

  const placeableBooks = useMemo(() => {
    const unassigned = getUnassignedBooks(books, shelves);
    const notHere = books.filter(
      (b) => !drawerBooks.some((dbBook) => dbBook.work.id === b.work.id)
    );
    // Prioritize unassigned books first so users see unstored books immediately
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
    if (!q) return combined.slice(0, 24);
    return combined
      .filter(({ book }) =>
        `${book.work.title} ${book.work.authors?.join(' ') ?? ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 24);
  }, [books, shelves, drawerBooks, pickerSearch]);

  const handlePlaceExisting = async (book: EnrichedBookRecord) => {
    setBusyId(book.work.id);
    try {
      await assignBookToStorageLocation({
        workId: book.work.id,
        editionId: book.primaryEdition.id,
        location: drawer,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleUnassign = async (book: EnrichedBookRecord) => {
    const copyInDrawer = book.copies.find(
      (c) => !c.deletedAt && getCopyStorageLocation(c) === drawer
    );
    setBusyId(book.work.id);
    try {
      await unassignBookFromStorage({
        workId: book.work.id,
        copyId: copyInDrawer?.id,
        location: drawer,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      id={`dedicated-drawer-${drawer}`}
      style={{
        backgroundColor: 'var(--bt-surface)',
        borderColor: 'var(--bt-border-strong)',
        color: 'var(--bt-ink)',
        boxShadow: 'var(--bt-shadow)',
      }}
      className="mx-auto w-full max-w-4xl rounded-2xl border overflow-hidden"
    >
      {/* HEADER BAR */}
      <div
        style={{
          backgroundColor: 'var(--bt-surface-soft)',
          borderColor: 'var(--bt-border)',
        }}
        className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6"
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToRoom}
            style={{
              backgroundColor: 'var(--bt-surface)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer hover:opacity-90"
          >
            <ArrowLeft className="h-3.5 w-3.5" style={{ color: 'var(--bt-accent)' }} />
            <span>Back to Room</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Archive className="h-4 w-4 shrink-0" style={{ color: 'var(--bt-accent)' }} />
              <h2
                className="font-archive-display text-base sm:text-lg font-bold truncate"
                style={{ color: 'var(--bt-ink-strong)' }}
              >
                {meta.label}
              </h2>
            </div>
            <p className="text-[11px] truncate" style={{ color: 'var(--bt-ink-muted)' }}>
              {meta.subtitle} · {drawerBooks.length} stored volume
              {drawerBooks.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPlacePicker((prev) => !prev)}
            style={{
              backgroundColor: 'var(--bt-surface)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" style={{ color: 'var(--bt-accent)' }} />
            <span>{showPlacePicker ? 'Hide Library Picker' : 'Place Existing Book'}</span>
          </button>

          <button
            type="button"
            onClick={() => onAddBookHere(drawer)}
            style={{
              backgroundColor: 'var(--bt-accent)',
              color: 'var(--bt-accent-ink)',
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Book Here</span>
          </button>
        </div>
      </div>

      {/* PLACE EXISTING BOOK PICKER */}
      {showPlacePicker && (
        <div
          style={{
            backgroundColor: 'var(--bt-surface-soft)',
            borderColor: 'var(--bt-border)',
          }}
          className="border-b px-4 py-3.5 sm:px-6 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: 'var(--bt-ink-strong)' }}>
              Store an existing volume into {meta.label}
            </span>
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5"
                style={{ color: 'var(--bt-ink-muted)' }}
              />
              <input
                type="search"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search library books..."
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border-strong)',
                  color: 'var(--bt-ink-strong)',
                }}
                className="w-full rounded-xl border pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          </div>

          {placeableBooks.length === 0 ? (
            <p className="text-xs py-2" style={{ color: 'var(--bt-ink-muted)' }}>
              No matching volumes found outside this drawer.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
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
                      {book.work.authors?.join(', ') || 'Unknown Author'} ·{' '}
                      {isUnassigned ? 'Unassigned' : 'Stored elsewhere'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === book.work.id}
                    onClick={() => void handlePlaceExisting(book)}
                    style={{
                      backgroundColor: 'var(--bt-accent-soft)',
                      color: 'var(--bt-accent)',
                    }}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    Place Here
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FILTER BAR */}
      <div
        style={{ borderColor: 'var(--bt-border)' }}
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-6"
      >
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5"
            style={{ color: 'var(--bt-ink-muted)' }}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search books in ${meta.shortLabel}...`}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
              color: 'var(--bt-ink-strong)',
            }}
            className="w-full rounded-xl border pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
        <span className="text-[11px]" style={{ color: 'var(--bt-ink-muted)' }}>
          {meta.description}
        </span>
      </div>

      {/* DRAWER STORED BOOKS LIST */}
      <div className="p-4 sm:p-6">
        {filteredDrawerBooks.length === 0 ? (
          <div
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
            }}
            className="rounded-2xl border border-dashed p-8 text-center space-y-3"
          >
            <Archive
              className="mx-auto h-7 w-7 opacity-60"
              style={{ color: 'var(--bt-accent)' }}
            />
            <div className="text-sm font-semibold" style={{ color: 'var(--bt-ink-strong)' }}>
              {searchQuery
                ? `No matching volumes in ${meta.label}`
                : `${meta.label} is currently empty`}
            </div>
            <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--bt-ink-muted)' }}>
              Place an existing volume from your library or register a new book directly inside this
              cabinet drawer.
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPlacePicker(true)}
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border-strong)',
                  color: 'var(--bt-ink-strong)',
                }}
                className="rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Place Existing Book
              </button>
              <button
                type="button"
                onClick={() => onAddBookHere(drawer)}
                style={{
                  backgroundColor: 'var(--bt-accent)',
                  color: 'var(--bt-accent-ink)',
                }}
                className="rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                + Add Book Here
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredDrawerBooks.map((book) => {
              const copyCountHere = countCopiesInStorageLocation(book, drawer);
              const copyInDrawer = book.copies.find(
                (c) => !c.deletedAt && getCopyStorageLocation(c) === drawer
              );

              return (
                <article
                  key={book.work.id}
                  style={{
                    backgroundColor: 'var(--bt-surface-soft)',
                    borderColor: 'var(--bt-border)',
                  }}
                  className="flex flex-col justify-between gap-3 rounded-2xl border p-3.5"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenBook(book.work.id)}
                      className="h-20 w-14 shrink-0 overflow-hidden rounded-lg border cursor-pointer"
                      style={{
                        borderColor: 'var(--bt-border)',
                        backgroundColor: 'var(--bt-surface)',
                      }}
                    >
                      {book.primaryEdition.coverUrl ? (
                        <img
                          src={book.primaryEdition.coverUrl}
                          alt={book.work.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <BookOpen
                            className="h-4 w-4"
                            style={{ color: 'var(--bt-ink-muted)' }}
                          />
                        </div>
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => onOpenBook(book.work.id)}
                        className="text-left text-sm font-bold leading-snug hover:underline cursor-pointer line-clamp-2"
                        style={{ color: 'var(--bt-ink-strong)' }}
                      >
                        {book.work.title}
                      </button>
                      <div
                        className="text-xs truncate"
                        style={{ color: 'var(--bt-ink-muted)' }}
                      >
                        {book.work.authors?.join(', ') || 'Unknown Author'}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        {copyCountHere > 0 && (
                          <span
                            style={{
                              backgroundColor: 'var(--bt-surface)',
                              borderColor: 'var(--bt-border)',
                              color: 'var(--bt-ink-muted)',
                            }}
                            className="rounded border px-1.5 py-0.5 font-semibold"
                          >
                            {copyCountHere} {copyCountHere === 1 ? 'copy' : 'copies'} here
                          </span>
                        )}
                        {book.activeCycle && (
                          <span
                            style={{
                              backgroundColor: 'var(--bt-accent-soft)',
                              color: 'var(--bt-accent)',
                            }}
                            className="rounded px-1.5 py-0.5 font-semibold capitalize"
                          >
                            {book.activeCycle.status.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{ borderColor: 'var(--bt-border)' }}
                    className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5"
                  >
                    <StorageMoveControl
                      workId={book.work.id}
                      editionId={book.primaryEdition.id}
                      copyId={copyInDrawer?.id}
                      currentLocation={drawer}
                      sourceLocation={drawer}
                      compact
                    />

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenBook(book.work.id)}
                        style={{
                          backgroundColor: 'var(--bt-surface)',
                          borderColor: 'var(--bt-border)',
                          color: 'var(--bt-ink-strong)',
                        }}
                        className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        disabled={busyId === book.work.id}
                        onClick={() => void handleUnassign(book)}
                        title="Remove from drawer to Unassigned storage"
                        style={{
                          backgroundColor: 'var(--bt-surface)',
                          borderColor: 'var(--bt-border)',
                          color: 'var(--bt-ink-muted)',
                        }}
                        className="rounded-lg border p-1.5 cursor-pointer hover:text-rose-500 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
