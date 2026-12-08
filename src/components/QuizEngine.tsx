import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Flame,
  Heart,
  Keyboard,
  Lightbulb,
  RotateCcw,
  ShieldAlert,
  Sword,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getRightAnswerHype, getWrongAnswerQuote } from '../data/quotes';
import { runLocalSocraticTutor } from '../services/localTutorEngine';
import { musicEngine } from '../services/musicEngine';
import { recordAnswerEvent, selectFreshQuestionSlice } from '../services/patternEngine';
import { dedupeQuestionPool } from '../services/questionBankExpander';
import type { Question } from '../types/domain';

function normalizeBlankText(raw: string): string {
  return raw
    .trim()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/^['"`]+|['"`]+$/g, '')
    .replace(/[.,;!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function normalizeCodeLine(line: string): string {
  const match = line.match(/^(\s*)(.*)$/);
  const rawIndent = (match?.[1] ?? '').replace(/\t/g, '    ');
  // Normalize 1-4 spaces (e.g. 2 or 4 spaces) to 1 indent level while rejecting missing indentation (0 spaces)
  const indentLevel = rawIndent.length === 0 ? 0 : Math.ceil(rawIndent.length / 4);
  const indent = '    '.repeat(indentLevel);
  const body = (match?.[2] ?? '')
    .trimEnd()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/'/g, '"')
    .replace(/\s*(==|!=|<=|>=|=|,)\s*/g, '$1')
    .replace(/\s*:\s*$/, ':')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s{2,}/g, ' ');
  return `${indent}${body}`;
}

function normalizeCodeSnippet(raw: string): string {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(normalizeCodeLine)
    .filter((line) => line.trim() !== '');
  return lines.join('\n');
}

function getLineLeadingSpaces(line: string): number {
  const match = line.replace(/\t/g, '    ').match(/^(\s*)/);
  return match?.[1]?.length ?? 0;
}

/** Provides concrete line-by-line feedback when a student's code_fix answer does not pass. */
export function diagnoseCodeFixMismatch(question: Question, rawInput: string): string | null {
  if (question.question_type !== 'code_fix') return null;
  const expected =
    question.accepted_answers?.[0] ?? question.options[question.correct_index] ?? '';
  if (!expected) return null;

  const userLines = rawInput.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim() !== '');
  const expLines = expected.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim() !== '');

  for (let i = 0; i < Math.min(userLines.length, expLines.length); i++) {
    const expIndent = getLineLeadingSpaces(expLines[i]);
    const userIndent = getLineLeadingSpaces(userLines[i]);
    if (expIndent > 0 && userIndent === 0 && normalizeCodeLine(expLines[i]).trim() === normalizeCodeLine(userLines[i]).trim()) {
      return `Line ${i + 1} (\`${userLines[i].trim()}\`) has 0 spaces — indent it by pressing Tab (or +4 Spaces) at the start of line ${i + 1}.`;
    }
    if (expLines[i].trimEnd().endsWith(':') && !userLines[i].trimEnd().endsWith(':')) {
      return `Line ${i + 1} is missing the trailing colon \`:\`.`;
    }
    if (expLines[i].includes('==') && userLines[i].includes('=') && !userLines[i].includes('==')) {
      return `Line ${i + 1} still uses \`=\` (assignment) instead of \`==\` (equality comparison).`;
    }
    if (expLines[i].trim().startsWith('=') && !userLines[i].trim().startsWith('=')) {
      return `Spreadsheet formulas must start with \`=\` (for example: ${expLines[i].trim()}).`;
    }
  }
  return 'Compare your code line by line with the accepted solution below.';
}

/**
 * Evaluates a student's typed answer for `fill_blank` or `code_fix` questions
 * with forgiving whitespace/quote normalization while preserving Python indentation.
 */
export function evaluateTypedAnswer(question: Question, rawInput: string): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed) return false;

  const candidates =
    question.accepted_answers && question.accepted_answers.length > 0
      ? question.accepted_answers
      : [question.options[question.correct_index] ?? ''].filter(Boolean);

  if (question.question_type === 'code_fix') {
    const userCode = normalizeCodeSnippet(rawInput);
    const isFormula = candidates.some((c) => c.trim().startsWith('='));
    if (isFormula) {
      const compactUser = userCode.replace(/\s+/g, '').toLowerCase();
      return candidates.some(
        (ans) => normalizeCodeSnippet(ans).replace(/\s+/g, '').toLowerCase() === compactUser
      );
    }
    return candidates.some((ans) => normalizeCodeSnippet(ans) === userCode);
  }

  const normalizedUser = normalizeBlankText(rawInput);
  const compactUser = rawInput.trim().replace(/\s+/g, '').toLowerCase();
  return candidates.some((ans) => {
    const normalizedAns = normalizeBlankText(ans);
    if (normalizedAns === normalizedUser) return true;
    // Also match exact symbols/slices like nums[-1] or 1/2 without spaces
    return ans.trim().replace(/\s+/g, '').toLowerCase() === compactUser;
  });
}

