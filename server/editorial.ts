import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-helium';

export interface GrillInput {
  title?: unknown;
  genre?: unknown;
  text?: unknown;
  lens?: unknown;
  intensity?: unknown;
  roundNumber?: unknown;
}

export interface FollowUpInput {
  excerpt?: unknown;
  question?: unknown;
  answer?: unknown;
  text?: unknown;
}

export interface ExpandInput {
  title?: unknown;
  genre?: unknown;
  text?: unknown;
  multiplier?: unknown;
  questions?: unknown;
  editorialDirection?: unknown;
}

export interface ApiErrorResult {
  status: number;
  message: string;
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Open Settings > Secrets to attach your API key.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function formatApiError(err: unknown): ApiErrorResult {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: raw };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|\b403\b/i.test(raw)) {
    return {
      status: 403,
      message: 'Your Gemini API key was rejected. Check it in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|\b429\b|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'API quota reached. Wait a moment or check your billing key in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'The editorial service encountered an unexpected error.',
  };
}

export function countWordsServer(text: string): number {
  const cleaned = text.replace(/[#*_`>~—–]/g, ' ').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

const LENS_INSTRUCTIONS: Record<string, string> = {
  plot_pacing:
    'Focus on plot logic, causality, skipped transitions, stakes, pacing bottlenecks, scene turns, and moments where events happen too easily without friction.',
  character_motivation:
    'Focus on character desires, contradictions, hidden agendas, relationship history, emotional evasion, subtext in dialogue, and the real cost of decisions.',
  world_sensory:
    'Focus on physical setting, spatial layout, concrete sensory detail (sound, smell, texture, light), atmosphere, period or professional specificity, and mood.',
  argument_evidence:
    'Focus on unsupported claims, missing counterarguments, vague abstractions, absent case studies or data, logical leaps, and where a skeptical reader would push back.',
};

const INTENSITY_INSTRUCTIONS: Record<string, string> = {
  rigorous:
    'Adopt the tone of a sharp, constructive developmental editor at a respected publishing house. Be direct and specific, never flattering or vague.',
  ruthless:
    'Adopt the tone of an unforgiving senior editor who rejects clichés, summary shortcuts, and unearned emotion. Challenge weak phrasing head-on and demand concrete specifics.',
  structural:
    'Adopt the tone of a big-picture book architect. Interrogate how scenes, chapters, or arguments fit together, what major beat is missing, and where the book should breathe.',
};

export async function runGrill(body: GrillInput) {
  const title = typeof body.title === 'string' ? body.title.trim() : 'Untitled Draft';
  const genre = typeof body.genre === 'string' ? body.genre.trim() : 'General';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const lens = typeof body.lens === 'string' ? body.lens : 'character_motivation';
  const intensity = typeof body.intensity === 'string' ? body.intensity : 'rigorous';
  const roundNumber = Number.isFinite(Number(body.roundNumber)) ? Number(body.roundNumber) : 1;

  const wordCount = countWordsServer(text);
  if (wordCount < 15) {
    return {
      ok: false as const,
      status: 400,
      error: 'Paste at least 15 words of your book or chapter before requesting a grilling.',
    };
  }

  const lensGuide = LENS_INSTRUCTIONS[lens] ?? LENS_INSTRUCTIONS.character_motivation;
  const intensityGuide = INTENSITY_INSTRUCTIONS[intensity] ?? INTENSITY_INSTRUCTIONS.rigorous;
  const targetQuestionCount = wordCount > 800 ? 7 : wordCount > 250 ? 6 : 5;

  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: MODEL,
    store: false,
    system_instruction: [
      'You are Redline, a world-class developmental book editor conducting an interrogation ("grilling") of an author’s draft so the author can supply richer material and lengthen the manuscript meaningfully.',
      intensityGuide,
      lensGuide,
      'Rules:',
      '- Every single question MUST anchor to a real, verbatim short excerpt (6 to 22 words) copied directly from the manuscript text.',
      '- Never ask generic writing-workshop fluff like "Tell me more about this." Ask razor-sharp, concrete questions that force the author to invent real scenes, memories, facts, friction, sensory details, or dialogue.',
      '- For each item, include a terse diagnostic critique (1 sentence explaining what is currently thin, skipped, or questionable), the probing question itself (1-2 sharp sentences), and whyItMatters (1 crisp sentence explaining how answering it deepens and lengthens the book).',
      '- Also provide a 2-sentence editorialBrief summarizing the draft’s biggest opportunity for expansion.',
      roundNumber > 1
        ? '- This is a follow-up revision round. Push deeper into subtler gaps, secondary beats, and implications rather than surface fixes.'
        : '',
    ]
      .filter(Boolean)
      .join('\n'),
    input: [
      `Book / Chapter Title: ${title}`,
      `Genre / Mode: ${genre}`,
      `Round: ${roundNumber}`,
      `Word Count: ${wordCount}`,
      '',
      'MANUSCRIPT:',
      '"""',
      text.slice(0, 48000),
      '"""',
      '',
      `Return ${targetQuestionCount} sharply targeted grilling questions in JSON.`,
    ].join('\n'),
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          editorialBrief: {
            type: 'string',
            description:
              'A sharp 2-sentence assessment of where this draft is thin and how expanding it will elevate the book.',
          },
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                category: {
                  type: 'string',
                  description:
                    'Concise 1-2 word editorial category such as Subtext, Missing Scene, Stakes, Sensory Anchor, Counterargument, or Pacing Gap.',
                },
                excerpt: {
                  type: 'string',
                  description: 'Exact verbatim quote (6-22 words) copied directly from the manuscript.',
                },
                critique: {
                  type: 'string',
                  description:
                    'One crisp sentence diagnosing why this passage feels thin, rushed, or unconvincing.',
                },
                question: {
                  type: 'string',
                  description:
                    'The direct, probing editorial question demanding concrete specifics from the author.',
                },
                whyItMatters: {
                  type: 'string',
                  description:
                    'One sentence on how the author’s answer will enrich and lengthen the draft.',
                },
              },
              required: ['category', 'excerpt', 'critique', 'question', 'whyItMatters'],
            },
          },
        },
        required: ['editorialBrief', 'questions'],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The editor returned an empty response. Please try again.');
  }

  const parsed = JSON.parse(rawText) as {
    editorialBrief?: string;
    questions?: Array<{
      category?: string;
      excerpt?: string;
      critique?: string;
      question?: string;
      whyItMatters?: string;
    }>;
  };

  const questions = (parsed.questions ?? []).map((q, idx) => ({
    id: `q-${Date.now()}-${idx}`,
    category: String(q.category || 'Editorial Note').trim(),
    excerpt: String(q.excerpt || '').trim(),
    critique: String(q.critique || '').trim(),
    question: String(q.question || '').trim(),
    whyItMatters: String(q.whyItMatters || '').trim(),
    answer: '',
    status: 'pending' as const,
    followUps: [],
  }));

  if (questions.length === 0) {
    throw new Error('No editorial questions were generated. Please try again.');
  }

  return {
    ok: true as const,
    data: {
      editorialBrief: String(parsed.editorialBrief || '').trim(),
      questions,
    },
  };
}

