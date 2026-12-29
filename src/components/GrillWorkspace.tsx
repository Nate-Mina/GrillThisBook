import { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  Loader2,
  SkipForward,
} from 'lucide-react';
import type { ExpansionMultiplier, GrillQuestion } from '../types';
import {
  buildHighlightedSegments,
  computeTargetWords,
  countWords,
} from '../utils/manuscript';

interface GrillWorkspaceProps {
  title: string;
  text: string;
  editorialBrief: string;
  questions: GrillQuestion[];
  activeQuestionId: string | null;
  multiplier: ExpansionMultiplier;
  roundNumber: number;
  isGrilling: boolean;
  isExpanding: boolean;
  error: string | null;
  onSelectQuestion: (id: string) => void;
  onUpdateAnswer: (id: string, answer: string) => void;
  onSkipQuestion: (id: string) => void;
  onRequestFollowUp: (id: string) => Promise<void>;
  onUpdateFollowUpAnswer: (questionId: string, followUpId: string, answer: string) => void;
  onMultiplierChange: (multiplier: ExpansionMultiplier) => void;
  onRegrill: () => void;
  onExpand: () => void;
  onEditDraft: () => void;
  onDismissError: () => void;
}

const MULTIPLIERS: ExpansionMultiplier[] = [1.5, 2, 3];

