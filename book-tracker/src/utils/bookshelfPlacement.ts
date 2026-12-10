import type { EnrichedBookRecord } from '../hooks/useLibraryData';
import type {
  BookStorageLocation,
  BookshelfPosition,
  CabinetDrawerPosition,
  PhysicalCopy,
  Shelf,
} from '../types/domain';

export const BOOKSHELF_POSITIONS: BookshelfPosition[] = [
  'top_left',
  'top_right',
  'bottom_left',
  'bottom_right',
];

export const CABINET_DRAWER_POSITIONS: CabinetDrawerPosition[] = [
  'drawer_left_upper',
  'drawer_left_lower',
  'drawer_right_upper',
  'drawer_right_lower',
];

export const ALL_STORAGE_LOCATIONS: BookStorageLocation[] = [
  ...BOOKSHELF_POSITIONS,
  ...CABINET_DRAWER_POSITIONS,
];

export interface StorageLocationMeta {
  id: BookStorageLocation;
  kind: 'shelf' | 'drawer';
  label: string;
  shortLabel: string;
  subtitle: string;
  accentColor: string;
  description: string;
}

export const BOOKSHELF_META: Record<BookshelfPosition, StorageLocationMeta> = {
  top_left: {
    id: 'top_left',
    kind: 'shelf',
    label: 'Top-Left Shelf',
    shortLabel: 'Top-Left',
    subtitle: 'Upper Left Wall Tier',
    accentColor: '#C75B78',
    description: 'Upper-left compartment unit of the left-wall bookcase installation.',
  },
  top_right: {
    id: 'top_right',
    kind: 'shelf',
    label: 'Top-Right Shelf',
    shortLabel: 'Top-Right',
    subtitle: 'Upper Right Wall Tier',
    accentColor: '#81A18F',
    description: 'Upper-right compartment unit of the left-wall bookcase installation.',
  },
  bottom_left: {
    id: 'bottom_left',
    kind: 'shelf',
    label: 'Bottom-Left Shelf',
    shortLabel: 'Bottom-Left',
    subtitle: 'Lower Left Wall Tier',
    accentColor: '#C49855',
    description: 'Lower-left compartment unit of the left-wall bookcase installation.',
  },
  bottom_right: {
    id: 'bottom_right',
    kind: 'shelf',
    label: 'Bottom-Right Shelf',
    shortLabel: 'Bottom-Right',
    subtitle: 'Lower Right Wall Tier',
    accentColor: '#7D6B91',
    description: 'Lower-right compartment unit of the left-wall bookcase installation.',
  },
};

export const CABINET_DRAWER_META: Record<CabinetDrawerPosition, StorageLocationMeta> = {
  drawer_left_upper: {
    id: 'drawer_left_upper',
    kind: 'drawer',
    label: 'Upper-Left Drawer',
    shortLabel: 'Left Upper',
    subtitle: 'Left Desk Cabinet',
    accentColor: '#C49855',
    description: 'Upper compartment of the left desk cabinet for stored volumes.',
  },
  drawer_left_lower: {
    id: 'drawer_left_lower',
    kind: 'drawer',
    label: 'Lower-Left Drawer',
    shortLabel: 'Left Lower',
    subtitle: 'Left Desk Cabinet',
    accentColor: '#A67C56',
    description: 'Lower compartment of the left desk cabinet for stored volumes.',
  },
  drawer_right_upper: {
    id: 'drawer_right_upper',
    kind: 'drawer',
    label: 'Upper-Right Drawer',
    shortLabel: 'Right Upper',
    subtitle: 'Right Desk Cabinet',
    accentColor: '#6D8B74',
    description: 'Upper compartment of the right desk cabinet for stored volumes.',
  },
  drawer_right_lower: {
    id: 'drawer_right_lower',
    kind: 'drawer',
    label: 'Lower-Right Drawer',
    shortLabel: 'Right Lower',
    subtitle: 'Right Desk Cabinet',
    accentColor: '#7D6B91',
    description: 'Lower compartment of the right desk cabinet for stored volumes.',
  },
};

export const STORAGE_LOCATION_META: Record<BookStorageLocation, StorageLocationMeta> = {
  ...BOOKSHELF_META,
  ...CABINET_DRAWER_META,
};

const LEGACY_POSITION_TOKENS = new Set([
  'left',
  'middle',
  'right',
  'center',
  'left shelf',
  'middle shelf',
  'right shelf',
  'center shelf',
  'left bookshelf',
  'middle bookshelf',
  'right bookshelf',
  'center bookshelf',
  'left wing',
  'middle wing',
  'right wing',
  'center wing',
]);

export function isLegacyShelfPosition(raw?: string | null): boolean {
  if (!raw) return false;
  return LEGACY_POSITION_TOKENS.has(raw.trim().toLowerCase());
}

export function normalizeBookshelfPosition(raw?: string | null): BookshelfPosition | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (val === 'top_left' || val === 'top_left_shelf' || val === 'top_left_bookshelf' || val === 'upper_left') return 'top_left';
  if (val === 'top_right' || val === 'top_right_shelf' || val === 'top_right_bookshelf' || val === 'upper_right') return 'top_right';
  if (val === 'bottom_left' || val === 'bottom_left_shelf' || val === 'bottom_left_bookshelf' || val === 'lower_left') return 'bottom_left';
  if (val === 'bottom_right' || val === 'bottom_right_shelf' || val === 'bottom_right_bookshelf' || val === 'lower_right') return 'bottom_right';
  // Legacy ambiguous values ('left' | 'middle' | 'right') are intentionally NOT guessed
  return null;
}

