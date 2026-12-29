import type { GrillQuestion } from '../types';

export interface ExpansionMetrics {
  originalWords: number;
  expandedWords: number;
  addedWords: number;
  ratio: number;
  percentIncrease: number;
  formattedRatio: string;
  formattedDelta: string;
}

export interface TextSegment {
  text: string;
  questionId: string | null;
  status: 'plain' | 'active' | 'pending' | 'answered' | 'skipped';
}

export interface DiffBlock {
  id: string;
  kind: 'unchanged' | 'expanded' | 'added';
  originalParagraph: string;
  expandedParagraph: string;
  originalWords: number;
  expandedWords: number;
}

/**
 * Counts words reliably across prose, markdown syntax, smart quotes, and dashes.
 */
export function countWords(text: string): number {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>~]/g, ' ')
    .replace(/[—–]+/g, ' ')
    .trim();

  if (!cleaned) {
    return 0;
  }

  return cleaned.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

/**
 * Estimates reading time at ~238 words per minute (average adult prose pace).
 */
export function estimateReadingMinutes(wordCount: number): number {
  if (wordCount <= 0) {
    return 0;
  }
  return Math.max(1, Math.round(wordCount / 238));
}

/**
 * Computes expansion statistics between an original and expanded manuscript.
 */
export function computeExpansionMetrics(
  originalWords: number,
  expandedWords: number
): ExpansionMetrics {
  const safeOriginal = Math.max(0, originalWords);
  const safeExpanded = Math.max(0, expandedWords);
  const addedWords = safeExpanded - safeOriginal;
  const ratio = safeOriginal > 0 ? safeExpanded / safeOriginal : safeExpanded > 0 ? 1 : 0;
  const percentIncrease =
    safeOriginal > 0 ? Math.round(((safeExpanded - safeOriginal) / safeOriginal) * 100) : 0;

  return {
    originalWords: safeOriginal,
    expandedWords: safeExpanded,
    addedWords,
    ratio,
    percentIncrease,
    formattedRatio: safeOriginal > 0 ? `${ratio.toFixed(1)}×` : '—',
    formattedDelta:
      addedWords > 0
        ? `+${addedWords.toLocaleString()}`
        : addedWords.toLocaleString(),
  };
}

/**
 * Computes target word count for an expansion multiplier.
 */
export function computeTargetWords(currentWords: number, multiplier: number): number {
  if (currentWords <= 0) {
    return 0;
  }
  return Math.round(currentWords * multiplier);
}

/**
 * Splits prose into clean non-empty paragraphs preserving blank-line separation.
 */
export function splitIntoParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Extracts a usable title from the first line if it looks like a heading.
 */
export function extractChapterTitle(text: string): string | null {
  const firstLine = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);

  if (!firstLine) {
    return null;
  }

  const stripped = firstLine.replace(/^#+\s*/, '').trim();
  if (
    stripped.length <= 72 &&
    (/^(chapter|part|prologue|epilogue|section|act)\b/i.test(stripped) ||
      /^#+\s+/.test(firstLine))
  ) {
    return stripped;
  }

  return null;
}

/**
 * Normalizes an uploaded plain-text or markdown file into a title and body.
 */
export function parseUploadedTextFile(
  filename: string,
  content: string
): { title: string; text: string } {
  const normalizedText = content.replace(/\r\n/g, '\n').trim();
  const detectedTitle = extractChapterTitle(normalizedText);
  const fallbackTitle = filename
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim();

  return {
    title: detectedTitle || fallbackTitle || 'Untitled Draft',
    text: normalizedText,
  };
}

/**
 * Finds the start and end character offsets for an excerpt inside a manuscript,
 * tolerating curly quotes, whitespace differences, and case differences.
 */
export function findQuoteRange(
  manuscript: string,
  excerpt: string
): { start: number; end: number } | null {
  const trimmedExcerpt = excerpt.trim().replace(/^[“"']+|[”"']+$/g, '').trim();
  if (!manuscript || !trimmedExcerpt) {
    return null;
  }

  const exactIndex = manuscript.indexOf(trimmedExcerpt);
  if (exactIndex !== -1) {
    return { start: exactIndex, end: exactIndex + trimmedExcerpt.length };
  }

  // Case-insensitive exact search
  const lowerIdx = manuscript.toLowerCase().indexOf(trimmedExcerpt.toLowerCase());
  if (lowerIdx !== -1) {
    return { start: lowerIdx, end: lowerIdx + trimmedExcerpt.length };
  }

  // Flexible whitespace & quote normalization mapping back to original indices
  const normalizeChar = (ch: string): string => {
    if (ch === '“' || ch === '”') return '"';
    if (ch === '‘' || ch === '’') return "'";
    if (/\s/.test(ch)) return ' ';
    return ch.toLowerCase();
  };

  let normText = '';
  const origIndices: number[] = [];
  let prevSpace = false;
  for (let i = 0; i < manuscript.length; i++) {
    const ch = normalizeChar(manuscript[i]);
    if (ch === ' ') {
      if (!prevSpace) {
        normText += ' ';
        origIndices.push(i);
        prevSpace = true;
      }
    } else {
      normText += ch;
      origIndices.push(i);
      prevSpace = false;
    }
  }

  const normExcerpt = trimmedExcerpt
    .split('')
    .map(normalizeChar)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

  const normMatch = normText.indexOf(normExcerpt);
  if (normMatch === -1) {
    // Try matching the first 6 words as a graceful anchor fallback
    const headWords = normExcerpt.split(' ').slice(0, 6).join(' ');
    if (headWords.length >= 16) {
      const headMatch = normText.indexOf(headWords);
      if (headMatch !== -1) {
        const start = origIndices[headMatch];
        const endPos = Math.min(origIndices.length - 1, headMatch + headWords.length - 1);
        return { start, end: origIndices[endPos] + 1 };
      }
    }
    return null;
  }

  const start = origIndices[normMatch];
  const endPos = Math.min(origIndices.length - 1, normMatch + normExcerpt.length - 1);
  return { start, end: origIndices[endPos] + 1 };
}

/**
 * Splits a manuscript into non-overlapping highlighted segments for safe React rendering.
 */
export function buildHighlightedSegments(
  manuscript: string,
  questions: GrillQuestion[],
  activeQuestionId: string | null
): TextSegment[] {
  if (!manuscript) {
    return [];
  }

  const ranges: Array<{
    start: number;
    end: number;
    questionId: string;
    status: TextSegment['status'];
  }> = [];

  for (const q of questions) {
    const found = findQuoteRange(manuscript, q.excerpt);
    if (found) {
      ranges.push({
        start: found.start,
        end: found.end,
        questionId: q.id,
        status: q.id === activeQuestionId ? 'active' : q.status,
      });
    }
  }

  // Prioritize active highlight first when resolving overlaps
  ranges.sort((a, b) => {
    if (a.status === 'active' && b.status !== 'active') return -1;
    if (b.status === 'active' && a.status !== 'active') return 1;
    return a.start - b.start;
  });

  const accepted: typeof ranges = [];
  for (const candidate of ranges) {
    const overlaps = accepted.some(
      (existing) => candidate.start < existing.end && candidate.end > existing.start
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }

  accepted.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const item of accepted) {
    if (item.start > cursor) {
      segments.push({
        text: manuscript.slice(cursor, item.start),
        questionId: null,
        status: 'plain',
      });
    }
    segments.push({
      text: manuscript.slice(item.start, item.end),
      questionId: item.questionId,
      status: item.status,
    });
    cursor = item.end;
  }

  if (cursor < manuscript.length) {
    segments.push({
      text: manuscript.slice(cursor),
      questionId: null,
      status: 'plain',
    });
  }

  return segments;
}

/**
 * Computes word-overlap similarity between two paragraphs (0..1) using Jaccard index on normalized tokens.
 */
function paragraphSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2)
    );

  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) {
    return a.trim() === b.trim() ? 1 : 0;
  }

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) {
      intersection++;
    }
  }

  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Aligns expanded paragraphs against original paragraphs to show unchanged, expanded, and newly added sections.
 */
