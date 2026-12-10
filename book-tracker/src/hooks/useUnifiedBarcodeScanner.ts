import { useCallback, useEffect, useRef, useState } from 'react';
import {
  detectAllBarcodesFromImageFileDetailed,
  detectBarcodeFromImageSourceDetailed,
  getCameraTrackTorchSupport,
  listVideoInputDevices,
  mapCameraErrorMessage,
  openCameraStreamWithFallback,
  scanVideoFrameForBarcodeDetailed,
  scanVideoFrameForMultipleBarcodes,
  setCameraTrackTorch,
  type BarcodeScanAttemptResult,
  type MultiBarcodeScanAttemptResult,
} from '../services/scannerAndOcr';
import { shouldSuppressConsecutiveFrame } from '../utils/batchScan';
import { createSequentialDecodeRunner } from '../utils/scanFlow';

export type UnifiedScannerMode = 'single' | 'multi';
export type UnifiedCameraStatus = 'idle' | 'starting' | 'active' | 'paused';

export interface UnifiedCapturedMultiItem {
  rawInput: string;
  normalizedId: string;
  formatLabel: string | null;
}

export interface UseUnifiedBarcodeScannerOptions {
  mode: UnifiedScannerMode;
  active?: boolean;
  frameIntervalMs?: number;
  duplicateCooldownMs?: number;
  stopOnSingleDetect?: boolean;
  onSingleDecoded?: (attempt: BarcodeScanAttemptResult) => void;
  onSingleInvalidFrame?: (attempt: BarcodeScanAttemptResult) => void;
  onSingleFrameAttempt?: (attempt: BarcodeScanAttemptResult) => void;
  onMultiCaptured?: (
    items: UnifiedCapturedMultiItem[],
    attempt: MultiBarcodeScanAttemptResult
  ) => void;
  onMultiInvalidFrame?: (attempt: MultiBarcodeScanAttemptResult) => void;
}

export function formatBarcodeImageFailureMessage(
  attempt: Pick<BarcodeScanAttemptResult, 'checksumError' | 'error'>
): string {
  if (attempt.checksumError) {
    return `${attempt.checksumError}. Try another photo or enter manually.`;
  }
  if (attempt.error) {
    return attempt.error;
  }
  return 'No valid ISBN-10, ISBN-13, or EAN-13 (including 893*) barcode detected in image. Try a sharper photo or enter manually.';
}

