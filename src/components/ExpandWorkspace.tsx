import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Square,
  ArrowRight,
} from 'lucide-react';
import type {
  CompareMode,
  ExpansionMultiplier,
  GrillQuestion,
} from '../types';
import {
  computeExpansionMetrics,
  computeParagraphDiff,
  computeTargetWords,
  countWords,
  formatMarkdownExport,
} from '../utils/manuscript';

interface ExpandWorkspaceProps {
  title: string;
  originalText: string;
  expandedText: string;
  questions: GrillQuestion[];
  multiplier: ExpansionMultiplier;
  editorialDirection: string;
  isExpanding: boolean;
  error: string | null;
  onExpandedTextChange: (text: string) => void;
  onMultiplierChange: (multiplier: ExpansionMultiplier) => void;
  onDirectionChange: (direction: string) => void;
  onReExpand: () => void;
  onStopExpansion: () => void;
  onPromoteToDraft: () => void;
  onBackToGrill: () => void;
  onDismissError: () => void;
}

const MULTIPLIERS: ExpansionMultiplier[] = [1.5, 2, 3];

export function ExpandWorkspace({
  title,
  originalText,
  expandedText,
  questions,
  multiplier,
  editorialDirection,
  isExpanding,
  error,
  onExpandedTextChange,
  onMultiplierChange,
  onDirectionChange,
  onReExpand,
  onStopExpansion,
  onPromoteToDraft,
  onBackToGrill,
  onDismissError,
}: ExpandWorkspaceProps) {
  const [compareMode, setCompareMode] = useState<CompareMode>('side_by_side');
  const [copied, setCopied] = useState(false);

  const origWords = countWords(originalText);
  const expWords = countWords(expandedText);
  const targetWords = computeTargetWords(origWords, multiplier);
  const metrics = computeExpansionMetrics(origWords, expWords);
  const answeredCount = questions.filter((q) => q.answer.trim().length > 0).length;

  const diffBlocks = useMemo(() => {
    if (compareMode !== 'diff') return [];
    return computeParagraphDiff(originalText, expandedText);
  }, [compareMode, originalText, expandedText]);

  const handleCopy = async () => {
    if (!expandedText.trim()) return;
    try {
      await navigator.clipboard.writeText(expandedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const handleDownload = () => {
    const content = formatMarkdownExport(title, originalText, expandedText, questions);
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = (title || 'manuscript')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'manuscript';
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${slug}-expanded.md`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  if (!expandedText.trim() && !isExpanding) {
    return (
      <main className="mx-auto max-w-[760px] px-4 py-16 text-center sm:px-6">
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Ready to expand your draft?
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-ink-muted">
          {answeredCount > 0
            ? `You answered ${answeredCount} grilling ${answeredCount === 1 ? 'question' : 'questions'}. Expand your manuscript to weave every concrete detail into a ${multiplier}× longer draft (~${targetWords.toLocaleString()} words).`
            : `Redline can expand your ${origWords.toLocaleString()}-word draft to roughly ${targetWords.toLocaleString()} words. Answer a few grilling questions first for richer, less generic prose.`}
        </p>
        {error && (
          <div
            role="alert"
            className="mx-auto mt-6 max-w-lg rounded-md border border-redline-border bg-redline-wash px-4 py-3 text-sm text-redline"
          >
            {error}
          </div>
        )}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {questions.length > 0 && (
            <button
              type="button"
              onClick={onBackToGrill}
              className="cursor-pointer whitespace-nowrap rounded-md border border-rule bg-sheet px-4 py-2 text-sm font-medium text-ink hover:bg-paper"
            >
              Return to grilling
            </button>
          )}
          <button
            type="button"
            disabled={origWords < 15}
            onClick={onReExpand}
            className="cursor-pointer whitespace-nowrap rounded-md bg-redline px-5 py-2.5 text-sm font-semibold text-white hover:bg-redline-hover disabled:opacity-45"
          >
            Expand to ~{targetWords.toLocaleString()} words
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start justify-between gap-4 rounded-md border border-redline-border bg-redline-wash px-4 py-3 text-sm text-redline"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="shrink-0 cursor-pointer whitespace-nowrap font-medium underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Unboxed Word Count & Control Header */}
      <div className="mb-6 flex flex-col gap-4 border-b border-rule pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
              {title || 'Untitled Draft'}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
              <span>{origWords.toLocaleString()} original</span>
              <span aria-hidden="true">→</span>
              <span className="font-medium text-ink">
                {expWords.toLocaleString()} expanded words
              </span>
              <span aria-hidden="true">·</span>
              <span className={metrics.addedWords > 0 ? 'font-medium text-sage' : ''}>
                {metrics.formattedDelta} ({metrics.formattedRatio})
              </span>
              {answeredCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {answeredCount} {answeredCount === 1 ? 'note' : 'notes'} integrated
                  </span>
                </>
              )}
              {isExpanding && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-redline">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    Writing toward ~{targetWords.toLocaleString()} words
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isExpanding ? (
              <button
                type="button"
                onClick={onStopExpansion}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-redline-border bg-redline-wash px-3.5 py-2 text-xs font-semibold text-redline hover:bg-redline-border/50"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                Stop writing
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-rule bg-sheet px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-paper"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-sage" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-rule bg-sheet px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-paper"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download .md
                </button>
                <button
                  type="button"
                  onClick={onPromoteToDraft}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-ink px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink/90"
                >
                  Use as new draft & grill again
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* View switcher + quick re-expand controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Comparison view mode"
            className="flex items-center gap-1 rounded-md bg-rail p-1"
          >
            {(
              [
                { id: 'side_by_side', label: 'Side by side' },
                { id: 'diff', label: 'Change view' },
                { id: 'expanded_only', label: 'Expanded only' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={compareMode === mode.id}
                onClick={() => setCompareMode(mode.id)}
                className={`cursor-pointer whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  compareMode === mode.id
                    ? 'bg-sheet text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2 sm:max-w-xl">
            <label htmlFor="expansion-direction" className="sr-only">
              Extra direction for re-expanding
            </label>
            <input
              id="expansion-direction"
              type="text"
              value={editorialDirection}
              onChange={(e) => onDirectionChange(e.target.value)}
              placeholder="Optional tweak: e.g. linger on dialogue, darker tone..."
              className="min-w-[180px] flex-1 rounded-md border border-rule bg-sheet px-3 py-1.5 text-xs text-ink placeholder:text-ink-subtle focus:border-redline focus:outline-none"
            />
            <div
              role="group"
              aria-label="Expansion multiplier"
              className="flex items-center gap-0.5 rounded-md bg-rail p-0.5"
            >
              {MULTIPLIERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={multiplier === m}
                  onClick={() => onMultiplierChange(m)}
                  className={`cursor-pointer whitespace-nowrap rounded px-2 py-1 font-mono text-xs font-medium tabular-nums transition-colors ${
                    multiplier === m
                      ? 'bg-sheet text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {m}×
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={isExpanding || origWords < 15}
              onClick={onReExpand}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-rule bg-sheet px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-paper disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Re-expand
            </button>
          </div>
        </div>
      </div>

      {/* Main Comparison Surface */}
      {compareMode === 'side_by_side' && (
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <section
            aria-label="Original manuscript"
            className="flex flex-col rounded-lg border border-rule bg-paper/70"
          >
            <div className="flex items-center justify-between border-b border-rule px-6 py-3">
              <span className="text-xs font-semibold text-ink-muted">Original draft</span>
              <span className="font-mono text-xs text-ink-subtle tabular-nums">
                {origWords.toLocaleString()} words
              </span>
            </div>
            <div className="flex-1 whitespace-pre-wrap px-6 py-6 font-serif text-[16px] leading-[1.78] text-ink-muted sm:px-8">
              {originalText}
            </div>
          </section>

          <section
            aria-label="Expanded manuscript"
            className="flex flex-col rounded-lg border border-rule bg-sheet"
          >
            <div className="flex items-center justify-between border-b border-rule px-6 py-3">
              <span className="text-xs font-semibold text-ink">Expanded draft (editable)</span>
              <span className="font-mono text-xs text-sage tabular-nums">
                {expWords.toLocaleString()} words ({metrics.formattedRatio})
              </span>
            </div>
            <label htmlFor="expanded-editor-split" className="sr-only">
              Expanded manuscript text
            </label>
            <textarea
              id="expanded-editor-split"
              value={expandedText}
              onChange={(e) => onExpandedTextChange(e.target.value)}
              className="min-h-[540px] flex-1 resize-y bg-transparent px-6 py-6 font-serif text-[16.5px] leading-[1.78] text-ink focus:outline-none sm:px-8"
            />
          </section>
        </div>
      )}

      {compareMode === 'diff' && (
        <section
          aria-label="Paragraph expansion breakdown"
          className="rounded-lg border border-rule bg-sheet"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-6 py-3">
            <span className="text-xs font-semibold text-ink">
              Paragraph-by-paragraph expansion
            </span>
            <span className="text-xs text-ink-muted tabular-nums">
              {(() => {
                const addedCount = diffBlocks.filter((b) => b.kind === 'added').length;
                const expandedCount = diffBlocks.filter((b) => b.kind === 'expanded').length;
                const unchangedCount = diffBlocks.filter((b) => b.kind === 'unchanged').length;
                return `${addedCount} new ${addedCount === 1 ? 'section' : 'sections'} · ${expandedCount} expanded · ${unchangedCount} unchanged`;
              })()}
            </span>
          </div>
          <div className="divide-y divide-rule">
            {diffBlocks.map((block) => {
              const delta = block.expandedWords - block.originalWords;
              return (
                <article
                  key={block.id}
                  className={`px-6 py-5 sm:px-8 ${
                    block.kind === 'added'
                      ? 'bg-sage-wash/60'
                      : block.kind === 'expanded'
                      ? 'bg-paper/45'
                      : 'bg-sheet'
                  }`}
                >
                  <div className="mb-2 flex items-center gap-2 text-xs text-ink-muted tabular-nums">
                    <span
                      className={`font-semibold ${
                        block.kind === 'added'
                          ? 'text-sage'
                          : block.kind === 'expanded'
                          ? 'text-redline'
                          : 'text-ink-subtle'
                      }`}
                    >
                      {block.kind === 'added'
                        ? 'New section'
                        : block.kind === 'expanded'
                        ? 'Expanded paragraph'
                        : 'Unchanged'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {delta > 0
                        ? `+${delta} words`
                        : `${block.expandedWords} words`}
                    </span>
                  </div>
                  <p className="max-w-[74ch] font-serif text-[16.5px] leading-[1.78] text-ink">
                    {block.expandedParagraph}
                  </p>
                  {block.kind === 'expanded' && block.originalParagraph && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs font-medium text-ink-muted hover:text-ink">
                        View original ({block.originalWords} words)
                      </summary>
                      <p className="mt-2 max-w-[74ch] rounded-md border border-rule bg-sheet px-4 py-3 font-serif text-sm leading-relaxed text-ink-muted">
                        {block.originalParagraph}
                      </p>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {compareMode === 'expanded_only' && (
        <section
          aria-label="Expanded manuscript full view"
          className="mx-auto max-w-[820px] rounded-lg border border-rule bg-sheet"
        >
          <div className="flex items-center justify-between border-b border-rule px-6 py-3.5 sm:px-10">
            <span className="text-xs font-semibold text-ink">Expanded manuscript</span>
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {expWords.toLocaleString()} words
            </span>
          </div>
          <label htmlFor="expanded-editor-full" className="sr-only">
            Expanded manuscript text
          </label>
          <textarea
            id="expanded-editor-full"
            value={expandedText}
            onChange={(e) => onExpandedTextChange(e.target.value)}
            className="min-h-[620px] w-full resize-y bg-transparent px-6 py-8 font-serif text-[18px] leading-[1.85] text-ink focus:outline-none sm:px-10"
          />
        </section>
      )}
    </main>
  );
}
