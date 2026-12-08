import { getLocalAiConfig } from './aiService';
import { expandChapterMcqsToTarget } from './questionBankExpander';
import type { Chapter, Flashcard, GradeLevel, Question, Subject } from '../types/domain';

export interface GeneratedChapterBundle {
  summary: string;
  boss_name: string;
  boss_title: string;
  concept_title: string;
  concept_summary: string;
  exam_trap: string;
  flashcards: Array<{ front: string; back: string; tag: string }>;
  questions: Array<Omit<Question, 'id' | 'chapter_id'>>;
}

function buildLocalAiChapterBundle(params: {
  subjectName: string;
  grade: GradeLevel;
  title: string;
  notesOrPrompt: string;
}): GeneratedChapterBundle {
  const cleanTitle = params.title.trim() || 'NCERT Core Concept';
  const rawNotes = params.notesOrPrompt.trim();
  const sentences = rawNotes
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);

  const summary =
    sentences[0] ||
    `Master ${cleanTitle} in CBSE Class ${params.grade} ${params.subjectName} with definitions, examples & board exam traps.`;

  const keyFact1 =
    sentences[1] ||
    `${cleanTitle} builds core Class ${params.grade} ${params.subjectName} problem-solving foundations.`;
  const keyFact2 =
    sentences[2] ||
    `Always check NCERT units, sign conventions, and step-by-step reasoning in ${cleanTitle}.`;

  return {
    summary,
    boss_name: `${cleanTitle.split(' ')[0] || 'Concept'} Warden`,
    boss_title: `Class ${params.grade} ${params.subjectName} Guardian`,
    concept_title: cleanTitle,
    concept_summary: `${summary} ${keyFact1}`.trim(),
    exam_trap: `Avoid mixing up similar terms or skipping units when solving ${cleanTitle} questions.`,
    flashcards: [
      {
        front: `Core NCERT definition / takeaway of ${cleanTitle}?`,
        back: summary,
        tag: `Class ${params.grade}`,
      },
      {
        front: `Key rule to remember while applying ${cleanTitle}?`,
        back: keyFact1,
        tag: 'Key Rule',
      },
      {
        front: `Common exam trap in ${cleanTitle}?`,
        back: keyFact2,
        tag: 'Exam Trap',
      },
    ],
    questions: [
      {
        prompt: `In Class ${params.grade} ${params.subjectName}, what is the central idea of "${cleanTitle}"?`,
        options: [
          summary,
          `Ignoring ${cleanTitle} formulas during numericals`,
          'Treating qualitative observations as unrelated constants',
          'Skipping NCERT unit conversions',
        ],
        correct_index: 0,
        explanation: `${cleanTitle}: ${summary}`,
        difficulty: 'easy',
        question_type: 'mcq',
        is_boss_question: false,
      },
      {
        prompt: `Which practice check is verified under "${cleanTitle}"?`,
        options: [
          'Always reverse signs without checking the problem statement',
          keyFact1,
          'Never verify final values against NCERT rules',
          'Assume every relationship stays constant regardless of conditions',
        ],
        correct_index: 1,
        explanation: keyFact1,
        difficulty: 'medium',
        question_type: 'mcq',
        is_boss_question: true,
      },
    ],
  };
}

/** Uses connected Gemini/OpenAI key when configured, or falls back cleanly to Cogni's local AI generator. */
export async function generateAiChapterBundle(params: {
  subjectName: string;
  grade: GradeLevel;
  title: string;
  notesOrPrompt: string;
}): Promise<{ bundle: GeneratedChapterBundle; provider: string }> {
  const localCfg = getLocalAiConfig();

  if (localCfg?.provider === 'gemini') {
    try {
      const prompt = [
        `Generate an accurate CBSE Class ${params.grade} NCERT chapter pack for Subject="${params.subjectName}", Chapter="${params.title}".`,
        params.notesOrPrompt.trim() ? `Owner notes: ${params.notesOrPrompt.trim()}` : '',
        'Return strictly valid JSON (no markdown fences) with keys:',
        '{ "summary": string, "boss_name": string, "boss_title": string, "concept_title": string, "concept_summary": string, "exam_trap": string,',
        '  "flashcards": [{ "front": string, "back": string, "tag": string }],',
        '  "questions": [{ "prompt": string, "options": [string,string,string,string], "correct_index": 0|1|2|3, "explanation": string, "difficulty": "easy"|"medium"|"hard", "question_type": "mcq"|"assertion", "is_boss_question": boolean }] }',
        'Include 3 flashcards and 5 authentic NCERT MCQs.',
      ]
        .filter(Boolean)
        .join('\n');

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          localCfg.apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 1600 },
          }),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const cleaned = rawText.replace(/```json|```/gi, '').trim();
        const parsed = JSON.parse(cleaned) as GeneratedChapterBundle;
        if (parsed?.summary && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
          return { bundle: parsed, provider: 'Gemini AI' };
        }
      }
    } catch {
      // Fall back cleanly to built-in Cogni AI generator
    }
  }

  return {
    bundle: buildLocalAiChapterBundle(params),
    provider: 'Cogni AI',
  };
}

/** Auto-generates additional non-duplicate MCQs for an existing chapter using Cogni AI. */
export function generateAiMcqBatchForChapter(params: {
  chapter: Chapter;
  existingQuestions: Question[];
  allChapters: Chapter[];
  allFlashcards: Flashcard[];
  subjects: Subject[];
  targetTotal?: number;
}): Array<Omit<Question, 'id'>> {
  const chapterFlashcards = params.allFlashcards.filter((f) => f.chapter_id === params.chapter.id);
  const existingPrompts = new Set(params.existingQuestions.map((q) => q.prompt.toLowerCase()));
  const expanded = expandChapterMcqsToTarget({
    chapter: params.chapter,
    baseQuestions: params.existingQuestions,
    chapterFlashcards,
    allChapters: params.allChapters,
    allFlashcards: params.allFlashcards,
    targetCount: params.targetTotal ?? Math.min(20, params.existingQuestions.length + 5),
  });

  return expanded
    .filter((q) => !existingPrompts.has(q.prompt.toLowerCase()))
    .map(({ id: _dropId, ...rest }) => rest);
}

/** Auto-generates flashcards directly from a chapter's concept notes and exam traps. */
export function generateAiFlashcardsForChapter(params: {
  chapter: Chapter;
  existingFlashcards: Flashcard[];
}): Array<Omit<Flashcard, 'id'>> {
  const existingFronts = new Set(params.existingFlashcards.map((f) => f.front.toLowerCase()));
  const candidates: Array<Omit<Flashcard, 'id'>> = [];

  params.chapter.concept_notes.forEach((note) => {
    candidates.push({
      chapter_id: params.chapter.id,
      front: `What is the key idea of "${note.title}" (${params.chapter.title})?`,
      back: note.summary,
      tag: 'Cogni AI Concept',
    });
    if (note.formula_or_rule) {
      candidates.push({
        chapter_id: params.chapter.id,
        front: `State the key rule or formula for ${note.title}.`,
        back: note.formula_or_rule,
        tag: 'Formula / Rule',
      });
    }
    candidates.push({
      chapter_id: params.chapter.id,
      front: `CBSE Exam Trap in ${note.title}?`,
      back: note.exam_trap,
      tag: 'Exam Trap',
    });
  });

  return candidates.filter((c) => !existingFronts.has(c.front.toLowerCase())).slice(0, 4);
}
