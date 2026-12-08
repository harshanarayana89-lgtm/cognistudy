import type { Chapter, Flashcard, Question } from '../types/domain';

export function normalizeQuestionKey(rawPrompt: string): string {
  return rawPrompt
    .replace(/^(Type the exact answer|Fill in the Blank \([^)]+\)|True or False(?: \([^)]+\))?|Concept Recall \([^)]+\)|Exam-Trap Check for [^:]+):\s*/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function dedupeQuestionPool(items: Question[]): Question[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const result: Question[] = [];
  for (const q of items) {
    if (!q?.id || seenIds.has(q.id)) continue;
    const key = normalizeQuestionKey(q.prompt || '');
    if (key && seenKeys.has(key)) continue;
    seenIds.add(q.id);
    if (key) seenKeys.add(key);
    result.push(q);
  }
  return result;
}

function seededHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = seededHash(seedStr);
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function rotateOptionsWithCorrect(
  correct: string,
  wrongPool: string[],
  seedStr: string
): { options: [string, string, string, string]; correctIndex: number } {
  const uniqueWrong = Array.from(
    new Set(
      wrongPool
        .map((w) => w.trim())
        .filter((w) => w.length > 0 && w.toLowerCase() !== correct.trim().toLowerCase())
    )
  ).slice(0, 3);

  const fallbackDistractors = [
    'None of these apply under standard NCERT definitions',
    'Both opposite statements hold simultaneously',
    'Only applies when temperature or coefficient equals zero',
  ];
  while (uniqueWrong.length < 3) {
    uniqueWrong.push(fallbackDistractors[uniqueWrong.length % fallbackDistractors.length]);
  }

  const tagged = [
    { text: correct.trim(), ok: true },
    { text: uniqueWrong[0], ok: false },
    { text: uniqueWrong[1], ok: false },
    { text: uniqueWrong[2], ok: false },
  ];
  const shuffled = deterministicShuffle(tagged, seedStr);
  return {
    options: [shuffled[0].text, shuffled[1].text, shuffled[2].text, shuffled[3].text],
    correctIndex: shuffled.findIndex((t) => t.ok),
  };
}

function isConciseFillAnswer(raw: string): boolean {
  const cleaned = raw.trim().replace(/\.$/, '');
  if (cleaned.length < 2 || cleaned.length > 26) return false;
  if (/[;()=]/.test(cleaned)) return false;
  if (/both a and r|none of|all of the above/i.test(cleaned)) return false;
  const wordCount = cleaned.split(/\s+/).length;
  return wordCount <= 3;
}

function buildAcceptedVariants(ans: string): string[] {
  const base = ans.trim().replace(/\.$/, '');
  const variants = new Set<string>([base]);
  // Allow omitting units or degree symbol if helpful (e.g., "55°" -> "55", "6 units" -> "6")
  if (/^-?\d+(\.\d+)?°$/.test(base)) {
    variants.add(base.replace('°', ''));
  }
  const numUnit = base.match(/^(-?\d+(?:\.\d+)?)\s+(units?|cm|m|km|s|kg|bits?|%)/i);
  if (numUnit) {
    variants.add(numUnit[1]);
  }
  return Array.from(variants);
}

const AR_STANDARD_OPTIONS: [string, string, string, string] = [
  'Both A and R are true, and R is the correct explanation of A.',
  'Both A and R are true, but R is NOT the correct explanation of A.',
  'A is true, but R is false.',
  'A is false, but R is true.',
];

