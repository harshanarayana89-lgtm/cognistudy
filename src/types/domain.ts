export type UserRole = 'student' | 'admin';
export type GradeLevel = 6 | 7 | 8 | 9 | 10;
export const GRADE_LEVELS: GradeLevel[] = [6, 7, 8, 9, 10];

export interface Profile {
  id: string;
  username: string;
  full_name: string;
  avatar_url?: string | null;
  role: UserRole;
  grade: GradeLevel;
  section: string;
  xp: number;
  level: number;
  streak_days: number;
  is_blocked?: boolean;
  blocked_reason?: string | null;
  last_active_at: string;
  created_at: string;
}

export interface ConceptNote {
  title: string;
  hook?: string;
  summary: string;
  key_points: string[];
  formula_or_rule?: string;
  analogy?: string;
  exam_trap: string;
}

export interface Subject {
  id: string;
  slug: string;
  name: string;
  description: string;
  accent_color: 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'violet';
  icon: 'calculator' | 'atom' | 'globe' | 'book' | 'microscope' | 'flask' | 'cpu' | 'briefcase';
  sort_order: number;
}

export interface Chapter {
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
  is_published: boolean;
  sort_order: number;
}

export interface Flashcard {
  id: string;
  chapter_id: string;
  front: string;
  back: string;
  tag: string;
}

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'mcq' | 'assertion' | 'case' | 'fill_blank' | 'code_fix' | 'true_false';

export interface Question {
  id: string;
  chapter_id: string;
  prompt: string;
  options: [string, string, string, string];
  correct_index: number;
  explanation: string;
  difficulty: QuestionDifficulty;
  question_type: QuestionType;
  is_boss_question: boolean;
  starter_code?: string;
  accepted_answers?: string[];
  input_hint?: string;
}

export interface ChapterProgress {
  id: string;
  user_id: string;
  chapter_id: string;
  concepts_done: boolean;
  flashcards_mastered: number;
  best_quiz_score: number;
  boss_defeated: boolean;
  mastery_pct: number;
  updated_at: string;
}

export type AttemptMode = 'practice' | 'boss' | 'mock' | 'duel';

export interface QuizAttempt {
  id: string;
  user_id: string;
  chapter_id: string | null;
  subject_id: string | null;
  mode: AttemptMode;
  score: number;
  total: number;
  xp_earned: number;
  duration_sec: number;
  created_at: string;
}

export interface Duel {
  id: string;
  challenger_id: string;
  opponent_id: string | null;
  subject_id: string;
  question_ids: string[];
  challenger_score: number | null;
  opponent_score: number | null;
  status: 'pending' | 'completed';
  winner_id: string | null;
  created_at: string;
}

export interface BadgeDef {
  code: string;
  title: string;
  description: string;
  icon: string;
}

export interface UserBadge {
  user_id: string;
  badge_code: string;
  earned_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  is_active: boolean;
  created_at: string;
}

export interface RankInfo {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
}

export function computeRank(xp: number): RankInfo {
  const level = Math.max(1, Math.floor(Math.sqrt(xp / 120)) + 1);
  const currentFloor = Math.pow(level - 1, 2) * 120;
  const nextFloor = Math.pow(level, 2) * 120;
  const span = Math.max(1, nextFloor - currentFloor);
  const progressPct = Math.min(100, Math.round(((xp - currentFloor) / span) * 100));

  let title = 'Scholar Initiate';
  if (level >= 10) title = 'NCERT Titan';
  else if (level >= 7) title = 'Board Challenger';
  else if (level >= 4) title = 'Concept Strategist';
  else if (level >= 2) title = 'NCERT Explorer';

  return {
    level,
    title,
    currentLevelXp: xp - currentFloor,
    nextLevelXp: nextFloor - currentFloor,
    progressPct,
  };
}
