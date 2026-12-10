import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/dexie';
import type { EnrichedBookRecord } from '../src/hooks/useLibraryData';
import {
  assignBookToStorageLocation,
  createBookBundle,
  moveBookCopyStorage,
  savePhysicalCopy,
  saveShelf,
  unassignBookFromStorage,
} from '../src/services/libraryService';
import { migrateLegacyStorageAssignments } from '../src/services/storageMigration';
import type { PhysicalCopy, Shelf } from '../src/types/domain';
import {
  ALL_STORAGE_LOCATIONS,
  BOOKSHELF_POSITIONS,
  CABINET_DRAWER_POSITIONS,
  countCopiesInStorageLocation,
  getBookDrawerPositions,
  getBookShelfPositions,
  getBookStorageLocations,
  getBooksForDrawerPosition,
  getBooksForShelfPosition,
  getBooksForStorageLocation,
  getUnassignedBooks,
  isLegacyShelfPosition,
  normalizeBookshelfPosition,
  normalizeCabinetDrawerPosition,
  normalizeStorageLocation,
} from '../src/utils/bookshelfPlacement';

async function clearAllTables() {
  await Promise.all([
    db.works.clear(),
    db.editions.clear(),
    db.edition_isbns.clear(),
    db.physical_copies.clear(),
    db.shelves.clear(),
    db.shelf_items.clear(),
    db.reading_cycles.clear(),
    db.sync_operations.clear(),
  ]);
}

async function buildSnapshotFromDb(): Promise<{
  books: EnrichedBookRecord[];
  shelves: Shelf[];
}> {
  const [works, editions, isbns, copies, shelves, shelfItems] = await Promise.all([
    db.works.filter((w) => !w.deletedAt).toArray(),
    db.editions.filter((e) => !e.deletedAt).toArray(),
    db.edition_isbns.filter((i) => !i.deletedAt).toArray(),
    db.physical_copies.filter((c) => !c.deletedAt).toArray(),
    db.shelves.filter((s) => !s.deletedAt).sortBy('sortOrder'),
    db.shelf_items.filter((si) => !si.deletedAt).toArray(),
  ]);

  const books: EnrichedBookRecord[] = works.map((work) => {
    const workEditions = editions.filter((e) => e.workId === work.id);
    const workCopies = copies.filter((c) => c.workId === work.id);
    const primaryEdition = workEditions[0];
    const editionIds = new Set(workEditions.map((e) => e.id));
    const workShelfItems = shelfItems.filter((si) => si.workId === work.id);
    return {
      work,
      editions: workEditions,
      primaryEdition,
      isbns: isbns.filter((i) => editionIds.has(i.editionId)),
      copies: workCopies,
      ownedCopiesCount: workCopies.filter((c) => c.ownershipStatus === 'owned').length,
      wishlistCopiesCount: workCopies.filter((c) => c.ownershipStatus === 'wishlist').length,
      cycles: [],
      activeCycle: undefined,
      reviews: [],
      journalEntries: [],
      shelfIds: workShelfItems.map((si) => si.shelfId),
      shelfItems: workShelfItems,
      latestRating: null,
    };
  });

  return { books, shelves };
}

