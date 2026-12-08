import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  Play,
  RotateCcw,
  Square,
  Volume2,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { musicEngine } from '../services/musicEngine';
import { selectFreshQuestionSlice } from '../services/patternEngine';
import { voiceEngine, type VoiceRate } from '../services/voiceEngine';
import type { Chapter, Flashcard, Question } from '../types/domain';
import { QuizEngine, type QuizResult } from './QuizEngine';
import { ScienceDiagram } from './ScienceDiagram';

const VOICE_RATES: VoiceRate[] = [0.9, 1, 1.15, 1.3];

interface SuperFastRevisionProps {
  chapter: Chapter;
  subjectName: string;
  flashcards: Flashcard[];
  quizQuestions: Question[];
  conceptsDone: boolean;
  onMarkRevisionDone: () => Promise<void>;
  onQuizComplete: (res: QuizResult) => Promise<void>;
  onExitToNormal?: () => void;
  onChallengeBoss?: () => void;
}

export const SuperFastRevision: React.FC<SuperFastRevisionProps> = ({
  chapter,
  subjectName,
  quizQuestions,
  conceptsDone,
  onMarkRevisionDone,
  onQuizComplete,
  onExitToNormal,
  onChallengeBoss,
}) => {
  const { user } = useAuth();
  const notes = chapter.concept_notes;
  const [phase, setPhase] = useState<'slides' | 'quiz'>('slides');
  const [noteIdx, setNoteIdx] = useState(0);
  const [sprintCount, setSprintCount] = useState<5 | 8>(5);
  const [autoSkipCorrect, setAutoSkipCorrect] = useState(true);

  const [isSpeaking, setIsSpeaking] = useState(() => voiceEngine.isSpeaking());
  const [voiceRate, setVoiceRate] = useState<VoiceRate>(() => voiceEngine.getRate());
  const [voiceName, setVoiceName] = useState(() => voiceEngine.getBestVoiceName());
  const [hasNeuralVoice, setHasNeuralVoice] = useState(() => voiceEngine.hasNeuralHumanVoice());
  const [autoAdvanceVoice, setAutoAdvanceVoice] = useState(true);

  useEffect(() => {
    setPhase('slides');
    setNoteIdx(0);
    voiceEngine.stop();
  }, [chapter.id]);

  useEffect(() => {
    const unsub = voiceEngine.subscribe(() => {
      setIsSpeaking(voiceEngine.isSpeaking());
      setVoiceRate(voiceEngine.getRate());
      setVoiceName(voiceEngine.getBestVoiceName());
      setHasNeuralVoice(voiceEngine.hasNeuralHumanVoice());
    });
    return () => {
      unsub();
      voiceEngine.stop();
    };
  }, []);

  const current = notes[noteIdx] || notes[0];

  const speakSlide = useCallback(
    (targetIdx = noteIdx) => {
      const target = notes[targetIdx];
      if (!target) return;
      const script = [
        target.title,
        target.summary,
        ...target.key_points.slice(0, 3),
        target.formula_or_rule ? `Key rule: ${target.formula_or_rule}` : '',
        `Exam trap: ${target.exam_trap}`,
      ]
        .filter(Boolean)
        .join('. ');

      voiceEngine.speak(script, () => {
        if (autoAdvanceVoice && targetIdx + 1 < notes.length) {
          const next = targetIdx + 1;
          setNoteIdx(next);
          speakSlide(next);
        }
      });
    },
    [autoAdvanceVoice, noteIdx, notes]
  );

  const handleToggleListen = () => {
    if (isSpeaking) {
      voiceEngine.stop();
    } else {
      speakSlide(noteIdx);
    }
  };

  const handleSelectSlide = useCallback(
    (idx: number) => {
      musicEngine.playSfx('click');
      const wasSpeaking = voiceEngine.isSpeaking();
      voiceEngine.stop();
      setNoteIdx(idx);
      if (wasSpeaking) {
        speakSlide(idx);
      }
    },
    [speakSlide]
  );

  useEffect(() => {
    if (phase !== 'slides') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' && noteIdx + 1 < notes.length) {
        handleSelectSlide(noteIdx + 1);
      } else if (e.key === 'ArrowLeft' && noteIdx > 0) {
        handleSelectSlide(noteIdx - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectSlide, noteIdx, notes.length, phase]);

  const rapidQuizPool = useMemo(
    () =>
      selectFreshQuestionSlice(
        quizQuestions,
        user?.id,
        sprintCount,
        `exam-fast-${chapter.id}-${sprintCount}-${phase}`
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chapter.id, phase === 'quiz', quizQuestions, sprintCount]
  );

  const startFastQuiz = async () => {
    voiceEngine.stop();
    musicEngine.playSfx('victory');
    if (!conceptsDone) {
      await onMarkRevisionDone();
    }
    setPhase('quiz');
  };

  const handleSprintComplete = async (res: QuizResult) => {
    if (!conceptsDone && res.total > 0 && res.score / res.total >= 0.6) {
      await onMarkRevisionDone();
    }
    await onQuizComplete(res);
  };

  return (
    <div className="animate-stage-enter space-y-5">
      {/* Exam-Time Only Notice Banner */}
      <div className="rounded-xl border border-amber-800/60 bg-amber-950/35 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-700/70 bg-amber-950/60 text-amber-300">
              <Zap className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-zinc-100 sm:text-lg">
                  Exam Speedrun Revision
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-800/60 bg-rose-950/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  <AlertTriangle className="h-3 w-3" /> Only Use During Exams
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-amber-100">
                <strong>Emergency Clutch Mode:</strong> Exam tomorrow &amp; low on time? Listen or speed-swipe the slides with zero textbook yapping, dodge the examiner traps, then speedrun the quiz. Learning for the first time?{' '}
                {onExitToNormal ? (
                  <button
                    type="button"
                    onClick={() => {
                      voiceEngine.stop();
                      onExitToNormal();
                    }}
                    className="font-semibold text-[#8E9BFF] underline hover:text-indigo-200"
                  >
                    Hit the 5-Scene Explainer instead →
                  </button>
                ) : (
                  'Hit the 5-Scene Explainer instead.'
                )}
              </p>
            </div>
          </div>

          {/* 2-Step Phase Switcher */}
          <div className="inline-flex rounded-lg border border-amber-800/60 bg-[#13151B] p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPhase('slides')}
              className={`rounded-md px-3 py-1.5 transition ${
                phase === 'slides'
                  ? 'bg-[#6D7BFF] text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              1. Rapid Slides ({notes.length})
            </button>
            <button
              type="button"
              onClick={() => {
                voiceEngine.stop();
                setPhase('quiz');
              }}
              className={`rounded-md px-3 py-1.5 transition ${
                phase === 'quiz'
                  ? 'bg-amber-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              2. Fast Quiz Questions
            </button>
          </div>
        </div>
      </div>

      {phase === 'slides' ? (
        notes.length === 0 ? (
          <div className="paper-card rounded-xl p-8 text-center text-sm text-zinc-400">
            No topic slides available yet for this chapter. Jump straight to the Fast Quiz Questions!
          </div>
        ) : (
          <div className="space-y-4">
            {/* Topic Selector Pills */}
            <div className="paper-card rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Slide {noteIdx + 1} of {notes.length} · All Chapter Topics
                </span>
                <button
                  type="button"
                  onClick={() => void startFastQuiz()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Skip Slides → Speedrun Quiz
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {notes.map((n, idx) => (
                  <button
                    key={n.title}
                    type="button"
                    onClick={() => handleSelectSlide(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      noteIdx === idx
                        ? 'bg-[#6D7BFF] font-semibold text-white'
                        : idx < noteIdx
                        ? 'border border-emerald-800/60 bg-emerald-950/35 text-emerald-300'
                        : 'border border-[#262934] bg-[#181B24] text-zinc-300 hover:bg-[#1A1D26]'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        noteIdx === idx
                          ? 'bg-[#13151B]/20 text-white'
                          : idx < noteIdx
                          ? 'bg-emerald-900/60 text-emerald-200'
                          : 'bg-[#262934] text-zinc-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="max-w-[210px] truncate">{n.title}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Slide Card Styled Like 5-Scene Explainer + Listening Bar */}
            <div className="paper-card space-y-5 rounded-xl p-5 sm:p-6">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A1D26]">
                <div
                  className="h-full rounded-full bg-[#6D7BFF] transition-all duration-300"
                  style={{ width: `${((noteIdx + 1) / notes.length) * 100}%` }}
                />
              </div>

              <div
                key={noteIdx}
                className="animate-stage-enter space-y-4 rounded-xl border border-[#262934] bg-[#181B24]/70 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1.5 rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#8E9BFF]">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>
                      Topic {noteIdx + 1} / {notes.length} · Speedrun Slide (Zero Yapping)
                    </span>
                  </div>

                  {/* Listening Controls Matching 5-Scene Explainer */}
                  {voiceEngine.isSupported() && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleListen}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          isSpeaking
                            ? 'bg-rose-600 text-white hover:bg-rose-700'
                            : 'bg-[#6D7BFF] text-white hover:bg-[#5B69F0]'
                        }`}
                      >
                        {isSpeaking ? (
                          <>
                            <span className="flex h-3 items-end gap-0.5">
                              <span className="h-3 w-0.5 rounded-full bg-[#13151B] animate-eq-1" />
                              <span className="h-3 w-0.5 rounded-full bg-[#13151B] animate-eq-2" />
                              <span className="h-3 w-0.5 rounded-full bg-[#13151B] animate-eq-3" />
                            </span>
                            <Square className="h-2.5 w-2.5 fill-current" /> Stop Listening
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5" /> Listen ({voiceRate}x)
                          </>
                        )}
                      </button>

                      <div className="flex items-center rounded-lg border border-[#262934] bg-[#13151B] p-0.5">
                        {VOICE_RATES.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => {
                              const wasSpeaking = voiceEngine.isSpeaking();
                              voiceEngine.setRate(rate);
                              setVoiceRate(rate);
                              if (wasSpeaking) {
                                speakSlide(noteIdx);
                              }
                            }}
                            className={`rounded-md px-2 py-1 text-[10px] font-bold transition ${
                              voiceRate === rate
                                ? 'bg-[#6D7BFF] text-white'
                                : 'text-zinc-400 hover:text-zinc-100'
                            }`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setAutoAdvanceVoice((prev) => !prev)}
                        title="Automatically advance & read next topic slide"
                        className={`rounded-lg border px-2.5 py-1 text-[10px] font-semibold transition ${
                          autoAdvanceVoice
                            ? 'border-emerald-800/60 bg-emerald-950/35 text-emerald-300'
                            : 'border-[#262934] bg-[#13151B] text-zinc-400'
                        }`}
                      >
                        {autoAdvanceVoice ? 'Auto-Next On' : 'Auto-Next Off'}
                      </button>

                      <span
                        title={
                          hasNeuralVoice
                            ? `Neural Human Voice: ${voiceName}`
                            : 'Open in Edge or Chrome for free built-in cloud Neural voices'
                        }
                        className="hidden items-center rounded-lg border border-[#262934] bg-[#13151B] px-2 py-1 text-[10px] font-medium text-zinc-400 sm:inline-flex"
                      >
                        {voiceName}
                      </span>
                    </div>
                  )}
                </div>

                <h3 className="font-display text-xl font-bold text-zinc-100 sm:text-2xl">
                  {current.title}
                </h3>

                <p className="text-[15px] leading-relaxed text-zinc-300 sm:text-base">
                  {current.summary}
                </p>

                {current.key_points.length > 0 && (
                  <ul className="grid gap-2 pt-1 text-sm text-zinc-200">
                    {current.key_points.slice(0, 3).map((pt, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 rounded-lg border border-[#262934] bg-[#13151B] px-3.5 py-2.5"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1A1D26] text-[10px] font-bold text-zinc-300">
                          {i + 1}
                        </span>
                        <span className="leading-relaxed">{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <ScienceDiagram
                  subjectName={subjectName}
                  chapterTitle={chapter.title}
                  topicTitle={current.title}
                />

                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  {current.formula_or_rule && (
                    <div className="rounded-lg border border-emerald-800/60 bg-emerald-950/35 p-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        <Calculator className="h-3.5 w-3.5" /> Cheat Code (Memorise)
                      </div>
                      <div className="mt-1 font-mono text-xs font-semibold text-emerald-100 sm:text-sm">
                        {current.formula_or_rule}
                      </div>
                    </div>
                  )}

                  <div className="rounded-lg border border-amber-800/60 bg-amber-950/35 p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" /> Examiner Bait — Don&apos;t Get Cooked
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-amber-100 sm:text-sm">
                      {current.exam_trap}
                    </p>
                  </div>
                </div>
              </div>

              {/* Slide Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={noteIdx === 0}
                  onClick={() => handleSelectSlide(Math.max(0, noteIdx - 1))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-[#181B24] disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Prev Topic
                </button>

                <span className="text-xs font-medium text-zinc-400">
                  Topic {noteIdx + 1} of {notes.length} · ← / → keys to navigate
                </span>

                {noteIdx + 1 < notes.length ? (
                  <button
                    type="button"
                    onClick={() => handleSelectSlide(noteIdx + 1)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D7BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B69F0]"
                  >
                    Next Topic <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startFastQuiz()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Start Fast Quiz Questions <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          {/* Speed Controls Bar for Fast Exam Questions */}
          <div className="paper-card flex flex-wrap items-center justify-between gap-2.5 rounded-xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-[#262934] bg-[#1A1D26] p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setSprintCount(5)}
                  className={`rounded-md px-3 py-1 transition ${
                    sprintCount === 5
                      ? 'bg-[#13151B] text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Ultra-Fast · 5 Qs
                </button>
                <button
                  type="button"
                  onClick={() => setSprintCount(8)}
                  className={`rounded-md px-3 py-1 transition ${
                    sprintCount === 8
                      ? 'bg-[#13151B] text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Full Sprint · 8 Qs
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAutoSkipCorrect((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  autoSkipCorrect
                    ? 'border-emerald-800/60 bg-emerald-950/35 text-emerald-300'
                    : 'border-[#262934] bg-[#13151B] text-zinc-400'
                }`}
              >
                Auto-Next Correct: {autoSkipCorrect ? 'On (0.75s)' : 'Off'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPhase('slides')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#13151B] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-[#181B24]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Back to Rapid Slides
            </button>
          </div>

          <QuizEngine
            key={`exam-fast-${chapter.id}-${sprintCount}`}
            questions={rapidQuizPool}
            replayPool={quizQuestions}
            mode="practice"
            title={`${chapter.title} — Exam Fast Quiz`}
            bonusXp={25}
            autoAdvanceCorrect={autoSkipCorrect}
            onComplete={handleSprintComplete}
            onReviewConcepts={() => setPhase('slides')}
            onAdvanceStage={onChallengeBoss}
            advanceLabel="Challenge Chapter Boss"
          />
        </div>
      )}
    </div>
  );
};
