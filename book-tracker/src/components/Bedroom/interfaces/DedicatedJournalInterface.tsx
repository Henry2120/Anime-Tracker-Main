import React from 'react';
import { ArrowLeft, NotebookPen } from 'lucide-react';
import type { JournalEntry, Review, Work } from '../../../types/domain';
import { ReadingJournalView } from '../../../views/ReadingJournalView';

interface DedicatedJournalInterfaceProps {
  works: Work[];
  reviews: Review[];
  entries: JournalEntry[];
  onOpenBook: (workId: string) => void;
  onBackToRoom: () => void;
}

export const DedicatedJournalInterface: React.FC<DedicatedJournalInterfaceProps> = ({
  works,
  reviews,
  entries,
  onOpenBook,
  onBackToRoom,
}) => {
  return (
    <section
      id="dedicated-desk-journal"
      style={{
        backgroundColor: 'var(--bt-surface)',
        borderColor: 'var(--bt-border-strong)',
        color: 'var(--bt-ink)',
        boxShadow: 'var(--bt-shadow)',
      }}
      className="mx-auto w-full max-w-4xl rounded-2xl border overflow-hidden"
    >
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
            onClick={onBackToRoom}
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
              <NotebookPen className="h-4 w-4" style={{ color: 'var(--bt-accent)' }} />
              <h2
                className="font-archive-display text-base sm:text-lg font-bold"
                style={{ color: 'var(--bt-ink-strong)' }}
              >
                Reading Journal &amp; Reviews
              </h2>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--bt-ink-muted)' }}>
              {reviews.filter((r) => !r.deletedAt).length} reviews ·{' '}
              {entries.filter((e) => !e.deletedAt).length} notes &amp; quotes
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        <ReadingJournalView
          works={works}
          reviews={reviews}
          entries={entries}
          onOpenBook={onOpenBook}
        />
      </div>
    </section>
  );
};
