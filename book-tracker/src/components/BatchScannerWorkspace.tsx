import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  FileText,
  Flashlight,
  ImagePlus,
  Layers,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SwitchCamera,
  Trash2,
  Upload,
} from 'lucide-react';
import type { EnrichedBookRecord } from '../hooks/useLibraryData';
import { useUnifiedBarcodeScanner } from '../hooks/useUnifiedBarcodeScanner';
import { sanitizeCoverUrl, saveLocalCoverBlob } from '../services/covers';
import { createBookBundle, savePhysicalCopy } from '../services/libraryService';
import { buildStructuredContributors } from '../services/metadata/pipeline';
import { lookupMetadataWithReportByIsbn, recordProviderMetadata } from '../services/metadataService';
import type { MultiBarcodeScanAttemptResult } from '../services/scannerAndOcr';
import type {
  BookFormat,
  BookStorageLocation,
  CurrencyCode,
  Edition,
  OwnershipStatus,
  Shelf,
} from '../types/domain';
import {
  ALL_STORAGE_LOCATIONS,
  STORAGE_LOCATION_META,
} from '../utils/bookshelfPlacement';
import type { RegisteredBookPlacementEvent } from './AddBookModal';
import {
  applyBatchLookupFailure,
  applyBatchLookupSuccess,
  canRegisterBatchItem,
  candidateToBatchDraft,
  createBatchQueueItem,
  getBatchQueueStatusDescriptor,
  parseBulkIdentifierText,
  type BatchQueueItem,
  type BatchSourceKind,
} from '../utils/batchScan';
import { formatBookIdentifier } from '../utils/isbn';

export type BatchInputMethod = 'camera' | 'photo' | 'text';
export type BatchStep = 'capture' | 'review';

interface BatchScannerWorkspaceProps {
  existingBooks: EnrichedBookRecord[];
  shelves: Shelf[];
  defaultCurrency: CurrencyCode;
  defaultShelfPosition?: BookStorageLocation;
  active: boolean;
  onRegisteredBatch?: (
    createdWorkIds: string[],
    placements?: RegisteredBookPlacementEvent[]
  ) => void;
  onClose?: () => void;
}

const LOOKUP_CONCURRENCY = 3;

function statusBadgeMeta(item: BatchQueueItem) {
  const descriptor = getBatchQueueStatusDescriptor(item);
  switch (descriptor.tone) {
    case 'searching':
      return {
        label: descriptor.label,
        detail: descriptor.detail,
        cls: 'bg-[var(--bt-info-soft)] text-[var(--bt-info)] border-sky-500/40',
      };
    case 'success':
      return {
        label: descriptor.label,
        detail: descriptor.detail,
        cls: 'bg-[var(--bt-success-soft)] text-[var(--bt-success)] border-emerald-500/40',
      };
    case 'info':
      return {
        label: descriptor.label,
        detail: descriptor.detail,
        cls: 'bg-[var(--bt-accent-soft)] text-[var(--bt-accent)] border-[var(--bt-border-strong)]',
      };
    case 'warning':
      return {
        label: descriptor.label,
        detail: descriptor.detail,
        cls: 'bg-[var(--bt-warning-soft)] text-[var(--bt-warning)] border-amber-500/40',
      };
    case 'danger':
      return {
        label: descriptor.label,
        detail: descriptor.detail,
        cls: 'bg-[var(--bt-danger-soft)] text-[var(--bt-danger)] border-rose-500/40',
      };
    case 'neutral':
    default:
      return {
        label: descriptor.label,
        detail: descriptor.detail,
        cls: 'bg-[var(--bt-surface-soft)] text-[var(--bt-ink-strong)] border-[var(--bt-border-strong)]',
      };
  }
}

