import type { Chapter, Question, QuestionDifficulty, QuestionType, Subject } from '../types/domain';
import { dedupeQuestionPool } from './questionBankExpander';

export interface AnswerEvent {
  questionId: string;
  chapterId: string;
  questionType: QuestionType;
  difficulty: QuestionDifficulty;
  correct: boolean;
  thinkTimeMs: number;
  timestamp: string;
}

export interface StudentPatternSummary {
  totalAnswered: number;
  avgThinkSec: number;
  rushWrongCount: number;
  deepGapCount: number;
  weakestQuestionType: QuestionType | null;
  weakestDifficulty: QuestionDifficulty | null;
  missedQuestionIds: string[];
  learningStyle: string;
  aiInsight: string;
  recommendedAction: {
    label: string;
    to: string;
  };
}

function getPatternStorageKey(userId: string): string {
  return `cognistudy_patterns_v1_${userId}`;
}

export function loadAnswerEvents(userId: string): AnswerEvent[] {
  try {
    const raw = localStorage.getItem(getPatternStorageKey(userId));
    if (raw) return JSON.parse(raw) as AnswerEvent[];
  } catch {
    // ignore corrupted pattern cache
  }
  return [];
}

export function recordAnswerEvent(userId: string, event: AnswerEvent): void {
  const existing = loadAnswerEvents(userId);
  const updated = [event, ...existing].slice(0, 800);
  try {
    localStorage.setItem(getPatternStorageKey(userId), JSON.stringify(updated));
  } catch {
    // ignore storage quota
  }
}

