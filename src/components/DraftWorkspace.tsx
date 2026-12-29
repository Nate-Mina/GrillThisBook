import { useRef } from 'react';
import { Upload, Loader2, Trash2 } from 'lucide-react';
import type {
  ExpansionMultiplier,
  GrillIntensity,
  GrillLens,
  SampleBook,
} from '../types';
import { GRILL_INTENSITY_OPTIONS, GRILL_LENS_OPTIONS } from '../types';
import { SAMPLE_BOOKS } from '../data/samples';
import {
  computeTargetWords,
  countWords,
  estimateReadingMinutes,
  parseUploadedTextFile,
} from '../utils/manuscript';

interface DraftWorkspaceProps {
  title: string;
  genre: string;
  text: string;
  lens: GrillLens;
  intensity: GrillIntensity;
  multiplier: ExpansionMultiplier;
  roundNumber: number;
  isGrilling: boolean;
  isExpanding: boolean;
  error: string | null;
  onTitleChange: (title: string) => void;
  onGenreChange: (genre: string) => void;
  onTextChange: (text: string) => void;
  onLensChange: (lens: GrillLens) => void;
  onIntensityChange: (intensity: GrillIntensity) => void;
  onMultiplierChange: (multiplier: ExpansionMultiplier) => void;
  onLoadSample: (sample: SampleBook) => void;
  onClearDraft: () => void;
  onStartGrill: () => void;
  onExpandDirectly: () => void;
  onDismissError: () => void;
}

const MULTIPLIER_OPTIONS: ExpansionMultiplier[] = [1.5, 2, 3];