export function computeParagraphDiff(original: string, expanded: string): DiffBlock[] {
  const origParas = splitIntoParagraphs(original);
  const expParas = splitIntoParagraphs(expanded);

  let origCursor = 0;
  const blocks: DiffBlock[] = [];

  expParas.forEach((expP, idx) => {
    const exactMatchIdx = origParas.findIndex((o, i) => i >= origCursor && o === expP);
    if (exactMatchIdx !== -1) {
      origCursor = exactMatchIdx + 1;
      blocks.push({
        id: `diff-${idx}`,
        kind: 'unchanged',
        originalParagraph: origParas[exactMatchIdx],
        expandedParagraph: expP,
        originalWords: countWords(origParas[exactMatchIdx]),
        expandedWords: countWords(expP),
      });
      return;
    }

    // Look ahead slightly to match an expanded revision of an original paragraph
    let bestIdx = -1;
    let bestScore = 0;
    const searchLimit = Math.min(origParas.length, origCursor + 3);
    for (let i = origCursor; i < searchLimit; i++) {
      const score = paragraphSimilarity(origParas[i], expP);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx !== -1 && bestScore >= 0.24) {
      const origP = origParas[bestIdx];
      origCursor = bestIdx + 1;
      blocks.push({
        id: `diff-${idx}`,
        kind: origP === expP ? 'unchanged' : 'expanded',
        originalParagraph: origP,
        expandedParagraph: expP,
        originalWords: countWords(origP),
        expandedWords: countWords(expP),
      });
    } else {
      blocks.push({
        id: `diff-${idx}`,
        kind: 'added',
        originalParagraph: '',
        expandedParagraph: expP,
        originalWords: 0,
        expandedWords: countWords(expP),
      });
    }
  });

  return blocks;
}

/**
 * Formats a clean Markdown download combining the expanded manuscript and editorial Q&A record.
 */
export function formatMarkdownExport(
  title: string,
  originalText: string,
  expandedText: string,
  questions: GrillQuestion[]
): string {
  const safeTitle = title.trim() || 'Untitled Manuscript';
  const origWords = countWords(originalText);
  const expWords = countWords(expandedText);
  const metrics = computeExpansionMetrics(origWords, expWords);

  const lines: string[] = [
    `# ${safeTitle}`,
    '',
    `> Expanded from ${origWords.toLocaleString()} words to ${expWords.toLocaleString()} words (${metrics.formattedRatio}, ${metrics.formattedDelta} words).`,
    '',
    '## Expanded Draft',
    '',
    expandedText.trim() || originalText.trim(),
  ];

  const answered = questions.filter((q) => q.answer.trim().length > 0);
  if (answered.length > 0) {
    lines.push('', '---', '', '## Editorial Grilling Notes', '');
    answered.forEach((q, idx) => {
      lines.push(`### ${idx + 1}. ${q.category}`);
      if (q.excerpt) {
        lines.push(`> "${q.excerpt}"`);
      }
      lines.push(`**Question:** ${q.question}`);
      lines.push(`**Author answer:** ${q.answer.trim()}`);
      q.followUps.forEach((f) => {
        if (f.authorAnswer.trim()) {
          lines.push(`- **Follow-up:** ${f.editorQuestion}`);
          lines.push(`  **Answer:** ${f.authorAnswer.trim()}`);
        }
      });
      lines.push('');
    });
  }

  return lines.join('\n');
}