export function useUnifiedBarcodeScanner({
  mode,
  active = true,
  frameIntervalMs,
  duplicateCooldownMs = 2200,
  stopOnSingleDetect = true,
  onSingleDecoded,
  onSingleInvalidFrame,
  onSingleFrameAttempt,
  onMultiCaptured,
  onMultiInvalidFrame,
}: UseUnifiedBarcodeScannerOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const decodeRunnerRef = useRef(createSequentialDecodeRunner());
  const mountedRef = useRef(true);
  const singleDetectedLockRef = useRef(false);
  const recentFramesRef = useRef<Map<string, number>>(new Map());
  const lastFrameCodeRef = useRef<string | null>(null);

  // Latest callbacks in refs so the rAF loop never restarts needlessly
  const callbacksRef = useRef({
    onSingleDecoded,
    onSingleInvalidFrame,
    onSingleFrameAttempt,
    onMultiCaptured,
    onMultiInvalidFrame,
  });
  callbacksRef.current = {
    onSingleDecoded,
    onSingleInvalidFrame,
    onSingleFrameAttempt,
    onMultiCaptured,
    onMultiInvalidFrame,
  };

  const [cameraStatus, setCameraStatus] = useState<UnifiedCameraStatus>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraDevices, setCameraDevices] = useState<
    Array<{ deviceId: string; label: string }>
  >([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraProfile, setCameraProfile] = useState<string | null>(null);
  const [cameraResolution, setCameraResolution] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [lastAttemptAt, setLastAttemptAt] = useState<string | null>(null);
  const [lastInvalidFrame, setLastInvalidFrame] = useState<{
    rawValue: string | null;
    format: string | null;
    checksumError: string | null;
  } | null>(null);

  const cameraActive = cameraStatus === 'active';

  const stopCamera = useCallback((nextStatus: 'idle' | 'paused' = 'idle') => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchSupported(false);
    setTorchEnabled(false);
    setCameraResolution(null);
    setCameraStatus(nextStatus);
  }, []);

  const resetSuppressionHistory = useCallback(() => {
    recentFramesRef.current.clear();
    lastFrameCodeRef.current = null;
    singleDetectedLockRef.current = false;
    setLastInvalidFrame(null);
  }, []);

  const startCamera = useCallback(
    async (overrideDeviceId?: string): Promise<boolean> => {
      setCameraError(null);
      setLastInvalidFrame(null);
      singleDetectedLockRef.current = false;
      stopCamera('idle');
      setCameraStatus('starting');

      try {
        const targetDevice = overrideDeviceId ?? (selectedDeviceId || undefined);
        const { stream, profile } = await openCameraStreamWithFallback(targetDevice);

        if (!mountedRef.current) {
          stream.getTracks().forEach((tr) => tr.stop());
          return false;
        }

        streamRef.current = stream;
        setCameraProfile(profile);
        setTorchSupported(getCameraTrackTorchSupport(stream));
        setTorchEnabled(false);

        const devices = await listVideoInputDevices();
        if (mountedRef.current && devices.length > 0) {
          setCameraDevices(devices);
          const activeTrackDeviceId = stream.getVideoTracks()[0]?.getSettings?.().deviceId;
          if (activeTrackDeviceId) {
            setSelectedDeviceId(activeTrackDeviceId);
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          if (videoRef.current.videoWidth && videoRef.current.videoHeight) {
            setCameraResolution(
              `${videoRef.current.videoWidth} × ${videoRef.current.videoHeight}`
            );
          }
        }

        if (mountedRef.current) {
          setCameraStatus('active');
        }
        return true;
      } catch (err) {
        stopCamera('idle');
        if (mountedRef.current) {
          setCameraError(mapCameraErrorMessage(err));
        }
        return false;
      }
    },
    [selectedDeviceId, stopCamera]
  );

  // Ensure stream attaches cleanly if the <video> node mounts when cameraStatus becomes 'active'
  useEffect(() => {
    if (
      cameraStatus === 'active' &&
      videoRef.current &&
      streamRef.current &&
      videoRef.current.srcObject !== streamRef.current
    ) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // Ignore autoplay interruption if unmounted
      });
    }
  }, [cameraStatus]);

  const switchCamera = useCallback(
    async (deviceId?: string) => {
      let nextId = deviceId;
      if (!nextId && cameraDevices.length > 1) {
        const curIdx = cameraDevices.findIndex((d) => d.deviceId === selectedDeviceId);
        const nextDev = cameraDevices[(curIdx + 1) % cameraDevices.length];
        nextId = nextDev?.deviceId;
      }
      if (nextId) {
        setSelectedDeviceId(nextId);
        await startCamera(nextId);
      }
    },
    [cameraDevices, selectedDeviceId, startCamera]
  );

  const toggleTorch = useCallback(async () => {
    const next = !torchEnabled;
    const ok = await setCameraTrackTorch(streamRef.current, next);
    if (ok) setTorchEnabled(next);
    return ok;
  }, [torchEnabled]);

  const decodeSingleImageFile = useCallback(
    async (file: Blob): Promise<BarcodeScanAttemptResult> => {
      stopCamera('idle');
      const attempt = await detectBarcodeFromImageSourceDetailed(file);
      if (mountedRef.current) {
        setLastAttemptAt(new Date().toLocaleTimeString());
      }
      return attempt;
    },
    [stopCamera]
  );

  const decodeMultiImageFile = useCallback(
    async (file: Blob): Promise<MultiBarcodeScanAttemptResult> => {
      const attempt = await detectAllBarcodesFromImageFileDetailed(file);
      if (mountedRef.current) {
        setLastAttemptAt(new Date().toLocaleTimeString());
      }
      return attempt;
    },
    []
  );

  // Stop camera automatically if caller becomes inactive
  useEffect(() => {
    if (!active && (cameraStatus === 'active' || cameraStatus === 'starting')) {
      stopCamera('paused');
    }
  }, [active, cameraStatus, stopCamera]);

  // Guaranteed unmount cleanup
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCamera('idle');
    };
  }, [stopCamera]);

  // Unified requestAnimationFrame + sequential decode runner loop
  useEffect(() => {
    if (!active || cameraStatus !== 'active') return;

    let cancelled = false;
    let frameIndex = 0;
    let lastCompletedAt = 0;
    const pacingMs = frameIntervalMs ?? (mode === 'multi' ? 120 : 75);

    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = document.createElement('canvas');
    }

    const tick = () => {
      if (cancelled || (mode === 'single' && stopOnSingleDetect && singleDetectedLockRef.current)) {
        return;
      }

      const video = videoRef.current;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();

      if (
        video &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        !decodeRunnerRef.current.isBusy() &&
        now - lastCompletedAt >= pacingMs
      ) {
        const currentFrame = frameIndex++;
        setCameraResolution(`${video.videoWidth} × ${video.videoHeight}`);

        if (mode === 'single') {
          void decodeRunnerRef.current
            .run(() =>
              scanVideoFrameForBarcodeDetailed(video, scratchCanvasRef.current!, {
                frameIndex: currentFrame,
              })
            )
            .then((attempt) => {
              lastCompletedAt =
                typeof performance !== 'undefined' ? performance.now() : Date.now();
              if (
                !attempt ||
                cancelled ||
                !mountedRef.current ||
                (stopOnSingleDetect && singleDetectedLockRef.current)
              ) {
                return;
              }
              setLastAttemptAt(new Date().toLocaleTimeString());

              const decodedId = attempt.validIdentifier ?? attempt.validIsbn13;
              if (decodedId) {
                if (stopOnSingleDetect) {
                  singleDetectedLockRef.current = true;
                  stopCamera('idle');
                }
                setLastInvalidFrame(null);
                callbacksRef.current.onSingleDecoded?.(attempt);
              } else if (attempt.rawValue && attempt.checksumError) {
                setLastInvalidFrame({
                  rawValue: attempt.rawValue,
                  format: attempt.format,
                  checksumError: attempt.checksumError,
                });
                callbacksRef.current.onSingleInvalidFrame?.(attempt);
              } else {
                callbacksRef.current.onSingleFrameAttempt?.(attempt);
              }
            });
        } else {
          void decodeRunnerRef.current
            .run(() =>
              scanVideoFrameForMultipleBarcodes(video, scratchCanvasRef.current!, {
                frameIndex: currentFrame,
              })
            )
            .then((attempt) => {
              lastCompletedAt =
                typeof performance !== 'undefined' ? performance.now() : Date.now();
              if (!attempt || cancelled || !mountedRef.current) return;
              setLastAttemptAt(new Date().toLocaleTimeString());

              const nowWall = Date.now();
              const captured: UnifiedCapturedMultiItem[] = [];

              for (const item of attempt.validItems) {
                if (!item.normalizedId) continue;
                const suppress = shouldSuppressConsecutiveFrame(
                  recentFramesRef.current,
                  item.normalizedId,
                  nowWall,
                  {
                    lastBarcodeId: lastFrameCodeRef.current,
                    cooldownMs: duplicateCooldownMs,
                  }
                );
                lastFrameCodeRef.current = item.normalizedId;
                if (!suppress) {
                  captured.push({
                    rawInput: item.rawValue,
                    normalizedId: item.normalizedId,
                    formatLabel: item.format,
                  });
                }
              }

              if (captured.length > 0) {
                setLastInvalidFrame(null);
                callbacksRef.current.onMultiCaptured?.(captured, attempt);
              } else if (attempt.invalidItems.length > 0) {
                const firstInvalid = attempt.invalidItems[0];
                setLastInvalidFrame({
                  rawValue: firstInvalid.rawValue,
                  format: firstInvalid.format,
                  checksumError: firstInvalid.checksumError,
                });
                callbacksRef.current.onMultiInvalidFrame?.(attempt);
              }
            });
        }
      }

      if (!cancelled && !(mode === 'single' && stopOnSingleDetect && singleDetectedLockRef.current)) {
        rafIdRef.current = window.requestAnimationFrame(tick);
      }
    };

    rafIdRef.current = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [active, cameraStatus, duplicateCooldownMs, frameIntervalMs, mode, stopCamera, stopOnSingleDetect]);

  return {
    videoRef,
    cameraActive,
    cameraStatus,
    cameraError,
    setCameraError,
    cameraDevices,
    selectedDeviceId,
    setSelectedDeviceId,
    cameraProfile,
    cameraResolution,
    torchSupported,
    torchEnabled,
    lastAttemptAt,
    lastInvalidFrame,
    startCamera,
    stopCamera,
    switchCamera,
    toggleTorch,
    decodeSingleImageFile,
    decodeMultiImageFile,
    resetSuppressionHistory,
  };
}
