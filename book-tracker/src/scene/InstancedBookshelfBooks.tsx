import type { EnrichedBookRecord } from '../hooks/useLibraryData';
import type { BookshelfPosition, Shelf } from '../types/domain';
import type { ArchiveMaterialLibrary } from './proceduralMaterials';

export interface InstancedBookPlacement {
  book: EnrichedBookRecord;
  shelf: BookshelfPosition;
  local: { x: number; y: number; z: number };
  world: [number, number, number];
  rotationY: number;
  width: number;
  height: number;
  depth: number;
  colorHex: string;
}

interface InstancedBookshelfBooksProps {
  books: EnrichedBookRecord[];
  shelves: Shelf[];
  materials: ArchiveMaterialLibrary;
  maxBooksPerShelf: number;
  shadowsEnabled: boolean;
  activeShelf: BookshelfPosition | null;
  hiddenBook: { workId: string; shelf: BookshelfPosition } | null;
  onHoverBook: (hovered: { book: EnrichedBookRecord; shelf: BookshelfPosition } | null) => void;
  onSelectBook: (
    book: EnrichedBookRecord,
    shelf: BookshelfPosition,
    worldPos: [number, number, number]
  ) => void;
}

export function InstancedBookshelfBooks(_props: InstancedBookshelfBooksProps) {
  return null;
}
