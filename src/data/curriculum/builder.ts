import type {
  Chapter,
  ConceptNote,
  Flashcard,
  GradeLevel,
  Question,
} from '../../types/domain';

export interface ChapterPackInput {
  id: string;
  subject_id: string;
  grade: GradeLevel;
  slug: string;
  chapter_number: number;
  title: string;
  summary: string;
  boss_name: string;
  boss_title: string;
  concept_notes: ConceptNote[];
  flashcards: Array<{
    front: string;
    back: string;
    tag: string;
  }>;
  questions: Array<{
    prompt: string;
    options: [string, string, string, string];
    correct_index: number;
    explanation: string;
    difficulty: 'easy' | 'medium' | 'hard';
    question_type?: 'mcq' | 'assertion' | 'case' | 'fill_blank' | 'code_fix' | 'true_false';
    is_boss_question?: boolean;
    starter_code?: string;
    accepted_answers?: string[];
    input_hint?: string;
  }>;
}

export interface CurriculumBundle {
  chapters: Chapter[];
  flashcards: Flashcard[];
  questions: Question[];
}

/** Expand compact NCERT chapter definitions into typed Chapter, Flashcard, and Question arrays. */
export function buildCurriculumBundle(packs: ChapterPackInput[]): CurriculumBundle {
  const chapters: Chapter[] = [];
  const flashcards: Flashcard[] = [];
  const questions: Question[] = [];

  packs.forEach((pack, index) => {
    chapters.push({
      id: pack.id,
      subject_id: pack.subject_id,
      grade: pack.grade,
      slug: pack.slug,
      chapter_number: pack.chapter_number,
      title: pack.title,
      summary: pack.summary,
      boss_name: pack.boss_name,
      boss_title: pack.boss_title,
      concept_notes: pack.concept_notes,
      is_published: true,
      sort_order: index + 1,
    });

    pack.flashcards.forEach((fc, fIdx) => {
      flashcards.push({
        id: `${pack.id}-fc-${fIdx + 1}`,
        chapter_id: pack.id,
        front: fc.front,
        back: fc.back,
        tag: fc.tag,
      });
    });

    pack.questions.forEach((q, qIdx) => {
      questions.push({
        id: `${pack.id}-q-${qIdx + 1}`,
        chapter_id: pack.id,
        prompt: q.prompt,
        options: q.options,
        correct_index: q.correct_index,
        explanation: q.explanation,
        difficulty: q.difficulty,
        question_type: q.question_type ?? 'mcq',
        is_boss_question: q.is_boss_question ?? qIdx === pack.questions.length - 1,
        ...(q.starter_code ? { starter_code: q.starter_code } : {}),
        ...(q.accepted_answers ? { accepted_answers: q.accepted_answers } : {}),
        ...(q.input_hint ? { input_hint: q.input_hint } : {}),
      });
    });
  });

  return { chapters, flashcards, questions };
}
