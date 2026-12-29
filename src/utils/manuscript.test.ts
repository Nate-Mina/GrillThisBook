import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHighlightedSegments,
  computeExpansionMetrics,
  computeParagraphDiff,
  computeTargetWords,
  countWords,
  estimateReadingMinutes,
  extractChapterTitle,
  findQuoteRange,
  formatMarkdownExport,
  parseUploadedTextFile,
  splitIntoParagraphs,
} from './manuscript';
import type { GrillQuestion } from '../types';

test('countWords handles prose, dashes, smart quotes, and markdown', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n\t  '), 0);
  assert.equal(countWords('# Chapter 1: The Bell\n\nShe arrived—late—with “two coats.”'), 10);
});

test('estimateReadingMinutes returns 0 for empty text and at least 1 for prose', () => {
  assert.equal(estimateReadingMinutes(0), 0);
  assert.equal(estimateReadingMinutes(50), 1);
  assert.equal(estimateReadingMinutes(476), 2);
});

test('computeExpansionMetrics calculates delta, ratio, and percentage increase', () => {
  const m = computeExpansionMetrics(200, 450);
  assert.equal(m.addedWords, 250);
  assert.equal(m.formattedRatio, '2.3×');
  assert.equal(m.formattedDelta, '+250');
  assert.equal(m.percentIncrease, 125);

  const empty = computeExpansionMetrics(0, 0);
  assert.equal(empty.formattedRatio, '—');
  assert.equal(empty.addedWords, 0);
});

test('computeTargetWords rounds accurately', () => {
  assert.equal(computeTargetWords(315, 1.5), 473);
  assert.equal(computeTargetWords(300, 2), 600);
  assert.equal(computeTargetWords(0, 3), 0);
});

test('splitIntoParagraphs normalizes CRLF and strips blank chunks', () => {
  const paras = splitIntoParagraphs('First paragraph.\r\n\r\n\r\nSecond paragraph.\n\n  \n\nThird.');
  assert.deepEqual(paras, ['First paragraph.', 'Second paragraph.', 'Third.']);
});

test('extractChapterTitle detects headings and chapter prefixes', () => {
  assert.equal(extractChapterTitle('Chapter 4: Night Crossing\n\nThe train left.'), 'Chapter 4: Night Crossing');
  assert.equal(extractChapterTitle('# The Long Winter\n\nSnow fell.'), 'The Long Winter');
  assert.equal(extractChapterTitle('She walked down the stairs without looking back.'), null);
});

test('parseUploadedTextFile derives clean title from text or filename', () => {
  const fromHeading = parseUploadedTextFile('draft_v2.md', '# Prologue\n\nIt began in June.');
  assert.equal(fromHeading.title, 'Prologue');

  const fromName = parseUploadedTextFile('my-memoir_ch1.txt', 'We woke early that Tuesday.');
  assert.equal(fromName.title, 'my memoir ch1');
});

test('findQuoteRange matches exact, curly-quoted, and whitespace-normalized excerpts', () => {
  const text = 'She said, “Your father owed six months\nof storage.” Then she left.';
  const range = findQuoteRange(text, '"Your father owed six months of storage."');
  assert.ok(range);
  assert.equal(text.slice(range.start, range.end), 'Your father owed six months\nof storage.');
});

test('buildHighlightedSegments avoids overlapping ranges and prioritizes active question', () => {
  const text = 'The harbor bell rang at dusk while rain struck the slate roof.';
  const questions: GrillQuestion[] = [
    {
      id: 'q1',
      category: 'Atmosphere',
      excerpt: 'harbor bell rang at dusk',
      critique: 'Too brief',
      question: 'What does it sound like?',
      whyItMatters: 'Grounds the scene.',
      answer: '',
      status: 'pending',
      followUps: [],
    },
    {
      id: 'q2',
      category: 'Sensory',
      excerpt: 'bell rang at dusk while rain',
      critique: 'Overlaps q1',
      question: 'How does the weather change the sound?',
      whyItMatters: 'Adds tension.',
      answer: 'Muffled by wet wool.',
      status: 'answered',
      followUps: [],
    },
  ];

  const segments = buildHighlightedSegments(text, questions, 'q2');
  const active = segments.find((s) => s.questionId === 'q2');
  assert.ok(active);
  assert.equal(active.status, 'active');
  assert.equal(active.text, 'bell rang at dusk while rain');
  // Joined segments reconstruct original manuscript verbatim
  assert.equal(segments.map((s) => s.text).join(''), text);
});

test('computeParagraphDiff identifies unchanged, expanded, and added paragraphs', () => {
  const original = 'Clara arrived at the harbor.\n\nThomas waited behind the counter.';
  const expanded =
    'Clara arrived at the harbor.\n\nThomas waited behind the counter with two damp ledgers, his sleeves rolled past bruised knuckles.\n\nOutside, the gulls argued over a rusted buoy.';
  const blocks = computeParagraphDiff(original, expanded);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].kind, 'unchanged');
  assert.equal(blocks[1].kind, 'expanded');
  assert.equal(blocks[2].kind, 'added');
});

test('formatMarkdownExport includes title, delta summary, and answered Q&A', () => {
  const md = formatMarkdownExport(
    'The Salt Ledger',
    'Short draft.',
    'A much longer and richer draft with sensory details.',
    [
      {
        id: 'q1',
        category: 'Motivation',
        excerpt: 'Short draft.',
        critique: 'Thin motivation.',
        question: 'Why did she come back?',
        whyItMatters: 'Drives stakes.',
        answer: 'To burn the ledger before Daniel saw it.',
        status: 'answered',
        followUps: [],
      },
    ]
  );
  assert.match(md, /# The Salt Ledger/);
  assert.match(md, /Expanded from 2 words to 9 words/);
  assert.match(md, /To burn the ledger before Daniel saw it\./);
});
