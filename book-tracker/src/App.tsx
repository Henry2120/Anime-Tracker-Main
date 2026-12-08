import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  WifiOff,
  X,
} from 'lucide-react';
import './midnightArchive.css';
import {
  AddBookModal,
  type RegisteredBookPlacementEvent,
} from './components/AddBookModal';
import {
  ArchiveComputerModal,
  type ComputerTab,
} from './components/ArchiveComputerModal';
import { BookDetailModal } from './components/BookDetailModal';
import { ConflictResolutionModal } from './components/ConflictResolutionModal';
import { BedroomHomeScene } from './components/Bedroom/BedroomHomeScene';
import { PhysicalBookshelfView } from './components/PhysicalBookshelfView';
import { PWAInstallPrompt } from './components/PWAInstallBanner';
import { db } from './db/dexie';
import { useLibrarySnapshot } from './hooks/useLibraryData';
import { I18nProvider, useI18n } from './i18n/useI18n';
import { isSupabaseConfigured } from './lib/supabase';
import { restoreSoftDeletedEntity } from './services/libraryService';
import { runSyncCycle } from './sync/syncEngine';
import type { BookshelfPosition } from './types/domain';
import { BOOKSHELF_META } from './utils/bookshelfPlacement';
import { resolveBookTrackerTheme } from './utils/bookTrackerTheme';
import type { ShelfBucketKey } from './views/LibraryView';

import {
  DEFAULT_CUSTOM_THEME,
  type AppTheme,
  type CustomThemeConfig,
  type RainIntensityLevel,
} from '../../src/types/theme';

export type BookViewpoint =
  | 'room'
  | 'shelf_left'
  | 'shelf_middle'
  | 'shelf_right'
  | 'computer'
  | 'inspect_book';

export type NavTab =
  | 'dashboard'
  | 'library'
  | 'reading'
  | 'wishlist'
  | 'history'
  | 'journal'
  | 'stats'
  | 'settings';

export interface BookTrackerAppProps {
  worldSwitcher?: ReactNode;
  appearanceControl?: ReactNode;
  activeTheme?: AppTheme;
  customThemeConfig?: CustomThemeConfig;
  rainIntensity?: RainIntensityLevel;
  embedded?: boolean;
}

export function App({
  worldSwitcher,
  appearanceControl,
  activeTheme = 'dark',
  customThemeConfig = DEFAULT_CUSTOM_THEME,
  rainIntensity = 0,
  embedded = false,
}: BookTrackerAppProps = {}) {
  const snapshot = useLibrarySnapshot();
  const locale = snapshot.settings?.language ?? 'en';

  return (
    <I18nProvider locale={locale}>
      <AppShell
        snapshot={snapshot}
        worldSwitcher={worldSwitcher}
        appearanceControl={appearanceControl}
        activeTheme={activeTheme}
        customThemeConfig={customThemeConfig}
        rainIntensity={rainIntensity}
        embedded={embedded}
      />
    </I18nProvider>
  );
}

function viewpointToShelfPosition(
  vp: BookViewpoint
): BookshelfPosition | null {
  if (vp === 'shelf_left') return 'left';
  if (vp === 'shelf_middle') return 'middle';
  if (vp === 'shelf_right') return 'right';
  return null;
}

function shelfPositionToViewpoint(pos: BookshelfPosition): BookViewpoint {
  if (pos === 'left') return 'shelf_left';
  if (pos === 'right') return 'shelf_right';
  return 'shelf_middle';
}

