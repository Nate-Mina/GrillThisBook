export type GrillLens =
  | 'plot_pacing'
  | 'character_motivation'
  | 'world_sensory'
  | 'argument_evidence';

export type GrillIntensity = 'rigorous' | 'ruthless' | 'structural';

export type ExpansionMultiplier = 1.5 | 2 | 3;

export type WorkspaceTab = 'draft' | 'grill' | 'expand';

export type CompareMode = 'side_by_side' | 'diff' | 'expanded_only';

export type QuestionStatus = 'pending' | 'answered' | 'skipped';

export interface FollowUpExchange {
  id: string;
  editorQuestion: string;
  authorAnswer: string;
}

export interface GrillQuestion {
  id: string;
  category: string;
  excerpt: string;
  critique: string;
  question: string;
  whyItMatters: string;
  answer: string;
  status: QuestionStatus;
  followUps: FollowUpExchange[];
}

export interface RevisionSnapshot {
  id: string;
  label: string;
  createdAt: string;
  sourceWords: number;
  expandedWords: number;
  multiplierTarget: ExpansionMultiplier;
  answeredCount: number;
  originalText: string;
  expandedText: string;
  editorNotes: string;
}

export interface ManuscriptState {
  title: string;
  genre: string;
  text: string;
  lens: GrillLens;
  intensity: GrillIntensity;
  multiplier: ExpansionMultiplier;
  editorialBrief: string;
  questions: GrillQuestion[];
  expandedText: string;
  lastExpansionNotes: string;
  revisions: RevisionSnapshot[];
  activeTab: WorkspaceTab;
  activeQuestionId: string | null;
  roundNumber: number;
}

export interface SampleBook {
  id: string;
  title: string;
  genre: string;
  lens: GrillLens;
  summary: string;
  text: string;
}

export const GRILL_LENS_OPTIONS: Array<{
  id: GrillLens;
  label: string;
  description: string;
}> = [
  {
    id: 'plot_pacing',
    label: 'Plot & Pacing',
    description: 'Stakes, scene turns, rushed transitions, and unanswered tension.',
  },
  {
    id: 'character_motivation',
    label: 'Character & Depth',
    description: 'Desires, contradictions, subtext, and emotional consequences.',
  },
  {
    id: 'world_sensory',
    label: 'World & Atmosphere',
    description: 'Physical grounding, sensory specificity, and setting pressure.',
  },
  {
    id: 'argument_evidence',
    label: 'Argument & Proof',
    description: 'Weak claims, missing counterarguments, and concrete examples.',
  },
];

export const GRILL_INTENSITY_OPTIONS: Array<{
  id: GrillIntensity;
  label: string;
  description: string;
}> = [
  {
    id: 'rigorous',
    label: 'Rigorous',
    description: 'Direct developmental notes that expose vague spots and ask for concrete detail.',
  },
  {
    id: 'ruthless',
    label: 'Ruthless',
    description: 'Unforgiving line-editor scrutiny targeting clichés, shortcuts, and soft stakes.',
  },
  {
    id: 'structural',
    label: 'Structural',
    description: 'Macro-level interrogation of chapter architecture, causality, and missing scenes.',
  },
];