export interface QuizResult {
  score: number;
  total: number;
  xpEarned: number;
  durationSec: number;
  bossDefeated: boolean;
}

interface QuizEngineProps {
  questions: Question[];
  replayPool?: Question[];
  mode: 'practice' | 'boss' | 'mock' | 'duel';
  title: string;
  bossName?: string;
  bossTitle?: string;
  timeLimitSec?: number;
  bonusXp?: number;
  autoAdvanceCorrect?: boolean;
  onComplete: (result: QuizResult) => Promise<void>;
  onReviewConcepts?: () => void;
  onAdvanceStage?: () => void;
  advanceLabel?: string;
}

export const QuizEngine: React.FC<QuizEngineProps> = ({
  questions,
  replayPool,
  mode,
  title,
  bossName = 'Chapter Guardian',
  bossTitle = 'Concept Boss',
  timeLimitSec,
  bonusXp = 0,
  autoAdvanceCorrect = false,
  onComplete,
  onReviewConcepts,
  onAdvanceStage,
  advanceLabel,
}) => {
  const { user, dataset } = useAuth();
  const [activePool, setActivePool] = useState<Question[]>(() => dedupeQuestionPool(questions));
  const [index, setIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [typedInput, setTypedInput] = useState<string>(questions[0]?.starter_code ?? '');
  const [typedResult, setTypedResult] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [consecutiveWrong, setConsecutiveWrong] = useState(0);
  const [hintText, setHintText] = useState<string | null>(null);
  const [xpEarned, setXpEarned] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [missedList, setMissedList] = useState<Question[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(timeLimitSec ?? 0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const questionStartRef = useRef<number>(Date.now());
  const codeTextareaRef = useRef<HTMLTextAreaElement | null>(null);
    const keyActionRef = useRef<{
    canAnswer: boolean;
    optionCount: number;
    isTrueFalse: boolean;
    onSelect: (idx: number) => void;
    onNext: () => void;
  }>({
    canAnswer: false,
    optionCount: 0,
    isTrueFalse: false,
    onSelect: () => undefined,
    onNext: () => undefined,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const state = keyActionRef.current;
      if (state.canAnswer) {
        const keyMap: Record<string, number> = state.isTrueFalse
          ? { '1': 0, '2': 1, t: 0, T: 0, f: 1, F: 1 }
          : {
              '1': 0, '2': 1, '3': 2, '4': 3,
              a: 0, b: 1, c: 2, d: 3,
              A: 0, B: 1, C: 2, D: 3,
            };
        if (e.key in keyMap && keyMap[e.key] < state.optionCount) {
          e.preventDefault();
          state.onSelect(keyMap[e.key]);
        }
      } else if (e.key === 'Enter' && state.optionCount > 0) {
        e.preventDefault();
        state.onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const poolKey = questions.map((q) => q.id).join('|');

  // Reset only when the actual question IDs or time limit change (not on dataset re-fetch)
  useEffect(() => {
    const clean = dedupeQuestionPool(questions);
    setActivePool(clean);
    setIndex(0);
    setSelectedOption(null);
    setTypedInput(clean[0]?.starter_code ?? '');
    setTypedResult('idle');
    setScore(0);
    setCombo(0);
    setConsecutiveWrong(0);
    setHintText(null);
    setXpEarned(0);
    setHearts(3);
    setMissedList([]);
    setSecondsLeft(timeLimitSec ?? 0);
    setElapsedSec(0);
    setFinished(false);
    questionStartRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolKey, timeLimitSec]);

  const isBoss = mode === 'boss';

  // Automatic contextual music: Boss Mode during boss battle, Focus Lofi during practice/mock/duel, Victory Drive on win
  useEffect(() => {
    if (activePool.length === 0) return;
    if (finished) {
      const accuracy = (score / activePool.length) * 100;
      const won = isBoss ? hearts > 0 && accuracy >= 70 : accuracy >= 70;
      musicEngine.playScene(won ? 'victory' : 'idle');
      return;
    }
    musicEngine.playScene(isBoss ? 'boss' : 'study');
  }, [activePool.length, finished, hearts, isBoss, score]);

  useEffect(() => {
    return () => {
      musicEngine.playScene('idle');
    };
  }, []);

  useEffect(() => {
    if (finished || activePool.length === 0) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      if (timeLimitSec) {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            window.clearInterval(timer);
            setFinished(true);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, activePool.length, timeLimitSec]);

  const currentForHook = activePool[index];
  const isInteractiveHook =
    currentForHook?.question_type === 'fill_blank' || currentForHook?.question_type === 'code_fix';
  const hookAnswered = isInteractiveHook ? typedResult !== 'idle' : selectedOption !== null;
  const hookIsCorrect =
    Boolean(currentForHook) &&
    (isInteractiveHook ? typedResult === 'correct' : selectedOption === currentForHook.correct_index);

  useEffect(() => {
    if (!autoAdvanceCorrect || finished || !hookAnswered || !hookIsCorrect || activePool.length === 0) return;
    const t = window.setTimeout(() => {
      keyActionRef.current.onNext();
    }, 750);
    return () => window.clearTimeout(t);
  }, [activePool.length, autoAdvanceCorrect, finished, hookAnswered, hookIsCorrect, index]);

  const finishQuiz = async (finalScore: number, finalXp: number, finalHearts: number) => {
    setFinished(true);
    setSubmitting(true);
    const accuracy = activePool.length > 0 ? finalScore / activePool.length : 0;
    const bossDefeated = isBoss && finalHearts > 0 && accuracy >= 0.7;
    const bonusXp = bossDefeated ? 75 : 0;
    await onComplete({
      score: finalScore,
      total: activePool.length,
      xpEarned: finalXp + bonusXp,
      durationSec: elapsedSec,
      bossDefeated,
    });
    setSubmitting(false);
  };

  if (activePool.length === 0) {
    return (
      <div className="paper-card rounded-xl p-8 text-center text-sm text-zinc-400">
        No questions available yet. Admins can add questions from the Admin Panel.
      </div>
    );
  }

  const startRunWithPool = (pool: Question[]) => {
    setActivePool(pool);
    setIndex(0);
    setSelectedOption(null);
    setTypedInput(pool[0]?.starter_code ?? '');
    setTypedResult('idle');
    setScore(0);
    setCombo(0);
    setConsecutiveWrong(0);
    setHintText(null);
    setXpEarned(0);
    setHearts(3);
    setMissedList([]);
    setElapsedSec(0);
    setSecondsLeft(timeLimitSec ?? 0);
    setFinished(false);
    questionStartRef.current = Date.now();
  };

  if (finished) {
    const accuracy = Math.round((score / activePool.length) * 100);
    const bossDefeated = isBoss && hearts > 0 && accuracy >= 70;
    const mastered = isBoss ? bossDefeated : accuracy >= 70;
    const displayXp = xpEarned + (bossDefeated ? 75 : 0) + bonusXp;

    return (
      <div className="paper-card mx-auto max-w-2xl space-y-5 rounded-xl p-7 text-center">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-xl border ${
            mastered
              ? 'border-emerald-800/60 bg-emerald-950/35 text-emerald-400'
              : 'border-amber-800/60 bg-amber-950/35 text-amber-400'
          }`}
        >
          {isBoss ? <Sword className="h-7 w-7" /> : <Trophy className="h-7 w-7" />}
        </div>

        <div>
          <h3 className="font-display text-2xl font-bold text-zinc-100">
            {isBoss
              ? bossDefeated
                ? `${bossName} Cooked! Stage Mastered`
                : `${bossName} Clutched On — Run It Back!`
              : mastered
              ? 'W Secured! Stage Cleared'
              : 'Close Clutch — Lock In & Run It Back!'}
          </h3>
          <p className="mt-1 text-sm text-zinc-400">
            {mastered
              ? `${title} · ${elapsedSec}s elapsed`
              : isBoss
              ? 'Target 70%+ accuracy (and survive with Hearts) to defeat the Boss.'
              : 'Target 70%+ accuracy to master this practice set.'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#262934] bg-[#181B24] p-4">
          <div>
            <div className="text-xs text-zinc-400">Score</div>
            <div className="mt-1 font-display text-xl font-bold text-zinc-100">
              {score}/{activePool.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Accuracy</div>
            <div
              className={`mt-1 font-display text-xl font-bold ${
                accuracy >= 70 ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {accuracy}%
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">XP Earned</div>
            <div className="mt-1 font-display text-xl font-bold text-[#8E9BFF]">
              +{displayXp}
            </div>
          </div>
        </div>

        {submitting && <p className="text-xs text-zinc-400">Saving attempt &amp; mastery...</p>}

        {/* Missed Questions Breakdown so student sees exactly what to fix */}
        {missedList.length > 0 && (
          <div className="space-y-2 rounded-xl border border-rose-800/60 bg-rose-950/30 p-4 text-left">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-300">
              What You Missed ({missedList.length}) — Fix Before Retrying
            </div>
            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {missedList.map((mq) => (
                <div
                  key={mq.id}
                  className="rounded-lg border border-[#262934] bg-[#13151B] p-3 text-xs"
                >
                  <div className="font-semibold text-zinc-100">{mq.prompt}</div>
                  <div className="mt-1 font-medium text-emerald-400">
                    Correct: {mq.options[mq.correct_index]}
                  </div>
                  <div className="mt-0.5 text-zinc-400">{mq.explanation}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Gamified Retry / Advance Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {!mastered && missedList.length > 0 && (
            <button
              type="button"
              onClick={() => startRunWithPool(missedList)}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
            >
              <RotateCcw className="h-4 w-4" /> Retry Missed ({missedList.length})
            </button>
          )}

          {!mastered && onReviewConcepts && (
            <button
              type="button"
              onClick={onReviewConcepts}
              className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-[#181B24]"
            >
              <BookOpen className="h-4 w-4 text-[#8E9BFF]" /> Review 5-Scene Explainer
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const sourcePool = replayPool && replayPool.length > 0 ? replayPool : questions;
              const freshNext = selectFreshQuestionSlice(
                sourcePool,
                user?.id,
                Math.max(1, questions.length),
                `replay-${Date.now()}`
              );
              startRunWithPool(freshNext.length > 0 ? freshNext : dedupeQuestionPool(questions));
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-5 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-[#181B24]"
          >
            <RotateCcw className="h-4 w-4" />{' '}
            {mastered ? 'Practice Fresh Set' : isBoss ? 'Retry Fresh Battle' : 'Try Fresh Questions'}
          </button>

          {mastered && onAdvanceStage && advanceLabel && (
            <button
              type="button"
              onClick={onAdvanceStage}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {advanceLabel} <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const current = activePool[index];
  const isInteractiveType =
    current.question_type === 'fill_blank' || current.question_type === 'code_fix';
  const answered = isInteractiveType ? typedResult !== 'idle' : selectedOption !== null;
  const isCorrect = isInteractiveType
    ? typedResult === 'correct'
    : selectedOption === current.correct_index;
  const bossHpPct = Math.max(0, Math.round(100 - (score / activePool.length) * 100));

  const recordOutcome = (correct: boolean) => {
    const thinkTimeMs = Math.max(300, Date.now() - questionStartRef.current);

    if (user) {
      recordAnswerEvent(user.id, {
        questionId: current.id,
        chapterId: current.chapter_id,
        questionType: current.question_type,
        difficulty: current.difficulty,
        correct,
        thinkTimeMs,
        timestamp: new Date().toISOString(),
      });
    }

    if (correct) {
      musicEngine.playSfx('correct');
      const nextCombo = combo + 1;
      const multiplier = nextCombo >= 3 ? 2 : nextCombo === 2 ? 1.5 : 1;
      const gained = Math.round((isBoss ? 30 : 20) * multiplier);
      setCombo(nextCombo);
      setConsecutiveWrong(0);
      setScore((s) => s + 1);
      setXpEarned((x) => x + gained);
    } else {
      musicEngine.playSfx('wrong');
      setCombo(0);
      setConsecutiveWrong((c) => c + 1);
      setMissedList((prev) => [...prev, current]);
      if (isBoss) {
        setHearts((h) => Math.max(0, h - 1));
      }
    }
  };

  const handleSelect = (optIdx: number) => {
    if (answered || isInteractiveType) return;
    setSelectedOption(optIdx);
    recordOutcome(optIdx === current.correct_index);
  };

  const handleSubmitTyped = () => {
    if (answered || !isInteractiveType || !typedInput.trim()) return;
    const correct = evaluateTypedAnswer(current, typedInput);
    setTypedResult(correct ? 'correct' : 'wrong');
    recordOutcome(correct);
  };

  const handleIndentCurrentLine = () => {
    if (answered) return;
    const el = codeTextareaRef.current;
    const pos = el ? el.selectionStart : typedInput.length;
    const lineStart = typedInput.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
    const updated = `${typedInput.slice(0, lineStart)}    ${typedInput.slice(lineStart)}`;
    setTypedInput(updated);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.selectionStart = el.selectionEnd = pos + 4;
      }
    });
  };

  const handleCodeEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated = `${typedInput.slice(0, start)}    ${typedInput.slice(end)}`;
      setTypedInput(updated);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const lineStart = typedInput.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const currentLineBeforeCursor = typedInput.slice(lineStart, start);
      const baseIndent = currentLineBeforeCursor.match(/^\s*/)?.[0] ?? '';
      const extraIndent = currentLineBeforeCursor.trimEnd().endsWith(':') ? '    ' : '';
      const insertText = `\n${baseIndent}${extraIndent}`;
      const updated = `${typedInput.slice(0, start)}${insertText}${typedInput.slice(end)}`;
      setTypedInput(updated);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + insertText.length;
      });
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!answered) {
        handleSubmitTyped();
      } else {
        handleNext();
      }
    }
  };

  const handleRequestHint = () => {
    const ch = dataset.chapters.find((c) => c.id === current.chapter_id);
    const sub = dataset.subjects.find((s) => s.id === ch?.subject_id);
    const res = runLocalSocraticTutor({
      question: `${ch?.title || ''} ${current.prompt}`,
      selectedSubjectName: sub?.name || 'CBSE NCERT',
      mode: 'solve',
      userGrade: ch?.grade,
      chapterId: current.chapter_id,
      chapterTitle: ch?.title,
      subjects: dataset.subjects,
      chapters: dataset.chapters,
      flashcards: dataset.flashcards,
    });
    setHintText(res.answer);
  };

  const handleNext = () => {
    if (finished || submitting) return;
    if (isBoss && hearts <= 0) {
      void finishQuiz(score, xpEarned, hearts);
      return;
    }
    if (index + 1 >= activePool.length) {
      void finishQuiz(score, xpEarned, hearts);
    } else {
      const nextQuestion = activePool[index + 1];
      musicEngine.playSfx('click');
      setIndex((i) => i + 1);
      setSelectedOption(null);
      setTypedInput(nextQuestion?.starter_code ?? '');
      setTypedResult('idle');
      setHintText(null);
      questionStartRef.current = Date.now();
    }
  };

  keyActionRef.current = {
    canAnswer: !finished && !answered && !isInteractiveType,
    optionCount: finished
      ? 0
      : isInteractiveType
      ? 1
      : current.question_type === 'true_false'
      ? 2
      : current.options.length,
    isTrueFalse: !finished && current.question_type === 'true_false',
    onSelect: handleSelect,
    onNext: handleNext,
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {isBoss && (
        <div className="rounded-xl border border-rose-800/60 bg-rose-950/35 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-800/60 bg-rose-950/60 text-rose-400">
                <Sword className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-base font-bold text-zinc-100">{bossName}</div>
                <div className="text-xs font-medium text-rose-400">
                  {bossTitle} · Need 70%+ &amp; survive
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                {[0, 1, 2].map((heartIdx) => (
                  <Heart
                    key={heartIdx}
                    className={`h-4 w-4 ${
                      heartIdx < hearts ? 'fill-rose-600 text-rose-400' : 'text-zinc-700'
                    }`}
                  />
                ))}
              </div>
              {timeLimitSec && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#262934] bg-[#13151B] px-2.5 py-1 text-xs font-semibold tabular-nums text-amber-400">
                  <Clock className="h-3.5 w-3.5" /> {secondsLeft}s
                </span>
              )}
            </div>
          </div>

          <div className="mt-3">
            <div className="flex justify-between text-[11px] font-semibold text-rose-300">
              <span>Boss HP</span>
              <span>{bossHpPct}%</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-rose-950/70">
              <div
                className="h-full rounded-full bg-rose-600 transition-all duration-300"
                style={{ width: `${bossHpPct}%` }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#262934]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isBoss ? 'bg-rose-600' : 'bg-[#6D7BFF]'
            }`}
            style={{ width: `${Math.round(((index + 1) / Math.max(1, activePool.length)) * 100)}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[#222633] px-2.5 py-1 font-semibold tabular-nums text-zinc-100">
              Q {index + 1} / {activePool.length}
            </span>
            <span className="rounded-md border border-[#262934] bg-[#13151B] px-2.5 py-1 font-medium uppercase tracking-wider text-zinc-400">
              {current.question_type === 'code_fix'
                ? 'Code Fix'
                : current.question_type === 'fill_blank'
                ? 'Fill in Blank'
                : current.question_type === 'true_false'
                ? 'True / False'
                : current.question_type === 'assertion'
                ? 'Assertion–Reason'
                : current.question_type}{' '}
              · {current.difficulty}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-800/60 bg-amber-950/35 px-2.5 py-1 font-bold text-amber-300">
                <Flame className="h-3.5 w-3.5 text-amber-400" />{' '}
                {combo >= 4 ? `${combo}x Aura Unstoppable` : `${combo}x Cooking`}
              </span>
            )}
            {!isBoss && timeLimitSec && (
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-amber-400">
                <Clock className="h-3.5 w-3.5" /> {secondsLeft}s
              </span>
            )}
            <span className="rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-1 font-semibold tabular-nums text-[#8E9BFF]">
              +{xpEarned} XP
            </span>
          </div>
        </div>
      </div>

      <div className="paper-card rounded-xl p-6 sm:p-7">
        {!answered && consecutiveWrong >= 2 && (
          <div className="mb-4 rounded-lg border border-[#2E3556] bg-[#1D2136] px-3.5 py-2 text-xs text-indigo-200">
            Cogni Coach Tip: Take 3 extra seconds on this question and tap &ldquo;Need a Hint?&rdquo; if you want the method without spoiling the answer.
          </div>
        )}

        <div className="flex items-start justify-between gap-3">
          {current.question_type === 'assertion' &&
          /Assertion\s*\(A\)\s*:/i.test(current.prompt) &&
          /Reason\s*\(R\)\s*:/i.test(current.prompt) ? (
            <div className="flex-1 space-y-2.5">
              {(() => {
                const arMatch = current.prompt.match(
                  /Assertion\s*\(A\)\s*:\s*([\s\S]*?)\s*Reason\s*\(R\)\s*:\s*([\s\S]*)/i
                );
                const assertionText = arMatch?.[1]?.trim() || current.prompt;
                const reasonText = arMatch?.[2]?.trim() || '';
                return (
                  <>
                    <div className="rounded-lg border border-[#262934] bg-[#181B24] px-4 py-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#8E9BFF]">
                        Assertion (A)
                      </div>
                      <p className="mt-1 font-display text-base font-semibold leading-snug text-zinc-100">
                        {assertionText}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#262934] bg-[#181B24] px-4 py-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                        Reason (R)
                      </div>
                      <p className="mt-1 font-display text-base font-semibold leading-snug text-zinc-100">
                        {reasonText}
                      </p>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : (
            <h3 className="font-display text-lg font-bold leading-snug text-zinc-100 sm:text-xl">
              {current.prompt}
            </h3>
          )}
          {!answered && (
            <button
              type="button"
              onClick={handleRequestHint}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-800/60 bg-amber-950/35 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-950/60"
            >
              <Lightbulb className="h-3.5 w-3.5" /> Need a Hint?
            </button>
          )}
        </div>

        {hintText && !answered && (
          <div className="mt-4 whitespace-pre-line rounded-lg border border-amber-800/60 bg-amber-950/35 p-4 text-xs leading-relaxed text-amber-100">
            {hintText}
          </div>
        )}

        {current.question_type === 'code_fix' ? (
          <div className="mt-5 space-y-3">
            <div className="overflow-hidden rounded-xl border border-zinc-800 bg-slate-950 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                  <Code2 className="h-3.5 w-3.5" /> Interactive Code Fix Editor
                </span>
                {!answered && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleIndentCurrentLine}
                      className="inline-flex items-center gap-1 rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                    >
                      +4 Spaces (Indent Line)
                    </button>
                    {current.starter_code && (
                      <button
                        type="button"
                        onClick={() => setTypedInput(current.starter_code ?? '')}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700"
                      >
                        <RotateCcw className="h-3 w-3" /> Reset Starter Code
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-stretch">
                <div
                  aria-hidden="true"
                  className="select-none border-r border-slate-800 bg-slate-900/60 px-3 py-3 text-right font-mono text-sm leading-relaxed text-slate-500"
                >
                  {typedInput.split('\n').map((_, lineIdx) => (
                    <div key={lineIdx}>{lineIdx + 1}</div>
                  ))}
                </div>
                <textarea
                  ref={codeTextareaRef}
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  onKeyDown={handleCodeEditorKeyDown}
                  disabled={answered}
                  rows={Math.max(4, (typedInput.match(/\n/g)?.length ?? 0) + 2)}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  placeholder="Type or edit the corrected code here..."
                  className={`w-full resize-y bg-slate-950 px-4 py-3 font-mono text-sm leading-relaxed focus:outline-none ${
                    answered
                      ? isCorrect
                        ? 'text-emerald-300'
                        : 'text-rose-300'
                      : 'text-slate-100 placeholder:text-slate-500'
                  }`}
                />
              </div>
            </div>

            {!answered && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-zinc-400">
                  {current.input_hint ?? 'Fix the code above (Tab inserts 4 spaces · Ctrl+Enter checks)'}
                </span>
                <button
                  type="button"
                  disabled={!typedInput.trim()}
                  onClick={handleSubmitTyped}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Check Code Fix
                </button>
              </div>
            )}
          </div>
        ) : current.question_type === 'fill_blank' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitTyped();
            }}
            className="mt-5 space-y-3"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Keyboard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  autoFocus
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  disabled={answered}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  placeholder="Type your exact answer to fill the blank..."
                  className={`w-full rounded-lg border bg-[#13151B] py-3 pl-10 pr-4 text-sm font-medium focus:outline-none ${
                    answered
                      ? isCorrect
                        ? 'border-emerald-500 bg-emerald-950/35 text-emerald-200'
                        : 'border-rose-500 bg-rose-950/40 text-rose-200'
                      : 'border-[#2E3340] text-zinc-100 placeholder:text-zinc-400 focus:border-[#6D7BFF]'
                  }`}
                />
              </div>
              {!answered && (
                <button
                  type="submit"
                  disabled={!typedInput.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#6D7BFF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#5B69F0] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Check Answer
                </button>
              )}
            </div>
            {!answered && current.input_hint && (
              <p className="text-xs text-zinc-400">Format hint: {current.input_hint}</p>
            )}
          </form>
        ) : current.question_type === 'true_false' ? (
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[0, 1].map((optIdx) => {
              const label = current.options[optIdx] || (optIdx === 0 ? 'True' : 'False');
              const isSelected = selectedOption === optIdx;
              const isAnswer = optIdx === current.correct_index;

              let btnStyle =
                'border-[#262934] bg-[#13151B] text-zinc-100 hover:border-[#3A4050] hover:bg-[#181B24]';

              if (answered) {
                if (isAnswer) {
                  btnStyle = 'border-emerald-500 bg-emerald-950/35 text-emerald-100';
                } else if (isSelected) {
                  btnStyle = 'border-rose-500 bg-rose-950/40 text-rose-100';
                } else {
                  btnStyle = 'border-[#262934] bg-[#181B24] text-zinc-400';
                }
              }

              return (
                <button
                  key={`${current.id}-tf-${optIdx}`}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelect(optIdx)}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-base font-semibold transition ${btnStyle}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#262934] bg-[#181B24] text-xs font-bold text-zinc-300">
                      {optIdx === 0 ? 'T' : 'F'}
                    </span>
                    <span>{label}</span>
                  </div>
                  {answered && isAnswer && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                  )}
                  {answered && isSelected && !isAnswer && (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-5 space-y-2.5">
            {current.options.map((opt, optIdx) => {
              const isSelected = selectedOption === optIdx;
              const isAnswer = optIdx === current.correct_index;

              let btnStyle =
                'border-[#262934] bg-[#13151B] text-zinc-200 hover:border-[#6D7BFF]/60 hover:bg-[#1D2136]/60';
              if (answered) {
                if (isAnswer) {
                  btnStyle = 'border-emerald-500 bg-emerald-950/35 text-emerald-100';
                } else if (isSelected) {
                  btnStyle = 'border-rose-500 bg-rose-950/40 text-rose-100';
                } else {
                  btnStyle = 'border-[#262934] bg-[#181B24]/70 text-zinc-400';
                }
              }

              return (
                <button
                  key={`${current.id}-opt-${optIdx}`}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelect(optIdx)}
                  className={`group flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${btnStyle}`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-bold transition-colors ${
                        answered && isAnswer
                          ? 'border-emerald-700/70 bg-emerald-950/60 text-emerald-300'
                          : answered && isSelected
                          ? 'border-rose-700/70 bg-rose-950/60 text-rose-300'
                          : 'border-[#262934] bg-[#181B24] text-zinc-400 group-hover:border-[#6D7BFF]/50 group-hover:bg-[#1D2136] group-hover:text-[#8E9BFF]'
                      }`}
                    >
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span>{opt}</span>
                  </div>
                  {answered && isAnswer && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                  )}
                  {answered && isSelected && !isAnswer && (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {answered && (
          <div className="mt-5 space-y-3.5">
            <div
              className={`rounded-xl border p-4 text-xs leading-relaxed ${
                isCorrect
                  ? 'border-emerald-800/60 bg-emerald-950/35 text-emerald-100'
                  : 'border-amber-800/60 bg-amber-950/35 text-amber-100'
              }`}
            >
              <div className="mb-1 flex items-center gap-1.5 font-bold uppercase tracking-wider">
                <ShieldAlert className="h-4 w-4" />
                {isCorrect ? getRightAnswerHype(index + combo) : 'Plot Twist — Check This Concept:'}
              </div>
              {isInteractiveType && (
                <div className="mb-2.5 space-y-2">
                  {!isCorrect && current.question_type === 'code_fix' && (
                    <div className="rounded-lg border border-rose-800/60 bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-300">
                      Why it didn&apos;t pass: {diagnoseCodeFixMismatch(current, typedInput)}
                    </div>
                  )}
                  <div className="rounded-lg border border-[#262934] bg-[#13151B] p-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Accepted Answer:
                    </span>
                    <pre className="mt-1 whitespace-pre-wrap font-mono text-xs text-emerald-400">
                      {current.accepted_answers?.[0] ?? current.options[current.correct_index]}
                    </pre>
                  </div>
                </div>
              )}
              {current.explanation}
            </div>

            {!isCorrect && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#262934] bg-[#181B24] px-4 py-3 text-xs text-zinc-300">
                <Flame className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <span className="font-bold uppercase tracking-wider text-zinc-100">
                    Stay Locked In:{' '}
                  </span>
                  &ldquo;{getWrongAnswerQuote(index + missedList.length)}&rdquo;
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <span className="hidden text-[11px] text-zinc-400 sm:inline">
                Tip: Press <kbd className="rounded border border-[#2E3340] bg-[#1A1D26] px-1.5 py-0.5 text-[10px] text-zinc-300">Enter</kbd> to continue
              </span>
              <button
                type="button"
                onClick={handleNext}
                className="ml-auto inline-flex items-center gap-2 rounded-lg bg-[#6D7BFF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5B69F0]"
              >
                {isBoss && hearts <= 0
                  ? 'See Battle Result'
                  : index + 1 >= activePool.length
                  ? 'Finish & Claim XP'
                  : 'Next Question'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
