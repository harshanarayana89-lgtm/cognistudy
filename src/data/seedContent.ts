import type {
  Announcement,
  BadgeDef,
  Chapter,
  ChapterProgress,
  Duel,
  Flashcard,
  Profile,
  Question,
  QuizAttempt,
  Subject,
  UserBadge,
} from '../types/domain';
import { GRADE_6_CURRICULUM } from './curriculum/grade6';
import { GRADE_7_CURRICULUM } from './curriculum/grade7';
import { GRADE_8_CURRICULUM } from './curriculum/grade8';
import { GRADE_9_MATH_SCI_CURRICULUM } from './curriculum/grade9MathSci';
import { GRADE_9_SST_ENG_CURRICULUM } from './curriculum/grade9SstEng';
import { GRADE_9_SKILL_CURRICULUM } from './curriculum/grade9Skills';
import {
  GRADE_9_GRAMMAR_CURRICULUM,
  GRADE_10_GRAMMAR_CURRICULUM,
} from './curriculum/englishGrammar';
import {
  GRADE_6_GRAMMAR_CURRICULUM,
  GRADE_7_GRAMMAR_CURRICULUM,
  GRADE_8_GRAMMAR_CURRICULUM,
} from './curriculum/englishGrammar678';
import { GRADE_10_CURRICULUM } from './curriculum/grade10';
import { DEEP_PRACTICE_QUESTIONS } from './curriculum/deepPracticeBanks';

export const SEED_SUBJECTS: Subject[] = [
  {
    id: 'sub-math',
    slug: 'mathematics',
    name: 'Mathematics',
    description: 'New NCERT Ganita Prakash (6–8), Ganita Manjari (Class 9) & Class 10 Rationalised Maths.',
    accent_color: 'indigo',
    icon: 'calculator',
    sort_order: 1,
  },
  {
    id: 'sub-sci',
    slug: 'science',
    name: 'Science',
    description: 'New NCERT Curiosity (6–8), Exploration (Class 9) & Class 10 Rationalised Science.',
    accent_color: 'emerald',
    icon: 'atom',
    sort_order: 2,
  },
  {
    id: 'sub-sst',
    slug: 'social-science',
    name: 'Social Science',
    description: 'Exploring Society (6–8), Understanding Society (Class 9) & Class 10 Board SST.',
    accent_color: 'amber',
    icon: 'globe',
    sort_order: 3,
  },
  {
    id: 'sub-eng',
    slug: 'english',
    name: 'English',
    description: 'New NCERT Poorvi (6–8), Kaveri (Class 9), First Flight & CBSE Grammar.',
    accent_color: 'rose',
    icon: 'book',
    sort_order: 4,
  },
  {
    id: 'sub-ai-it',
    slug: 'ai-it',
    name: 'AI & IT',
    description: 'CBSE Class 9 Skill Subject (AI 417 & IT 402): AI Project Cycle, Python, Writer, Calc & Impress.',
    accent_color: 'cyan',
    icon: 'cpu',
    sort_order: 5,
  },
  {
    id: 'sub-emp',
    slug: 'employability-skills',
    name: 'Employability Skills',
    description: 'CBSE NCERT Part A (Class 9): Communication, Self-Management, ICT, Entrepreneurship & Green Skills.',
    accent_color: 'violet',
    icon: 'briefcase',
    sort_order: 6,
  },
];

const LEGACY_SCIENCE_SUBJECT_IDS = new Set(['sub-bio', 'sub-phy', 'sub-chem']);

export const SEED_CHAPTERS: Chapter[] = [
  ...GRADE_6_CURRICULUM.chapters,
  ...GRADE_6_GRAMMAR_CURRICULUM.chapters,
  ...GRADE_7_CURRICULUM.chapters,
  ...GRADE_7_GRAMMAR_CURRICULUM.chapters,
  ...GRADE_8_CURRICULUM.chapters,
  ...GRADE_8_GRAMMAR_CURRICULUM.chapters,
  ...GRADE_9_MATH_SCI_CURRICULUM.chapters,
  ...GRADE_9_SST_ENG_CURRICULUM.chapters,
  ...GRADE_9_GRAMMAR_CURRICULUM.chapters,
  ...GRADE_9_SKILL_CURRICULUM.chapters,
  ...GRADE_10_CURRICULUM.chapters,
  ...GRADE_10_GRAMMAR_CURRICULUM.chapters,
].map((ch) =>
  LEGACY_SCIENCE_SUBJECT_IDS.has(ch.subject_id) ? { ...ch, subject_id: 'sub-sci' } : ch
);

