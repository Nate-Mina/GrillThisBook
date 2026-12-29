import { Trash2, RotateCcw } from 'lucide-react';
import type { RevisionSnapshot } from '../types';
import { computeExpansionMetrics } from '../utils/manuscript';

interface HistoryViewProps {
  revisions: RevisionSnapshot[];
  onRestore: (revision: RevisionSnapshot) => void;
  onDelete: (id: string) => void;
  onBackToDraft: () => void;
}

export function HistoryView({
  revisions,
  onRestore,
  onDelete,
  onBackToDraft,
}: HistoryViewProps) {
  if (revisions.length === 0) {
    return (
      <main className="mx-auto max-w-[720px] px-4 py-16 text-center sm:px-6">
        <h1 className="font-serif text-3xl font-semibold text-ink">
          No saved revisions yet
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-muted">
          Every time you expand a manuscript, Redline saves a snapshot here so you can compare earlier drafts or restore any version.
        </p>
        <button
          type="button"
          onClick={onBackToDraft}
          className="mt-8 cursor-pointer whitespace-nowrap rounded-md border border-rule bg-sheet px-4 py-2 text-sm font-medium text-ink hover:bg-paper"
        >
          Back to draft
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[980px] px-4 py-8 sm:px-6 lg:px-10">
      <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-rule pb-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">
            Revision history
          </h1>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {revisions.length} saved {revisions.length === 1 ? 'snapshot' : 'snapshots'} stored locally in this browser
          </p>
        </div>
      </div>

      <div className="divide-y divide-rule rounded-lg border border-rule bg-sheet">
        {revisions.map((rev) => {
          const metrics = computeExpansionMetrics(rev.sourceWords, rev.expandedWords);
          const timestamp = new Date(rev.createdAt).toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          });

          return (
            <article
              key={rev.id}
              className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-lg font-semibold text-ink">
                  {rev.label}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
                  <span>{timestamp}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {rev.sourceWords.toLocaleString()} → {rev.expandedWords.toLocaleString()} words
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-sage">
                    {metrics.formattedDelta} ({metrics.formattedRatio})
                  </span>
                  {rev.answeredCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{rev.answeredCount} notes used</span>
                    </>
                  )}
                </div>
                <p className="mt-2.5 line-clamp-2 font-serif text-sm leading-relaxed text-ink-muted">
                  {rev.expandedText}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRestore(rev)}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-rule bg-sheet px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-paper"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(rev.id)}
                  aria-label={`Delete ${rev.label}`}
                  className="inline-flex cursor-pointer items-center justify-center rounded-md border border-rule p-1.5 text-ink-muted transition-colors hover:border-redline-border hover:bg-redline-wash hover:text-redline"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
