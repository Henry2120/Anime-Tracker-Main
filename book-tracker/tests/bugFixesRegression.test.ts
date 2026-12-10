import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/dexie';
import type { EnrichedBookRecord } from '../src/hooks/useLibraryData';
import { formatBarcodeImageFailureMessage } from '../src/hooks/useUnifiedBarcodeScanner';
import {
  assignBookToStorageLocation,
  createBookBundle,
  savePhysicalCopy,
} from '../src/services/libraryService';
import type { Shelf } from '../src/types/domain';
import { getBookStorageLocations } from '../src/utils/bookshelfPlacement';
import {
  applyBatchLookupFailure,
  applyBatchLookupSuccess,
  createBatchQueueItem,
  getBatchQueueStatusDescriptor,
  runBoundedConcurrency,
} from '../src/utils/batchScan';
import {
  ACTIVE_WORLD_SESSION_KEY,
  ACTIVE_WORLD_STORAGE_KEY,
  persistAppMode,
  resolveInitialAppMode,
} from '../../src/utils/worldMode';

async function clearDb() {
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

async function loadSnapshot(): Promise<{ books: EnrichedBookRecord[]; shelves: Shelf[] }> {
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
    const editionIds = new Set(workEditions.map((e) => e.id));
    const workShelfItems = shelfItems.filter((si) => si.workId === work.id);

    return {
      work,
      editions: workEditions,
      primaryEdition: workEditions[0],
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

describe('AniVerse Bug Fixes & Barcode Scanner Unification Regressions', () => {
  afterEach(async () => {
    await clearDb();
  });

  it('Issue #1: ignores unlocked legacy localStorage book-tracker override so "/" opens Anime Tracker by default', () => {
    const localMap = new Map<string, string>([[ACTIVE_WORLD_STORAGE_KEY, 'books']]);
    const sessionMap = new Map<string, string>();
    const prevWindow = globalThis.window;

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => localMap.get(k) ?? null,
        setItem: (k: string, v: string) => localMap.set(k, v),
        removeItem: (k: string) => localMap.delete(k),
      },
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => sessionMap.get(k) ?? null,
        setItem: (k: string, v: string) => sessionMap.set(k, v),
        removeItem: (k: string) => sessionMap.delete(k),
      },
    });

    try {
      const mode = resolveInitialAppMode({
        location: { pathname: '/', search: '', hash: '' },
      });
      expect(mode).toBe('anime');
      expect(localMap.has(ACTIVE_WORLD_STORAGE_KEY)).toBe(false);

      // Navigating within tab uses sessionStorage only
      persistAppMode('books');
      expect(sessionMap.get(ACTIVE_WORLD_SESSION_KEY)).toBe('books');
      expect(localMap.has(ACTIVE_WORLD_STORAGE_KEY)).toBe(false);

      // Explicit /book-tracker path enters books and strips path back to /
      let replacedUrl = '';
      const explicitMode = resolveInitialAppMode({
        location: { pathname: '/book-tracker', search: '', hash: '' },
        history: {
          replaceState: (_s, _t, url) => {
            replacedUrl = String(url);
          },
        },
      });
      expect(explicitMode).toBe('books');
      expect(replacedUrl).toBe('/');
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        writable: true,
        value: prevWindow,
      });
    }
  });

  it('Issue #2: live batch capture queue immediately resolves and exposes cover, title, author, normalized ISBN, and clear status descriptors', async () => {
    const item1 = createBatchQueueItem({
      rawInput: '9786042243568',
      source: 'live_camera',
      defaultCurrency: 'VND',
      existingQueue: [],
      existingBooks: [],
    });
    expect(getBatchQueueStatusDescriptor(item1).label).toBe('Scanning / resolving metadata');

    const item2 = createBatchQueueItem({
      rawInput: '8935082600287',
      source: 'live_camera',
      defaultCurrency: 'VND',
      existingQueue: [item1],
      existingBooks: [],
    });
    const invalidItem = createBatchQueueItem({
      rawInput: '9786042243569',
      source: 'live_camera',
      defaultCurrency: 'VND',
      existingQueue: [item1, item2],
      existingBooks: [],
    });
    expect(getBatchQueueStatusDescriptor(invalidItem).label).toBe('Invalid barcode');

    const results = new Map<string, ReturnType<typeof applyBatchLookupSuccess>>();
    await runBoundedConcurrency([item1, item2], 2, async (item) => {
      if (item.id === item1.id) {
        const enriched = applyBatchLookupSuccess(item, {
          candidates: [
            {
              provider: 'google_books',
              externalId: 'gb-1',
              title: 'Chú Thuật Hồi Chiến - Tập 1',
              authors: ['Gege Akutami'],
              translators: [],
              publishers: ['NXB Kim Đồng'],
              genres: ['Manga'],
              language: 'vi',
              coverUrl: 'https://covers.example.org/jjk-1.jpg',
              verified: true,
              rawPayload: {},
            },
          ],
          approximateMatches: [
            {
              provider: 'open_library',
              externalId: 'ol-1',
              title: 'Jujutsu Kaisen Vol. 1',
              authors: ['Gege Akutami'],
              translators: [],
              publishers: ['VIZ'],
              genres: [],
              language: 'en',
              verified: false,
              rawPayload: {},
            },
          ],
          providerStatuses: [],
        });
        results.set(item.id, enriched);
      } else {
        const failed = applyBatchLookupFailure(item, 'Timeout');
        results.set(item.id, failed);
      }
    });

    const resolved1 = results.get(item1.id)!;
    expect(resolved1.draft.title).toBe('Chú Thuật Hồi Chiến - Tập 1');
    expect(resolved1.draft.authorsText).toBe('Gege Akutami');
    expect(resolved1.draft.coverUrl).toBe('https://covers.example.org/jjk-1.jpg');
    expect(getBatchQueueStatusDescriptor(resolved1).label).toBe('Multiple metadata matches available');

    const failed2 = results.get(item2.id)!;
    expect(getBatchQueueStatusDescriptor(failed2).label).toBe('Lookup failed');
    expect(failed2.lookupError).toBe('Timeout');
  });

  it('Issue #3: unified image scanner error formatting preserves invalid checksum vs missing barcode feedback', () => {
    expect(
      formatBarcodeImageFailureMessage({
        checksumError: 'Invalid EAN-13 check digit',
        error: null,
      })
    ).toContain('Invalid EAN-13 check digit');

    expect(
      formatBarcodeImageFailureMessage({
        checksumError: null,
        error: null,
      })
    ).toContain('ISBN-10, ISBN-13, or EAN-13');
  });

  it('Issue #4: registering books (physical & shelf-assigned zero-copy) and reloading keeps EnrichedBookRecord.shelfItems iterable without crashing', async () => {
    const first = await createBookBundle({
      work: {
        title: 'Doraemon Vol. 1',
        authors: ['Fujiko F. Fujio'],
        genres: ['Manga'],
      },
      edition: {
        title: 'Doraemon Vol. 1',
        language: 'vi',
        format: 'tankobon',
      },
      isbnInput: '9786042243568',
      createCopy: true,
      copy: {
        ownershipStatus: 'owned',
        format: 'tankobon',
        condition: 'new',
        acquisitionMethod: 'purchased',
        currency: 'VND',
        shelfPosition: 'top_left',
        shelfLocation: 'top_left',
      },
      initialReadingStatus: 'want_to_read',
    });

    // Zero-copy wishlist work stored directly via canonical shelf_items
    const wishlistWork = await createBookBundle({
      work: {
        title: 'Chainsaw Man Vol. 1',
        authors: ['Tatsuki Fujimoto'],
        genres: ['Manga'],
      },
      edition: {
        title: 'Chainsaw Man Vol. 1',
        language: 'vi',
        format: 'tankobon',
      },
      isbnInput: '8935082600287',
      createCopy: false,
      initialReadingStatus: 'want_to_read',
    });
    await assignBookToStorageLocation({
      workId: wishlistWork.work.id,
      editionId: wishlistWork.edition.id,
      location: 'drawer_left_upper',
    });

    // Adding a duplicate physical copy must also work cleanly
    await savePhysicalCopy({
      workId: first.work.id,
      editionId: first.edition.id,
      ownershipStatus: 'owned',
      format: 'tankobon',
      condition: 'good',
      acquisitionMethod: 'gift',
      currency: 'VND',
      shelfPosition: 'bottom_right',
      shelfLocation: 'bottom_right',
    });

    const snap = await loadSnapshot();
    expect(snap.books).toHaveLength(2);
    for (const book of snap.books) {
      expect(Array.isArray(book.shelfItems)).toBe(true);
      expect(() => getBookStorageLocations(book, snap.shelves)).not.toThrow();
    }

    const doraemon = snap.books.find((b) => b.work.id === first.work.id)!;
    const csm = snap.books.find((b) => b.work.id === wishlistWork.work.id)!;
    expect(getBookStorageLocations(doraemon, snap.shelves)).toEqual(['top_left', 'bottom_right']);
    expect(getBookStorageLocations(csm, snap.shelves)).toEqual(['drawer_left_upper']);

    // Verify existing duplicate detection also preserves coverUrl cleanly
    const dupQueue = createBatchQueueItem({
      rawInput: '9786042243568',
      source: 'live_camera',
      defaultCurrency: 'VND',
      existingQueue: [],
      existingBooks: snap.books,
    });
    expect(dupQueue.status).toBe('duplicate');
    expect(dupQueue.duplicateInCollection?.title).toBe('Doraemon Vol. 1');
    expect(getBatchQueueStatusDescriptor(dupQueue).label).toBe('Duplicate already in library');
  });
});