function AppShell({
  snapshot,
  worldSwitcher,
  appearanceControl,
  activeTheme,
  customThemeConfig,
  rainIntensity,
  embedded,
}: {
  snapshot: ReturnType<typeof useLibrarySnapshot>;
  worldSwitcher?: ReactNode;
  appearanceControl?: ReactNode;
  activeTheme: AppTheme;
  customThemeConfig: CustomThemeConfig;
  rainIntensity: RainIntensityLevel;
  embedded: boolean;
}) {
  const { t } = useI18n();
  const [viewpoint, setViewpoint] = useState<BookViewpoint>('room');
  const [inspectShelf, setInspectShelf] = useState<BookshelfPosition>('middle');
  const [fallbackShelfPos, setFallbackShelfPos] =
    useState<BookshelfPosition | null>(null);
  const [computerTab, setComputerTab] = useState<ComputerTab>('library');
  const [libraryViewMode, setLibraryViewMode] = useState<'shelves' | 'catalog'>(
    'shelves'
  );
  const [selectedShelfKey, setSelectedShelfKey] =
    useState<ShelfBucketKey>('__all__');

  const [addOpen, setAddOpen] = useState(false);
  const [addModalMode, setAddModalMode] = useState<'single' | 'batch'>('single');
  const [addShelfTarget, setAddShelfTarget] =
    useState<BookshelfPosition>('middle');
  const [selectedWorkId, setSelectedWorkId] = useState<string | null>(null);
  const [conflictsOpen, setConflictsOpen] = useState(false);

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncing, setSyncing] = useState(false);
  const [undoToast, setUndoToast] = useState<{
    workId: string;
    title: string;
  } | null>(null);

  const settings = snapshot.settings;

  const bookTheme = useMemo(
    () => resolveBookTrackerTheme(activeTheme, customThemeConfig),
    [activeTheme, customThemeConfig]
  );

  useEffect(() => {
    if (embedded) return;
    const theme = settings?.theme ?? 'dark';
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.body.classList.toggle('dark', isDark);
  }, [embedded, settings?.theme]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (isSupabaseConfigured()) {
        void runSyncCycle();
      }
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Browser Back support across Room -> Shelf/Computer -> Open Folio without mutating ?world=books
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history) return;
    const onPopState = (ev: PopStateEvent) => {
      const state = ev.state as {
        archiveViewpoint?: BookViewpoint;
        archiveComputerTab?: ComputerTab;
        archiveWorkId?: string | null;
      } | null;

      if (!state || !state.archiveViewpoint) {
        setSelectedWorkId(null);
        setFallbackShelfPos(null);
        setViewpoint('room');
        return;
      }

      setSelectedWorkId(state.archiveWorkId ?? null);
      setViewpoint(state.archiveViewpoint);
      if (state.archiveComputerTab) {
        setComputerTab(state.archiveComputerTab);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const pushArchiveHistory = useCallback(
    (next: {
      viewpoint: BookViewpoint;
      computerTab: ComputerTab;
      workId: string | null;
    }) => {
      if (typeof window === 'undefined' || !window.history) return;
      try {
        window.history.pushState(
          {
            ...(typeof window.history.state === 'object' &&
            window.history.state !== null
              ? window.history.state
              : {}),
            archiveViewpoint: next.viewpoint,
            archiveComputerTab: next.computerTab,
            archiveWorkId: next.workId,
          },
          '',
          window.location.href
        );
      } catch {
        // Ignore restricted history contexts
      }
    },
    []
  );

  const navigateViewpoint = useCallback(
    (
      nextViewpoint: BookViewpoint,
      options?: {
        computerTab?: ComputerTab;
        shelf?: BookshelfPosition;
        shelfKey?: ShelfBucketKey;
      }
    ) => {
      const nextTab = options?.computerTab ?? computerTab;
      if (options?.computerTab) setComputerTab(options.computerTab);
      if (options?.shelf) setInspectShelf(options.shelf);
      if (options?.shelfKey) {
        setSelectedShelfKey(options.shelfKey);
        setLibraryViewMode('shelves');
      }
      setFallbackShelfPos(null);
      setViewpoint(nextViewpoint);
      pushArchiveHistory({
        viewpoint: nextViewpoint,
        computerTab: nextTab,
        workId: null,
      });
    },
    [computerTab, pushArchiveHistory]
  );

  if (!settings) {
    return (
      <div
        style={bookTheme.vars}
        data-bt-dark={bookTheme.isDark ? 'true' : 'false'}
        className="midnight-archive-shell archive-backdrop flex min-h-screen items-center justify-center text-sm"
      >
        <span style={{ color: 'var(--bt-ink-muted)' }}>
          Loading AniVerse Book Tracker...
        </span>
      </div>
    );
  }

  const selectedBook =
    snapshot.books.find((b) => b.work.id === selectedWorkId) ?? null;

  const activeShelfPos =
    fallbackShelfPos ??
    viewpointToShelfPosition(viewpoint) ??
    (viewpoint === 'inspect_book' ? inspectShelf : null);

  const openAddBook = (
    mode: 'single' | 'batch' = 'single',
    shelfOverride?: BookshelfPosition
  ) => {
    setAddShelfTarget(shelfOverride ?? activeShelfPos ?? 'middle');
    setAddModalMode(mode);
    setAddOpen(true);
  };

  const handleSelectBookshelf = (pos: BookshelfPosition) => {
    setInspectShelf(pos);
    setFallbackShelfPos(pos);
  };

  const handleOpenBook = (workId: string) => {
    setSelectedWorkId(workId);
    pushArchiveHistory({
      viewpoint,
      computerTab,
      workId,
    });
  };

  const handleCloseBook = () => {
    const was3DInspect = viewpoint === 'inspect_book';
    setSelectedWorkId(null);
    if (was3DInspect) {
      setViewpoint(shelfPositionToViewpoint(inspectShelf));
    }
  };

  const handleTriggerSync = async () => {
    setSyncing(true);
    try {
      await runSyncCycle({ manualTrigger: true });
    } finally {
      setSyncing(false);
    }
  };

  const toggleLocale = async () => {
    await db.app_settings.put({
      ...settings,
      language: settings.language === 'en' ? 'vi' : 'en',
    });
  };

  const handleBookRegistered = (
    _workId: string,
    placement?: RegisteredBookPlacementEvent
  ) => {
    if (!placement) return;
    setAddOpen(false);
    setSelectedWorkId(null);
    setFallbackShelfPos(null);
    setViewpoint('room');
  };

  const handleBatchRegistered = (
    _workIds: string[],
    placements?: RegisteredBookPlacementEvent[]
  ) => {
    if (!placements || placements.length === 0) return;
    setAddOpen(false);
    setSelectedWorkId(null);
    setFallbackShelfPos(null);
    setViewpoint('room');
  };

  const viewpointLabel =
    viewpoint === 'computer'
      ? 'Library Workstation'
      : viewpoint === 'inspect_book' && selectedBook
        ? selectedBook.work.title
        : activeShelfPos
          ? BOOKSHELF_META[activeShelfPos].label
          : 'AniVerse Book Tracker';

  return (
    <div
      style={bookTheme.vars}
      data-bt-dark={bookTheme.isDark ? 'true' : 'false'}
      className={`midnight-archive-shell min-h-screen flex flex-col relative z-20 ${
        embedded ? 'archive-backdrop-embedded' : 'archive-backdrop'
      }`}
    >
      {/* Clean Single Top Utility Header */}
      <header
        style={{
          backgroundColor: 'var(--bt-header-bg)',
          borderColor: 'var(--bt-border)',
        }}
        className="sticky top-0 z-30 flex min-h-[52px] items-center justify-between gap-3 border-b px-3 sm:px-5 lg:px-8"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {worldSwitcher && (
            <div className="shrink-0 flex items-center gap-2">
              {worldSwitcher}
              <span
                aria-hidden="true"
                className="hidden sm:inline-block h-4 w-px"
                style={{ backgroundColor: 'var(--bt-border-strong)' }}
              />
            </div>
          )}

          {viewpoint !== 'room' || fallbackShelfPos !== null ? (
            <button
              type="button"
              onClick={() => {
                setFallbackShelfPos(null);
                navigateViewpoint('room');
              }}
              style={{
                backgroundColor: 'var(--bt-surface-soft)',
                borderColor: 'var(--bt-border-strong)',
                color: 'var(--bt-ink-strong)',
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft
                className="h-3.5 w-3.5"
                style={{ color: 'var(--bt-accent)' }}
              />
              <span>{t('room.returnLibrary')}</span>
            </button>
          ) : (
            <span
              className="font-archive-display text-sm sm:text-base font-bold truncate"
              style={{ color: 'var(--bt-ink-strong)' }}
            >
              Book Tracker
            </span>
          )}

          {(viewpoint !== 'room' || fallbackShelfPos !== null) && (
            <h1
              className="hidden sm:block font-archive-display text-xs sm:text-sm font-semibold tracking-wide truncate"
              style={{ color: 'var(--bt-accent)' }}
            >
              {viewpointLabel}
            </h1>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isOnline && (
            <span
              style={{
                backgroundColor: 'var(--bt-surface-soft)',
                borderColor: 'var(--bt-border-strong)',
                color: 'var(--bt-accent)',
              }}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2 text-[11px] font-medium"
              title={t('status.offline')}
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{t('status.offline')}</span>
            </span>
          )}

          {snapshot.unresolvedConflicts.length > 0 && (
            <button
              type="button"
              onClick={() => setConflictsOpen(true)}
              style={{
                backgroundColor: 'var(--bt-gold-soft)',
                borderColor: 'var(--bt-border-strong)',
                color: 'var(--bt-ink-strong)',
              }}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer"
              title="Sync Conflicts"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="tabular-nums">
                {snapshot.unresolvedConflicts.length}
              </span>
            </button>
          )}

          {!embedded && <PWAInstallPrompt />}

          {appearanceControl && (
            <div className="aniverse-appearance-control shrink-0">
              {appearanceControl}
            </div>
          )}

          <button
            type="button"
            onClick={toggleLocale}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="min-h-[36px] rounded-lg border px-2.5 text-xs font-mono font-semibold cursor-pointer"
            title="Switch Language EN / VI"
          >
            {settings.language.toUpperCase()}
          </button>
        </div>
      </header>

      {/* Main First-Person Room Space */}
      <main className="relative z-10 flex flex-1 flex-col min-w-0">
        {undoToast && (
          <div
            style={{
              backgroundColor: 'var(--bt-surface)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink)',
            }}
            className="mx-auto mt-3 flex w-full max-w-4xl items-center justify-between rounded-xl border px-4 py-2.5 text-xs shadow-lg"
          >
            <span>
              Removed &ldquo;{undoToast.title}&rdquo; from your library.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  await restoreSoftDeletedEntity('works', undoToast.workId);
                  setUndoToast(null);
                }}
                style={{ color: 'var(--bt-accent)' }}
                className="font-semibold hover:underline cursor-pointer"
              >
                Restore Volume
              </button>
              <button type="button" onClick={() => setUndoToast(null)}>
                <X
                  className="h-3.5 w-3.5"
                  style={{ color: 'var(--bt-ink-muted)' }}
                />
              </button>
            </div>
          </div>
        )}

        <BedroomHomeScene
          books={snapshot.books}
          shelves={snapshot.shelves}
          activeTheme={activeTheme}
          customThemeConfig={customThemeConfig}
          rainIntensity={rainIntensity}
          isOnline={isOnline}
          syncing={syncing}
          onOpenComputer={(tab, opts) =>
            navigateViewpoint('computer', {
              computerTab: tab ?? 'library',
              shelfKey: opts?.shelfKey,
            })
          }
          onInspectShelfView={(pos) => handleSelectBookshelf(pos)}
          onOpenBook={handleOpenBook}
          onQuickAddBook={(mode, shelf) => openAddBook(mode, shelf)}
          onTriggerSync={() => void handleTriggerSync()}
        />

        {/* Physical Bookshelf View Overlay */}
        {fallbackShelfPos && (
          <div
            style={{ backgroundColor: 'var(--bt-scrim)' }}
            className="fixed inset-0 top-[52px] z-30 overflow-y-auto p-3 sm:p-6"
          >
            <PhysicalBookshelfView
              position={fallbackShelfPos}
              books={snapshot.books}
              shelves={snapshot.shelves}
              onReturnToLibrary={() => setFallbackShelfPos(null)}
              onSwitchShelf={(pos) => setFallbackShelfPos(pos)}
              onOpenComputer={() => {
                setFallbackShelfPos(null);
                navigateViewpoint('computer');
              }}
              onAddBookToShelf={(pos) => openAddBook('single', pos)}
              onOpenBook={handleOpenBook}
            />
          </div>
        )}

        {/* Library Workstation Screen Overlay */}
        {viewpoint === 'computer' && (
          <div
            style={{ backgroundColor: 'var(--bt-scrim)' }}
            className="fixed inset-0 top-[52px] z-30 flex items-center justify-center overflow-y-auto p-2 sm:p-5 md:p-8"
          >
            <div className="w-full flex justify-center">
              <ArchiveComputerModal
                open
                activeTab={computerTab}
                onChangeTab={(tab) => {
                  setComputerTab(tab);
                  pushArchiveHistory({
                    viewpoint: 'computer',
                    computerTab: tab,
                    workId: null,
                  });
                }}
                libraryViewMode={libraryViewMode}
                onChangeLibraryViewMode={setLibraryViewMode}
                selectedShelfKey={selectedShelfKey}
                onChangeShelfKey={setSelectedShelfKey}
                books={snapshot.books}
                works={snapshot.works}
                editions={snapshot.editions}
                copies={snapshot.physicalCopies}
                cycles={snapshot.cycles}
                shelves={snapshot.shelves}
                reviews={snapshot.reviews}
                journalEntries={snapshot.journalEntries}
                settings={settings}
                pendingOps={snapshot.pendingOps}
                unresolvedConflicts={snapshot.unresolvedConflicts}
                devices={snapshot.devices}
                backupRecords={snapshot.backupRecords}
                isOnline={isOnline}
                syncing={syncing}
                onTriggerSync={handleTriggerSync}
                onToggleLocale={toggleLocale}
                onOpenConflicts={() => setConflictsOpen(true)}
                onOpenBook={handleOpenBook}
                onOpenAddBook={(mode) => openAddBook(mode)}
                onCloseToLibrary={() => navigateViewpoint('room')}
              />
            </div>
          </div>
        )}
      </main>

      {/* Registration Modal (Single & Batch) */}
      <AddBookModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        existingWorks={snapshot.works}
        existingBooks={snapshot.books}
        shelves={snapshot.shelves}
        defaultCurrency={settings.defaultCurrency}
        aiCoverAssistOptIn={settings.aiCoverAssistOptIn}
        initialMode={addModalMode}
        defaultShelfPosition={addShelfTarget}
        onCreated={handleBookRegistered}
        onCreatedBatch={handleBatchRegistered}
      />

      {/* Open Folio Detail Modal */}
      <BookDetailModal
        book={selectedBook}
        allWorks={snapshot.works}
        allEditions={snapshot.editions}
        shelves={snapshot.shelves}
        defaultCurrency={settings.defaultCurrency}
        inspecting3DBook={viewpoint === 'inspect_book'}
        onClose={handleCloseBook}
        onSelectWork={handleOpenBook}
        onDeletedWork={(workId, title) => setUndoToast({ workId, title })}
      />

      {/* Sync Conflicts Modal */}
      <ConflictResolutionModal
        conflicts={snapshot.unresolvedConflicts}
        open={conflictsOpen}
        onClose={() => setConflictsOpen(false)}
      />
    </div>
  );
}
export default App;
