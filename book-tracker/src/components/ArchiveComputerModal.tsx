import { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bookmark,
  History,
  Library,
  Monitor,
  Plus,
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
  | 'library'
  | 'wishlist'
  | 'reading'
  | 'history'
  | 'journal'
  | 'stats'
  | 'settings';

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

  const tabs: { id: ComputerTab; label: string; icon: typeof Library }[] = [
    { id: 'library', label: 'Catalog & Shelves', icon: Library },
    { id: 'wishlist', label: 'Wishlist & Lookup', icon: Bookmark },
    { id: 'reading', label: 'Currently Reading', icon: BookOpen },
    { id: 'history', label: 'History', icon: History },
    { id: 'journal', label: 'Journal & Reviews', icon: Quote },
    { id: 'stats', label: 'Statistics', icon: BarChart3 },
    { id: 'settings', label: 'Settings & Vault', icon: Settings },
  ];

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
      aria-label="Book Tracker Library Workstation"
    >
      {/* Clean Single Workstation Header */}
      <div
        style={{
          backgroundColor: 'var(--bt-surface)',
          borderColor: 'var(--bt-border)',
        }}
        className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 sm:px-6 py-3"
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onCloseToLibrary}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft
              className="h-3.5 w-3.5"
              style={{ color: 'var(--bt-accent)' }}
            />
            <span>{t('room.returnLibrary')}</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <Monitor
              className="h-4 w-4 shrink-0"
              style={{ color: 'var(--bt-accent)' }}
            />
            <span
              className="font-archive-display text-sm font-bold truncate"
              style={{ color: 'var(--bt-ink-strong)' }}
            >
              Library Workstation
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

          <button
            type="button"
            onClick={() => onOpenAddBook('batch')}
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ScanBarcode
              className="h-4 w-4"
              style={{ color: 'var(--bt-sage)' }}
            />
            <span>{t('action.batchScan')}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAddBook('single')}
            style={{
              backgroundColor: 'var(--bt-accent)',
              color: 'var(--bt-accent-ink)',
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{t('action.addBook')}</span>
          </button>
        </div>
      </div>

      {/* Single Clean Program Tab Bar */}
      <nav
        aria-label="Workstation Sections"
        style={{
          backgroundColor: 'var(--bt-bg-elevated)',
          borderColor: 'var(--bt-border)',
        }}
        className="flex overflow-x-auto gap-1 border-b px-4 pt-2"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              style={
                active
                  ? {
                      backgroundColor: 'var(--bt-bg)',
                      borderColor: 'var(--bt-border-strong)',
                      color: 'var(--bt-accent)',
                    }
                  : {
                      borderColor: 'transparent',
                      color: 'var(--bt-ink-muted)',
                    }
              }
              className="flex min-h-[38px] items-center gap-1.5 rounded-t-xl border-x border-t px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer -mb-px pb-2"
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Content Area */}
      <div
        style={{ backgroundColor: 'var(--bt-bg)' }}
        className="min-h-[54vh] max-h-[calc(100vh-225px)] overflow-y-auto p-4 sm:p-6"
      >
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
