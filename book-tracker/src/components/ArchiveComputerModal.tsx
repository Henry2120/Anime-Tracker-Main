import { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bookmark,
  History,
  LayoutGrid,
  Library,
  Monitor,
  Quote,
  RefreshCw,
  ScanBarcode,
  Settings,
  WifiOff,
} from 'lucide-react';
import type { EnrichedBookRecord } from '../hooks/useLibraryData';
import { useI18n } from '../i18n/useI18n';
import { isSupabaseConfigured } from '../lib/supabase';
import type {
  AppSettings,
  BackupRecord,
  DeviceRecord,
  Edition,
  JournalEntry,
  PhysicalCopy,
  ReadingCycle,
  Review,
  Shelf,
  SyncConflict,
  SyncOperation,
  Work,
} from '../types/domain';
import { BookRegistrationWorkspace } from './AddBookModal';
import { LibraryView, type ShelfBucketKey } from '../views/LibraryView';
import {
  CurrentlyReadingView,
  ReadingHistoryView,
  WantToReadView,
} from '../views/ReadingAndWishlistViews';
import { ReadingJournalView } from '../views/ReadingJournalView';
import { SettingsView } from '../views/SettingsView';
import { StatisticsView } from '../views/StatisticsView';

export type ComputerTab =
  | 'desktop'
  | 'library'
  | 'wishlist'
  | 'reading'
  | 'history'
  | 'journal'
  | 'stats'
  | 'settings'
  | 'scanner';

interface DesktopLauncherApp {
  id: Exclude<ComputerTab, 'desktop'>;
  label: string;
  description: string;
  icon: typeof Library;
  statLabel?: string;
}

interface ArchiveComputerModalProps {
  open: boolean;
  activeTab: ComputerTab;
  onChangeTab: (tab: ComputerTab) => void;
  libraryViewMode: 'shelves' | 'catalog';
  onChangeLibraryViewMode: (mode: 'shelves' | 'catalog') => void;
  selectedShelfKey: ShelfBucketKey;
  onChangeShelfKey: (key: ShelfBucketKey) => void;
  books: EnrichedBookRecord[];
  works: Work[];
  editions: Edition[];
  copies: PhysicalCopy[];
  cycles: ReadingCycle[];
  shelves: Shelf[];
  reviews: Review[];
  journalEntries: JournalEntry[];
  settings: AppSettings;
  pendingOps: SyncOperation[];
  unresolvedConflicts: SyncConflict[];
  devices: DeviceRecord[];
  backupRecords: BackupRecord[];
  isOnline: boolean;
  syncing: boolean;
  onTriggerSync: () => void;
  onToggleLocale: () => void;
  onOpenConflicts: () => void;
  onOpenBook: (workId: string) => void;
  onOpenAddBook: (mode: 'single' | 'batch') => void;
  onCloseToLibrary: () => void;
}

