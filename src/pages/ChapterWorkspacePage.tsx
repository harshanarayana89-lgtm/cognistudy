import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Layers,
  Shield,
  Sword,
  Zap,
} from 'lucide-react';
import { FiveSceneExplainer } from '../components/FiveSceneExplainer';
import { FlashcardDeck } from '../components/FlashcardDeck';
import { QuizEngine, type QuizResult } from '../components/QuizEngine';
import { SuperFastRevision } from '../components/SuperFastRevision';
import { useAuth } from '../context/AuthContext';
import {
  markConceptsDone,
  recordQuizAttempt,
  updateFlashcardsMastered,
} from '../services/dataService';
import { musicEngine } from '../services/musicEngine';
import { selectFreshQuestionSlice } from '../services/patternEngine';
import { expandChapterMcqsToTarget } from '../services/questionBankExpander';
import {
  trackStudyEvent,
  trackUserHeartbeat,
  trackVisitorStep,
} from '../services/telemetryService';

type TabKey = 'concepts' | 'flashcards' | 'practice' | 'boss' | 'fast';

export const ChapterWorkspacePage: React.FC = () => {
  const { subjectSlug, chapterSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, dataset, refreshData, showToast } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>(() =>
    searchParams.get('mode') === 'fast' ? 'fast' : 'concepts'
  );
  const [practiceSize, setPracticeSize] = useState<5 | 20>(20);

  useEffect(() => {
    setActiveTab(searchParams.get('mode') === 'fast' ? 'fast' : 'concepts');
  }, [chapterSlug, searchParams]);

  // Contextual focus audio while studying Concepts or Flashcards; QuizEngine handles quiz/boss/victory
  useEffect(() => {
    if (activeTab === 'concepts' || activeTab === 'flashcards') {
      musicEngine.playScene('study');
    }
    return () => {
      musicEngine.playScene('idle');
    };
  }, [activeTab]);

  const resolvedSubjectSlug = ['biology', 'physics', 'chemistry'].includes(subjectSlug || '')
    ? 'science'
    : subjectSlug;
  const subject = dataset.subjects.find((s) => s.slug === resolvedSubjectSlug);
  const chapter = dataset.chapters.find(
    (c) => c.slug === chapterSlug && (!subject || c.subject_id === subject.id)
  );

  // Track chapter open, note/flashcard opens, and active reading label for Admin console
  useEffect(() => {
    if (!user || !subject || !chapter) return;
    const modeLabel =
      activeTab === 'concepts'
        ? `Reading · ${chapter.chapter_number}. ${chapter.title}`
        : activeTab === 'flashcards'
        ? `Flashcards · ${chapter.chapter_number}. ${chapter.title}`
        : activeTab === 'practice'
        ? `Practice Quiz · ${chapter.chapter_number}. ${chapter.title}`
        : `Boss Battle · ${chapter.chapter_number}. ${chapter.title}`;

    trackUserHeartbeat({
      userId: user.id,
      name: user.full_name,
      username: user.username,
      lastOpened: modeLabel,
      where: `/subjects/${subject.slug}/${chapter.slug}`,
      studySecDelta: 0,
    });
    trackVisitorStep('picked_class_subject');

    if (activeTab === 'concepts') {
      trackStudyEvent({
        kind: 'note_open',
        userId: user.id,
        userName: user.full_name,
        username: user.username,
        subjectId: subject.id,
        subjectName: subject.name,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        where: '5-Scene Explainer',
      });
    } else if (activeTab === 'flashcards') {
      trackStudyEvent({
        kind: 'flashcard_open',
        userId: user.id,
        userName: user.full_name,
        username: user.username,
        subjectId: subject.id,
        subjectName: subject.name,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        where: 'Flashcards',
      });
    }
  }, [activeTab, chapter, subject, user]);

  const flashcards = useMemo(
    () => (chapter ? dataset.flashcards.filter((f) => f.chapter_id === chapter.id) : []),
    [chapter, dataset.flashcards]
  );

  const chapterQuestions = useMemo(() => {
    if (!chapter) return [];
    const base = dataset.questions.filter((q) => q.chapter_id === chapter.id);
    return expandChapterMcqsToTarget({
      chapter,
      baseQuestions: base,
      chapterFlashcards: flashcards,
      allChapters: dataset.chapters,
      allFlashcards: dataset.flashcards,
      targetCount: 36,
      includeInteractive: true,
    });
  }, [chapter, dataset.chapters, dataset.flashcards, dataset.questions, flashcards]);

  const practicePool = useMemo(
    () =>
      selectFreshQuestionSlice(
        chapterQuestions,
        user?.id,
        practiceSize,
        `pq-${chapter?.id || ''}-${practiceSize}-${activeTab === 'practice' ? 1 : 0}`
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chapter?.id, chapterQuestions, practiceSize, activeTab === 'practice']
  );

  const bossCandidates = useMemo(() => {
    const mcqOnly = chapterQuestions.filter(
      (q) => q.question_type !== 'fill_blank' && q.question_type !== 'code_fix' && q.question_type !== 'true_false'
    );
    const bosses = mcqOnly.filter((q) => q.is_boss_question);
    return bosses.length >= 8 ? bosses : mcqOnly;
  }, [chapterQuestions]);

  const bossQuestions = useMemo(
    () => selectFreshQuestionSlice(bossCandidates, user?.id, 10, `boss-${chapter?.id || ''}`),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bossCandidates, chapter?.id, activeTab === 'boss']
  );

  if (!user) return null;

  if (!subject || !chapter) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <p className="text-slate-300">Chapter not found.</p>
        <Link to="/subjects" className="mt-3 inline-block text-sm font-semibold text-indigo-400">
          ← Back to Subjects
        </Link>
      </div>
    );
  }

  const subjectChapters = dataset.chapters
    .filter(
      (c) =>
        c.subject_id === subject.id &&
        c.grade === user.grade &&
        (c.is_published || user.role === 'admin')
    )
    .sort((a, b) => a.chapter_number - b.chapter_number);
  const currentChIdx = subjectChapters.findIndex((c) => c.id === chapter.id);
  const nextChapter =
    currentChIdx >= 0 && currentChIdx + 1 < subjectChapters.length
      ? subjectChapters[currentChIdx + 1]
      : null;

  const progress = dataset.progress.find(
    (p) => p.user_id === user.id && p.chapter_id === chapter.id
  );

  const handleMarkConcepts = async () => {
    const xp = await markConceptsDone(user.id, chapter.id, flashcards.length);
    await refreshData();
    showToast(xp > 0 ? `Concept Sheet completed! +${xp} XP` : 'Already marked complete!');
  };

  const handleFlashcardMastery = async (count: number) => {
    const xp = await updateFlashcardsMastered(
      user.id,
      chapter.id,
      count,
      flashcards.length
    );
    await refreshData();
    if (xp > 0) showToast(`Card mastered! +${xp} XP`);
  };

  const handleQuizComplete = async (mode: 'practice' | 'boss', result: QuizResult) => {
    trackStudyEvent({
      kind: 'quiz_taken',
      userId: user.id,
      userName: user.full_name,
      username: user.username,
      subjectId: subject.id,
      subjectName: subject.name,
      chapterId: chapter.id,
      chapterTitle: chapter.title,
      where: mode === 'boss' ? 'Boss Battle' : 'Practice Quiz',
      durationSec: result.durationSec,
    });
    trackVisitorStep('completed_activity');
    const { newBadges } = await recordQuizAttempt({
      userId: user.id,
      chapterId: chapter.id,
      subjectId: subject.id,
      mode,
      score: result.score,
      total: result.total,
      xpEarned: result.xpEarned,
      durationSec: result.durationSec,
      totalFlashcardsInChapter: flashcards.length,
      bossDefeated: result.bossDefeated,
    });
    await refreshData();
    if (newBadges.length > 0) {
      const badgeTitle =
        dataset.badges.find((b) => b.code === newBadges[0])?.title || newBadges[0];
      showToast(`Earned +${result.xpEarned} XP & unlocked badge: ${badgeTitle}!`);
    } else {
      showToast(`Saved! +${result.xpEarned} XP earned.`);
    }
  };

  const masteryPct = progress?.mastery_pct ?? 0;
  const explainerScore = progress?.concepts_done ? 20 : 0;
  const cardsScore =
    flashcards.length > 0
      ? Math.round(Math.min(1, (progress?.flashcards_mastered ?? 0) / flashcards.length) * 20)
      : 20;
  const quizScore = Math.round((Math.min(100, progress?.best_quiz_score ?? 0) / 100) * 35);
  const bossScore = progress?.boss_defeated ? 25 : 0;

  const tabs: {
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    done?: boolean;
  }[] = [
    { key: 'concepts', label: '1. 5-Scene Explainer', icon: BookOpen, done: Boolean(progress?.concepts_done) },
    {
      key: 'flashcards',
      label: '2. Flashcards',
      icon: Layers,
      done: flashcards.length > 0 && (progress?.flashcards_mastered ?? 0) >= flashcards.length,
    },
    { key: 'practice', label: '3. Practice Quiz', icon: Shield, done: (progress?.best_quiz_score ?? 0) >= 70 },
    { key: 'boss', label: '4. Boss Battle', icon: Sword, done: Boolean(progress?.boss_defeated) },
    { key: 'fast', label: 'Exam Fast Revision', icon: Zap },
  ];

  return (
    <div className="animate-stage-enter space-y-6">
      {/* Header */}
      <div className="paper-card rounded-xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <Link
                to={`/subjects/${subject.slug}`}
                className="inline-flex items-center gap-1 font-medium text-zinc-400 transition hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> {subject.name}
              </Link>
              <span>/</span>
              <span className="font-medium text-zinc-300">
                Chapter {chapter.chapter_number} · Class {user.grade}
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-zinc-100 sm:text-[28px]">
              Ch {chapter.chapter_number}: {chapter.title}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-zinc-400">
              {chapter.summary}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2.5 sm:items-end">
            <div className="rounded-xl border border-[#262934] bg-[#181B24] p-3.5 sm:min-w-[265px]">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Chapter Mastery
                </span>
                <span
                  className={`font-display text-xl font-bold tabular-nums ${
                    masteryPct >= 100
                      ? 'text-emerald-400'
                      : masteryPct >= 50
                      ? 'text-[#8E9BFF]'
                      : 'text-zinc-100'
                  }`}
                >
                  {masteryPct}%
                </span>
              </div>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#262934]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    masteryPct >= 100 ? 'bg-emerald-500' : 'bg-[#6D7BFF]'
                  }`}
                  style={{ width: `${masteryPct}%` }}
                />
              </div>

              <div className="mt-2.5 grid grid-cols-4 gap-1 text-center text-[10px] font-semibold">
                <span
                  className={`rounded-md border px-1.5 py-1 ${
                    explainerScore > 0
                      ? 'border-emerald-800/60 bg-emerald-950/60 text-emerald-300'
                      : 'border-[#262934] bg-[#13151B] text-zinc-400'
                  }`}
                >
                  Exp {explainerScore}/20
                </span>
                <span
                  className={`rounded-md border px-1.5 py-1 ${
                    cardsScore >= 20
                      ? 'border-emerald-800/60 bg-emerald-950/60 text-emerald-300'
                      : 'border-[#262934] bg-[#13151B] text-zinc-400'
                  }`}
                >
                  Card {cardsScore}/20
                </span>
                <span
                  className={`rounded-md border px-1.5 py-1 ${
                    quizScore >= 25
                      ? 'border-emerald-800/60 bg-emerald-950/60 text-emerald-300'
                      : 'border-[#262934] bg-[#13151B] text-zinc-400'
                  }`}
                >
                  Quiz {quizScore}/35
                </span>
                <span
                  className={`rounded-md border px-1.5 py-1 ${
                    bossScore > 0
                      ? 'border-emerald-800/60 bg-emerald-950/60 text-emerald-300'
                      : 'border-[#262934] bg-[#13151B] text-zinc-400'
                  }`}
                >
                  Boss {bossScore}/25
                </span>
              </div>
            </div>

            <Link
              to={`/tutor?subject=${encodeURIComponent(subject.name)}&chapter=${encodeURIComponent(
                chapter.title
              )}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#262934] bg-[#181B24] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#383E4E] hover:bg-[#1E222E]"
            >
              <Bot className="h-3.5 w-3.5 text-[#8E9BFF]" /> Ask AI Tutor about this chapter →
            </Link>
          </div>
        </div>
      </div>

      {/* Stage Navigation Tabs (Clean Underline Style) */}
      <div className="border-b border-[#262934]">
        <div className="flex flex-wrap gap-1 sm:gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`relative -mb-px inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? tab.key === 'boss'
                      ? 'border-rose-500 text-rose-300'
                      : tab.key === 'fast'
                      ? 'border-amber-400 text-amber-300'
                      : 'border-[#6D7BFF] text-white'
                    : tab.key === 'fast'
                    ? 'border-transparent text-amber-400/80 hover:border-amber-700 hover:text-amber-300'
                    : 'border-transparent text-zinc-400 hover:border-[#383E4E] hover:text-zinc-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.done && (
                  <span
                    title="Completed"
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-950 text-emerald-400"
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 100% Chapter Mastered Banner */}
      {progress?.mastery_pct === 100 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-800/60 bg-emerald-950/40 p-4">
          <div className="text-sm font-semibold text-emerald-200">
            100% Chapter Mastered! You have completed {chapter.title} completely.
          </div>
          <Link
            to={`/subjects/${subject.slug}`}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Back to {subject.name} Trail →
          </Link>
        </div>
      )}

      {/* Super-Fast 5-Min Revision Mode -> Interactive Quiz */}
      {activeTab === 'fast' && (
        <SuperFastRevision
          key={`fast-${chapter.id}`}
          chapter={chapter}
          subjectName={subject.name}
          flashcards={flashcards}
          quizQuestions={chapterQuestions}
          conceptsDone={Boolean(progress?.concepts_done)}
          onMarkRevisionDone={async () => {
            if (!progress?.concepts_done) {
              await handleMarkConcepts();
            }
          }}
          onQuizComplete={(res) => handleQuizComplete('practice', res)}
          onExitToNormal={() => setActiveTab('concepts')}
          onChallengeBoss={() => setActiveTab('boss')}
        />
      )}

      {/* Stage 1: 5-Scene Explainer */}
      {activeTab === 'concepts' && (
        <FiveSceneExplainer
          key={`exp-${chapter.id}`}
          notes={chapter.concept_notes}
          chapterTitle={chapter.title}
          subjectName={subject.name}
          conceptsDone={Boolean(progress?.concepts_done)}
          onMarkDone={handleMarkConcepts}
          onNextStage={() => setActiveTab('flashcards')}
        />
      )}

      {/* Stage 2: Flashcards */}
      {activeTab === 'flashcards' && (
        <FlashcardDeck
          key={`fc-${chapter.id}`}
          cards={flashcards}
          initialMastered={progress?.flashcards_mastered ?? 0}
          onMasterProgress={handleFlashcardMastery}
          onNextStage={() => setActiveTab('practice')}
        />
      )}

      {/* Stage 3: Practice Quiz */}
      {activeTab === 'practice' && (
        <div className="space-y-4">
          <div className="paper-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
            <span className="text-xs font-medium text-zinc-400">
              Choose quiz pace (switch anytime):
            </span>
            <div className="inline-flex rounded-lg border border-[#262934] bg-[#0B0C10] p-0.5">
              <button
                type="button"
                onClick={() => setPracticeSize(5)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  practiceSize === 5
                    ? 'bg-[#6D7BFF] text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                Quick 5-Q Warmup
              </button>
              <button
                type="button"
                onClick={() => setPracticeSize(20)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  practiceSize === 20
                    ? 'bg-[#6D7BFF] text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                Full {Math.min(20, chapterQuestions.length)} Qs
              </button>
            </div>
          </div>

          <QuizEngine
            key={`pq-${chapter.id}-${practiceSize}`}
            questions={practicePool}
            replayPool={chapterQuestions}
            mode="practice"
            title={`${chapter.title} — Practice Quiz`}
            onComplete={(res) => handleQuizComplete('practice', res)}
            onReviewConcepts={() => setActiveTab('concepts')}
            onAdvanceStage={() => setActiveTab('boss')}
            advanceLabel="Challenge Chapter Boss"
          />
        </div>
      )}

      {/* Stage 4: Boss Battle */}
      {activeTab === 'boss' && (
        <QuizEngine
          key={`boss-${chapter.id}`}
          questions={bossQuestions}
          replayPool={bossCandidates}
          mode="boss"
          title={`${chapter.title} — Boss Battle`}
          bossName={chapter.boss_name}
          bossTitle={chapter.boss_title}
          timeLimitSec={180}
          onComplete={(res) => handleQuizComplete('boss', res)}
          onReviewConcepts={() => setActiveTab('concepts')}
          onAdvanceStage={() => {
            setActiveTab('concepts');
            navigate(
              nextChapter
                ? `/subjects/${subject.slug}/${nextChapter.slug}`
                : `/subjects/${subject.slug}`
            );
          }}
          advanceLabel={
            nextChapter
              ? `Next Chapter: ${nextChapter.title}`
              : `Back to ${subject.name} Trail`
          }
        />
      )}
    </div>
  );
};
