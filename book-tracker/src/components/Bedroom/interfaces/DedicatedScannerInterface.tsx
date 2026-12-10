import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Camera,
  CheckCircle2,
  Flashlight,
  ImagePlus,
  Loader2,
  Plus,
  ScanBarcode,
  Search,
  StopCircle,
  SwitchCamera,
  XCircle,
} from 'lucide-react';
import type { EnrichedBookRecord } from '../../../hooks/useLibraryData';
import {
  formatBarcodeImageFailureMessage,
  useUnifiedBarcodeScanner,
} from '../../../hooks/useUnifiedBarcodeScanner';
import { sanitizeCoverUrl } from '../../../services/covers';
import {
  assignBookToStorageLocation,
  createBookBundle,
  savePhysicalCopy,
} from '../../../services/libraryService';
import {
  lookupMetadataWithReportByIsbn,
  recordProviderMetadata,
  searchMetadataWithReportByQuery,
} from '../../../services/metadataService';
import type {
  BookFormat,
  BookStorageLocation,
  CurrencyCode,
  MetadataCandidate,
  OwnershipStatus,
  ReadingStatus,
} from '../../../types/domain';
import {
  BOOKSHELF_META,
  BOOKSHELF_POSITIONS,
  CABINET_DRAWER_META,
  CABINET_DRAWER_POSITIONS,
} from '../../../utils/bookshelfPlacement';
import { formatBookIdentifier, parseBookIdentifier } from '../../../utils/isbn';

interface DedicatedScannerInterfaceProps {
  existingBooks: EnrichedBookRecord[];
  defaultCurrency: CurrencyCode;
  onBackToRoom: () => void;
  onRegisteredBook: (workId: string) => void;
}