export const SEED_FLASHCARDS: Flashcard[] = [
  ...GRADE_6_CURRICULUM.flashcards,
  ...GRADE_6_GRAMMAR_CURRICULUM.flashcards,
  ...GRADE_7_CURRICULUM.flashcards,
  ...GRADE_7_GRAMMAR_CURRICULUM.flashcards,
  ...GRADE_8_CURRICULUM.flashcards,
  ...GRADE_8_GRAMMAR_CURRICULUM.flashcards,
  ...GRADE_9_MATH_SCI_CURRICULUM.flashcards,
  ...GRADE_9_SST_ENG_CURRICULUM.flashcards,
  ...GRADE_9_GRAMMAR_CURRICULUM.flashcards,
  ...GRADE_9_SKILL_CURRICULUM.flashcards,
  ...GRADE_10_CURRICULUM.flashcards,
  ...GRADE_10_GRAMMAR_CURRICULUM.flashcards,
];

export const SEED_QUESTIONS: Question[] = [
  ...DEEP_PRACTICE_QUESTIONS,
  ...GRADE_6_CURRICULUM.questions,
  ...GRADE_6_GRAMMAR_CURRICULUM.questions,
  ...GRADE_7_CURRICULUM.questions,
  ...GRADE_7_GRAMMAR_CURRICULUM.questions,
  ...GRADE_8_CURRICULUM.questions,
  ...GRADE_8_GRAMMAR_CURRICULUM.questions,
  ...GRADE_9_MATH_SCI_CURRICULUM.questions,
  ...GRADE_9_SST_ENG_CURRICULUM.questions,
  ...GRADE_9_GRAMMAR_CURRICULUM.questions,
  ...GRADE_9_SKILL_CURRICULUM.questions,
  ...GRADE_10_CURRICULUM.questions,
  ...GRADE_10_GRAMMAR_CURRICULUM.questions,
];

export const SEED_BADGES: BadgeDef[] = [
  { code: 'first_victory', title: 'First Victory', description: 'Complete your first practice quiz.', icon: 'sparkles' },
  { code: 'boss_slayer', title: 'Boss Slayer', description: 'Defeat any Chapter Boss Battle.', icon: 'sword' },
  { code: 'streak_3', title: '3-Day Flame', description: 'Keep a 3-day study streak alive.', icon: 'flame' },
  { code: 'accuracy_ace', title: 'Accuracy Ace', description: 'Score 90%+ on any quiz or boss battle.', icon: 'target' },
  { code: 'duel_winner', title: 'Arena Challenger', description: 'Enter or win an Arena duel.', icon: 'trophy' },
];

export const SEED_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-1',
    title: 'New NCERT NCF-SE 2026 Syllabi Live (Classes 6–10)!',
    body: 'Study the official New NCERT books: Ganita Prakash, Curiosity, Exploring Society & Poorvi (Classes 6–8), plus 2026 Class 9 Ganita Manjari, Exploration, Understanding Society, Kaveri & AI 417 / IT 402.',
    is_active: true,
    created_at: new Date(Date.now() - 86400 * 1000).toISOString(),
  },
];

// No fake pre-seeded workspace or dummy student profiles; every student signs in to create their own profile
export const DEMO_PROFILES: Profile[] = [];

export const DEMO_PROGRESS: ChapterProgress[] = [];

export const DEMO_ATTEMPTS: QuizAttempt[] = [];

export const DEMO_DUELS: Duel[] = [];

export const DEMO_USER_BADGES: UserBadge[] = [];