export function ArchiveComputerModal({
  open,
  activeTab,
  onChangeTab,
  libraryViewMode,
  onChangeLibraryViewMode,
  selectedShelfKey,
  onChangeShelfKey,
  books,
  works,
  editions,
  copies,
  cycles,
  shelves,
  reviews,
  journalEntries,
  settings,
  pendingOps,
  unresolvedConflicts,
  devices,
  backupRecords,
  isOnline,
  syncing,
  onTriggerSync,
  onToggleLocale,
  onOpenConflicts,
  onOpenBook,
  onOpenAddBook,
  onCloseToLibrary,
}: ArchiveComputerModalProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseToLibrary();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCloseToLibrary]);

  if (!open) return null;

  const readingCount = books.filter(
    (b) => b.activeCycle?.status === 'currently_reading'
  ).length;
  const wishlistCount = books.filter(
    (b) => b.activeCycle?.status === 'want_to_read' || b.wishlistCopiesCount > 0
  ).length;
  const finishedCount = cycles.filter((c) => c.status === 'finished').length;

  const launcherApps: DesktopLauncherApp[] = [
    {
      id: 'library',
      label: 'Catalog',
      description: 'Browse all works, editions, copies, and room shelves.',
      icon: Library,
      statLabel: `${books.length} ${books.length === 1 ? 'work' : 'works'}`,
    },
    {
      id: 'wishlist',
      label: 'Wishlist',
      description: 'Books planned to read or acquire next.',
      icon: Bookmark,
      statLabel: `${wishlistCount} saved`,
    },
    {
      id: 'reading',
      label: 'Currently Reading',
      description: 'Update progress and active reading sessions.',
      icon: BookOpen,
      statLabel: `${readingCount} active`,
    },
    {
      id: 'history',
      label: 'Reading History',
      description: 'Completed reads and past reading cycles.',
      icon: History,
      statLabel: `${finishedCount} completed`,
    },
    {
      id: 'journal',
      label: 'Journal & Reviews',
      description: 'Reflections, quotes, and book reviews.',
      icon: Quote,
      statLabel: `${reviews.length + journalEntries.length} notes`,
    },
    {
      id: 'stats',
      label: 'Statistics',
      description: 'Reading cadence, formats, and spending totals.',
      icon: BarChart3,
      statLabel: `${copies.length} ${copies.length === 1 ? 'copy' : 'copies'}`,
    },
    {
      id: 'settings',
      label: 'Settings & Vault',
      description: 'Preferences, offline backups, and sync status.',
      icon: Settings,
      statLabel: `${backupRecords.length} backups`,
    },
    {
      id: 'scanner',
      label: 'Barcode Scanner',
      description: 'Scan single books, batch barcodes, or enter ISBNs.',
      icon: ScanBarcode,
      statLabel: 'Single & Batch',
    },
  ];

  const activeApp =
    activeTab === 'desktop'
      ? null
      : launcherApps.find((app) => app.id === activeTab) ?? null;

  return (
    <div
      style={{
        backgroundColor: 'var(--bt-bg)',
        borderColor: 'var(--bt-border-strong)',
        boxShadow: 'var(--bt-shadow)',
        color: 'var(--bt-ink)',
      }}
      className="archive-transition-zoom-shelf mx-auto flex w-full max-w-[980px] flex-col overflow-hidden rounded-3xl border"
      role="region"
      aria-label="Library Workstation Desktop"
    >
      {/* Top Workstation Window Bar */}
      <div
        style={{
          backgroundColor: 'var(--bt-surface)',
          borderColor: 'var(--bt-border)',
        }}
        className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 sm:px-6 py-3"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onCloseToLibrary}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:brightness-105"
          >
            <ArrowLeft
              className="h-3.5 w-3.5"
              style={{ color: 'var(--bt-accent)' }}
            />
            <span>{t('room.returnLibrary')}</span>
          </button>

          {activeTab !== 'desktop' && (
            <button
              type="button"
              onClick={() => onChangeTab('desktop')}
              style={{
                backgroundColor: 'var(--bt-accent-soft)',
                borderColor: 'var(--bt-accent)',
                color: 'var(--bt-ink-strong)',
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:brightness-105"
            >
              <LayoutGrid
                className="h-3.5 w-3.5"
                style={{ color: 'var(--bt-accent)' }}
              />
              <span>Back to Desktop</span>
            </button>
          )}

          <div className="flex items-center gap-2 min-w-0 pl-1">
            {activeApp ? (
              <activeApp.icon
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--bt-accent)' }}
              />
            ) : (
              <Monitor
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--bt-accent)' }}
              />
            )}
            <span
              className="font-archive-display text-sm font-bold truncate"
              style={{ color: 'var(--bt-ink-strong)' }}
            >
              {activeApp ? activeApp.label : 'Workstation Desktop'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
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

          {unresolvedConflicts.length > 0 && (
            <button
              type="button"
              onClick={onOpenConflicts}
              style={{
                backgroundColor: 'var(--bt-gold-soft)',
                borderColor: 'var(--bt-border-strong)',
                color: 'var(--bt-ink-strong)',
              }}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer"
              title="Resolve Sync Conflicts"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="tabular-nums">{unresolvedConflicts.length}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLocale}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
              color: 'var(--bt-ink-strong)',
            }}
            className="min-h-[36px] rounded-lg border px-2.5 text-xs font-mono font-semibold cursor-pointer"
            title="Switch Language EN / VI"
          >
            {settings.language.toUpperCase()}
          </button>

          {isSupabaseConfigured() && (
            <button
              type="button"
              onClick={onTriggerSync}
              disabled={syncing}
              style={{
                backgroundColor: 'var(--bt-surface-soft)',
                borderColor: 'var(--bt-border)',
                color: 'var(--bt-ink-strong)',
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                style={{ color: 'var(--bt-accent)' }}
              />
              <span className="hidden sm:inline">{t('action.syncNow')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Content Area */}
      <div
        style={{ backgroundColor: 'var(--bt-bg)' }}
        className="min-h-[56vh] max-h-[calc(100vh-185px)] overflow-y-auto p-4 sm:p-6"
      >
        {activeTab === 'desktop' && (
          <div className="space-y-6 py-1">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  className="font-archive-display text-xl sm:text-2xl font-bold tracking-tight"
                  style={{ color: 'var(--bt-ink-strong)' }}
                >
                  Library Workstation
                </h2>
                <p
                  className="text-xs sm:text-sm mt-1"
                  style={{ color: 'var(--bt-ink-muted)' }}
                >
                  Select an application to manage your books, reading notes, stats, or barcode scanner.
                </p>
              </div>
              <div
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border)',
                  color: 'var(--bt-ink-muted)',
                }}
                className="rounded-xl border px-3 py-1.5 text-xs font-mono tabular-nums"
              >
                {books.length} {books.length === 1 ? 'work' : 'works'} ·{' '}
                {copies.length} {copies.length === 1 ? 'copy' : 'copies'}
              </div>
            </div>

            <div
              role="grid"
              aria-label="Workstation Desktop Applications"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4"
            >
              {launcherApps.map((app) => {
                const Icon = app.icon;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => onChangeTab(app.id)}
                    style={{
                      backgroundColor: 'var(--bt-surface)',
                      borderColor: 'var(--bt-border-strong)',
                      color: 'var(--bt-ink)',
                    }}
                    className="group flex min-h-[154px] flex-col items-center justify-center rounded-2xl border p-4 sm:p-5 text-center transition-all hover:-translate-y-0.5 hover:border-[var(--bt-accent)] hover:shadow-lg cursor-pointer"
                  >
                    <div
                      style={{
                        backgroundColor: 'var(--bt-accent-soft)',
                        borderColor: 'var(--bt-border-strong)',
                        color: 'var(--bt-accent)',
                      }}
                      className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border transition-transform group-hover:scale-105"
                    >
                      <Icon className="h-7 w-7" />
                    </div>
                    <span
                      className="text-sm font-bold tracking-tight"
                      style={{ color: 'var(--bt-ink-strong)' }}
                    >
                      {app.label}
                    </span>
                    <span
                      className="mt-1 line-clamp-2 text-[11px] leading-snug"
                      style={{ color: 'var(--bt-ink-muted)' }}
                    >
                      {app.description}
                    </span>
                    {app.statLabel && (
                      <span
                        style={{
                          backgroundColor: 'var(--bt-surface-soft)',
                          borderColor: 'var(--bt-border)',
                          color: 'var(--bt-ink-muted)',
                        }}
                        className="mt-2.5 rounded-md border px-2 py-0.5 text-[10px] font-mono tabular-nums"
                      >
                        {app.statLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'library' && (
          <LibraryView
            books={books}
            shelves={shelves}
            viewMode={libraryViewMode}
            selectedShelfKey={selectedShelfKey}
            onChangeShelfKey={onChangeShelfKey}
            onChangeViewMode={onChangeLibraryViewMode}
            onOpenBook={onOpenBook}
            onOpenAddBook={() => onOpenAddBook('single')}
            onOpenBatchScan={() => onOpenAddBook('batch')}
          />
        )}

        {activeTab === 'wishlist' && (
          <WantToReadView books={books} onOpenBook={onOpenBook} />
        )}

        {activeTab === 'reading' && (
          <CurrentlyReadingView books={books} onOpenBook={onOpenBook} />
        )}

        {activeTab === 'history' && (
          <ReadingHistoryView books={books} onOpenBook={onOpenBook} />
        )}

        {activeTab === 'journal' && (
          <ReadingJournalView
            works={works}
            reviews={reviews}
            entries={journalEntries}
            onOpenBook={onOpenBook}
          />
        )}

        {activeTab === 'stats' && (
          <StatisticsView
            works={works}
            editions={editions}
            copies={copies}
            cycles={cycles}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            pendingOps={pendingOps}
            conflicts={unresolvedConflicts}
            devices={devices}
            backupRecords={backupRecords}
            onOpenConflicts={onOpenConflicts}
          />
        )}

        {activeTab === 'scanner' && (
          <BookRegistrationWorkspace
            active={open && activeTab === 'scanner'}
            layout="embedded"
            headerTitle="Barcode Scanner"
            backLabel="Back to Desktop"
            closeOnCreated={false}
            onClose={() => onChangeTab('desktop')}
            existingWorks={works}
            existingBooks={books}
            shelves={shelves}
            defaultCurrency={settings.defaultCurrency}
            aiCoverAssistOptIn={settings.aiCoverAssistOptIn}
            initialMode="single"
            initialTab="scan"
            onCreated={(workId) => onOpenBook(workId)}
            onCreatedBatch={() => onChangeTab('library')}
          />
        )}
      </div>

      {/* Footer Status Strip */}
      <div
        style={{
          backgroundColor: 'var(--bt-surface)',
          borderColor: 'var(--bt-border)',
          color: 'var(--bt-ink-muted)',
        }}
        className="flex items-center justify-between border-t px-5 py-2 text-[11px] font-mono"
      >
        <span>LOCAL-FIRST PERSONAL LIBRARY · ESC TO RETURN TO ROOM</span>
        <span className="tabular-nums">{books.length} works indexed</span>
      </div>
    </div>
  );
}