export function GrillWorkspace({
  title,
  text,
  editorialBrief,
  questions,
  activeQuestionId,
  multiplier,
  roundNumber,
  isGrilling,
  isExpanding,
  error,
  onSelectQuestion,
  onUpdateAnswer,
  onSkipQuestion,
  onRequestFollowUp,
  onUpdateFollowUpAnswer,
  onMultiplierChange,
  onRegrill,
  onExpand,
  onEditDraft,
  onDismissError,
}: GrillWorkspaceProps) {
  const [followUpLoadingId, setFollowUpLoadingId] = useState<string | null>(null);

  const activeIndex = Math.max(
    0,
    questions.findIndex((q) => q.id === activeQuestionId)
  );
  const activeQuestion = questions[activeIndex] ?? null;

  const segments = useMemo(
    () => buildHighlightedSegments(text, questions, activeQuestion?.id ?? null),
    [text, questions, activeQuestion?.id]
  );

  const draftWords = countWords(text);
  const targetWords = computeTargetWords(draftWords, multiplier);
  const answeredCount = questions.filter((q) => q.answer.trim().length > 0).length;
  const skippedCount = questions.filter((q) => q.status === 'skipped' && q.answer.trim().length === 0).length;
  const totalAnswerWords = questions.reduce(
    (sum, q) =>
      sum +
      countWords(q.answer) +
      q.followUps.reduce((fSum, f) => fSum + countWords(f.authorAnswer), 0),
    0
  );

  const handleAskFollowUp = async () => {
    if (!activeQuestion) return;
    setFollowUpLoadingId(activeQuestion.id);
    try {
      await onRequestFollowUp(activeQuestion.id);
    } finally {
      setFollowUpLoadingId(null);
    }
  };

  if (questions.length === 0) {
    return (
      <main className="mx-auto max-w-[760px] px-4 py-16 text-center sm:px-6">
        <h1 className="font-serif text-3xl font-semibold text-ink">
          {isGrilling ? 'Reading your manuscript...' : 'No grilling questions yet'}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-ink-muted">
          {isGrilling
            ? 'Your editor is marking thin passages, missed subtext, and expansion opportunities.'
            : 'Start from your draft and ask Redline to interrogate the chapter. Every question will anchor directly to a quoted passage.'}
        </p>
        {error && (
          <div
            role="alert"
            className="mx-auto mt-6 max-w-lg rounded-md border border-redline-border bg-redline-wash px-4 py-3 text-sm text-redline"
          >
            {error}
          </div>
        )}
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onEditDraft}
            className="cursor-pointer whitespace-nowrap rounded-md border border-rule bg-sheet px-4 py-2 text-sm font-medium text-ink hover:bg-paper"
          >
            Back to draft
          </button>
          {draftWords >= 15 && (
            <button
              type="button"
              disabled={isGrilling}
              onClick={onRegrill}
              className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md bg-redline px-4 py-2 text-sm font-semibold text-white hover:bg-redline-hover disabled:opacity-50"
            >
              {isGrilling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Grill current draft
            </button>
          )}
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

      {/* Unboxed editorial session summary bar */}
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4 border-b border-rule pb-4">
        <div>
          <h1 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
            {title || 'Untitled Draft'}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
            <span>Round {roundNumber}</span>
            <span aria-hidden="true">·</span>
            <span>
              {answeredCount} of {questions.length} answered
            </span>
            {skippedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{skippedCount} skipped</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{totalAnswerWords.toLocaleString()} words in author notes</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onEditDraft}
            className="cursor-pointer whitespace-nowrap text-xs font-medium text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            Edit draft text
          </button>
          <button
            type="button"
            disabled={isGrilling}
            onClick={onRegrill}
            className="cursor-pointer whitespace-nowrap text-xs font-medium text-redline underline underline-offset-4 hover:text-redline-hover disabled:opacity-45"
          >
            {isGrilling ? 'Regenerating...' : 'Fresh set of questions'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left: Annotated Manuscript Reader */}
        <section
          aria-label="Annotated manuscript"
          className="rounded-lg border border-rule bg-sheet lg:col-span-6"
        >
          <div className="flex items-center justify-between gap-4 border-b border-rule px-6 py-3.5">
            <span className="text-xs font-semibold text-ink">
              Manuscript with redlined passages
            </span>
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {draftWords.toLocaleString()} words
            </span>
          </div>
          <div className="max-h-[68vh] overflow-y-auto px-6 py-6 sm:px-8">
            <div className="whitespace-pre-wrap font-serif text-[16.5px] leading-[1.82] text-ink">
              {segments.map((seg, idx) => {
                if (!seg.questionId) {
                  return <span key={idx}>{seg.text}</span>;
                }
                const qIndex = questions.findIndex((q) => q.id === seg.questionId);
                const markClass =
                  seg.status === 'active'
                    ? 'redline-mark'
                    : seg.status === 'answered'
                    ? 'redline-mark-answered'
                    : 'redline-mark-inactive';

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSelectQuestion(seg.questionId!)}
                    title={`Jump to question ${qIndex + 1}`}
                    className={`${markClass} inline cursor-pointer text-left font-serif text-[16.5px] leading-[1.82]`}
                  >
                    {seg.text}
                    <sup className="ml-0.5 font-mono text-[10px] font-medium text-redline tabular-nums">
                      {qIndex + 1}
                    </sup>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 border-t border-rule px-6 py-2.5 text-xs text-ink-muted">
            <span>Click any underlined passage to open its question.</span>
          </div>
        </section>

        {/* Right: Active Interrogation Card */}
        <section
          aria-label="Editorial grilling questions"
          className="rounded-lg border border-rule bg-sheet lg:col-span-6"
        >
          {/* Editorial Brief */}
          {editorialBrief && (
            <div className="border-b border-rule bg-paper/70 px-6 py-4">
              <div className="text-xs font-semibold text-ink">Editor’s assessment</div>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                {editorialBrief}
              </p>
            </div>
          )}

          {/* Question Stepper Tabs */}
          <div
            role="tablist"
            aria-label="Grilling questions"
            className="flex items-center gap-1 overflow-x-auto border-b border-rule px-4 py-2.5 sm:px-6"
          >
            {questions.map((q, idx) => {
              const isSelected = activeQuestion?.id === q.id;
              const isAnswered = q.answer.trim().length > 0;
              const isSkipped = q.status === 'skipped' && !isAnswered;
              return (
                <button
                  key={q.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectQuestion(q.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-redline text-white'
                      : isAnswered
                      ? 'bg-sage-wash text-sage hover:bg-sage-border/40'
                      : isSkipped
                      ? 'bg-rail text-ink-subtle line-through'
                      : 'bg-paper text-ink hover:bg-rail'
                  }`}
                >
                  {isAnswered && !isSelected && (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>Q{idx + 1}</span>
                </button>
              );
            })}
          </div>

          {activeQuestion && (
            <div className="px-6 py-6 sm:px-8">
              {/* Unboxed metadata line */}
              <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span>
                  Question {activeIndex + 1} of {questions.length}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-medium text-redline">{activeQuestion.category}</span>
                </span>
                <span className="tabular-nums">
                  {activeQuestion.answer.trim().length > 0
                    ? 'Answered'
                    : activeQuestion.status === 'skipped'
                    ? 'Skipped'
                    : 'Unanswered'}
                </span>
              </div>

              {/* Anchored passage quote */}
              {activeQuestion.excerpt && (
                <div className="mt-4 rounded-md border border-rule bg-paper/70 px-4 py-3">
                  <p className="font-serif text-sm italic leading-relaxed text-ink">
                    “{activeQuestion.excerpt}”
                  </p>
                </div>
              )}

              {/* Critique */}
              <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                <strong className="font-semibold text-ink">Diagnosis:</strong>{' '}
                {activeQuestion.critique}
              </p>

              {/* Probing Question */}
              <h2
                className="mt-4 font-serif text-xl font-semibold leading-snug text-ink sm:text-[22px]"
                style={{ textWrap: 'balance' }}
              >
                {activeQuestion.question}
              </h2>

              <p className="mt-2 text-xs leading-relaxed text-ink-subtle">
                Why it matters: {activeQuestion.whyItMatters}
              </p>

              {/* Author answer textarea */}
              <div className="mt-5">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor={`answer-${activeQuestion.id}`}
                    className="text-xs font-semibold text-ink"
                  >
                    Your answer
                  </label>
                  <span className="font-mono text-xs text-ink-subtle tabular-nums">
                    {countWords(activeQuestion.answer)} words
                  </span>
                </div>
                <textarea
                  id={`answer-${activeQuestion.id}`}
                  value={activeQuestion.answer}
                  onChange={(e) => onUpdateAnswer(activeQuestion.id, e.target.value)}
                  placeholder="Be concrete. Give a physical detail, a specific line of dialogue, a hidden motive, a real event, or the exact objection a skeptic would raise..."
                  className="mt-2 min-h-[140px] w-full resize-y rounded-md border border-rule bg-sheet px-3.5 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:border-redline focus:outline-none"
                />
              </div>

              {/* Follow-up exchanges */}
              {activeQuestion.followUps.length > 0 && (
                <div className="mt-5 space-y-4 border-t border-rule pt-5">
                  {activeQuestion.followUps.map((fu) => (
                    <div key={fu.id} className="space-y-2">
                      <div className="flex items-start gap-2 text-sm font-medium text-ink">
                        <CornerDownRight
                          className="mt-0.5 h-4 w-4 shrink-0 text-redline"
                          aria-hidden="true"
                        />
                        <span className="font-serif text-base font-semibold leading-snug">
                          {fu.editorQuestion}
                        </span>
                      </div>
                      <label htmlFor={`followup-${fu.id}`} className="sr-only">
                        Follow-up answer
                      </label>
                      <textarea
                        id={`followup-${fu.id}`}
                        value={fu.authorAnswer}
                        onChange={(e) =>
                          onUpdateFollowUpAnswer(activeQuestion.id, fu.id, e.target.value)
                        }
                        placeholder="Answer the follow-up to push this beat even further..."
                        className="min-h-[84px] w-full resize-y rounded-md border border-rule bg-paper/50 px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:border-redline focus:bg-sheet focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Question-level actions */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      activeQuestion.answer.trim().length < 5 ||
                      followUpLoadingId === activeQuestion.id
                    }
                    onClick={handleAskFollowUp}
                    className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-rule bg-sheet px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-paper disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {followUpLoadingId === activeQuestion.id && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    Push deeper (follow-up)
                  </button>
                  <button
                    type="button"
                    onClick={() => onSkipQuestion(activeQuestion.id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-paper hover:text-ink"
                  >
                    <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                    Skip
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => onSelectQuestion(questions[activeIndex - 1].id)}
                    aria-label="Previous question"
                    className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-rule px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-paper disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex >= questions.length - 1}
                    onClick={() => onSelectQuestion(questions[activeIndex + 1].id)}
                    aria-label="Next question"
                    className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-rule px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-paper disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Expand trigger footer inside the interrogation panel */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-rule bg-paper/70 px-6 py-4">
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Expansion target length"
                className="flex items-center gap-1 rounded-md bg-rail p-1"
              >
                {MULTIPLIERS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={multiplier === m}
                    onClick={() => onMultiplierChange(m)}
                    className={`cursor-pointer whitespace-nowrap rounded px-2.5 py-1 font-mono text-xs font-medium tabular-nums transition-colors ${
                      multiplier === m
                        ? 'bg-sheet text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {m}×
                  </button>
                ))}
              </div>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                ~{targetWords.toLocaleString()} w
              </span>
            </div>

            <button
              type="button"
              disabled={isExpanding}
              onClick={onExpand}
              className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md bg-redline px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-redline-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isExpanding && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {isExpanding ? 'Expanding draft...' : 'Expand manuscript'}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