/** Round-robin interleave MCQ, interactive typing (code_fix / fill_blank), assertion, and true_false. */
function interleaveInteractiveAndMcq(items: Question[]): Question[] {
  const mcqs = items.filter(
    (q) => q.question_type !== 'code_fix' && q.question_type !== 'fill_blank' && q.question_type !== 'assertion' && q.question_type !== 'true_false'
  );
  const interactive = items.filter(
    (q) => q.question_type === 'code_fix' || q.question_type === 'fill_blank'
  );
  const assertions = items.filter((q) => q.question_type === 'assertion');
  const trueFalses = items.filter((q) => q.question_type === 'true_false');

  const buckets = [mcqs, interactive, assertions, trueFalses].filter((b) => b.length > 0);
  if (buckets.length <= 1) return items;

  const result: Question[] = [];
  const cursors = buckets.map(() => 0);
  let remaining = items.length;

  while (remaining > 0) {
    let pushedAny = false;
    for (let bIdx = 0; bIdx < buckets.length; bIdx++) {
      if (cursors[bIdx] < buckets[bIdx].length) {
        result.push(buckets[bIdx][cursors[bIdx]++]);
        remaining--;
        pushedAny = true;
      }
    }
    if (!pushedAny) break;
  }
  return result;
}

/**
 * Ensures any chapter's Practice Quiz offers up to `targetCount` (default 20) real NCERT questions
 * grounded strictly in that chapter's concepts, exam traps, flashcards, and peer-subject distractors.
 * When `includeInteractive` is true, also mixes typed Fill-in-the-Blank & Code-Fix challenges with MCQs.
 */