describe('Four-Shelf Architecture, Cabinet Storage & Legacy Migration', () => {
  afterEach(async () => {
    await clearAllTables();
  });

  it('recognizes exactly 4 bookshelves and 4 cabinet drawers and rejects legacy ambiguous positions', () => {
    expect(BOOKSHELF_POSITIONS).toEqual([
      'top_left',
      'top_right',
      'bottom_left',
      'bottom_right',
    ]);
    expect(CABINET_DRAWER_POSITIONS).toEqual([
      'drawer_left_upper',
      'drawer_left_lower',
      'drawer_right_upper',
      'drawer_right_lower',
    ]);
    expect(ALL_STORAGE_LOCATIONS).toHaveLength(8);

    expect(normalizeBookshelfPosition('top_left')).toBe('top_left');
    expect(normalizeBookshelfPosition('Top Right Bookshelf')).toBe('top_right');
    expect(normalizeBookshelfPosition('bottom-left')).toBe('bottom_left');
    expect(normalizeBookshelfPosition('Bottom Right Shelf')).toBe('bottom_right');

    // Legacy 3-shelf tokens are treated as ambiguous and normalize to null
    expect(normalizeBookshelfPosition('left')).toBeNull();
    expect(normalizeBookshelfPosition('middle')).toBeNull();
    expect(normalizeBookshelfPosition('right')).toBeNull();
    expect(normalizeBookshelfPosition('Middle Bookshelf')).toBeNull();
    expect(isLegacyShelfPosition('left')).toBe(true);
    expect(isLegacyShelfPosition('middle')).toBe(true);
    expect(isLegacyShelfPosition('right')).toBe(true);
    expect(isLegacyShelfPosition('Case A / Row 2')).toBe(false);

    expect(normalizeCabinetDrawerPosition('drawer_left_upper')).toBe('drawer_left_upper');
    expect(normalizeCabinetDrawerPosition('Right Lower Drawer')).toBe('drawer_right_lower');
    expect(normalizeStorageLocation('drawer_right_upper')).toBe('drawer_right_upper');
    expect(normalizeStorageLocation('top_right')).toBe('top_right');
  });

  it('persists multi-copy books across 4 shelves and 4 cabinet drawers without duplicating works', async () => {
    const created = await createBookBundle({
      work: {
        title: 'Số Đỏ',
        authors: ['Vũ Trọng Phụng'],
        genres: ['Classic'],
      },
      edition: {
        title: 'Số Đỏ (Bản Kỷ Niệm)',
        language: 'vi',
        format: 'hardcover',
      },
      createCopy: true,
      copy: {
        ownershipStatus: 'owned',
        format: 'hardcover',
        condition: 'new',
        acquisitionMethod: 'purchased',
        shelfPosition: 'top_left',
        shelfLocation: 'top_left',
      },
    });

    await savePhysicalCopy({
      workId: created.work.id,
      editionId: created.edition.id,
      ownershipStatus: 'owned',
      format: 'paperback',
      condition: 'like_new',
      acquisitionMethod: 'gift',
      currency: 'USD',
      shelfPosition: 'drawer_right_lower',
      shelfLocation: 'drawer_right_lower',
    });

    const snapshot = await buildSnapshotFromDb();
    expect(snapshot.books).toHaveLength(1);
    expect(snapshot.books[0].copies).toHaveLength(2);

    expect(getBookStorageLocations(snapshot.books[0], snapshot.shelves)).toEqual([
      'top_left',
      'drawer_right_lower',
    ]);
    expect(getBookShelfPositions(snapshot.books[0], snapshot.shelves)).toEqual(['top_left']);
    expect(getBookDrawerPositions(snapshot.books[0], snapshot.shelves)).toEqual([
      'drawer_right_lower',
    ]);
    expect(getBooksForShelfPosition(snapshot.books, snapshot.shelves, 'top_left')).toHaveLength(1);
    expect(getBooksForDrawerPosition(snapshot.books, snapshot.shelves, 'drawer_right_lower')).toHaveLength(1);
    expect(countCopiesInStorageLocation(snapshot.books[0], 'top_left')).toBe(1);
    expect(countCopiesInStorageLocation(snapshot.books[0], 'drawer_right_lower')).toBe(1);
  });

  it('moves books and unassigned works cleanly between shelves, drawers, and unassigned storage', async () => {
    const zeroCopy = await createBookBundle({
      work: {
        title: 'Digital Light Novel',
        authors: ['Author A'],
        genres: ['Fantasy'],
      },
      edition: {
        title: 'Digital Light Novel Vol 1',
        language: 'ja',
        format: 'ebook',
      },
      createCopy: false,
    });

    // Starts unassigned
    let snap = await buildSnapshotFromDb();
    expect(getUnassignedBooks(snap.books, snap.shelves).map((b) => b.work.id)).toEqual([
      zeroCopy.work.id,
    ]);

    // Move to bottom_right shelf
    await assignBookToStorageLocation({
      workId: zeroCopy.work.id,
      editionId: zeroCopy.edition.id,
      location: 'bottom_right',
    });
    snap = await buildSnapshotFromDb();
    expect(getUnassignedBooks(snap.books, snap.shelves)).toHaveLength(0);
    expect(getBooksForStorageLocation(snap.books, snap.shelves, 'bottom_right')).toHaveLength(1);

    // Move to drawer_left_upper
    await moveBookCopyStorage({
      workId: zeroCopy.work.id,
      editionId: zeroCopy.edition.id,
      targetLocation: 'drawer_left_upper',
    });
    snap = await buildSnapshotFromDb();
    expect(getBooksForShelfPosition(snap.books, snap.shelves, 'bottom_right')).toHaveLength(0);
    expect(getBooksForDrawerPosition(snap.books, snap.shelves, 'drawer_left_upper')).toHaveLength(1);

    // Unassign back to Unassigned Storage
    await unassignBookFromStorage({ workId: zeroCopy.work.id });
    snap = await buildSnapshotFromDb();
    expect(getBooksForDrawerPosition(snap.books, snap.shelves, 'drawer_left_upper')).toHaveLength(0);
    expect(getUnassignedBooks(snap.books, snap.shelves).map((b) => b.work.id)).toEqual([
      zeroCopy.work.id,
    ]);
  });

  it('migrates legacy left/right/middle assignments idempotently to unassigned without deleting books', async () => {
    const legacyBook = await createBookBundle({
      work: {
        title: 'Legacy Left Shelf Book',
        authors: ['Author Legacy'],
        genres: ['History'],
      },
      edition: {
        title: 'Legacy Edition',
        language: 'en',
        format: 'hardcover',
      },
      createCopy: true,
      copy: {
        ownershipStatus: 'owned',
        format: 'hardcover',
        condition: 'good',
        acquisitionMethod: 'purchased',
        shelfPosition: 'left' as unknown as 'top_left',
        shelfLocation: 'left',
      },
    });

    await saveShelf({
      name: 'Middle Bookshelf',
      position: 'middle' as unknown as 'top_left',
    });

    const first = await migrateLegacyStorageAssignments();
    expect(first.migratedCopies).toBe(1);
    expect(first.migratedShelves).toBe(1);

    // Second run is idempotent
    const second = await migrateLegacyStorageAssignments();
    expect(second.migratedCopies).toBe(0);
    expect(second.migratedShelves).toBe(0);

    const copies: PhysicalCopy[] = await db.physical_copies.toArray();
    expect(copies).toHaveLength(1);
    expect(copies[0].workId).toBe(legacyBook.work.id);
    expect(copies[0].shelfPosition).toBeUndefined();
    expect(copies[0].shelfLocation).toBeUndefined();

    const snap = await buildSnapshotFromDb();
    expect(getUnassignedBooks(snap.books, snap.shelves).map((b) => b.work.id)).toEqual([
      legacyBook.work.id,
    ]);
  });
});
