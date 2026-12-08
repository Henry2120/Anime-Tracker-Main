import { Compass, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import type {
  CurrencyCode,
  Edition,
  PhysicalCopy,
  ReadingCycle,
  Work,
} from '../types/domain';
import { formatCurrency } from '../utils/currency';
import { computeLibraryStatistics } from '../utils/statsCalculator';

interface StatisticsViewProps {
  works: Work[];
  editions: Edition[];
  copies: PhysicalCopy[];
  cycles: ReadingCycle[];
}

export function StatisticsView({
  works,
  editions,
  copies,
  cycles,
}: StatisticsViewProps) {
  const { t } = useI18n();
  const stats = computeLibraryStatistics({ works, editions, copies, cycles });
  const maxMonthFinished = Math.max(
    1,
    ...stats.monthlyFinishedSeries.map((m) => m.booksFinished)
  );

  return (
    <div className="space-y-6">
      <section className="archive-panel relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border border-[var(--bt-border)] flex items-center justify-center"
        >
          <div className="h-28 w-28 rounded-full border border-[var(--bt-border-strong)] flex items-center justify-center">
            <Compass className="h-8 w-8 text-[var(--bt-sage)] opacity-60" />
          </div>
        </div>
        <div className="relative z-10 space-y-1">
          <p className="font-archive-display text-[11px] uppercase tracking-[0.2em] text-[var(--bt-gold)] flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--bt-accent)]" />
            Personal Library · Reading Overview
          </p>
          <h2 className="font-archive-display text-xl sm:text-2xl font-bold text-[var(--bt-ink-strong)]">
            {t('nav.stats')}
          </h2>
          <p className="text-xs text-[var(--bt-ink-muted)]">
            Summary of your completed books, reading cycles, languages, and physical editions.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="archive-panel rounded-2xl p-4">
          <span className="text-xs text-[var(--bt-ink-muted)]">Finished Works</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--bt-ink-strong)]">
            {stats.finishedUniqueWorksCount}
          </p>
        </div>
        <div className="archive-panel rounded-2xl p-4">
          <span className="text-xs text-[var(--bt-ink-muted)]">Finished Cycles</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--bt-ink-strong)]">
            {stats.finishedCyclesCount}
          </p>
        </div>
        <div className="archive-panel rounded-2xl p-4">
          <span className="text-xs text-[var(--bt-ink-muted)]">Currently Reading</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--bt-sage)]">
            {stats.currentlyReadingCount}
          </p>
        </div>
        <div className="archive-panel rounded-2xl p-4">
          <span className="text-xs text-[var(--bt-ink-muted)]">Owned Physical Copies</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--bt-accent)]">
            {stats.ownedCopiesCount}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 archive-panel rounded-2xl p-4">
          <span className="text-xs text-[var(--bt-ink-muted)]">Wishlist Items</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--bt-ink-strong)]">
            {stats.wishlistCopiesCount}
          </p>
        </div>
      </div>

      {/* Monthly Books Finished Chart */}
      <section className="archive-panel rounded-2xl p-5 space-y-4">
        <h3 className="font-archive-display text-base font-semibold text-[var(--bt-ink-strong)]">
          Monthly Books Completed (Last 12 Months)
        </h3>
        <div className="grid grid-cols-12 gap-2 items-end h-44 pt-4">
          {stats.monthlyFinishedSeries.map((m) => {
            const pct = Math.round((m.booksFinished / maxMonthFinished) * 100);
            return (
              <div key={m.month} className="flex flex-col items-center justify-end h-full gap-1">
                <span className="text-[10px] font-mono tabular-nums text-[var(--bt-gold)]">
                  {m.booksFinished > 0 ? m.booksFinished : ''}
                </span>
                <div className="w-full flex-1 flex items-end">
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-[var(--bt-sage)] to-[var(--bt-accent)] transition-all min-h-[3px]"
                    style={{ height: `${Math.max(4, pct)}%` }}
                    title={`${m.month}: ${m.booksFinished} book(s) finished`}
                  />
                </div>
                <span className="text-[9px] font-mono tabular-nums text-[var(--bt-ink-muted)]">
                  {m.month.slice(5)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="archive-panel rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--bt-gold)]">
            Top Genres
          </h3>
          {stats.genreBreakdown.length === 0 ? (
            <p className="text-xs text-[var(--bt-ink-muted)]">No genres cataloged yet.</p>
          ) : (
            stats.genreBreakdown.map((g) => (
              <div key={g.name} className="flex justify-between text-xs text-[var(--bt-ink)]">
                <span>{g.name}</span>
                <span className="font-mono font-semibold tabular-nums text-[var(--bt-accent)]">
                  {g.count}
                </span>
              </div>
            ))
          )}
        </section>

        <section className="archive-panel rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--bt-gold)]">
            Top Authors
          </h3>
          {stats.authorBreakdown.length === 0 ? (
            <p className="text-xs text-[var(--bt-ink-muted)]">No authors cataloged yet.</p>
          ) : (
            stats.authorBreakdown.map((a) => (
              <div key={a.name} className="flex justify-between text-xs text-[var(--bt-ink)]">
                <span className="truncate pr-2">{a.name}</span>
                <span className="font-mono font-semibold tabular-nums text-[var(--bt-accent)]">
                  {a.count}
                </span>
              </div>
            ))
          )}
        </section>

        <section className="archive-panel rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--bt-gold)]">
            Collection Value &amp; Languages
          </h3>
          {Object.entries(stats.collectionSpendByCurrency).map(([cur, amt]) => (
            <div key={cur} className="flex justify-between text-xs text-[var(--bt-ink)]">
              <span>Investment ({cur})</span>
              <span className="font-mono font-semibold tabular-nums text-[var(--bt-accent)]">
                {formatCurrency(amt, cur as CurrencyCode)}
              </span>
            </div>
          ))}
          <div className="border-t border-[var(--bt-border)] pt-2 space-y-1">
            {stats.languageBreakdown.map((lang) => (
              <div key={lang.name} className="flex justify-between text-xs text-[var(--bt-ink-muted)]">
                <span className="uppercase font-mono">{lang.name}</span>
                <span className="font-mono tabular-nums">{lang.count} ed.</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