export function BatchScannerWorkspace({
  existingBooks,
  shelves,
  defaultCurrency,
  defaultShelfPosition,
  active,
  onRegisteredBatch,
  onClose,
}: BatchScannerWorkspaceProps) {
  const [step, setStep] = useState<BatchStep>('capture');
  const [inputMethod, setInputMethod] = useState<BatchInputMethod>('camera');
  const [batchShelfTarget, setBatchShelfTarget] =
    useState<BookStorageLocation | undefined>(defaultShelfPosition);
  const [queue, setQueue] = useState<BatchQueueItem[]>([]);
  const queueRef = useRef<BatchQueueItem[]>([]);
  const mountedRef = useRef(true);
  const [editingCaptureItemId, setEditingCaptureItemId] = useState<string | null>(null);

  const commitQueueUpdate = (updater: (prev: BatchQueueItem[]) => BatchQueueItem[]) => {
    const next = updater(queueRef.current);
    queueRef.current = next;
    if (mountedRef.current) {
      setQueue(next);
    }
    return next;
  };

  const [captureBanner, setCaptureBanner] = useState<{
    id: string;
    message: string;
    tone: 'success' | 'warning' | 'error';
  } | null>(null);

  // Multi-photo state
  const [photoBusy, setPhotoBusy] = useState(false);
  const [lastPhotoReport, setLastPhotoReport] = useState<MultiBarcodeScanAttemptResult | null>(null);

  // Bulk text entry state
  const [bulkText, setBulkText] = useState('');
  const parsedBulk = useMemo(() => parseBulkIdentifierText(bulkText), [bulkText]);

  // Bounded concurrency lookup queue refs
  const lookupPendingIdsRef = useRef<string[]>([]);
  const lookupActiveCountRef = useRef(0);
  const lookupInFlightSetRef = useRef<Set<string>>(new Set());

  // Batch save feedback
  const [batchSaving, setBatchSaving] = useState(false);
  const [batchSaveSummary, setBatchSaveSummary] = useState<{
    savedCount: number;
    failedCount: number;
    skippedCount: number;
  } | null>(null);

  // Track object URLs for clean revoke on unmount
  const createdObjectUrlsRef = useRef<string[]>([]);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const u of createdObjectUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      createdObjectUrlsRef.current = [];
    };
  }, []);

  const pumpLookupQueue = () => {
    while (
      lookupActiveCountRef.current < LOOKUP_CONCURRENCY &&
      lookupPendingIdsRef.current.length > 0
    ) {
      const nextId = lookupPendingIdsRef.current.shift()!;
      if (lookupInFlightSetRef.current.has(nextId)) continue;

      const currentItem = queueRef.current.find((it) => it.id === nextId);
      if (!currentItem || !currentItem.isValid || !currentItem.normalizedId) continue;

      lookupInFlightSetRef.current.add(nextId);
      lookupActiveCountRef.current += 1;

      commitQueueUpdate((prev) =>
        prev.map((it) =>
          it.id === nextId ? { ...it, status: 'searching', lookupError: null } : it
        )
      );

      const identifier = currentItem.normalizedId;
      void lookupMetadataWithReportByIsbn(identifier)
        .then((res) => {
          if (!mountedRef.current) return;
          commitQueueUpdate((prev) =>
            prev.map((it) => (it.id === nextId ? applyBatchLookupSuccess(it, res) : it))
          );
        })
        .catch((err) => {
          if (!mountedRef.current) return;
          const msg = err instanceof Error ? err.message : 'Metadata lookup failed';
          commitQueueUpdate((prev) =>
            prev.map((it) => (it.id === nextId ? applyBatchLookupFailure(it, msg) : it))
          );
        })
        .finally(() => {
          lookupInFlightSetRef.current.delete(nextId);
          lookupActiveCountRef.current = Math.max(0, lookupActiveCountRef.current - 1);
          if (mountedRef.current) {
            pumpLookupQueue();
          }
        });
    }
  };

  const enqueueLookups = (itemIds: string[]) => {
    for (const id of itemIds) {
      if (!lookupPendingIdsRef.current.includes(id) && !lookupInFlightSetRef.current.has(id)) {
        lookupPendingIdsRef.current.push(id);
      }
    }
    pumpLookupQueue();
  };

  const appendCapturedBarcodes = (
    entries: Array<{ rawInput: string; formatLabel?: string | null; source: BatchSourceKind }>
  ) => {
    if (entries.length === 0) return;

    const runningQueue = [...queueRef.current];
    const newlyAdded: BatchQueueItem[] = [];
    for (const entry of entries) {
      const item = createBatchQueueItem({
        rawInput: entry.rawInput,
        formatLabel: entry.formatLabel,
        source: entry.source,
        defaultCurrency,
        defaultShelfPosition: batchShelfTarget,
        existingQueue: runningQueue,
        existingBooks,
      });
      runningQueue.push(item);
      newlyAdded.push(item);
    }

    commitQueueUpdate(() => runningQueue);

    const validIds = newlyAdded.filter((i) => i.isValid).map((i) => i.id);
    if (validIds.length > 0) {
      enqueueLookups(validIds);
    }

    const latest = newlyAdded[newlyAdded.length - 1];
    if (latest) {
      if (!latest.isValid) {
        setCaptureBanner({
          id: latest.id,
          tone: 'error',
          message: `Invalid barcode "${latest.rawInput}": ${latest.checksumError}`,
        });
      } else if (latest.duplicateInCollection || latest.duplicateInBatch) {
        setCaptureBanner({
          id: latest.id,
          tone: 'warning',
          message: `Duplicate detected: ${formatBookIdentifier(latest.normalizedId!)} (${
            latest.duplicateInCollection
              ? `already in library as "${latest.duplicateInCollection.title}"`
              : 'already in current batch'
          })`,
        });
      } else {
        setCaptureBanner({
          id: latest.id,
          tone: 'success',
          message: `Captured ${formatBookIdentifier(latest.normalizedId!)} (${latest.identifierType.toUpperCase()})`,
        });
      }
    }
  };

  const {
    videoRef,
    cameraStatus,
    cameraError,
    cameraDevices,
    selectedDeviceId,
    setSelectedDeviceId,
    cameraResolution,
    torchSupported,
    torchEnabled,
    lastInvalidFrame,
    startCamera: startOrResumeCamera,
    stopCamera,
    switchCamera,
    toggleTorch,
    decodeMultiImageFile,
    resetSuppressionHistory,
  } = useUnifiedBarcodeScanner({
    mode: 'multi',
    active: active && step === 'capture' && inputMethod === 'camera',
    duplicateCooldownMs: 2200,
    onMultiCaptured: (captured) => {
      appendCapturedBarcodes(
        captured.map((item) => ({
          rawInput: item.rawInput,
          formatLabel: item.formatLabel,
          source: 'live_camera' as const,
        }))
      );
    },
  });

  const pauseCamera = () => {
    stopCamera('paused');
  };

  const handleFinishScanning = () => {
    stopCamera('idle');
    setStep('review');
  };

  const handleClearQueue = () => {
    lookupPendingIdsRef.current = [];
    resetSuppressionHistory();
    setEditingCaptureItemId(null);
    commitQueueUpdate(() => []);
    setLastPhotoReport(null);
    setCaptureBanner(null);
    setBatchSaveSummary(null);
  };

  const handleMultiBarcodePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setPhotoBusy(true);
    setCaptureBanner(null);
    try {
      for (const file of files) {
        const report = await decodeMultiImageFile(file);
        if (!mountedRef.current) return;
        setLastPhotoReport(report);
        const toAdd = report.allItems.map((sym) => ({
          rawInput: sym.rawValue,
          formatLabel: sym.format,
          source: 'multi_photo' as const,
        }));
        if (toAdd.length > 0) {
          appendCapturedBarcodes(toAdd);
        }
      }
    } finally {
      if (mountedRef.current) setPhotoBusy(false);
    }
  };

  const handleQueueBulkText = () => {
    if (parsedBulk.entries.length === 0) return;
    appendCapturedBarcodes(
      parsedBulk.entries.map((entry) => ({
        rawInput: entry.rawToken,
        formatLabel: entry.identifierType === 'invalid' ? 'Text' : entry.identifierType.toUpperCase(),
        source: 'bulk_text',
      }))
    );
    setBulkText('');
  };

  const handleFixInvalidItem = (id: string, correctedRaw: string) => {
    const created = createBatchQueueItem({
      rawInput: correctedRaw,
      formatLabel: 'Manual Fix',
      source: 'bulk_text',
      defaultCurrency,
      defaultShelfPosition: batchShelfTarget,
      existingQueue: queueRef.current.filter((it) => it.id !== id),
      existingBooks,
    });
    commitQueueUpdate((prev) => prev.map((it) => (it.id === id ? { ...created, id } : it)));
    if (created.isValid) {
      enqueueLookups([id]);
    }
  };

  const handleRetryLookup = (itemId: string) => {
    const item = queueRef.current.find((it) => it.id === itemId);
    if (!item || !item.isValid || !item.normalizedId) return;
    commitQueueUpdate((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, status: 'searching', lookupError: null } : it
      )
    );
    void lookupMetadataWithReportByIsbn(item.normalizedId, { bypassCache: true })
      .then((res) => {
        if (!mountedRef.current) return;
        commitQueueUpdate((prev) =>
          prev.map((it) => (it.id === itemId ? applyBatchLookupSuccess(it, res) : it))
        );
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        const msg = err instanceof Error ? err.message : 'Lookup failed';
        commitQueueUpdate((prev) =>
          prev.map((it) => (it.id === itemId ? applyBatchLookupFailure(it, msg) : it))
        );
      });
  };

  const updateItemDraft = (itemId: string, patch: Partial<BatchQueueItem['draft']>) => {
    commitQueueUpdate((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, draft: { ...it.draft, ...patch } } : it))
    );
  };

  const handleCoverUpload = (itemId: string, file: File | null) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    createdObjectUrlsRef.current.push(url);
    commitQueueUpdate((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, coverFile: file, coverPreviewUrl: url } : it
      )
    );
  };

  const registerItems = async (targetItems: BatchQueueItem[]) => {
    if (targetItems.length === 0) return;
    setBatchSaving(true);
    setBatchSaveSummary(null);
    let savedCount = 0;
    let failedCount = 0;
    let skippedCount = 0;
    const savedWorkIds: string[] = [];
    const placements: RegisteredBookPlacementEvent[] = [];

    for (const item of targetItems) {
      if (!canRegisterBatchItem(item)) {
        skippedCount++;
        continue;
      }

      commitQueueUpdate((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, savingState: 'saving', saveError: null } : it
        )
      );

      try {
        if (item.duplicateInCollection && item.duplicateAction === 'add_copy') {
          const copy = await savePhysicalCopy({
            workId: item.duplicateInCollection.workId,
            editionId: item.duplicateInCollection.editionId,
            ownershipStatus: item.draft.ownershipStatus,
            format: item.draft.format,
            condition: 'new',
            acquisitionMethod: 'purchased',
            purchasePrice: item.draft.purchasePrice ? Number(item.draft.purchasePrice) : null,
            currency: item.draft.currency,
            shelfLocation: item.draft.shelfPosition,
            shelfPosition: item.draft.shelfPosition,
            notes: item.draft.notes.trim() || undefined,
          });
          savedCount++;
          savedWorkIds.push(copy.workId);
          const matchedBook = existingBooks.find((b) => b.work.id === copy.workId);
          const matchedEdition: Edition =
            matchedBook?.primaryEdition ?? {
              id: copy.editionId,
              workId: copy.workId,
              title: item.duplicateInCollection.title,
              translators: [],
              publishers: [],
              language: item.draft.language || 'vi',
              format: item.draft.format,
              metadataSource: 'manual',
              metadataVerified: true,
              userVerifiedFields: [],
              createdAt: copy.createdAt,
              updatedAt: copy.updatedAt,
              deletedAt: null,
              version: 1,
            };
          placements.push({
            workId: copy.workId,
            title: item.duplicateInCollection.title,
            author: item.duplicateInCollection.authors[0] || '',
            edition: matchedEdition,
            targetShelf: item.draft.shelfPosition,
          });
          commitQueueUpdate((prev) =>
            prev.map((it) =>
              it.id === item.id
                ? {
                    ...it,
                    savingState: 'saved',
                    selected: false,
                    saveError: null,
                    savedWorkId: copy.workId,
                  }
                : it
            )
          );
          continue;
        }

        const authors = item.draft.authorsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const translators = item.draft.translatorsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const illustrators = item.draft.illustratorsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const publishers = item.draft.publishersText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const genres = item.draft.genresText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        const bundle = await createBookBundle({
          work: {
            title: item.draft.title.trim(),
            originalTitle: item.draft.originalTitle.trim() || undefined,
            authors,
            illustrators,
            genres,
            description: item.draft.description.trim() || undefined,
            originalLanguage: item.draft.language || undefined,
            firstPublishedYear: item.draft.publishedYear
              ? Number(item.draft.publishedYear) || null
              : null,
            seriesName: item.draft.seriesName.trim() || undefined,
            seriesIndex: item.draft.volumeNumber.trim() || undefined,
            metadataSource: item.selectedCandidate?.provider ?? 'manual',
            metadataVerified: Boolean(item.selectedCandidate),
          },
          edition: {
            title: item.draft.title.trim(),
            editionName: item.draft.editionName.trim() || undefined,
            translators,
            illustrators,
            contributors: buildStructuredContributors({
              authors,
              illustrators,
              translators,
            }),
            publishers,
            publishingPartner: item.draft.publishingPartner.trim() || undefined,
            distributor: item.draft.distributorText.trim() || undefined,
            publishedYear: item.draft.publishedYear
              ? Number(item.draft.publishedYear) || null
              : null,
            language: item.draft.language || 'und',
            format: item.draft.format,
            pageCount: item.draft.pageCount ? Number(item.draft.pageCount) || null : null,
            seriesName: item.draft.seriesName.trim() || undefined,
            volumeNumber: item.draft.volumeNumber.trim() || undefined,
            coverUrl: sanitizeCoverUrl(item.draft.coverUrl) ?? undefined,
            description: item.draft.description.trim() || undefined,
            metadataSource: item.selectedCandidate?.provider ?? 'manual',
            metadataVerified: Boolean(item.selectedCandidate),
          },
          isbnInput: item.normalizedId ?? undefined,
          createCopy: true,
          copy: {
            ownershipStatus: item.draft.ownershipStatus,
            format: item.draft.format,
            condition: 'new',
            acquisitionMethod: 'purchased',
            purchasePrice: item.draft.purchasePrice ? Number(item.draft.purchasePrice) : null,
            currency: item.draft.currency,
            shelfLocation: item.draft.shelfPosition,
            shelfPosition: item.draft.shelfPosition,
            notes: item.draft.notes.trim() || undefined,
          },
          initialReadingStatus: 'want_to_read',
          shelfIds: item.draft.shelfIds,
        });

        if (item.coverFile) {
          await saveLocalCoverBlob(bundle.edition.id, item.coverFile);
        }
        if (item.selectedCandidate) {
          await recordProviderMetadata({
            workId: bundle.work.id,
            editionId: bundle.edition.id,
            candidate: item.selectedCandidate,
          });
        }

        savedCount++;
        savedWorkIds.push(bundle.work.id);
        placements.push({
          workId: bundle.work.id,
          title: bundle.edition.title || bundle.work.title,
          author: bundle.work.authors[0] || '',
          edition: bundle.edition,
          targetShelf: item.draft.shelfPosition,
        });
        commitQueueUpdate((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? {
                  ...it,
                  savingState: 'saved',
                  selected: false,
                  saveError: null,
                  savedWorkId: bundle.work.id,
                }
              : it
          )
        );
      } catch (err) {
        failedCount++;
        const msg = err instanceof Error ? err.message : 'Failed to register book';
        commitQueueUpdate((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, savingState: 'failed', saveError: msg } : it
          )
        );
      }
    }

    setBatchSaving(false);
    setBatchSaveSummary({ savedCount, failedCount, skippedCount });
    if (savedWorkIds.length > 0) {
      onRegisteredBatch?.(savedWorkIds, placements);
    }
  };

  const selectedItems = queue.filter((i) => i.selected && i.savingState !== 'saved');
  const allValidItems = queue.filter((i) => canRegisterBatchItem(i));
  const queueStats = {
    total: queue.length,
    valid: queue.filter((i) => i.isValid).length,
    matches: queue.filter((i) => i.status === 'match_found').length,
    noMatch: queue.filter((i) => i.status === 'no_match').length,
    duplicates: queue.filter((i) => i.status === 'duplicate').length,
    invalid: queue.filter((i) => !i.isValid || i.status === 'error').length,
    saved: queue.filter((i) => i.savingState === 'saved').length,
  };

  return (
    <div className="space-y-4">
      {/* Sub-step bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface)] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--bt-accent)]" />
          <span className="text-xs font-semibold text-[var(--bt-ink-strong)]">
            {step === 'capture'
              ? 'Batch Capture — Live Camera, Multi-Barcode Photo, or Bulk ISBN/EAN'
              : 'Batch Review & Registration'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--bt-ink-muted)]">
          <span>{queueStats.total} queued</span>
          <span>·</span>
          <span className="text-[var(--bt-success)]">{queueStats.matches} matched</span>
          {queueStats.noMatch > 0 && (
            <>
              <span>·</span>
              <span className="text-[var(--bt-warning)]">{queueStats.noMatch} manual needed</span>
            </>
          )}
          {queueStats.duplicates > 0 && (
            <>
              <span>·</span>
              <span className="text-[var(--bt-gold)]">{queueStats.duplicates} duplicate</span>
            </>
          )}
        </div>
      </div>

      {step === 'capture' ? (
        <div className="space-y-4">
          {/* Method Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface-soft)] p-1">
            {(
              [
                ['camera', 'Live Continuous Camera', Camera],
                ['photo', 'Multi-Barcode Photo', ImagePlus],
                ['text', 'Bulk ISBN / EAN Text', FileText],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setInputMethod(id)}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  inputMethod === id
                    ? 'bg-[var(--bt-accent)] text-[var(--bt-accent-ink)]'
                    : 'text-[var(--bt-ink-muted)] hover:bg-[var(--bt-surface)] hover:text-[var(--bt-ink-strong)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          {/* Method A: Live Continuous Camera */}
          {inputMethod === 'camera' && (
            <div className="space-y-3">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#B49A67]/30 bg-[#050811] flex items-center justify-center">
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />

                {cameraStatus === 'active' && (
                  <>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6">
                      <div className="relative h-36 w-72 sm:w-96 rounded-xl border-2 border-dashed border-[#B49A67]/90 shadow-[0_0_0_9999px_rgba(6,10,20,0.28)]" />
                      <span className="mt-3 rounded-md bg-[#0B1120]/85 px-2.5 py-1 text-[11px] font-medium text-[#ECE6D8] border border-[#B49A67]/30">
                        Continuous capture active — hold each book barcode briefly in view
                      </span>
                    </div>

                    {cameraResolution && (
                      <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-[#0B1120]/80 px-2 py-0.5 text-[10px] font-mono text-[#ECE6D8] border border-[#B49A67]/30">
                        {cameraResolution} · ISBN / EAN-13
                      </div>
                    )}

                    <div className="absolute top-2.5 right-2.5 flex flex-wrap items-center gap-1.5">
                      {cameraDevices.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void switchCamera()}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0B1120]/80 border border-[#B49A67]/40 px-2.5 py-1.5 text-xs font-semibold text-[#ECE6D8] cursor-pointer"
                        >
                          <SwitchCamera className="h-3.5 w-3.5" />
                          Switch Camera
                        </button>
                      )}
                      {torchSupported && (
                        <button
                          type="button"
                          onClick={() => void toggleTorch()}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                            torchEnabled
                              ? 'bg-[#B49A67] text-[#0B1120]'
                              : 'bg-[#0B1120]/80 text-[#ECE6D8] border border-[#B49A67]/40'
                          }`}
                        >
                          <Flashlight className="h-3.5 w-3.5" />
                          {torchEnabled ? 'Torch On' : 'Torch'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={pauseCamera}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0B1120]/85 border border-[#B49A67]/40 px-2.5 py-1.5 text-xs font-semibold text-[#ECE6D8] cursor-pointer"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        Pause
                      </button>
                    </div>
                  </>
                )}

                {cameraStatus !== 'active' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
                    <Camera className="h-10 w-10 text-[#B49A67]" />
                    <p className="text-xs sm:text-sm text-[#ECE6D8] max-w-md">
                      {cameraStatus === 'paused'
                        ? `Scanner paused (${queue.length} item(s) in queue). Resume scanning or proceed to review.`
                        : 'Scan a whole stack of books back-to-back. Camera stays open while book cover, title, and author details resolve live below.'}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        disabled={cameraStatus === 'starting'}
                        onClick={() => void startOrResumeCamera()}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#B49A67] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0B1120] hover:bg-[#C6AD7B] cursor-pointer disabled:opacity-50"
                      >
                        {cameraStatus === 'starting' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                        {cameraStatus === 'starting'
                          ? 'Starting Camera...'
                          : cameraStatus === 'paused'
                            ? 'Resume Camera'
                            : 'Start Continuous Scan'}
                      </button>
                      {cameraDevices.length > 1 && (
                        <select
                          value={selectedDeviceId}
                          onChange={(e) => setSelectedDeviceId(e.target.value)}
                          className="min-h-[42px] rounded-xl border border-[#B49A67]/40 bg-[#101827] px-3 text-xs text-[#ECE6D8]"
                        >
                          {cameraDevices.map((d) => (
                            <option key={d.deviceId} value={d.deviceId}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {cameraStatus === 'active' && lastInvalidFrame && (
                <p className="rounded-lg border border-amber-500/40 bg-[var(--bt-warning-soft)] px-3 py-2 text-xs text-[var(--bt-warning)]">
                  Candidate symbol <code>{lastInvalidFrame.rawValue}</code> failed validation:{' '}
                  {lastInvalidFrame.checksumError} (camera remains active)
                </p>
              )}

              {cameraError && (
                <p className="rounded-lg border border-amber-500/40 bg-[var(--bt-warning-soft)] px-3 py-2 text-xs text-[var(--bt-warning)]">
                  {cameraError}
                </p>
              )}
            </div>
          )}

          {/* Method B: Multiple Barcodes from One Photograph */}
          {inputMethod === 'photo' && (
            <div className="space-y-3 rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface)] p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--bt-ink-strong)]">
                    Multi-Barcode Photo Recognition
                  </p>
                  <p className="text-xs text-[var(--bt-ink-muted)]">
                    Upload one or more photos showing multiple book back covers side-by-side. All valid ISBN-10, ISBN-13, and EAN-13 (including 893*) barcodes are extracted together.
                  </p>
                </div>
                <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--bt-accent)] px-4 py-2 text-xs font-semibold text-[var(--bt-accent-ink)] hover:brightness-110 transition shrink-0">
                  {photoBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {photoBusy ? 'Scanning Image...' : 'Choose Photo(s)'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={photoBusy}
                    onChange={handleMultiBarcodePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {lastPhotoReport && (
                <div className="rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface-soft)] p-3 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                    <span className="text-[var(--bt-ink-strong)]">
                      Last Photo: {lastPhotoReport.allItems.length} unique symbol(s) ·{' '}
                      <span className="text-[var(--bt-success)]">{lastPhotoReport.validCount} valid</span> ·{' '}
                      <span className="text-[var(--bt-danger)]">{lastPhotoReport.invalidCount} invalid</span>
                    </span>
                    <span className="text-[var(--bt-ink-muted)]">{lastPhotoReport.durationMs}ms</span>
                  </div>
                  {lastPhotoReport.blurryGuidance && (
                    <p className="text-[var(--bt-warning)]">{lastPhotoReport.blurryGuidance}</p>
                  )}
                  {lastPhotoReport.invalidItems.length > 0 && (
                    <p className="text-[var(--bt-danger)]">
                      Ignored/invalid symbols:{' '}
                      {lastPhotoReport.invalidItems
                        .map((i) => `${i.rawValue} (${i.checksumError})`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Method C: Bulk ISBN / EAN Text Entry */}
          {inputMethod === 'text' && (
            <div className="space-y-3 rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface)] p-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--bt-ink-strong)]">
                  Bulk ISBN-10 / ISBN-13 / EAN-13 Text Entry
                </p>
                <p className="text-xs text-[var(--bt-ink-muted)]">
                  Paste one identifier per line or separate with commas/semicolons. Leading zeros and GS1 893 retail barcodes are preserved untouched. Works offline.
                </p>
              </div>
              <textarea
                rows={5}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'9786043590296\n8935082600287\n0140449132, 9786042243568'}
                className="archive-input w-full rounded-xl p-3 text-xs font-mono"
              />
              {parsedBulk.totalTokens > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap gap-3 font-mono">
                    <span className="text-[var(--bt-ink-strong)]">{parsedBulk.totalTokens} entered</span>
                    <span className="text-[var(--bt-success)]">{parsedBulk.validCount} valid</span>
                    {parsedBulk.invalidCount > 0 && (
                      <span className="text-[var(--bt-danger)]">{parsedBulk.invalidCount} invalid</span>
                    )}
                    {parsedBulk.duplicateCount > 0 && (
                      <span className="text-[var(--bt-gold)]">{parsedBulk.duplicateCount} duplicates</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleQueueBulkText}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--bt-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--bt-accent-ink)] hover:brightness-110 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add to Batch Queue
                  </button>
                </div>
              )}
            </div>
          )}

          {captureBanner && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                captureBanner.tone === 'success'
                  ? 'border-emerald-500/40 bg-[var(--bt-success-soft)] text-[var(--bt-success)]'
                  : captureBanner.tone === 'warning'
                    ? 'border-amber-500/40 bg-[var(--bt-warning-soft)] text-[var(--bt-warning)]'
                    : 'border-rose-500/40 bg-[var(--bt-danger-soft)] text-[var(--bt-danger)]'
              }`}
            >
              {captureBanner.message}
            </div>
          )}

          {/* Live Batch Queue Strip */}
          <div className="rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface)] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--bt-ink-strong)]">
                Captured Batch Queue ({queue.length})
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {queue.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearQueue}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--bt-border)] px-2.5 text-xs font-medium text-[var(--bt-ink-muted)] hover:text-[var(--bt-ink-strong)] hover:bg-[var(--bt-surface-soft)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Queue
                  </button>
                )}
                <button
                  type="button"
                  disabled={queue.length === 0}
                  onClick={handleFinishScanning}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--bt-accent)] px-4 text-xs font-semibold text-[var(--bt-accent-ink)] hover:brightness-110 transition disabled:opacity-40"
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  Finish Scanning &amp; Review ({queue.length})
                </button>
              </div>
            </div>

            {queue.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--bt-ink-muted)]">
                No books captured yet. Scan barcodes with the camera, upload a multi-book photo, or paste ISBNs above.
              </p>
            ) : (
              <div className="max-h-96 overflow-y-auto space-y-2.5 pr-1">
                {queue.map((item) => {
                  const badge = statusBadgeMeta(item);
                  const allCandidates = [...item.candidates, ...item.approximateMatches];
                  const isResolving = item.status === 'captured' || item.status === 'searching';
                  const coverSrc =
                    item.coverPreviewUrl ||
                    sanitizeCoverUrl(item.draft.coverUrl) ||
                    (item.duplicateInCollection
                      ? sanitizeCoverUrl(item.duplicateInCollection.coverUrl)
                      : null);
                  const displayTitle =
                    item.draft.title.trim() ||
                    item.duplicateInCollection?.title ||
                    '';
                  const displayAuthors =
                    item.draft.authorsText.trim() ||
                    item.duplicateInCollection?.authors.join(', ') ||
                    '';
                  const editionBits = [
                    item.draft.publishersText.trim(),
                    item.draft.publishedYear.trim(),
                    item.draft.pageCount.trim() ? `${item.draft.pageCount.trim()} pp.` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const isInlineEditing = editingCaptureItemId === item.id;

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface-soft)] p-2.5 text-xs space-y-2"
                    >
                      <div className="flex items-start gap-3">
                        {/* Live Cover Thumbnail */}
                        <div className="h-16 w-11 shrink-0 overflow-hidden rounded-lg border border-[var(--bt-border)] bg-[var(--bt-surface)] flex items-center justify-center">
                          {coverSrc ? (
                            <img
                              src={coverSrc}
                              alt={displayTitle || 'Book cover'}
                              className="h-full w-full object-cover"
                            />
                          ) : isResolving ? (
                            <Loader2 className="h-4 w-4 animate-spin text-[var(--bt-info)]" />
                          ) : (
                            <BookOpen className="h-4 w-4 text-[var(--bt-ink-muted)]" />
                          )}
                        </div>

                        {/* Live Metadata & Identifier Summary */}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                            >
                              {isResolving && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                              {badge.label}
                            </span>
                            <span className="font-mono font-semibold text-[var(--bt-ink-strong)]">
                              {item.normalizedId
                                ? formatBookIdentifier(item.normalizedId)
                                : item.rawInput}
                            </span>
                            <span className="rounded bg-[var(--bt-surface)] px-1.5 py-0.5 text-[10px] uppercase font-mono text-[var(--bt-ink-muted)]">
                              {item.identifierType}
                            </span>
                          </div>

                          <div className="space-y-0.5">
                            <p className="font-semibold text-[var(--bt-ink-strong)] truncate">
                              {!item.isValid
                                ? `Unreadable / invalid barcode (${item.rawInput})`
                                : displayTitle ||
                                  (isResolving
                                    ? 'Looking up title & edition metadata...'
                                    : item.status === 'error'
                                      ? 'Metadata lookup failed — retry or enter title'
                                      : 'Title not found — click Edit to enter manually')}
                            </p>
                            {item.isValid && (
                              <p className="text-[11px] text-[var(--bt-ink-muted)] truncate">
                                {displayAuthors
                                  ? `by ${displayAuthors}${editionBits ? ` · ${editionBits}` : ''}`
                                  : isResolving
                                    ? 'Querying book metadata catalogs...'
                                    : editionBits || badge.detail || 'Author not listed yet'}
                              </p>
                            )}
                            {(!item.isValid ||
                              item.status === 'error' ||
                              item.status === 'duplicate') &&
                              badge.detail && (
                                <p className="text-[11px] text-[var(--bt-warning)] truncate">
                                  {badge.detail}
                                </p>
                              )}
                          </div>
                        </div>

                        {/* Quick Actions */}
                        <div className="flex shrink-0 items-center gap-1">
                          {item.isValid && (item.status === 'no_match' || item.status === 'error') && (
                            <button
                              type="button"
                              onClick={() => handleRetryLookup(item.id)}
                              title="Retry lookup"
                              className="rounded-lg border border-[var(--bt-border)] bg-[var(--bt-surface)] p-1.5 text-[var(--bt-ink-muted)] hover:text-[var(--bt-ink-strong)] cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {item.isValid && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingCaptureItemId((cur) => (cur === item.id ? null : item.id))
                              }
                              title="Edit title / author"
                              className={`rounded-lg border p-1.5 cursor-pointer ${
                                isInlineEditing
                                  ? 'border-[var(--bt-accent)] bg-[var(--bt-accent-soft)] text-[var(--bt-accent)]'
                                  : 'border-[var(--bt-border)] bg-[var(--bt-surface)] text-[var(--bt-ink-muted)] hover:text-[var(--bt-ink-strong)]'
                              }`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              commitQueueUpdate((prev) => prev.filter((it) => it.id !== item.id))
                            }
                            title="Remove from queue"
                            className="rounded-lg p-1.5 text-[var(--bt-danger)] hover:bg-[var(--bt-danger-soft)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Candidate switcher directly on Capture card when multiple matches found */}
                      {item.isValid && allCandidates.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--bt-border)] pt-2">
                          <span className="text-[10px] font-semibold text-[var(--bt-ink-muted)]">
                            Match ({allCandidates.length}):
                          </span>
                          <select
                            value={item.selectedCandidate?.externalId ?? ''}
                            onChange={(e) => {
                              const nextCand = allCandidates.find(
                                (c) => c.externalId === e.target.value
                              );
                              if (!nextCand) return;
                              commitQueueUpdate((prev) =>
                                prev.map((it) =>
                                  it.id === item.id
                                    ? {
                                        ...it,
                                        selectedCandidate: nextCand,
                                        draft: candidateToBatchDraft(nextCand, it.draft),
                                      }
                                    : it
                                )
                              );
                            }}
                            className="archive-input flex-1 min-w-0 rounded-lg px-2 py-1 text-[11px]"
                          >
                            {allCandidates.map((c) => (
                              <option
                                key={`${c.provider}-${c.externalId}`}
                                value={c.externalId}
                              >
                                [{c.provider}] {c.title}
                                {c.authors[0] ? ` — ${c.authors[0]}` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Inline Quick Edit on Capture card (keeps camera open!) */}
                      {item.isValid && isInlineEditing && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-[var(--bt-border)] pt-2">
                          <input
                            value={item.draft.title}
                            onChange={(e) =>
                              updateItemDraft(item.id, { title: e.target.value })
                            }
                            placeholder="Book title"
                            className="archive-input rounded-lg px-2.5 py-1 text-xs"
                          />
                          <input
                            value={item.draft.authorsText}
                            onChange={(e) =>
                              updateItemDraft(item.id, { authorsText: e.target.value })
                            }
                            placeholder="Author(s)"
                            className="archive-input rounded-lg px-2.5 py-1 text-xs"
                          />
                        </div>
                      )}

                      {/* Inline Barcode Correction for invalid captures */}
                      {!item.isValid && (
                        <div className="flex gap-2 border-t border-[var(--bt-border)] pt-2">
                          <input
                            defaultValue={item.rawInput}
                            id={`capture-fix-${item.id}`}
                            placeholder="Fix 10- or 13-digit ISBN / EAN-13..."
                            className="archive-input flex-1 rounded-lg px-2.5 py-1 font-mono text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const el = document.getElementById(
                                `capture-fix-${item.id}`
                              ) as HTMLInputElement | null;
                              if (el?.value) handleFixInvalidItem(item.id, el.value);
                            }}
                            className="rounded-lg bg-[var(--bt-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--bt-accent-ink)] cursor-pointer"
                          >
                            Fix &amp; Lookup
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Step 2: Batch Review & Registration */
        <div className="space-y-4">
          {/* Batch Review Controls */}
          <div className="space-y-2.5 rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep('capture')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--bt-border-strong)] px-3 text-xs font-semibold text-[var(--bt-ink-strong)] hover:bg-[var(--bt-surface-soft)]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Return to Scanner
                </button>
                <button
                  type="button"
                  onClick={() =>
                    commitQueueUpdate((prev) => {
                      const allChecked = prev
                        .filter((it) => it.savingState !== 'saved')
                        .every((it) => it.selected);
                      return prev.map((it) =>
                        it.savingState === 'saved' ? it : { ...it, selected: !allChecked }
                      );
                    })
                  }
                  className="min-h-[38px] rounded-lg border border-[var(--bt-border)] px-2.5 text-xs text-[var(--bt-ink-muted)] hover:text-[var(--bt-ink-strong)]"
                >
                  Toggle All
                </button>
                {selectedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      commitQueueUpdate((prev) =>
                        prev.filter((it) => !(it.selected && it.savingState !== 'saved'))
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-rose-500/40 bg-[var(--bt-danger-soft)] px-2.5 text-xs font-semibold text-[var(--bt-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Selected ({selectedItems.length})
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={batchSaving || selectedItems.filter(canRegisterBatchItem).length === 0}
                  onClick={() => void registerItems(selectedItems)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--bt-accent)] px-3.5 text-xs font-semibold text-[var(--bt-accent)] hover:bg-[var(--bt-accent-soft)] disabled:opacity-40"
                >
                  {batchSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  Add Selected to Library ({selectedItems.filter(canRegisterBatchItem).length})
                </button>
                <button
                  type="button"
                  disabled={batchSaving || allValidItems.length === 0}
                  onClick={() => void registerItems(allValidItems)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--bt-accent)] px-4 text-xs font-semibold text-[var(--bt-accent-ink)] hover:brightness-110 transition disabled:opacity-40"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Add All Valid to Library ({allValidItems.length})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--bt-border)] pt-2 text-[11px]">
              <span className="text-[var(--bt-ink-muted)]">Destination Storage (apply to queue):</span>
              <button
                type="button"
                onClick={() => {
                  setBatchShelfTarget(undefined);
                  commitQueueUpdate((prev) =>
                    prev.map((it) =>
                      it.savingState === 'saved'
                        ? it
                        : { ...it, draft: { ...it.draft, shelfPosition: undefined } }
                    )
                  );
                }}
                className={`rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                  batchShelfTarget === undefined
                    ? 'border-[var(--bt-accent)] bg-[var(--bt-accent-soft)] text-[var(--bt-ink-strong)]'
                    : 'border-[var(--bt-border)] bg-[var(--bt-surface-soft)] text-[var(--bt-ink-muted)] hover:border-[var(--bt-border-strong)]'
                }`}
              >
                Unassigned
              </button>
              {ALL_STORAGE_LOCATIONS.map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => {
                    setBatchShelfTarget(pos);
                    commitQueueUpdate((prev) =>
                      prev.map((it) =>
                        it.savingState === 'saved'
                          ? it
                          : { ...it, draft: { ...it.draft, shelfPosition: pos } }
                      )
                    );
                  }}
                  className={`rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                    batchShelfTarget === pos
                      ? 'border-[var(--bt-accent)] bg-[var(--bt-accent-soft)] text-[var(--bt-ink-strong)]'
                      : 'border-[var(--bt-border)] bg-[var(--bt-surface-soft)] text-[var(--bt-ink-muted)] hover:border-[var(--bt-border-strong)]'
                  }`}
                >
                  {STORAGE_LOCATION_META[pos].shortLabel}
                </button>
              ))}
            </div>
          </div>

          {batchSaveSummary && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-[var(--bt-success-soft)] px-3.5 py-2.5 text-xs text-[var(--bt-success)]">
              <span>
                Batch registration completed: {batchSaveSummary.savedCount} saved
                {batchSaveSummary.failedCount > 0
                  ? `, ${batchSaveSummary.failedCount} failed (preserved below for retry)`
                  : ''}
                {batchSaveSummary.skippedCount > 0
                  ? `, ${batchSaveSummary.skippedCount} skipped/incomplete`
                  : ''}
                .
              </span>
              {batchSaveSummary.savedCount > 0 && batchSaveSummary.failedCount === 0 && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-[var(--bt-accent)] px-3 py-1 text-xs font-semibold text-[var(--bt-accent-ink)]"
                >
                  Done &amp; Return to Library
                </button>
              )}
            </div>
          )}

          {/* Review Item Cards */}
          <div className="space-y-3">
            {queue.map((item) => {
              const badge = statusBadgeMeta(item);
              const allCandidates = [...item.candidates, ...item.approximateMatches];
              const previewCover =
                item.coverPreviewUrl || sanitizeCoverUrl(item.draft.coverUrl);

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--bt-border)] bg-[var(--bt-surface)] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--bt-border)] pb-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        disabled={item.savingState === 'saved'}
                        onChange={(e) =>
                          commitQueueUpdate((prev) =>
                            prev.map((it) =>
                              it.id === item.id ? { ...it, selected: e.target.checked } : it
                            )
                          )
                        }
                        className="h-4 w-4 accent-[var(--bt-accent)]"
                      />
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="font-mono text-xs font-bold text-[var(--bt-ink-strong)]">
                        {item.normalizedId ? formatBookIdentifier(item.normalizedId) : item.rawInput}
                      </span>
                      <span className="rounded bg-[var(--bt-surface-soft)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--bt-ink-muted)] uppercase">
                        {item.identifierType}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.isValid && item.savingState !== 'saved' && (
                        <button
                          type="button"
                          onClick={() => handleRetryLookup(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--bt-border)] px-2 py-1 text-[11px] font-medium text-[var(--bt-ink-muted)] hover:text-[var(--bt-ink-strong)]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Retry Lookup
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          commitQueueUpdate((prev) => prev.filter((it) => it.id !== item.id))
                        }
                        className="rounded-lg p-1 text-[var(--bt-danger)] hover:bg-[var(--bt-danger-soft)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Invalid Identifier inline fix */}
                  {!item.isValid && (
                    <div className="rounded-lg border border-rose-500/40 bg-[var(--bt-danger-soft)] p-3 space-y-2 text-xs">
                      <p className="text-[var(--bt-danger)]">{item.checksumError}</p>
                      <div className="flex gap-2">
                        <input
                          defaultValue={item.rawInput}
                          id={`fix-${item.id}`}
                          placeholder="Enter corrected 10 or 13 digit ISBN/EAN"
                          className="archive-input flex-1 rounded-lg px-3 py-1.5 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const el = document.getElementById(
                              `fix-${item.id}`
                            ) as HTMLInputElement | null;
                            if (el?.value) handleFixInvalidItem(item.id, el.value);
                          }}
                          className="rounded-lg bg-[var(--bt-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--bt-accent-ink)]"
                        >
                          Re-validate &amp; Lookup
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Duplicate Warning & Resolution */}
                  {item.isValid && (item.duplicateInCollection || item.duplicateInBatch) && (
                    <div className="rounded-lg border border-amber-500/40 bg-[var(--bt-warning-soft)] p-3 text-xs space-y-2">
                      <div className="flex items-start gap-2 text-[var(--bt-warning)]">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          {item.duplicateInCollection ? (
                            <p>
                              Matches existing library volume{' '}
                              <strong>&ldquo;{item.duplicateInCollection.title}&rdquo;</strong> (
                              {item.duplicateInCollection.ownedCopiesCount} owned copy/copies).
                            </p>
                          ) : (
                            <p>
                              This identifier already appears earlier in this batch scan session.
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.duplicateInCollection && (
                          <button
                            type="button"
                            onClick={() =>
                              commitQueueUpdate((prev) =>
                                prev.map((it) =>
                                  it.id === item.id
                                    ? {
                                        ...it,
                                        duplicateAction: 'add_copy',
                                        selected: true,
                                      }
                                    : it
                                )
                              )
                            }
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                              item.duplicateAction === 'add_copy'
                                ? 'border-[var(--bt-accent)] bg-[var(--bt-accent)] text-[var(--bt-accent-ink)]'
                                : 'border-[var(--bt-border-strong)] bg-[var(--bt-surface)] text-[var(--bt-ink-strong)]'
                            }`}
                          >
                            Add Another Physical Copy
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            commitQueueUpdate((prev) =>
                              prev.map((it) =>
                                it.id === item.id
                                  ? {
                                      ...it,
                                      duplicateAction: 'create_new',
                                      selected: true,
                                    }
                                  : it
                              )
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            item.duplicateAction === 'create_new'
                              ? 'border-[var(--bt-accent)] bg-[var(--bt-accent)] text-[var(--bt-accent-ink)]'
                              : 'border-[var(--bt-border-strong)] bg-[var(--bt-surface)] text-[var(--bt-ink-strong)]'
                          }`}
                        >
                          Register Separately
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            commitQueueUpdate((prev) =>
                              prev.map((it) =>
                                it.id === item.id
                                  ? {
                                      ...it,
                                      duplicateAction: 'skip',
                                      selected: false,
                                    }
                                  : it
                              )
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            item.duplicateAction === 'skip'
                              ? 'border-[var(--bt-border-strong)] bg-[var(--bt-ink-strong)] text-[var(--bt-bg)]'
                              : 'border-[var(--bt-border-strong)] bg-[var(--bt-surface)] text-[var(--bt-ink-muted)]'
                          }`}
                        >
                          Skip Duplicate
                        </button>
                      </div>
                    </div>
                  )}

                  {item.isValid && item.duplicateAction !== 'skip' && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-[var(--bt-ink-muted)]">Storage placement:</span>
                      <button
                        type="button"
                        disabled={item.savingState === 'saved'}
                        onClick={() => updateItemDraft(item.id, { shelfPosition: undefined })}
                        className={`rounded border px-2 py-0.5 font-medium ${
                          item.draft.shelfPosition === undefined
                            ? 'border-[var(--bt-accent)] bg-[var(--bt-accent-soft)] text-[var(--bt-ink-strong)]'
                            : 'border-[var(--bt-border)] bg-[var(--bt-surface-soft)] text-[var(--bt-ink-muted)]'
                        }`}
                      >
                        Unassigned
                      </button>
                      {ALL_STORAGE_LOCATIONS.map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          disabled={item.savingState === 'saved'}
                          onClick={() => updateItemDraft(item.id, { shelfPosition: pos })}
                          className={`rounded border px-2 py-0.5 font-medium ${
                            item.draft.shelfPosition === pos
                              ? 'border-[var(--bt-accent)] bg-[var(--bt-accent-soft)] text-[var(--bt-ink-strong)]'
                              : 'border-[var(--bt-border)] bg-[var(--bt-surface-soft)] text-[var(--bt-ink-muted)]'
                          }`}
                        >
                          {STORAGE_LOCATION_META[pos].shortLabel}
                        </button>
                      ))}
                    </div>
                  )}

                  {item.saveError && (
                    <p className="rounded-lg border border-rose-500/40 bg-[var(--bt-danger-soft)] px-3 py-2 text-xs text-[var(--bt-danger)]">
                      Save failed: {item.saveError}
                    </p>
                  )}

                  {/* Editable Metadata Spread (skipped visually when user chose Add Physical Copy) */}
                  {item.isValid &&
                    !(item.duplicateInCollection && item.duplicateAction === 'add_copy') &&
                    item.duplicateAction !== 'skip' && (
                      <div className="flex flex-col sm:flex-row gap-3.5">
                        <div className="w-20 shrink-0 space-y-1.5">
                          {previewCover ? (
                            <img
                              src={previewCover}
                              alt={item.draft.title || 'Book cover'}
                              className="h-28 w-20 rounded-lg object-cover border border-[var(--bt-border)]"
                            />
                          ) : (
                            <div className="h-28 w-20 rounded-lg border border-dashed border-[var(--bt-border-strong)] bg-[var(--bt-surface-soft)] flex items-center justify-center text-[var(--bt-ink-muted)]">
                              <ImagePlus className="h-5 w-5" />
                            </div>
                          )}
                          <label className="block cursor-pointer rounded border border-[var(--bt-border)] bg-[var(--bt-surface-soft)] py-1 text-center text-[10px] font-semibold text-[var(--bt-ink-muted)] hover:text-[var(--bt-ink-strong)]">
                            Cover
                            <input
                              type="file"
                              accept="image/*"
                              disabled={item.savingState === 'saved'}
                              onChange={(e) =>
                                handleCoverUpload(item.id, e.target.files?.[0] ?? null)
                              }
                              className="hidden"
                            />
                          </label>
                        </div>

                        <div className="flex-1 space-y-2.5 text-xs">
                          {allCandidates.length > 1 && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] text-[var(--bt-ink-muted)]">
                                Switch Metadata Match:
                              </span>
                              <select
                                value={item.selectedCandidate?.externalId ?? ''}
                                disabled={item.savingState === 'saved'}
                                onChange={(e) => {
                                  const nextCand = allCandidates.find(
                                    (c) => c.externalId === e.target.value
                                  );
                                  if (!nextCand) return;
                                  commitQueueUpdate((prev) =>
                                    prev.map((it) =>
                                      it.id === item.id
                                        ? {
                                            ...it,
                                            selectedCandidate: nextCand,
                                            draft: candidateToBatchDraft(nextCand, it.draft),
                                          }
                                        : it
                                    )
                                  );
                                }}
                                className="archive-input rounded-lg px-2.5 py-1 text-xs"
                              >
                                {allCandidates.map((c) => (
                                  <option
                                    key={`${c.provider}-${c.externalId}`}
                                    value={c.externalId}
                                  >
                                    [{c.provider}] {c.title}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-semibold text-[var(--bt-ink-muted)] mb-1">
                                Title * {item.status === 'no_match' ? '(Enter manually — ID preserved)' : ''}
                              </label>
                              <input
                                value={item.draft.title}
                                disabled={item.savingState === 'saved'}
                                onChange={(e) =>
                                  updateItemDraft(item.id, { title: e.target.value })
                                }
                                placeholder="Book title required to register"
                                className="archive-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <input
                              value={item.draft.authorsText}
                              disabled={item.savingState === 'saved'}
                              onChange={(e) =>
                                updateItemDraft(item.id, { authorsText: e.target.value })
                              }
                              placeholder="Authors (comma-separated)"
                              className="archive-input rounded-lg px-2.5 py-1.5 text-xs"
                            />
                            <input
                              value={item.draft.publishersText}
                              disabled={item.savingState === 'saved'}
                              onChange={(e) =>
                                updateItemDraft(item.id, { publishersText: e.target.value })
                              }
                              placeholder="Publishers"
                              className="archive-input rounded-lg px-2.5 py-1.5 text-xs"
                            />
                            <div className="grid grid-cols-3 gap-1.5">
                              <select
                                value={item.draft.format}
                                disabled={item.savingState === 'saved'}
                                onChange={(e) =>
                                  updateItemDraft(item.id, {
                                    format: e.target.value as BookFormat,
                                  })
                                }
                                className="archive-input rounded-lg px-2 py-1.5 text-xs"
                              >
                                <option value="paperback">Paperback</option>
                                <option value="hardcover">Hardcover</option>
                                <option value="bunko">Bunko</option>
                                <option value="tankobon">Tankobon</option>
                                <option value="box_set">Box Set</option>
                                <option value="ebook">E-book</option>
                              </select>
                              <select
                                value={item.draft.ownershipStatus}
                                disabled={item.savingState === 'saved'}
                                onChange={(e) =>
                                  updateItemDraft(item.id, {
                                    ownershipStatus: e.target.value as OwnershipStatus,
                                  })
                                }
                                className="archive-input rounded-lg px-2 py-1.5 text-xs"
                              >
                                <option value="owned">Owned</option>
                                <option value="wishlist">Wishlist</option>
                              </select>
                              <input
                                type="number"
                                value={item.draft.publishedYear}
                                disabled={item.savingState === 'saved'}
                                onChange={(e) =>
                                  updateItemDraft(item.id, { publishedYear: e.target.value })
                                }
                                placeholder="Year"
                                className="archive-input rounded-lg px-2 py-1.5 text-xs font-mono"
                              />
                            </div>
                            <input
                              value={item.draft.translatorsText}
                              disabled={item.savingState === 'saved'}
                              onChange={(e) =>
                                updateItemDraft(item.id, { translatorsText: e.target.value })
                              }
                              placeholder="Translators (optional)"
                              className="archive-input rounded-lg px-2.5 py-1.5 text-xs"
                            />
                          </div>

                          {shelves.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] text-[var(--bt-ink-muted)]">Shelves:</span>
                              {shelves.map((s) => {
                                const assigned = item.draft.shelfIds.includes(s.id);
                                return (
                                  <button
                                    key={s.id}
                                    type="button"
                                    disabled={item.savingState === 'saved'}
                                    onClick={() =>
                                      updateItemDraft(item.id, {
                                        shelfIds: assigned
                                          ? item.draft.shelfIds.filter((sid) => sid !== s.id)
                                          : [...item.draft.shelfIds, s.id],
                                      })
                                    }
                                    className={`rounded border px-2 py-0.5 text-[11px] ${
                                      assigned
                                        ? 'border-[var(--bt-accent)] bg-[var(--bt-accent-soft)] text-[var(--bt-ink-strong)]'
                                        : 'border-[var(--bt-border)] text-[var(--bt-ink-muted)]'
                                    }`}
                                  >
                                    {assigned ? '✓ ' : '+ '}
                                    {s.name}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
