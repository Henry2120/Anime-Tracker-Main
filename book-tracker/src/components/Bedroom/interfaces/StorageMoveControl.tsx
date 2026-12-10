import React, { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { moveBookCopyStorage } from '../../../services/libraryService';
import type { BookStorageLocation } from '../../../types/domain';
import {
  BOOKSHELF_META,
  BOOKSHELF_POSITIONS,
  CABINET_DRAWER_META,
  CABINET_DRAWER_POSITIONS,
} from '../../../utils/bookshelfPlacement';

interface StorageMoveControlProps {
  workId: string;
  editionId?: string | null;
  copyId?: string;
  currentLocation?: BookStorageLocation | null;
  sourceLocation?: BookStorageLocation;
  compact?: boolean;
  onMoved?: (target: BookStorageLocation | 'unassigned') => void;
}

export const StorageMoveControl: React.FC<StorageMoveControlProps> = ({
  workId,
  editionId,
  copyId,
  currentLocation,
  sourceLocation,
  compact = false,
  onMoved,
}) => {
  const [busy, setBusy] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const handleChange = async (nextVal: string) => {
    if (!nextVal) return;
    const target = nextVal as BookStorageLocation | 'unassigned';
    if ((currentLocation ?? 'unassigned') === target) return;

    setBusy(true);
    try {
      await moveBookCopyStorage({
        workId,
        editionId,
        copyId,
        targetLocation: target,
        sourceLocation: sourceLocation ?? currentLocation ?? undefined,
      });
      setSavedFlag(true);
      window.setTimeout(() => setSavedFlag(false), 1200);
      onMoved?.(target);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      <select
        aria-label="Move book storage location"
        value={currentLocation ?? 'unassigned'}
        disabled={busy}
        onChange={(e) => void handleChange(e.target.value)}
        style={{
          backgroundColor: 'var(--bt-surface)',
          color: 'var(--bt-ink-strong)',
          borderColor: 'var(--bt-border-strong)',
        }}
        className={`rounded-lg border font-medium cursor-pointer disabled:opacity-50 ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        }`}
      >
        <option value="unassigned">Unassigned Storage</option>
        <optgroup label="Bookshelves">
          {BOOKSHELF_POSITIONS.map((pos) => (
            <option key={pos} value={pos}>
              {BOOKSHELF_META[pos].label}
            </option>
          ))}
        </optgroup>
        <optgroup label="Desk Cabinet Drawers">
          {CABINET_DRAWER_POSITIONS.map((pos) => (
            <option key={pos} value={pos}>
              {CABINET_DRAWER_META[pos].label}
            </option>
          ))}
        </optgroup>
      </select>
      {busy && (
        <Loader2
          className="h-3.5 w-3.5 animate-spin shrink-0"
          style={{ color: 'var(--bt-accent)' }}
        />
      )}
      {!busy && savedFlag && (
        <Check
          className="h-3.5 w-3.5 shrink-0"
          style={{ color: 'var(--bt-sage)' }}
        />
      )}
    </div>
  );
};
