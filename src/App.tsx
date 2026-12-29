import { useEffect, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { DraftWorkspace } from './components/DraftWorkspace';
import { GrillWorkspace } from './components/GrillWorkspace';
import { ExpandWorkspace } from './components/ExpandWorkspace';
import { HistoryView } from './components/HistoryView';
import { SAMPLE_BOOKS } from './data/samples';
import { requestFollowUp, requestGrill, streamExpansion } from './utils/api';
import { countWords } from './utils/manuscript';
import type {
  ExpansionMultiplier,
  GrillIntensity,
  GrillLens,
  ManuscriptState,
  RevisionSnapshot,
  SampleBook,
  WorkspaceTab,
} from './types';

const STORAGE_KEY = 'redline_manuscript_state_v1';

const DEFAULT_SAMPLE = SAMPLE_BOOKS[0];

function createInitialState(): ManuscriptState {
  return {
    title: DEFAULT_SAMPLE.title,
    genre: DEFAULT_SAMPLE.genre,
    text: DEFAULT_SAMPLE.text,
    lens: DEFAULT_SAMPLE.lens,
    intensity: 'rigorous',
    multiplier: 2,
    editorialBrief: '',
    questions: [],
    expandedText: '',
    lastExpansionNotes: '',
    revisions: [],
    activeTab: 'draft',
    activeQuestionId: null,
    roundNumber: 1,
  };
}

function loadStoredState(): ManuscriptState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<ManuscriptState>;
    if (typeof parsed.text !== 'string') return createInitialState();
    return {
      ...createInitialState(),
      ...parsed,
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      revisions: Array.isArray(parsed.revisions) ? parsed.revisions : [],
    };
  } catch {
    return createInitialState();
  }
}