export function normalizeCabinetDrawerPosition(raw?: string | null): CabinetDrawerPosition | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (val === 'drawer_left_upper' || val === 'upper_left_drawer' || val === 'left_upper_drawer') {
    return 'drawer_left_upper';
  }
  if (val === 'drawer_left_lower' || val === 'lower_left_drawer' || val === 'left_lower_drawer') {
    return 'drawer_left_lower';
  }
  if (val === 'drawer_right_upper' || val === 'upper_right_drawer' || val === 'right_upper_drawer') {
    return 'drawer_right_upper';
  }
  if (val === 'drawer_right_lower' || val === 'lower_right_drawer' || val === 'right_lower_drawer') {
    return 'drawer_right_lower';
  }
  return null;
}

export function normalizeStorageLocation(raw?: string | null): BookStorageLocation | null {
  return normalizeBookshelfPosition(raw) ?? normalizeCabinetDrawerPosition(raw);
}

export function isBookshelfPosition(loc: BookStorageLocation): loc is BookshelfPosition {
  return (
    loc === 'top_left' ||
    loc === 'top_right' ||
    loc === 'bottom_left' ||
    loc === 'bottom_right'
  );
}

export function isCabinetDrawerPosition(loc: BookStorageLocation): loc is CabinetDrawerPosition {
  return (
    loc === 'drawer_left_upper' ||
    loc === 'drawer_left_lower' ||
    loc === 'drawer_right_upper' ||
    loc === 'drawer_right_lower'
  );
}

export function getCopyStorageLocation(
  copy: Pick<PhysicalCopy, 'shelfPosition' | 'shelfLocation'>
): BookStorageLocation | null {
  if (copy.shelfPosition) {
    const normalized = normalizeStorageLocation(copy.shelfPosition);
    if (normalized) return normalized;
  }
  return normalizeStorageLocation(copy.shelfLocation);
}

export function getCopyBookshelfPosition(
  copy: Pick<PhysicalCopy, 'shelfPosition' | 'shelfLocation'>
): BookshelfPosition | null {
  const loc = getCopyStorageLocation(copy);
  return loc && isBookshelfPosition(loc) ? loc : null;
}

/**
 * Returns every storage location (4 shelves + 4 drawers) a book currently occupies,
 * checking its non-deleted PhysicalCopy records and any canonical location Shelf entries.
 * Unassigned books return an empty array (never implicitly assigned to a default shelf).
 */
export function getBookStorageLocations(
  book: EnrichedBookRecord,
  shelves: Shelf[]
): BookStorageLocation[] {
  const locations = new Set<BookStorageLocation>();
  const shelfById = new Map<string, Shelf>();
  for (const s of shelves) {
    if (!s.deletedAt) shelfById.set(s.id, s);
  }

  for (const copy of book.copies ?? []) {
    if (copy.deletedAt) continue;
    const loc = getCopyStorageLocation(copy);
    if (loc) locations.add(loc);
  }

  for (const item of book.shelfItems ?? []) {
    if (item.deletedAt) continue;
    const shelf = shelfById.get(item.shelfId);
    if (!shelf) continue;
    const mapped =
      normalizeStorageLocation(shelf.position) ?? normalizeStorageLocation(shelf.name);
    if (mapped) locations.add(mapped);
  }

  return ALL_STORAGE_LOCATIONS.filter((loc) => locations.has(loc));
}

export function getBookShelfPositions(
  book: EnrichedBookRecord,
  shelves: Shelf[]
): BookshelfPosition[] {
  return getBookStorageLocations(book, shelves).filter(isBookshelfPosition);
}

export function getBookDrawerPositions(
  book: EnrichedBookRecord,
  shelves: Shelf[]
): CabinetDrawerPosition[] {
  return getBookStorageLocations(book, shelves).filter(isCabinetDrawerPosition);
}

export function getPrimaryStorageLocation(
  book: EnrichedBookRecord,
  shelves: Shelf[]
): BookStorageLocation | null {
  const locs = getBookStorageLocations(book, shelves);
  return locs[0] ?? null;
}

export function getPrimaryBookshelfPosition(
  book: EnrichedBookRecord,
  shelves: Shelf[]
): BookshelfPosition | null {
  const positions = getBookShelfPositions(book, shelves);
  return positions[0] ?? null;
}

export function getBooksForStorageLocation(
  books: EnrichedBookRecord[],
  shelves: Shelf[],
  location: BookStorageLocation
): EnrichedBookRecord[] {
  return books.filter((book) => getBookStorageLocations(book, shelves).includes(location));
}

export function getBooksForShelfPosition(
  books: EnrichedBookRecord[],
  shelves: Shelf[],
  position: BookshelfPosition
): EnrichedBookRecord[] {
  return getBooksForStorageLocation(books, shelves, position);
}

export function getBooksForDrawerPosition(
  books: EnrichedBookRecord[],
  shelves: Shelf[],
  drawer: CabinetDrawerPosition
): EnrichedBookRecord[] {
  return getBooksForStorageLocation(books, shelves, drawer);
}

export function getUnassignedBooks(
  books: EnrichedBookRecord[],
  shelves: Shelf[]
): EnrichedBookRecord[] {
  return books.filter((book) => getBookStorageLocations(book, shelves).length === 0);
}

export function countCopiesInStorageLocation(
  book: EnrichedBookRecord,
  location: BookStorageLocation
): number {
  let count = 0;
  for (const c of book.copies) {
    if (c.deletedAt) continue;
    if (getCopyStorageLocation(c) === location) count++;
  }
  return count;
}

export function countCopiesOnShelfPosition(
  book: EnrichedBookRecord,
  position: BookshelfPosition
): number {
  return countCopiesInStorageLocation(book, position);
}