export const DedicatedScannerInterface: React.FC<DedicatedScannerInterfaceProps> = ({
  existingBooks,
  defaultCurrency,
  onBackToRoom,
  onRegisteredBook,
}) => {
  const [isbnInput, setIsbnInput] = useState('');
  const [titleQuery, setTitleQuery] = useState('');
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [decodingImage, setDecodingImage] = useState(false);

  const [lookingUp, setLookingUp] = useState(false);
  const [candidates, setCandidates] = useState<MetadataCandidate[]>([]);
  const [selectedCandidateIdx, setSelectedCandidateIdx] = useState<number>(0);

  // Editable draft fields
  const [title, setTitle] = useState('');
  const [authorsText, setAuthorsText] = useState('');
  const [publishersText, setPublishersText] = useState('');
  const [language, setLanguage] = useState('en');
  const [pageCount, setPageCount] = useState('');
  const [publishedYear, setPublishedYear] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [description, setDescription] = useState('');
  const [format, setFormat] = useState<BookFormat>('paperback');
  const [ownershipStatus, setOwnershipStatus] = useState<OwnershipStatus>('owned');
  const [readingStatus, setReadingStatus] = useState<ReadingStatus>('want_to_read');
  const [storageLocation, setStorageLocation] = useState<BookStorageLocation | ''>('');

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<{
    workId: string;
    title: string;
  } | null>(null);

  const lookupSeqRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const applyCandidateToDraft = (cand: MetadataCandidate) => {
    setTitle(cand.title || '');
    setAuthorsText(cand.authors?.join(', ') || '');
    setPublishersText(cand.publishers?.join(', ') || '');
    setLanguage(cand.language && cand.language !== 'und' ? cand.language : 'en');
    setPageCount(cand.pageCount ? String(cand.pageCount) : '');
    setPublishedYear(cand.publishedYear ? String(cand.publishedYear) : '');
    setCoverUrl(sanitizeCoverUrl(cand.coverUrl) ?? '');
    setDescription(cand.description || '');
    if (cand.format) setFormat(cand.format);
    if (cand.isbn13 || cand.ean13) {
      setIsbnInput(cand.isbn13 || cand.ean13 || '');
    }
  };

  const handleLookupByIsbn = async (raw: string) => {
    const clean = raw.trim();
    const parsed = parseBookIdentifier(clean);
    if (!parsed.isValid || !parsed.normalizedId) {
      setScanError(
        parsed.errorReason || 'Enter a valid 10- or 13-digit ISBN / EAN-13 barcode.'
      );
      return;
    }

    const seq = ++lookupSeqRef.current;
    setScanError(null);
    setLookingUp(true);
    setScanStatus(`Looking up ${formatBookIdentifier(parsed.normalizedId)}...`);
    setSaveSuccess(null);

    try {
      const report = await lookupMetadataWithReportByIsbn(parsed.normalizedId);
      if (seq !== lookupSeqRef.current) return;
      const merged = [
        ...report.candidates,
        ...(report.possibleEditionMatches ?? []),
        ...(report.workMatches ?? []),
        ...(report.approximateMatches ?? []),
      ];
      setCandidates(merged);
      setSelectedCandidateIdx(0);
      if (merged.length > 0) {
        applyCandidateToDraft(merged[0]);
        setScanStatus(
          `Found ${merged.length} metadata record${merged.length === 1 ? '' : 's'} for ${formatBookIdentifier(parsed.normalizedId)}.`
        );
      } else {
        setScanStatus(
          `Barcode ${formatBookIdentifier(parsed.normalizedId)} decoded cleanly. No external metadata match — you can fill in details below.`
        );
      }
    } catch (err) {
      if (seq !== lookupSeqRef.current) return;
      setScanError(
        err instanceof Error ? err.message : 'Metadata lookup failed.'
      );
    } finally {
      if (seq === lookupSeqRef.current) {
        setLookingUp(false);
      }
    }
  };

  const handleLookupByTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = titleQuery.trim();
    if (!q) return;
    const seq = ++lookupSeqRef.current;
    setScanError(null);
    setLookingUp(true);
    setScanStatus(`Searching "${q}"...`);
    setSaveSuccess(null);

    try {
      const report = await searchMetadataWithReportByQuery(q);
      if (seq !== lookupSeqRef.current) return;
      const merged = [
        ...report.candidates,
        ...(report.workMatches ?? []),
        ...(report.approximateMatches ?? []),
      ];
      setCandidates(merged);
      setSelectedCandidateIdx(0);
      if (merged.length > 0) {
        applyCandidateToDraft(merged[0]);
        setScanStatus(`Found ${merged.length} match${merged.length === 1 ? '' : 'es'}.`);
      } else {
        setScanStatus('No matches found. Try entering an ISBN or filling in fields manually.');
      }
    } catch (err) {
      if (seq !== lookupSeqRef.current) return;
      setScanError(err instanceof Error ? err.message : 'Title search failed.');
    } finally {
      if (seq === lookupSeqRef.current) {
        setLookingUp(false);
      }
    }
  };

  const {
    videoRef,
    cameraActive,
    cameraStatus,
    cameraError,
    setCameraError,
    cameraDevices,
    cameraResolution,
    torchSupported,
    torchEnabled,
    lastInvalidFrame,
    startCamera,
    stopCamera,
    switchCamera,
    toggleTorch,
    decodeSingleImageFile,
  } = useUnifiedBarcodeScanner({
    mode: 'single',
    active: true,
    stopOnSingleDetect: true,
    onSingleDecoded: (attempt) => {
      const code = attempt.validIdentifier ?? attempt.validIsbn13;
      if (!code) return;
      setIsbnInput(code);
      setScanError(null);
      setScanStatus(
        `Barcode detected (${attempt.format ?? attempt.identifierType?.toUpperCase() ?? 'BARCODE'}): ${formatBookIdentifier(code)}`
      );
      void handleLookupByIsbn(code);
    },
  });

  const startLiveCamera = async () => {
    setScanError(null);
    setCameraError(null);
    setSaveSuccess(null);
    setScanStatus('Starting camera...');
    const started = await startCamera();
    if (started) {
      setScanStatus('Camera active — hold a book barcode steady in view.');
    } else {
      setScanStatus(null);
    }
  };

  const handleUploadBarcodeImage = async (file: File) => {
    setDecodingImage(true);
    setScanError(null);
    setCameraError(null);
    setSaveSuccess(null);
    setScanStatus('Scanning uploaded image for barcodes...');

    try {
      const res = await decodeSingleImageFile(file);
      const code = res.validIdentifier ?? res.validIsbn13;
      if (code) {
        setIsbnInput(code);
        await handleLookupByIsbn(code);
      } else {
        setScanError(formatBarcodeImageFailureMessage(res));
        setScanStatus(null);
      }
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Could not decode uploaded image.'
      );
      setScanStatus(null);
    } finally {
      setDecodingImage(false);
    }
  };

  const parsedInput = parseBookIdentifier(isbnInput);
  const matchingExistingBook = existingBooks.find((b) => {
    if (!parsedInput.isValid || !parsedInput.normalizedId) return false;
    return b.isbns.some(
      (i) =>
        i.isbn13 === parsedInput.normalizedId ||
        i.ean13 === parsedInput.normalizedId ||
        (parsedInput.isbn10 && i.isbn10 === parsedInput.isbn10)
    );
  });

  const handleRegisterBook = async (mode: 'new' | 'add_copy') => {
    if (mode === 'new' && !title.trim()) {
      setScanError('Book title is required before registering.');
      return;
    }
    if (isbnInput.trim() && !parsedInput.isValid) {
      setScanError(
        parsedInput.errorReason || 'Enter a valid 10- or 13-digit ISBN / EAN-13 before saving.'
      );
      return;
    }

    setSaving(true);
    setScanError(null);
    try {
      if (mode === 'add_copy' && matchingExistingBook) {
        await savePhysicalCopy({
          workId: matchingExistingBook.work.id,
          editionId: matchingExistingBook.primaryEdition.id,
          ownershipStatus,
          format,
          condition: 'good',
          acquisitionMethod: ownershipStatus === 'wishlist' ? 'other' : 'purchased',
          currency: defaultCurrency,
          shelfPosition: storageLocation || undefined,
          shelfLocation: storageLocation || undefined,
        });
        setSaveSuccess({
          workId: matchingExistingBook.work.id,
          title: matchingExistingBook.work.title,
        });
        setScanStatus('Added another physical copy to existing library record.');
        onRegisteredBook(matchingExistingBook.work.id);
        return;
      }

      const authors = authorsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const publishers = publishersText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const chosenCandidate = candidates[selectedCandidateIdx];
      const shouldCreateCopy = ownershipStatus !== 'wishlist';

      const created = await createBookBundle({
        work: {
          title: title.trim(),
          authors: authors.length > 0 ? authors : ['Unknown Author'],
          genres: chosenCandidate?.genres ?? [],
          description: description.trim() || undefined,
          firstPublishedYear: publishedYear ? Number(publishedYear) || null : null,
          metadataSource: chosenCandidate?.provider ?? 'manual',
          metadataVerified: Boolean(chosenCandidate),
        },
        edition: {
          title: title.trim(),
          publishers,
          language: language.trim() || 'en',
          format,
          pageCount: pageCount ? Number(pageCount) || null : null,
          publishedYear: publishedYear ? Number(publishedYear) || null : null,
          coverUrl: sanitizeCoverUrl(coverUrl) ?? undefined,
          description: description.trim() || undefined,
          metadataSource: chosenCandidate?.provider ?? 'manual',
          metadataVerified: Boolean(chosenCandidate),
        },
        isbnInput: parsedInput.isValid ? parsedInput.normalizedId ?? undefined : undefined,
        createCopy: shouldCreateCopy,
        copy: shouldCreateCopy
          ? {
              ownershipStatus,
              format,
              condition: 'good',
              acquisitionMethod: 'purchased',
              currency: defaultCurrency,
              shelfPosition: storageLocation || undefined,
              shelfLocation: storageLocation || undefined,
            }
          : undefined,
        initialReadingStatus: readingStatus,
      });

      if (!shouldCreateCopy && storageLocation) {
        await assignBookToStorageLocation({
          workId: created.work.id,
          editionId: created.edition.id,
          location: storageLocation,
        });
      }
      if (chosenCandidate) {
        await recordProviderMetadata({
          workId: created.work.id,
          editionId: created.edition.id,
          candidate: chosenCandidate,
        });
      }

      setSaveSuccess({ workId: created.work.id, title: created.work.title });
      setScanStatus(`Registered "${created.work.title}" cleanly.`);
      onRegisteredBook(created.work.id);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Failed to register book.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="dedicated-desk-scanner"
      style={{
        backgroundColor: 'var(--bt-surface)',
        borderColor: 'var(--bt-border-strong)',
        color: 'var(--bt-ink)',
        boxShadow: 'var(--bt-shadow)',
      }}
      className="mx-auto w-full max-w-4xl rounded-2xl border overflow-hidden"
    >
      {/* HEADER */}
      <div
        style={{
          backgroundColor: 'var(--bt-surface-soft)',
          borderColor: 'var(--bt-border)',
        }}
        className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6"
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onBackToRoom();
            }}
            style={{
              backgroundColor: 'var(--bt-surface)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer hover:opacity-90"
          >
            <ArrowLeft className="h-3.5 w-3.5" style={{ color: 'var(--bt-accent)' }} />
            <span>Back to Room</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <ScanBarcode className="h-4 w-4" style={{ color: 'var(--bt-accent)' }} />
              <h2
                className="font-archive-display text-base sm:text-lg font-bold"
                style={{ color: 'var(--bt-ink-strong)' }}
              >
                Desk Book Scanner
              </h2>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--bt-ink-muted)' }}>
              Scan barcode camera, upload barcode photo, or lookup ISBN/EAN-13 to catalog
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {/* SCAN INPUTS ROW */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Camera & Image Upload Box */}
          <div
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
            }}
            className="rounded-2xl border p-4 space-y-3"
          >
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--bt-accent)' }}>
              Optical Barcode Scan
            </div>

            <div className="space-y-2.5">
              <div className="relative overflow-hidden rounded-xl border border-[#B49A67]/30 bg-[#050811] aspect-video flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                />

                {cameraActive ? (
                  <>
                    <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-0.5 bg-rose-500/80 shadow-[0_0_8px_#F43F5E]" />
                    <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/75 px-2 py-0.5 text-[10px] font-mono text-[#ECE6D8]">
                      {cameraResolution ? `${cameraResolution} · ` : ''}ISBN-10 / ISBN-13 / EAN-13
                    </div>
                    <div className="absolute top-2 right-2 flex flex-wrap items-center gap-1.5">
                      {cameraDevices.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void switchCamera()}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0B1120]/85 border border-[#B49A67]/40 px-2 py-1 text-[11px] font-semibold text-[#ECE6D8] cursor-pointer"
                        >
                          <SwitchCamera className="h-3.5 w-3.5" />
                          <span>Switch</span>
                        </button>
                      )}
                      {torchSupported && (
                        <button
                          type="button"
                          onClick={() => void toggleTorch()}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                            torchEnabled
                              ? 'bg-[#B49A67] text-[#0B1120]'
                              : 'bg-[#0B1120]/85 border border-[#B49A67]/40 text-[#ECE6D8]'
                          }`}
                        >
                          <Flashlight className="h-3.5 w-3.5" />
                          <span>{torchEnabled ? 'Torch On' : 'Torch'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => stopCamera('idle')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0B1120]/85 border border-rose-500/40 px-2 py-1 text-[11px] font-semibold text-rose-300 cursor-pointer"
                      >
                        <StopCircle className="h-3.5 w-3.5 text-rose-400" />
                        <span>Stop</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
                    <Camera className="h-8 w-8" style={{ color: 'var(--bt-accent)' }} />
                    <div className="grid w-full max-w-sm grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={cameraStatus === 'starting'}
                        onClick={() => void startLiveCamera()}
                        style={{
                          backgroundColor: 'var(--bt-accent)',
                          color: 'var(--bt-accent-ink)',
                        }}
                        className="rounded-xl py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {cameraStatus === 'starting' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Camera className="h-4 w-4" />
                        )}
                        <span>{cameraStatus === 'starting' ? 'Starting...' : 'Start Live Camera'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={decodingImage}
                        onClick={() => fileInputRef.current?.click()}
                        style={{
                          backgroundColor: 'var(--bt-surface)',
                          borderColor: 'var(--bt-border-strong)',
                          color: 'var(--bt-ink-strong)',
                        }}
                        className="rounded-xl border py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {decodingImage ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ImagePlus className="h-4 w-4" style={{ color: 'var(--bt-accent)' }} />
                        )}
                        <span>{decodingImage ? 'Decoding...' : 'Upload Barcode Image'}</span>
                      </button>
                    </div>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadBarcodeImage(file);
                    e.target.value = '';
                  }}
                />
              </div>

              {cameraActive && lastInvalidFrame && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Candidate symbol <code>{lastInvalidFrame.rawValue}</code> failed validation:{' '}
                    {lastInvalidFrame.checksumError} (keep holding steady)
                  </span>
                </div>
              )}
            </div>

            {/* Manual ISBN / EAN Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleLookupByIsbn(isbnInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={isbnInput}
                onChange={(e) => setIsbnInput(e.target.value)}
                placeholder="ISBN-13, ISBN-10, or EAN-13..."
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border-strong)',
                  color: 'var(--bt-ink-strong)',
                }}
                className="flex-1 rounded-xl border px-3 py-2 text-xs font-mono"
              />
              <button
                type="submit"
                disabled={lookingUp || !isbnInput.trim()}
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border-strong)',
                  color: 'var(--bt-ink-strong)',
                }}
                className="rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {lookingUp ? 'Searching...' : 'Lookup'}
              </button>
            </form>
          </div>

          {/* Title Query Fallback */}
          <div
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
            }}
            className="rounded-2xl border p-4 space-y-3"
          >
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--bt-accent)' }}>
              Title / Author Lookup Fallback
            </div>
            <form onSubmit={handleLookupByTitle} className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5"
                  style={{ color: 'var(--bt-ink-muted)' }}
                />
                <input
                  type="search"
                  value={titleQuery}
                  onChange={(e) => setTitleQuery(e.target.value)}
                  placeholder="Search by book title or author..."
                  style={{
                    backgroundColor: 'var(--bt-surface)',
                    borderColor: 'var(--bt-border-strong)',
                    color: 'var(--bt-ink-strong)',
                  }}
                  className="w-full rounded-xl border pl-8 pr-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={lookingUp || !titleQuery.trim()}
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border-strong)',
                  color: 'var(--bt-ink-strong)',
                }}
                className="rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Search
              </button>
            </form>

            {candidates.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold" style={{ color: 'var(--bt-ink-muted)' }}>
                  Matched Editions ({candidates.length})
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {candidates.slice(0, 6).map((c, idx) => (
                    <button
                      key={`${c.provider}-${c.externalId}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedCandidateIdx(idx);
                        applyCandidateToDraft(c);
                      }}
                      style={{
                        backgroundColor:
                          selectedCandidateIdx === idx
                            ? 'var(--bt-accent-soft)'
                            : 'var(--bt-surface)',
                        borderColor:
                          selectedCandidateIdx === idx
                            ? 'var(--bt-accent)'
                            : 'var(--bt-border)',
                        color: 'var(--bt-ink-strong)',
                      }}
                      className="shrink-0 max-w-[180px] rounded-xl border px-2.5 py-1.5 text-left cursor-pointer"
                    >
                      <div className="text-[11px] font-bold truncate">{c.title}</div>
                      <div className="text-[10px] truncate" style={{ color: 'var(--bt-ink-muted)' }}>
                        {c.provider} · {c.authors?.[0] ?? 'Unknown'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* STATUS / ERRORS */}
        {scanStatus && (
          <div
            style={{
              backgroundColor: 'var(--bt-surface-soft)',
              borderColor: 'var(--bt-border)',
              color: 'var(--bt-ink-strong)',
            }}
            className="rounded-xl border px-3.5 py-2 text-xs flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--bt-sage)' }} />
            <span>{scanStatus}</span>
          </div>
        )}
        {(scanError || cameraError) && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-400 flex items-center gap-2">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>{scanError || cameraError}</span>
          </div>
        )}

        {/* DUPLICATE ALERT */}
        {matchingExistingBook && (
          <div
            style={{
              backgroundColor: 'var(--bt-gold-soft)',
              borderColor: 'var(--bt-border-strong)',
              color: 'var(--bt-ink-strong)',
            }}
            className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="text-xs">
              <span className="font-bold">Already in Library:</span>{' '}
              &ldquo;{matchingExistingBook.work.title}&rdquo; ({matchingExistingBook.copies.length}{' '}
              existing cop{matchingExistingBook.copies.length === 1 ? 'y' : 'ies'}).
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleRegisterBook('add_copy')}
              style={{
                backgroundColor: 'var(--bt-accent)',
                color: 'var(--bt-accent-ink)',
              }}
              className="rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              Add Another Physical Copy
            </button>
          </div>
        )}

        {/* SCANNED BOOK REVIEW & STORAGE FORM */}
        <div
          style={{
            backgroundColor: 'var(--bt-surface-soft)',
            borderColor: 'var(--bt-border)',
          }}
          className="rounded-2xl border p-4 space-y-4"
        >
          <div className="flex items-start gap-4">
            <div
              style={{
                backgroundColor: 'var(--bt-surface)',
                borderColor: 'var(--bt-border)',
              }}
              className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border flex items-center justify-center"
            >
              {coverUrl ? (
                <img src={coverUrl} alt={title || 'Cover'} className="h-full w-full object-cover" />
              ) : (
                <BookOpen className="h-5 w-5" style={{ color: 'var(--bt-ink-muted)' }} />
              )}
            </div>

            <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--bt-ink-muted)' }}>
                  Title *
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Book title"
                  style={{
                    backgroundColor: 'var(--bt-surface)',
                    borderColor: 'var(--bt-border-strong)',
                    color: 'var(--bt-ink-strong)',
                  }}
                  className="w-full rounded-xl border px-3 py-1.5 text-xs font-semibold"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--bt-ink-muted)' }}>
                  Authors (comma-separated)
                </span>
                <input
                  type="text"
                  value={authorsText}
                  onChange={(e) => setAuthorsText(e.target.value)}
                  placeholder="Author name"
                  style={{
                    backgroundColor: 'var(--bt-surface)',
                    borderColor: 'var(--bt-border-strong)',
                    color: 'var(--bt-ink-strong)',
                  }}
                  className="w-full rounded-xl border px-3 py-1.5 text-xs"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--bt-ink-muted)' }}>
                  Publishers
                </span>
                <input
                  type="text"
                  value={publishersText}
                  onChange={(e) => setPublishersText(e.target.value)}
                  placeholder="Publisher"
                  style={{
                    backgroundColor: 'var(--bt-surface)',
                    borderColor: 'var(--bt-border-strong)',
                    color: 'var(--bt-ink-strong)',
                  }}
                  className="w-full rounded-xl border px-3 py-1.5 text-xs"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold" style={{ color: 'var(--bt-ink-muted)' }}>
                Storage Location
              </span>
              <select
                value={storageLocation}
                onChange={(e) =>
                  setStorageLocation((e.target.value || '') as BookStorageLocation | '')
                }
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border-strong)',
                  color: 'var(--bt-ink-strong)',
                }}
                className="w-full rounded-xl border px-2.5 py-1.5 text-xs"
              >
                <option value="">Unassigned Storage</option>
                <optgroup label="Bookshelves">
                  {BOOKSHELF_POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {BOOKSHELF_META[pos].label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Cabinet Drawers">
                  {CABINET_DRAWER_POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {CABINET_DRAWER_META[pos].label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold" style={{ color: 'var(--bt-ink-muted)' }}>
                Ownership
              </span>
              <select
                value={ownershipStatus}
                onChange={(e) => setOwnershipStatus(e.target.value as OwnershipStatus)}
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border-strong)',
                  color: 'var(--bt-ink-strong)',
                }}
                className="w-full rounded-xl border px-2.5 py-1.5 text-xs"
              >
                <option value="owned">Owned</option>
                <option value="wishlist">Wishlist</option>
                <option value="borrowed">Borrowed</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold" style={{ color: 'var(--bt-ink-muted)' }}>
                Format
              </span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as BookFormat)}
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border-strong)',
                  color: 'var(--bt-ink-strong)',
                }}
                className="w-full rounded-xl border px-2.5 py-1.5 text-xs"
              >
                <option value="paperback">Paperback</option>
                <option value="hardcover">Hardcover</option>
                <option value="bunko">Bunko</option>
                <option value="tankobon">Tankobon</option>
                <option value="box_set">Box Set</option>
                <option value="ebook">E-Book</option>
                <option value="audiobook">Audiobook</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold" style={{ color: 'var(--bt-ink-muted)' }}>
                Reading Status
              </span>
              <select
                value={readingStatus}
                onChange={(e) => setReadingStatus(e.target.value as ReadingStatus)}
                style={{
                  backgroundColor: 'var(--bt-surface)',
                  borderColor: 'var(--bt-border-strong)',
                  color: 'var(--bt-ink-strong)',
                }}
                className="w-full rounded-xl border px-2.5 py-1.5 text-xs"
              >
                <option value="want_to_read">Want to Read</option>
                <option value="currently_reading">Currently Reading</option>
                <option value="finished">Finished</option>
                <option value="on_hold">On Hold</option>
                <option value="abandoned">Abandoned</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {saveSuccess ? (
              <div className="text-xs font-semibold" style={{ color: 'var(--bt-sage)' }}>
                Saved &ldquo;{saveSuccess.title}&rdquo;. Ready for next scan!
              </div>
            ) : (
              <span className="text-[11px]" style={{ color: 'var(--bt-ink-muted)' }}>
                All metadata and physical copies sync automatically with your collection.
              </span>
            )}

            <button
              type="button"
              disabled={saving || !title.trim()}
              onClick={() => void handleRegisterBook('new')}
              style={{
                backgroundColor: 'var(--bt-accent)',
                color: 'var(--bt-accent-ink)',
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{saving ? 'Registering...' : 'Register Book'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
