import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { resolveConflict } from '../sync/syncEngine';
import type { SyncConflict } from '../types/domain';

interface ConflictResolutionModalProps {
  conflicts: SyncConflict[];
  open: boolean;
  onClose: () => void;
}

export function ConflictResolutionModal({
  conflicts,
  open,
  onClose,
}: ConflictResolutionModalProps) {
  const [selectedFields, setSelectedFields] = useState<Record<string, 'local' | 'remote'>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!open) return null;

  const handleResolve = async (
    conflict: SyncConflict,
    mode: 'keep_local' | 'keep_remote' | 'merged'
  ) => {
    setBusyId(conflict.id);
    try {
      if (mode === 'merged') {
        const mergedPayload: Record<string, unknown> = { ...conflict.remoteSnapshot };
        for (const field of conflict.conflictingFields) {
          const choice = selectedFields[`${conflict.id}:${field}`] ?? 'local';
          mergedPayload[field] =
            choice === 'local'
              ? conflict.localSnapshot[field]
              : conflict.remoteSnapshot[field];
        }
        await resolveConflict({
          conflictId: conflict.id,
          resolution: 'merged',
          mergedPayload,
        });
      } else {
        await resolveConflict({ conflictId: conflict.id, resolution: mode });
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bt-scrim)] backdrop-blur-sm p-4">
      <div className="archive-modal archive-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--bt-border-strong)] bg-[var(--bt-bg)] text-[var(--bt-ink)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--bt-border)] bg-[var(--bt-bg-elevated)] px-5 py-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-[var(--bt-warning)]" />
            <h2 className="font-editorial text-lg font-semibold text-[var(--bt-ink-strong)]">
              Sync Conflict Resolution ({conflicts.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--bt-ink-muted)] hover:bg-[var(--bt-surface-soft)] hover:text-[var(--bt-ink-strong)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {conflicts.length === 0 ? (
            <p className="text-sm text-[var(--bt-ink-muted)] py-8 text-center">
              All sync conflicts are resolved.
            </p>
          ) : (
            conflicts.map((c) => (
              <div
                key={c.id}
                className="archive-panel rounded-xl border border-[var(--bt-border-strong)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[var(--bt-ink-strong)]">
                      {c.entityLabel}
                    </p>
                    <p className="text-xs text-[var(--bt-ink-muted)] font-mono">
                      {c.entityType} · Detected {new Date(c.detectedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleResolve(c, 'keep_local')}
                      className="rounded-lg border border-[var(--bt-border-strong)] bg-[var(--bt-surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--bt-ink-strong)] hover:border-[var(--bt-accent)]"
                    >
                      Keep Local
                    </button>
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleResolve(c, 'keep_remote')}
                      className="rounded-lg border border-[var(--bt-border-strong)] bg-[var(--bt-surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--bt-ink-strong)] hover:border-[var(--bt-accent)]"
                    >
                      Keep Remote
                    </button>
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleResolve(c, 'merged')}
                      className="rounded-lg bg-[var(--bt-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--bt-accent-ink)] hover:opacity-90"
                    >
                      Save Merged
                    </button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[var(--bt-border)] pt-3">
                  {c.conflictingFields.map((field) => {
                    const key = `${c.id}:${field}`;
                    const picked = selectedFields[key] ?? 'local';
                    return (
                      <div key={field} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedFields((p) => ({ ...p, [key]: 'local' }))}
                          className={`rounded-lg border p-2.5 text-left transition-colors ${
                            picked === 'local'
                              ? 'border-[var(--bt-accent)] bg-[var(--bt-accent-soft)] text-[var(--bt-ink-strong)]'
                              : 'border-[var(--bt-border)] bg-[var(--bt-surface-soft)] text-[var(--bt-ink-muted)]'
                          }`}
                        >
                          <p className="font-mono text-[10px] uppercase font-semibold text-[var(--bt-gold)]">
                            Local · {field}
                          </p>
                          <p className="mt-1 font-medium break-words">
                            {JSON.stringify(c.localSnapshot[field])}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedFields((p) => ({ ...p, [key]: 'remote' }))}
                          className={`rounded-lg border p-2.5 text-left transition-colors ${
                            picked === 'remote'
                              ? 'border-[var(--bt-accent)] bg-[var(--bt-accent-soft)] text-[var(--bt-ink-strong)]'
                              : 'border-[var(--bt-border)] bg-[var(--bt-surface-soft)] text-[var(--bt-ink-muted)]'
                          }`}
                        >
                          <p className="font-mono text-[10px] uppercase font-semibold text-[var(--bt-gold)]">
                            Remote · {field}
                          </p>
                          <p className="mt-1 font-medium break-words">
                            {JSON.stringify(c.remoteSnapshot[field])}
                          </p>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