export default function App() {
  const [state, setState] = useState<ManuscriptState>(() => loadStoredState());
  const [view, setView] = useState<WorkspaceTab | 'history'>(() => state.activeTab || 'draft');
  const [editorialDirection, setEditorialDirection] = useState('');
  const [isGrilling, setIsGrilling] = useState(false);
  const [isExpanding, setIsExpanding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const expandAbortRef = useRef<AbortController | null>(null);
  const streamedRef = useRef('');

  useEffect(() => {
    try {
      const toStore: ManuscriptState = {
        ...state,
        activeTab: view === 'history' ? state.activeTab : view,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
    } catch {
      // Ignore quota errors
    }
  }, [state, view]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const handleLoadSample = (sample: SampleBook) => {
    setError(null);
    setState((prev) => ({
      ...prev,
      title: sample.title,
      genre: sample.genre,
      text: sample.text,
      lens: sample.lens,
      editorialBrief: '',
      questions: [],
      expandedText: '',
      activeQuestionId: null,
      roundNumber: 1,
    }));
    showToast(`Loaded "${sample.title}"`);
  };

  const handleClearDraft = () => {
    setError(null);
    setState((prev) => ({
      ...prev,
      title: '',
      text: '',
      editorialBrief: '',
      questions: [],
      expandedText: '',
      activeQuestionId: null,
      roundNumber: 1,
    }));
  };

  const handleStartGrill = async () => {
    setError(null);
    if (countWords(state.text) < 15) {
      setError('Paste at least 15 words of your draft before starting a grilling session.');
      setView('draft');
      return;
    }

    setIsGrilling(true);
    try {
      const payload = await requestGrill({
        title: state.title || 'Untitled Draft',
        genre: state.genre || 'General',
        text: state.text,
        lens: state.lens,
        intensity: state.intensity,
        roundNumber: state.roundNumber,
      });

      setState((prev) => ({
        ...prev,
        editorialBrief: payload.editorialBrief,
        questions: payload.questions,
        activeQuestionId: payload.questions[0]?.id ?? null,
      }));
      setView('grill');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not grill this draft.');
    } finally {
      setIsGrilling(false);
    }
  };

  const handleUpdateAnswer = (id: string, answer: string) => {
    setState((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === id
          ? {
              ...q,
              answer,
              status: answer.trim().length > 0 ? 'answered' : 'pending',
            }
          : q
      ),
    }));
  };

  const handleSkipQuestion = (id: string) => {
    setState((prev) => {
      const idx = prev.questions.findIndex((q) => q.id === id);
      const next = prev.questions[idx + 1]?.id ?? id;
      return {
        ...prev,
        activeQuestionId: next,
        questions: prev.questions.map((q) =>
          q.id === id
            ? { ...q, status: q.answer.trim().length > 0 ? 'answered' : 'skipped' }
            : q
        ),
      };
    });
  };

  const handleRequestFollowUp = async (id: string) => {
    const target = state.questions.find((q) => q.id === id);
    if (!target || !target.answer.trim()) return;
    setError(null);
    try {
      const followUpQuestion = await requestFollowUp({
        text: state.text,
        excerpt: target.excerpt,
        question: target.question,
        answer: target.answer,
      });
      setState((prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === id
            ? {
                ...q,
                followUps: [
                  ...q.followUps,
                  {
                    id: `fu-${Date.now()}`,
                    editorQuestion: followUpQuestion,
                    authorAnswer: '',
                  },
                ],
              }
            : q
        ),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate a follow-up question.');
    }
  };

  const handleUpdateFollowUpAnswer = (
    questionId: string,
    followUpId: string,
    answer: string
  ) => {
    setState((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === questionId
          ? {
              ...q,
              followUps: q.followUps.map((f) =>
                f.id === followUpId ? { ...f, authorAnswer: answer } : f
              ),
            }
          : q
      ),
    }));
  };

  const handleStopExpansion = () => {
    expandAbortRef.current?.abort();
    expandAbortRef.current = null;
    setIsExpanding(false);
    showToast('Stopped expansion');
  };

  const handleExpand = async () => {
    setError(null);
    const sourceWords = countWords(state.text);
    if (sourceWords < 15) {
      setError('Add at least 15 words of manuscript before expanding.');
      setView('draft');
      return;
    }

    expandAbortRef.current?.abort();
    const controller = new AbortController();
    expandAbortRef.current = controller;
    streamedRef.current = '';

    setIsExpanding(true);
    setView('expand');
    setState((prev) => ({ ...prev, expandedText: '' }));

    const snapshotTitle = state.title.trim() || 'Untitled Draft';
    const snapshotOriginal = state.text;
    const snapshotAnsweredCount = state.questions.filter(
      (q) => q.answer.trim().length > 0
    ).length;
    const snapshotRound = state.roundNumber;
    const snapshotMultiplier = state.multiplier;

    try {
      await streamExpansion(
        {
          title: snapshotTitle,
          genre: state.genre || 'General',
          text: state.text,
          multiplier: state.multiplier,
          questions: state.questions,
          editorialDirection,
        },
        {
          onChunk: (chunk) => {
            streamedRef.current += chunk;
            const currentText = streamedRef.current;
            setState((prev) => ({ ...prev, expandedText: currentText }));
          },
          onDone: () => {
            const finalText = streamedRef.current.trim();
            if (finalText) {
              const rev: RevisionSnapshot = {
                id: `rev-${Date.now()}`,
                label: `${snapshotTitle} — Round ${snapshotRound} (${snapshotMultiplier}×)`,
                createdAt: new Date().toISOString(),
                sourceWords,
                expandedWords: countWords(finalText),
                multiplierTarget: snapshotMultiplier,
                answeredCount: snapshotAnsweredCount,
                originalText: snapshotOriginal,
                expandedText: finalText,
                editorNotes: editorialDirection,
              };
              setState((prev) => ({
                ...prev,
                expandedText: finalText,
                revisions: [rev, ...prev.revisions].slice(0, 20),
              }));
            }
            setIsExpanding(false);
            expandAbortRef.current = null;
          },
          onError: (msg) => {
            setError(msg);
            setIsExpanding(false);
            expandAbortRef.current = null;
          },
        },
        controller.signal
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError(err instanceof Error ? err.message : 'Expansion failed.');
      setIsExpanding(false);
      expandAbortRef.current = null;
    }
  };

  const handlePromoteToDraft = () => {
    if (!state.expandedText.trim()) return;
    setState((prev) => ({
      ...prev,
      text: prev.expandedText,
      expandedText: '',
      questions: [],
      editorialBrief: '',
      activeQuestionId: null,
      roundNumber: prev.roundNumber + 1,
    }));
    setEditorialDirection('');
    setView('draft');
    showToast(`Promoted to Round ${state.roundNumber + 1} draft`);
  };

  const handleRestoreRevision = (rev: RevisionSnapshot) => {
    setState((prev) => ({
      ...prev,
      text: rev.originalText,
      expandedText: rev.expandedText,
      multiplier: rev.multiplierTarget,
    }));
    setView('expand');
    showToast('Restored revision snapshot');
  };

  const handleDeleteRevision = (id: string) => {
    setState((prev) => ({
      ...prev,
      revisions: prev.revisions.filter((r) => r.id !== id),
    }));
  };

  // Context-aware single primary CTA in the TopBar
  const wordCount = countWords(state.text);
  let primaryLabel = 'Grill draft';
  let primaryDisabled = wordCount < 15;
  let onPrimaryAction: () => void = handleStartGrill;

  if (view === 'grill' && state.questions.length > 0) {
    primaryLabel = isExpanding ? 'Expanding...' : 'Expand manuscript';
    primaryDisabled = isExpanding || wordCount < 15;
    onPrimaryAction = handleExpand;
  } else if (view === 'expand' && state.expandedText.trim().length > 0) {
    primaryLabel = 'Grill again';
    primaryDisabled = isExpanding;
    onPrimaryAction = handlePromoteToDraft;
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <TopBar
        activeTab={view}
        onTabChange={(tab) => {
          setError(null);
          setView(tab);
        }}
        revisionCount={state.revisions.length}
        isBusy={isGrilling || isExpanding}
        primaryLabel={primaryLabel}
        primaryDisabled={primaryDisabled}
        onPrimaryAction={onPrimaryAction}
      />

      {view === 'draft' && (
        <DraftWorkspace
          title={state.title}
          genre={state.genre}
          text={state.text}
          lens={state.lens}
          intensity={state.intensity}
          multiplier={state.multiplier}
          roundNumber={state.roundNumber}
          isGrilling={isGrilling}
          isExpanding={isExpanding}
          error={error}
          onTitleChange={(title) => setState((prev) => ({ ...prev, title }))}
          onGenreChange={(genre) => setState((prev) => ({ ...prev, genre }))}
          onTextChange={(text) => setState((prev) => ({ ...prev, text }))}
          onLensChange={(lens: GrillLens) => setState((prev) => ({ ...prev, lens }))}
          onIntensityChange={(intensity: GrillIntensity) =>
            setState((prev) => ({ ...prev, intensity }))
          }
          onMultiplierChange={(multiplier: ExpansionMultiplier) =>
            setState((prev) => ({ ...prev, multiplier }))
          }
          onLoadSample={handleLoadSample}
          onClearDraft={handleClearDraft}
          onStartGrill={handleStartGrill}
          onExpandDirectly={handleExpand}
          onDismissError={() => setError(null)}
        />
      )}

      {view === 'grill' && (
        <GrillWorkspace
          title={state.title}
          text={state.text}
          editorialBrief={state.editorialBrief}
          questions={state.questions}
          activeQuestionId={state.activeQuestionId}
          multiplier={state.multiplier}
          roundNumber={state.roundNumber}
          isGrilling={isGrilling}
          isExpanding={isExpanding}
          error={error}
          onSelectQuestion={(id) => setState((prev) => ({ ...prev, activeQuestionId: id }))}
          onUpdateAnswer={handleUpdateAnswer}
          onSkipQuestion={handleSkipQuestion}
          onRequestFollowUp={handleRequestFollowUp}
          onUpdateFollowUpAnswer={handleUpdateFollowUpAnswer}
          onMultiplierChange={(multiplier) => setState((prev) => ({ ...prev, multiplier }))}
          onRegrill={handleStartGrill}
          onExpand={handleExpand}
          onEditDraft={() => setView('draft')}
          onDismissError={() => setError(null)}
        />
      )}

      {view === 'expand' && (
        <ExpandWorkspace
          title={state.title}
          originalText={state.text}
          expandedText={state.expandedText}
          questions={state.questions}
          multiplier={state.multiplier}
          editorialDirection={editorialDirection}
          isExpanding={isExpanding}
          error={error}
          onExpandedTextChange={(expandedText) =>
            setState((prev) => ({ ...prev, expandedText }))
          }
          onMultiplierChange={(multiplier) => setState((prev) => ({ ...prev, multiplier }))}
          onDirectionChange={setEditorialDirection}
          onReExpand={handleExpand}
          onStopExpansion={handleStopExpansion}
          onPromoteToDraft={handlePromoteToDraft}
          onBackToGrill={() => setView('grill')}
          onDismissError={() => setError(null)}
        />
      )}

      {view === 'history' && (
        <HistoryView
          revisions={state.revisions}
          onRestore={handleRestoreRevision}
          onDelete={handleDeleteRevision}
          onBackToDraft={() => setView('draft')}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-4 right-4 z-40 rounded-md bg-ink px-4 py-2.5 text-center text-xs font-medium text-white shadow-md sm:left-auto sm:right-5 sm:text-left"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