export function expandChapterMcqsToTarget(params: {
  chapter: Chapter;
  baseQuestions: Question[];
  chapterFlashcards: Flashcard[];
  allChapters: Chapter[];
  allFlashcards: Flashcard[];
  targetCount?: number;
  includeInteractive?: boolean;
}): Question[] {
  const target = params.targetCount ?? 20;
  const includeInteractive = Boolean(params.includeInteractive);
  const { chapter, baseQuestions, chapterFlashcards, allChapters, allFlashcards } = params;

  const filteredBase = includeInteractive
    ? [...baseQuestions]
    : baseQuestions.filter(
        (q) => q.question_type !== 'code_fix' && q.question_type !== 'fill_blank'
      );

  const generated: Question[] = dedupeQuestionPool(filteredBase);
  const usedPrompts = new Set(generated.map((q) => normalizeQuestionKey(q.prompt)));
  const usedFactAnswers = new Set(
    generated.map((q) => normalizeQuestionKey(q.options[q.correct_index] || q.accepted_answers?.[0] || ''))
  );
  const usedFlashcardIds = new Set<string>();

  const formatInteractivePrompt = (rawPrompt: string, labelPrefix = 'Type the exact answer'): string => {
    const clean = rawPrompt.trim();
    if (/_{2,}/.test(clean)) return clean;
    return `${labelPrefix}: ${clean}`;
  };

  // Build universal Fill-in-the-Blank questions across all subjects without duplicating questions in the same quiz
  if (includeInteractive) {
    const existingInteractiveCount = generated.filter(
      (q) => q.question_type === 'code_fix' || q.question_type === 'fill_blank'
    ).length;

    let addedFill = 0;
    const fillTarget = Math.max(0, 4 - existingInteractiveCount);

    // Prefer concise chapter flashcards first so base MCQs stay untouched
    for (let i = 0; i < chapterFlashcards.length && addedFill < fillTarget; i++) {
      const fc = chapterFlashcards[i];
      const shortBack = fc.back.replace(/\s*\([^)]*\)/g, '').trim().replace(/\.$/, '');
      if (!isConciseFillAnswer(shortBack)) continue;

      const blankPrompt = formatInteractivePrompt(fc.front, `Fill in the Blank (${fc.tag})`);
      const blankKey = normalizeQuestionKey(blankPrompt);
      if (usedPrompts.has(blankKey)) continue;
      usedPrompts.add(blankKey);
      usedFactAnswers.add(normalizeQuestionKey(shortBack));
      usedFlashcardIds.add(fc.id);

      generated.push({
        id: `${chapter.id}-fib-fc-${i}`,
        chapter_id: chapter.id,
        prompt: blankPrompt,
        options: [shortBack, 'None of these', 'Cannot be determined', 'Not applicable'],
        correct_index: 0,
        explanation: `From ${chapter.title}: ${fc.back}`,
        difficulty: 'easy',
        question_type: 'fill_blank',
        is_boss_question: false,
        accepted_answers: buildAcceptedVariants(shortBack),
        input_hint: 'Type the key term or value (1–3 words).',
      });
      addedFill++;
    }

    // Top up remaining fill-in-blank slots by converting selected base MCQs in-place (keeping at least 5 MCQs)
    for (let i = 0; i < generated.length && addedFill < fillTarget; i++) {
      const q = generated[i];
      if (q.question_type !== 'mcq') continue;
      const ans = q.options[q.correct_index];
      if (!isConciseFillAnswer(ans)) continue;

      const mcqRemaining = generated.filter(
        (item) => item.question_type !== 'code_fix' && item.question_type !== 'fill_blank'
      ).length;
      if (mcqRemaining <= 5) break;

      const blankPrompt = formatInteractivePrompt(q.prompt);
      const blankKey = normalizeQuestionKey(blankPrompt);
      if (usedPrompts.has(blankKey)) continue;
      usedPrompts.add(blankKey);

      generated[i] = {
        ...q,
        id: `${chapter.id}-fib-q-${i}`,
        prompt: blankPrompt,
        question_type: 'fill_blank',
        is_boss_question: false,
        accepted_answers: buildAcceptedVariants(ans),
        input_hint: 'Type the exact short term or value (1–3 words).',
      };
      addedFill++;
    }
  }

  const peerChapters = allChapters.filter(
    (c) =>
      c.subject_id === chapter.subject_id &&
      c.grade === chapter.grade &&
      c.id !== chapter.id
  );
  const peerNotes = peerChapters.flatMap((c) => c.concept_notes);
  const peerCards = allFlashcards.filter((f) =>
    peerChapters.some((pc) => pc.id === f.chapter_id)
  );

  // Build authentic CBSE Assertion-Reasoning (A/R) and True/False items when interactive formats are enabled
  if (includeInteractive && chapter.concept_notes.length > 0) {
    const notes = chapter.concept_notes;
    const shuffledPeers = deterministicShuffle(peerNotes, `${chapter.id}-ar-peers`);

    const pushRaw = (q: Question) => {
      const key = normalizeQuestionKey(q.prompt);
      if (!key || usedPrompts.has(key)) return;
      usedPrompts.add(key);
      generated.push(q);
    };

    const existingArCount = generated.filter((q) => q.question_type === 'assertion').length;
    const arDesired = Math.min(Math.max(3, notes.length), 5);
    const arNeeded = Math.max(0, arDesired - existingArCount);

    for (let k = 0; k < arNeeded; k++) {
      const note = notes[k % notes.length];
      const peer = shuffledPeers[k % Math.max(1, shuffledPeers.length)];
      if (k === 0) {
        const reason = note.formula_or_rule || note.key_points[0] || note.exam_trap;
        if (note.summary && reason) {
          pushRaw({
            id: `${chapter.id}-ar-${k}`,
            chapter_id: chapter.id,
            prompt: `Assertion (A): ${note.summary}\nReason (R): ${reason}`,
            options: AR_STANDARD_OPTIONS,
            correct_index: 0,
            explanation: `Both A and R are true, and R directly explains the principle behind "${note.title}".`,
            difficulty: 'medium',
            question_type: 'assertion',
            is_boss_question: true,
          });
        }
      } else if (k === 1 && peer) {
        const aFact = note.key_points[0] || note.summary;
        const rFact = peer.key_points[0] || peer.summary;
        pushRaw({
          id: `${chapter.id}-ar-${k}`,
          chapter_id: chapter.id,
          prompt: `Assertion (A): ${aFact}\nReason (R): ${rFact}`,
          options: AR_STANDARD_OPTIONS,
          correct_index: 1,
          explanation: `Both statements are individually true, but R comes from "${peer.title}" and does NOT explain A ("${note.title}").`,
          difficulty: 'hard',
          question_type: 'assertion',
          is_boss_question: true,
        });
      } else if (peer) {
        const aFact = note.key_points[1] || note.key_points[0] || note.summary;
        pushRaw({
          id: `${chapter.id}-ar-${k}`,
          chapter_id: chapter.id,
          prompt: `Assertion (A): ${aFact}\nReason (R): In "${note.title}", ${peer.summary}`,
          options: AR_STANDARD_OPTIONS,
          correct_index: 2,
          explanation: `A is true in ${chapter.title}, whereas R is false because it states a rule belonging to "${peer.title}" instead.`,
          difficulty: 'medium',
          question_type: 'assertion',
          is_boss_question: false,
        });
      }
    }

    const existingTfCount = generated.filter((q) => q.question_type === 'true_false').length;
    const tfDesired = Math.min(Math.max(3, notes.length), 5);
    const tfNeeded = Math.max(0, tfDesired - existingTfCount);
    const startTrue = seededHash(`${chapter.id}-tf-parity`) % 2 === 0;

    for (let k = 0; k < tfNeeded; k++) {
      const note = notes[(k + 1) % notes.length];
      const peer = shuffledPeers[(k + 2) % Math.max(1, shuffledPeers.length)];
      const makeTrue = k % 2 === 0 ? startTrue : !startTrue;

      if (makeTrue || !peer) {
        const stmt =
          note.key_points[(k + 1) % Math.max(1, note.key_points.length)] || note.summary;
        pushRaw({
          id: `${chapter.id}-tf-${k}`,
          chapter_id: chapter.id,
          prompt: `True or False (${chapter.title}): ${stmt}`,
          options: ['True', 'False', 'N/A', 'N/A'],
          correct_index: 0,
          explanation: `True! Verified from "${note.title}": ${note.summary}`,
          difficulty: 'easy',
          question_type: 'true_false',
          is_boss_question: false,
        });
      } else {
        pushRaw({
          id: `${chapter.id}-tf-${k}`,
          chapter_id: chapter.id,
          prompt: `True or False: In Ch ${chapter.chapter_number} (${chapter.title}), "${note.title}" teaches that ${peer.summary.charAt(0).toLowerCase()}${peer.summary.slice(1)}`,
          options: ['True', 'False', 'N/A', 'N/A'],
          correct_index: 1,
          explanation: `False! In ${chapter.title}, "${note.title}" actually states: ${note.summary}`,
          difficulty: 'easy',
          question_type: 'true_false',
          is_boss_question: false,
        });
      }
    }
  }

  const addQuestion = (
    suffix: string,
    prompt: string,
    correct: string,
    wrongs: string[],
    explanation: string,
    difficulty: 'easy' | 'medium' | 'hard',
    questionType: 'mcq' | 'assertion' = 'mcq'
  ) => {
    if (generated.length >= target) return;
    const cleanPrompt = prompt.trim();
    const promptKey = normalizeQuestionKey(cleanPrompt);
    const factKey = normalizeQuestionKey(correct);
    if (!cleanPrompt || !promptKey || usedPrompts.has(promptKey)) return;
    if (factKey && factKey.length >= 6 && usedFactAnswers.has(factKey)) return;
    usedPrompts.add(promptKey);
    if (factKey) usedFactAnswers.add(factKey);

    const { options, correctIndex } = rotateOptionsWithCorrect(
      correct,
      wrongs,
      `${chapter.id}-${suffix}`
    );

    generated.push({
      id: `${chapter.id}-syn-${suffix}`,
      chapter_id: chapter.id,
      prompt: cleanPrompt,
      options,
      correct_index: correctIndex,
      explanation,
      difficulty,
      question_type: questionType,
      is_boss_question: generated.length % 3 === 0,
    });
  };

  // 1. Flashcard active-recall MCQs (skip flashcards already turned into interactive Fill-in-Blank)
  chapterFlashcards.forEach((fc, idx) => {
    if (usedFlashcardIds.has(fc.id)) return;
    const wrongBacks = deterministicShuffle(
      [
        ...chapterFlashcards.filter((o) => o.id !== fc.id).map((o) => o.back),
        ...peerCards.map((p) => p.back),
      ],
      `${chapter.id}-fc-${idx}`
    );
    addQuestion(
      `fc-${idx}`,
      `Concept Recall (${fc.tag}): ${fc.front}`,
      fc.back,
      wrongBacks,
      `From ${chapter.title} (${fc.tag}): ${fc.back}`,
      idx % 2 === 0 ? 'easy' : 'medium'
    );
  });

  // 2. Concise key-point, rule & exam-trap MCQs (prioritize crisp bullets over long summary walls)
  chapter.concept_notes.forEach((note, nIdx) => {
    if (note.formula_or_rule) {
      const ruleDistractors = deterministicShuffle(
        peerNotes.map((n) => n.formula_or_rule || '').filter(Boolean),
        `${chapter.id}-rule-${nIdx}`
      );
      addQuestion(
        `rule-${nIdx}`,
        `In "${note.title}", which core rule or formula holds true?`,
        note.formula_or_rule,
        ruleDistractors.length >= 3
          ? ruleDistractors
          : [
              'Multiply all given values without checking units',
              'Reverse numerator and denominator arbitrarily',
              'Ignore sign conventions across quantities',
            ],
        `Core rule for ${note.title}: ${note.formula_or_rule}`,
        'medium'
      );
    }

    note.key_points.forEach((kp, kIdx) => {
      const kpDistractors = deterministicShuffle(
        peerNotes.flatMap((n) => n.key_points),
        `${chapter.id}-kp-${nIdx}-${kIdx}`
      );
      addQuestion(
        `kp-${nIdx}-${kIdx}`,
        `In Ch ${chapter.chapter_number} (${chapter.title}), which statement is verified as TRUE regarding ${note.title}?`,
        kp,
        kpDistractors,
        kp,
        kIdx % 2 === 0 ? 'easy' : 'medium'
      );
    });

    const trapDistractors = deterministicShuffle(
      peerNotes.map((n) => n.exam_trap),
      `${chapter.id}-trap-${nIdx}`
    );
    addQuestion(
      `trap-${nIdx}`,
      `Exam-Trap Check for "${note.title}": Which mistake or key caution must students watch out for?`,
      note.exam_trap,
      trapDistractors,
      `Exam Trap Alert (${note.title}): ${note.exam_trap}`,
      'hard'
    );

    const summaryDistractors = deterministicShuffle(
      peerNotes.map((n) => n.summary),
      `${chapter.id}-sum-${nIdx}`
    );
    addQuestion(
      `sum-${nIdx}`,
      `Which NCERT summary accurately describes "${note.title}" in ${chapter.title}?`,
      note.summary,
      summaryDistractors,
      note.summary,
      'medium'
    );
  });

  // 3. Unique topic-matching reinforcement (never repeat/re-wrap existing base questions)
  let round = 0;
  while (generated.length < target && round < chapter.concept_notes.length) {
    const sourceNote = chapter.concept_notes[round];
    if (sourceNote) {
      const otherNotes = deterministicShuffle(peerNotes, `${chapter.id}-match-${round}`);
      addQuestion(
        `match-${round}`,
        `Match the NCERT Chapter: Which concept belongs specifically to "Ch ${chapter.chapter_number}: ${chapter.title}"?`,
        `${sourceNote.title}: ${sourceNote.key_points[0] || sourceNote.summary}`,
        otherNotes.map((pn) => `${pn.title}: ${pn.key_points[0] || pn.summary}`),
        `${sourceNote.title} is a core pillar of ${chapter.title}.`,
        'easy'
      );
    }
    round++;
  }

  const deduped = dedupeQuestionPool(generated);
  if (includeInteractive) {
    return interleaveInteractiveAndMcq(deduped).slice(0, target);
  }
  return deduped.slice(0, target);
}