export async function runFollowUp(body: FollowUpInput) {
  const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : '';
  const originalQuestion = typeof body.question === 'string' ? body.question.trim() : '';
  const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
  const manuscript = typeof body.text === 'string' ? body.text.trim() : '';

  if (!answer) {
    return {
      ok: false as const,
      status: 400,
      error: 'Write an answer first so the editor can push deeper.',
    };
  }

  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: MODEL,
    store: false,
    system_instruction:
      'You are a sharp developmental book editor reacting to an author’s answer during a grilling session. Acknowledge nothing with flattery. Spot what is STILL vague, unearned, or interesting in their answer, and return ONE razor-sharp follow-up question (1-2 sentences) that pulls out one concrete scene beat, physical detail, line of dialogue, or specific example.',
    input: [
      manuscript ? `Context excerpt from draft:\n"""\n${manuscript.slice(0, 4000)}\n"""\n` : '',
      excerpt ? `Anchored passage: "${excerpt}"` : '',
      `Your earlier question: ${originalQuestion}`,
      `Author's answer: ${answer}`,
      '',
      'Ask one tough, specific follow-up question. Output only the question itself.',
    ]
      .filter(Boolean)
      .join('\n'),
    generation_config: {
      thinking_level: 'low',
    },
  });

  const followUp = interaction.output_text?.trim();
  if (!followUp) {
    throw new Error('Could not generate a follow-up question.');
  }

  return {
    ok: true as const,
    data: { followUp },
  };
}

