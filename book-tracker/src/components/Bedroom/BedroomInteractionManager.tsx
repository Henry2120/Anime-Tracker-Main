import React, { useMemo } from 'react';
import {
  ArrowLeft,
  BedDouble,
  Bookmark,
  Home,
  LampFloor,
  Library,
  Monitor,
  NotebookPen,
  ScanBarcode,
} from 'lucide-react';
import type { EnrichedBookRecord } from '../../hooks/useLibraryData';
import type { Shelf } from '../../types/domain';
import type { ComputerTab } from '../ArchiveComputerModal';
import type { BedroomAtmosphereProfile } from './bedroomAtmosphere';
import { BEDROOM_OBJECTS, BedroomFocusTarget } from './bedroomTypes';
import { FocusedBedroomPropPanel } from './interfaces/FocusedBedroomPropPanel';

interface BedroomInteractionManagerProps {
  atmosphere: BedroomAtmosphereProfile;
  books: EnrichedBookRecord[];
  shelves: Shelf[];
  hoveredTarget: BedroomFocusTarget | null;
  focusTarget: BedroomFocusTarget;
  hideFocusedPanel?: boolean;
  onSelectTarget: (target: BedroomFocusTarget) => void;
  onOpenComputer: (tab?: ComputerTab) => void;
  onOpenBook: (workId: string) => void;
  onOpenScanner: () => void;
  onOpenJournal: () => void;
}

export const BedroomInteractionManager: React.FC<BedroomInteractionManagerProps> = ({
  atmosphere,
  books,
  shelves,
  hoveredTarget,
  focusTarget,
  hideFocusedPanel = false,
  onSelectTarget,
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

  const primaryButtonStyle: React.CSSProperties = {
    backgroundColor: 'var(--bt-accent)',
    color: 'var(--bt-accent-ink)',
  };

  const hoveredMeta =
    hoveredTarget && hoveredTarget !== 'overview'
      ? BEDROOM_OBJECTS[hoveredTarget]
      : null;

  const totalVolumes = useMemo(() => books.length, [books.length]);

  const showPropPanel =
    !hideFocusedPanel &&
    focusTarget !== 'overview' &&
    !focusTarget.startsWith('bookshelf_') &&
    !focusTarget.startsWith('drawer_');

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* TOP CONTEXT BAR */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-2">
          {focusTarget !== 'overview' ? (
            <button
              id="bedroom-back-btn"
              type="button"
              onClick={() => onSelectTarget('overview')}
              style={cardSurfaceStyle}
              className="px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-opacity hover:opacity-95 cursor-pointer"
            >
              <ArrowLeft
                className="h-4 w-4"
                style={{ color: 'var(--bt-accent)' }}
              />
              <span>Back to Room</span>
              <span
                className="hidden sm:inline text-[10px] font-medium"
                style={{ color: 'var(--bt-ink-muted)' }}
              >
                (Esc)
              </span>
            </button>
          ) : (
            <div
              style={cardSurfaceStyle}
              className="px-4 py-2 rounded-xl border leading-tight"
            >
              <div
                className="font-archive-display text-sm font-semibold tracking-tight"
                style={{ color: 'var(--bt-ink-strong)' }}
              >
                Personal Study &amp; Library
              </div>
              <div
                className="text-[11px] font-medium mt-0.5 tabular-nums"
                style={{ color: 'var(--bt-ink-muted)' }}
              >
                {atmosphere.weatherLabel} · {totalVolumes} volume
                {totalVolumes === 1 ? '' : 's'} · Click any object to inspect
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT-SIDE FOCUSED OBJECT PANEL (NON-SHELF, NON-DRAWER PROPS) */}
      <div className="flex-1 flex items-end justify-end my-2 pointer-events-none">
        {showPropPanel && (
          <FocusedBedroomPropPanel
            focusTarget={focusTarget}
            books={books}
            shelves={shelves}
            onBackToRoom={() => onSelectTarget('overview')}
            onOpenComputer={(tab) => onOpenComputer(tab)}
            onOpenBook={onOpenBook}
            onOpenScanner={onOpenScanner}
            onOpenJournal={onOpenJournal}
          />
        )}
      </div>

      {/* BOTTOM HOVER LABEL + CLEAN ROOM HOTSPOTS DOCK (NO DOOR, NO MIDDLE SHELF) */}
      <div className="flex flex-col items-center gap-2">
        {hoveredMeta && focusTarget === 'overview' && (
          <div
            style={cardSurfaceStyle}
            className="pointer-events-none px-3.5 py-1.5 rounded-xl border text-xs flex items-center gap-2"
          >
            <span
              className="font-bold"
              style={{ color: 'var(--bt-ink-strong)' }}
            >
              {hoveredMeta.label}
            </span>
            <span style={{ color: 'var(--bt-ink-muted)' }}>·</span>
            <span style={{ color: 'var(--bt-ink-muted)' }}>
              {hoveredMeta.hint}
            </span>
          </div>
        )}

        <nav
          aria-label="Room hotspots"
          style={cardSurfaceStyle}
          className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-2xl border max-w-full overflow-x-auto"
        >
          {(
            [
              { id: 'overview', label: 'Room', icon: Home },
              { id: 'monitor', label: 'Computer', icon: Monitor },
              { id: 'bookshelf_top_left', label: 'Top-Left', icon: Library },
              { id: 'bookshelf_top_right', label: 'Top-Right', icon: Library },
              { id: 'bookshelf_bottom_left', label: 'Bot-Left', icon: Library },
              { id: 'bookshelf_bottom_right', label: 'Bot-Right', icon: Library },
              { id: 'desk_scanner', label: 'Scanner', icon: ScanBarcode },
              { id: 'desk_journal', label: 'Journal', icon: NotebookPen },
              { id: 'bedside_table', label: 'Bedside', icon: LampFloor },
              { id: 'bed', label: 'Bed', icon: BedDouble },
              { id: 'wishlist_display', label: 'Wishlist', icon: Bookmark },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const selected =
              focusTarget === item.id ||
              (item.id === 'desk_journal' &&
                (focusTarget === 'desk_books' ||
                  focusTarget.startsWith('drawer_')));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTarget(item.id)}
                style={
                  selected
                    ? primaryButtonStyle
                    : { color: 'var(--bt-ink-muted)' }
                }
                className="px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
