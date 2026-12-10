import { createUuid, db } from '../db/dexie';
import type { PhysicalCopy, Shelf, SyncOperation } from '../types/domain';
import {
  isLegacyShelfPosition,
  normalizeStorageLocation,
} from '../utils/bookshelfPlacement';

export interface StorageMigrationSummary {
  migratedCopies: number;
  migratedShelves: number;
  alreadyClean: boolean;
}

/**
 * Idempotent migration from the legacy 3-shelf ('left' | 'middle' | 'right') model
 * to the 4-bookshelf + 4-cabinet-drawer architecture.
 *
 * Safety invariants:
 * - Never guesses upper vs. lower shelf for ambiguous legacy 'left' or 'right' values.
 * - Never leaves references to the removed 'middle' shelf.
 * - Converts ambiguous legacy copy/shelf position metadata into unassigned storage so users
 *   can intentionally place volumes into top_left, top_right, bottom_left, bottom_right, or drawers.
 * - Never deletes any Work, Edition, PhysicalCopy, Shelf, ShelfItem, ReadingCycle, Review,
 *   JournalEntry, or custom free-text shelfLocation values.
 * - Safe and idempotent to run on app startup, after backup restores, and after cloud sync pulls.
 */
export async function migrateLegacyStorageAssignments(): Promise<StorageMigrationSummary> {
  const now = new Date().toISOString();
  let migratedCopies = 0;
  let migratedShelves = 0;

  await db.transaction(
    'rw',
    [db.physical_copies, db.shelves, db.sync_operations],
    async () => {
      const copies = await db.physical_copies.toArray();
      for (const copy of copies) {
        const rawPos = copy.shelfPosition as string | undefined;
        const posIsValidNew = rawPos ? Boolean(normalizeStorageLocation(rawPos)) : true;
        const posIsLegacy = Boolean(rawPos && !posIsValidNew);
        const locIsLegacy = isLegacyShelfPosition(copy.shelfLocation);

        if (!posIsLegacy && !locIsLegacy) continue;

        const nextCopy: PhysicalCopy = {
          ...copy,
          shelfPosition: posIsLegacy ? undefined : copy.shelfPosition,
          shelfLocation: locIsLegacy ? undefined : copy.shelfLocation,
          updatedAt: now,
          version: (copy.version || 1) + 1,
        };

        await db.physical_copies.put(nextCopy);
        const changedFields: string[] = [];
        if (posIsLegacy) changedFields.push('shelfPosition');
        if (locIsLegacy) changedFields.push('shelfLocation');

        const op: SyncOperation = {
          opId: createUuid(),
          entityType: 'physical_copies',
          entityId: copy.id,
          operation: 'upsert',
          payload: nextCopy as unknown as Record<string, unknown>,
          changedFields,
          baseVersion: copy.version || 1,
          createdAt: now,
          retryCount: 0,
          status: 'pending',
        };
        await db.sync_operations.put(op);
        migratedCopies++;
      }

      const shelves = await db.shelves.toArray();
      for (const shelf of shelves) {
        const rawPos = shelf.position as string | undefined;
        const posIsLegacy = Boolean(rawPos && !normalizeStorageLocation(rawPos));
        const nameIsLegacy = isLegacyShelfPosition(shelf.name);

        if (!posIsLegacy && !nameIsLegacy) continue;

        const nextShelf: Shelf = {
          ...shelf,
          position: undefined,
          // Keep existing custom or renamed shelves intact; clearly label legacy wing placeholders as archived/legacy
          name:
            nameIsLegacy && shelf.name && !shelf.name.toLowerCase().includes('legacy')
              ? `${shelf.name} (Legacy Unassigned)`
              : shelf.name,
          updatedAt: now,
          version: (shelf.version || 1) + 1,
        };

        await db.shelves.put(nextShelf);
        const changedFields: string[] = ['position'];
        if (nextShelf.name !== shelf.name) changedFields.push('name');

        const op: SyncOperation = {
          opId: createUuid(),
          entityType: 'shelves',
          entityId: shelf.id,
          operation: 'upsert',
          payload: nextShelf as unknown as Record<string, unknown>,
          changedFields,
          baseVersion: shelf.version || 1,
          createdAt: now,
          retryCount: 0,
          status: 'pending',
        };
        await db.sync_operations.put(op);
        migratedShelves++;
      }
    }
  );

  return {
    migratedCopies,
    migratedShelves,
    alreadyClean: migratedCopies === 0 && migratedShelves === 0,
  };
}