export function prepareExpansionRequest(body: ExpandInput) {
  const title = typeof body.title === 'string' ? body.title.trim() : 'Untitled Draft';
  const genre = typeof body.genre === 'string' ? body.genre.trim() : 'General';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const multiplier = [1.5, 2, 3].includes(Number(body.multiplier)) ? Number(body.multiplier) : 2;
  const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
  const editorialDirection =
    typeof body.editorialDirection === 'string' ? body.editorialDirection.trim() : '';

  const sourceWords = countWordsServer(text);
  if (sourceWords < 15) {
    return {
      ok: false as const,
      status: 400,
      error: 'Add at least 15 words of manuscript before expanding.',
    };
  }

  const targetWords = Math.round(sourceWords * multiplier);
  const qaDigest = rawQuestions
    .filter(
      (q: Record<string, unknown>) => typeof q?.answer === 'string' && q.answer.trim().length > 0
    )
    .map((q: Record<string, unknown>, idx: number) => {
      const followUps = Array.isArray(q.followUps)
        ? q.followUps
            .filter(
              (f: Record<string, unknown>) =>
                typeof f?.authorAnswer === 'string' && f.authorAnswer.trim().length > 0
            )
            .map(
              (f: Record<string, unknown>) =>
                `  Follow-up Q: ${String(f.editorQuestion || '')}\n  Follow-up A: ${String(
                  f.authorAnswer || ''
                ).trim()}`
            )
            .join('\n')
        : '';
      return [
        `[${idx + 1}] ${String(q.category || 'Note')} — Passage: "${String(q.excerpt || '')}"`,
        `Q: ${String(q.question || '')}`,
        `A: ${String(q.answer || '').trim()}`,
        followUps,
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');

  const systemInstruction = [
    'You are a master literary ghostwriter and developmental editor expanding an author’s book draft.',
    'Your task is to lengthen the draft substantially — NOT with filler, fluff, or purple adjectives — but by dramatizing beats, unpacking subtext, adding concrete sensory grounding, expanding dialogue exchanges, exploring consequences, and weaving in EVERY detail from the author’s grilling answers.',
    `Target length: approximately ${targetWords} words (${multiplier}× the original ${sourceWords} words). Do not fall short by more than 10% and do not truncate the ending.`,
    'Preserve the author’s voice, tense, point of view, character names, and structural rhythm. Keep the chapter heading/title if present.',
    'Output ONLY the expanded manuscript prose in clean paragraphs separated by blank lines. Do NOT include any preamble, commentary, word-count notes, or markdown code fences.',
  ].join('\n');

  const prompt = [
    `Title: ${title}`,
    `Genre: ${genre}`,
    `Original length: ${sourceWords} words`,
    `Target length: ~${targetWords} words (${multiplier}× longer)`,
    editorialDirection ? `Extra direction from author: ${editorialDirection}` : '',
    '',
    'ORIGINAL MANUSCRIPT:',
    '"""',
    text.slice(0, 48000),
    '"""',
    '',
    qaDigest
      ? `AUTHOR’S GRILLING ANSWERS (integrate every single concrete detail naturally into the expanded prose):\n\n${qaDigest}`
      : 'No grilling answers were provided. Expand thoughtfully by deepening existing scenes, sensory detail, pacing, dialogue beats, and argument clarity without changing the author’s intent.',
    '',
    `Write the full expanded manuscript now (aiming for ~${targetWords} words).`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    ok: true as const,
    targetWords,
    systemInstruction,
    prompt,
  };
}

export async function runExpansionStream(
  systemInstruction: string,
  prompt: string,
  targetWords: number,
  emit: (event: string, data: Record<string, unknown>) => void
) {
  const ai = getGeminiClient();
  const stream = await ai.interactions.create({
    model: MODEL,
    store: false,
    stream: true,
    system_instruction: systemInstruction,
    input: prompt,
    generation_config: {
      thinking_level: 'low',
    },
  });

  for await (const event of stream) {
    if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
      emit('chunk', { text: event.delta.text });
    }
  }

  emit('done', { targetWords });
}