function hashSalt(salt: string): number {
  let h = 2166136261;
  for (let i = 0; i < salt.length; i++) {
    h ^= salt.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rotateWithSalt<T>(items: T[], salt: string): T[] {
  if (items.length <= 1 || !salt) return items;
  const offset = hashSalt(salt) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

/**
 * Deduplicates `pool` and prioritizes UNSEEN questions first (followed by previously missed,
 * then oldest-answered) so no student repeatedly sees the same questions across quizzes or replays.
 */
export function selectFreshQuestionSlice(
  pool: Question[],
  userId: string | undefined,
  count: number,
  salt = ''
): Question[] {
  const unique = dedupeQuestionPool(pool);
  if (unique.length === 0 || count <= 0) return [];
  if (!userId) return rotateWithSalt(unique, salt).slice(0, count);

  const events = loadAnswerEvents(userId);
  const seenRecency = new Map<string, number>(); // lower index = more recently answered
  const latestOutcome = new Map<string, boolean>();
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (!seenRecency.has(ev.questionId)) {
      seenRecency.set(ev.questionId, i);
      latestOutcome.set(ev.questionId, ev.correct);
    }
  }

  const unseen = unique.filter((q) => !seenRecency.has(q.id));
  const missed = unique
    .filter((q) => seenRecency.has(q.id) && latestOutcome.get(q.id) === false)
    .sort((a, b) => (seenRecency.get(b.id) ?? 0) - (seenRecency.get(a.id) ?? 0));
  const masteredOldestFirst = unique
    .filter((q) => seenRecency.has(q.id) && latestOutcome.get(q.id) === true)
    .sort((a, b) => (seenRecency.get(b.id) ?? 0) - (seenRecency.get(a.id) ?? 0));

  const rotatedUnseen = rotateWithSalt(unseen, salt);
  return [...rotatedUnseen, ...missed, ...masteredOldestFirst].slice(0, count);
}

export function clearMissedQuestionFromPattern(userId: string, questionId: string): void {
  // Recording a correct AnswerEvent naturally clears it from active missed list
  // since analyzeStudentPattern checks latest outcome per questionId.
  void userId;
  void questionId;
}

export function analyzeStudentPattern(params: {
  userId: string;
  subjects: Subject[];
  chapters: Chapter[];
  questions: Question[];
}): StudentPatternSummary {
  const events = loadAnswerEvents(params.userId);

  if (events.length === 0) {
    return {
      totalAnswered: 0,
      avgThinkSec: 0,
      rushWrongCount: 0,
      deepGapCount: 0,
      weakestQuestionType: null,
      weakestDifficulty: null,
      missedQuestionIds: [],
      learningStyle: 'Explorer (Calibrating)',
      aiInsight:
        'Play your first chapter or run a quick Weakness Check so Cogni can learn your speed, accuracy, and strongest question formats.',
      recommendedAction: {
        label: 'Start Science · Tissues Quest',
        to: '/subjects/science/g9-tissues-in-action',
      },
    };
  }

  const totalAnswered = events.length;
  const avgThinkSec = Number(
    (events.reduce((s, e) => s + e.thinkTimeMs, 0) / totalAnswered / 1000).toFixed(1)
  );

  // Latest outcome per questionId determines active missed questions
  const latestByQ = new Map<string, AnswerEvent>();
  for (const ev of events) {
    if (!latestByQ.has(ev.questionId)) {
      latestByQ.set(ev.questionId, ev);
    }
  }
  const missedQuestionIds = Array.from(latestByQ.values())
    .filter((ev) => !ev.correct)
    .map((ev) => ev.questionId);

  const rushWrongCount = events.filter((e) => !e.correct && e.thinkTimeMs < 4500).length;
  const deepGapCount = events.filter((e) => !e.correct && e.thinkTimeMs >= 12000).length;

  // Weakest question type
  const typeStats = new Map<QuestionType, { right: number; total: number }>();
  const diffStats = new Map<QuestionDifficulty, { right: number; total: number }>();
  const chStats = new Map<string, { wrong: number; total: number }>();

  for (const ev of events) {
    const t = typeStats.get(ev.questionType) || { right: 0, total: 0 };
    t.total += 1;
    if (ev.correct) t.right += 1;
    typeStats.set(ev.questionType, t);

    const d = diffStats.get(ev.difficulty) || { right: 0, total: 0 };
    d.total += 1;
    if (ev.correct) d.right += 1;
    diffStats.set(ev.difficulty, d);

    const c = chStats.get(ev.chapterId) || { wrong: 0, total: 0 };
    c.total += 1;
    if (!ev.correct) c.wrong += 1;
    chStats.set(ev.chapterId, c);
  }

  let weakestQuestionType: QuestionType | null = null;
  let lowestTypeAcc = 1.01;
  for (const [k, v] of typeStats.entries()) {
    const acc = v.right / v.total;
    if (acc < lowestTypeAcc && v.right < v.total) {
      lowestTypeAcc = acc;
      weakestQuestionType = k;
    }
  }

  let weakestDifficulty: QuestionDifficulty | null = null;
  let lowestDiffAcc = 1.01;
  for (const [k, v] of diffStats.entries()) {
    const acc = v.right / v.total;
    if (acc < lowestDiffAcc && v.right < v.total) {
      lowestDiffAcc = acc;
      weakestDifficulty = k;
    }
  }

  // Find chapter with most active mistakes
  let weakestChapter: Chapter | null = null;
  let maxMistakes = 0;
  for (const qId of missedQuestionIds) {
    const q = params.questions.find((item) => item.id === qId);
    if (!q) continue;
    const ch = params.chapters.find((c) => c.id === q.chapter_id);
    if (!ch) continue;
    const stat = chStats.get(ch.id)?.wrong ?? 1;
    if (stat >= maxMistakes) {
      maxMistakes = stat;
      weakestChapter = ch;
    }
  }

  const weakestSubject = weakestChapter
    ? params.subjects.find((s) => s.id === weakestChapter!.subject_id)
    : null;

  // Determine learning style
  let learningStyle = 'Balanced Strategist';
  if (rushWrongCount >= 2 && avgThinkSec < 5) {
    learningStyle = 'Speed Sprinter (Tends to Rush)';
  } else if (missedQuestionIds.length === 0 && totalAnswered >= 4) {
    learningStyle = 'Mastery Closer';
  } else if (deepGapCount >= 2) {
    learningStyle = 'Deep Thinker (Needs Concept Scaffolding)';
  } else if (events.filter((e) => e.correct).length > events.filter((e) => !e.correct).length) {
    learningStyle = 'Comeback Fighter';
  }

  const formatTypeLabel = (qt: string): string => {
    switch (qt) {
      case 'true_false':
        return 'True / False';
      case 'fill_blank':
        return 'Fill-in-the-Blank';
      case 'code_fix':
        return 'Code Fix';
      case 'assertion':
        return 'Assertion–Reason';
      default:
        return 'MCQ';
    }
  };

  // Build crisp, human 1-on-1 AI insight
  let aiInsight = '';
  if (missedQuestionIds.length > 0 && weakestChapter && weakestSubject) {
    const speedNote =
      rushWrongCount >= 2
        ? `You answered ${rushWrongCount} missed questions in under 4.5s — slow down by 3 seconds to dodge traps.`
        : weakestQuestionType
        ? `Your trickiest format right now is ${formatTypeLabel(weakestQuestionType)} questions.`
        : 'Let’s lock down the missed concepts before your next Boss Battle.';
    aiInsight = `Cogni spotted ${missedQuestionIds.length} unrecovered mistake(s) in ${weakestSubject.name} · ${weakestChapter.title}. ${speedNote}`;
  } else if (rushWrongCount > 0) {
    aiInsight = `Avg think time is ${avgThinkSec}s. You recover quickly—keep reading the CBSE Exam Trap before locking your pick!`;
  } else {
    aiInsight = `Sharp accuracy! Avg think time is ${avgThinkSec}s with ${missedQuestionIds.length} active weak spots. Ready to push to the next chapter boss.`;
  }

  const recommendedAction =
    weakestChapter && weakestSubject
      ? {
          label: `Fix ${weakestChapter.title} (${missedQuestionIds.length} to recover)`,
          to: `/subjects/${weakestSubject.slug}/${weakestChapter.slug}`,
        }
      : {
          label: 'Run Weakness Check',
          to: '/diagnose',
        };

  return {
    totalAnswered,
    avgThinkSec,
    rushWrongCount,
    deepGapCount,
    weakestQuestionType,
    weakestDifficulty,
    missedQuestionIds,
    learningStyle,
    aiInsight,
    recommendedAction,
  };
}