export function DraftWorkspace({
  title,
  genre,
  text,
  lens,
  intensity,
  multiplier,
  roundNumber,
  isGrilling,
  isExpanding,
  error,
  onTitleChange,
  onGenreChange,
  onTextChange,
  onLensChange,
  onIntensityChange,
  onMultiplierChange,
  onLoadSample,
  onClearDraft,
  onStartGrill,
  onExpandDirectly,
  onDismissError,
}: DraftWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wordCount = countWords(text);
  const readingMinutes = estimateReadingMinutes(wordCount);
  const targetWords = computeTargetWords(wordCount, multiplier);
  const canSubmit = wordCount >= 15 && !isGrilling && !isExpanding;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.trim()) {
        const parsed = parseUploadedTextFile(file.name, content);
        onTitleChange(parsed.title);
        onTextChange(parsed.text);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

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
            className="shrink-0 cursor-pointer whitespace-nowrap font-medium underline underline-offset-2 hover:text-redline-hover"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left: Primary manuscript sheet */}
        <section
          aria-label="Manuscript editor"
          className="rounded-lg border border-rule bg-sheet lg:col-span-8"
        >
          {/* Quiet document header */}
          <div className="flex flex-col gap-3 border-b border-rule px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-8">
            <div className="min-w-0 flex-1">
              <label htmlFor="manuscript-title" className="sr-only">
                Book or chapter title
              </label>
              <input
                id="manuscript-title"
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder="Untitled chapter or book draft"
                className="w-full bg-transparent font-serif text-xl font-semibold text-ink placeholder:text-ink-subtle focus:outline-none sm:text-2xl"
              />
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
                <span className="whitespace-nowrap">{wordCount.toLocaleString()} words</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">
                  {readingMinutes === 0 ? '0 min read' : `${readingMinutes} min read`}
                </span>
                {roundNumber > 1 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">Round {roundNumber}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.markdown"
                onChange={handleFileUpload}
                className="hidden"
                aria-label="Upload manuscript file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-rule bg-sheet px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-paper"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload file
              </button>
              {text.trim().length > 0 && (
                <button
                  type="button"
                  onClick={onClearDraft}
                  aria-label="Clear draft"
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-rule bg-sheet px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-redline-border hover:bg-redline-wash hover:text-redline"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Manuscript textarea */}
          <div className="px-6 py-6 sm:px-8">
            <label htmlFor="manuscript-body" className="sr-only">
              Manuscript text
            </label>
            <textarea
              id="manuscript-body"
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              placeholder="Paste your book chapter, scene, or essay draft here. A senior developmental editor will interrogate every thin spot, collect your answers, and expand the prose into a richer, longer draft."
              className="min-h-[380px] w-full resize-y bg-transparent font-serif text-[17px] leading-[1.78] text-ink placeholder:text-ink-subtle/90 focus:outline-none sm:min-h-[480px]"
            />
          </div>

          {/* Sample drafts strip — always easy to swap in without clutter */}
          <div className="border-t border-rule px-6 py-5 sm:px-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xs font-semibold text-ink">
                No draft handy? Try a sample chapter
              </h2>
              <span className="text-xs text-ink-subtle">
                Replaces current text
              </span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {SAMPLE_BOOKS.map((sample) => {
                const sampleWords = countWords(sample.text);
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onLoadSample(sample)}
                    className="group flex cursor-pointer flex-col items-start rounded-md border border-rule bg-paper/60 p-3.5 text-left transition-colors hover:border-rule-strong hover:bg-sheet"
                  >
                    <span className="text-xs text-ink-muted">
                      {sample.genre}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="tabular-nums">{sampleWords} words</span>
                    </span>
                    <span className="mt-1 font-serif text-sm font-semibold text-ink group-hover:text-redline">
                      {sample.title}
                    </span>
                    <span className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                      {sample.summary}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Editorial grilling & length controls */}
        <aside
          aria-label="Editorial session settings"
          className="rounded-lg border border-rule bg-sheet p-5 lg:col-span-4 lg:sticky lg:top-20"
        >
          <h1
            className="font-serif text-[22px] font-semibold leading-snug tracking-tight text-ink sm:text-2xl"
            style={{ textWrap: 'balance' }}
          >
            Grill your draft before making it longer
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
            Redline pins sharp questions to weak passages, collects your answers, and weaves them into a deeper manuscript.
          </p>

          <hr className="my-4 border-rule" />

          {/* Genre / book type */}
          <div>
            <label htmlFor="book-genre" className="block text-xs font-semibold text-ink">
              Genre or format
            </label>
            <input
              id="book-genre"
              type="text"
              value={genre}
              onChange={(e) => onGenreChange(e.target.value)}
              placeholder="Literary fiction, memoir, non-fiction..."
              className="mt-1.5 w-full rounded-md border border-rule bg-paper/60 px-3 py-1.5 text-sm text-ink placeholder:text-ink-subtle focus:border-redline focus:bg-sheet focus:outline-none"
            />
          </div>

          {/* Editorial lens */}
          <div className="mt-4">
            <span className="block text-xs font-semibold text-ink">
              Grilling focus
            </span>
            <div className="mt-1.5 grid grid-cols-1 gap-1.5">
              {GRILL_LENS_OPTIONS.map((option) => {
                const selected = lens === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onLensChange(option.id)}
                    className={`cursor-pointer rounded-md border px-3 py-2 text-left transition-colors ${
                      selected
                        ? 'border-redline bg-redline-wash text-ink'
                        : 'border-rule bg-sheet text-ink-muted hover:border-rule-strong hover:text-ink'
                    }`}
                  >
                    <div className="text-[13px] font-medium text-ink">{option.label}</div>
                    <div className="mt-0.5 text-[11.5px] leading-snug text-ink-muted">
                      {option.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Intensity segmented control */}
          <div className="mt-4">
            <span className="block text-xs font-semibold text-ink">
              Editor toughness
            </span>
            <div
              role="group"
              aria-label="Editor toughness"
              className="mt-1.5 grid grid-cols-3 gap-1 rounded-md bg-rail p-1"
            >
              {GRILL_INTENSITY_OPTIONS.map((option) => {
                const selected = intensity === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onIntensityChange(option.id)}
                    className={`cursor-pointer whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors ${
                      selected
                        ? 'bg-sheet text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-[11.5px] leading-snug text-ink-subtle">
              {GRILL_INTENSITY_OPTIONS.find((o) => o.id === intensity)?.description}
            </p>
          </div>

          {/* Target length multiplier */}
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                Target length
              </span>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {wordCount > 0 ? `~${targetWords.toLocaleString()} words` : `${multiplier}× draft`}
              </span>
            </div>
            <div
              role="group"
              aria-label="Target expansion length"
              className="mt-1.5 grid grid-cols-3 gap-1 rounded-md bg-rail p-1"
            >
              {MULTIPLIER_OPTIONS.map((opt) => {
                const selected = multiplier === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onMultiplierChange(opt)}
                    className={`cursor-pointer whitespace-nowrap rounded px-2 py-1 font-mono text-xs font-medium tabular-nums transition-colors ${
                      selected
                        ? 'bg-sheet text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt}× longer
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="my-4 border-rule" />

          {/* Primary & secondary actions */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={onStartGrill}
              className="flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md bg-redline px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-redline-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isGrilling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {isGrilling ? 'Reading your draft...' : 'Grill this draft'}
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={onExpandDirectly}
              className="w-full cursor-pointer whitespace-nowrap rounded-md border border-rule bg-sheet px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-paper disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isExpanding ? 'Expanding...' : 'Skip grilling & expand directly'}
            </button>
            {wordCount > 0 && wordCount < 15 && (
              <p className="text-center text-xs text-ink-subtle">
                Add {15 - wordCount} more words to begin grilling.
              </p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
