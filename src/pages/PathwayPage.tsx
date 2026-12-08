import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  Layers,
  Sword,
} from 'lucide-react';
import { getOnboardingPrefs, useAuth } from '../context/AuthContext';
import { analyzeStudentPattern } from '../services/patternEngine';

export const PathwayPage: React.FC = () => {
  const { user, dataset } = useAuth();
  if (!user) return null;

  const preferredSubSlug = getOnboardingPrefs()?.subjectSlug;
  const preferredSubjectId = dataset.subjects.find((s) => s.slug === preferredSubSlug)?.id;

  const userProgress = useMemo(
    () => dataset.progress.filter((p) => p.user_id === user.id),
    [dataset.progress, user.id]
  );

  const pattern = useMemo(
    () =>
      analyzeStudentPattern({
        userId: user.id,
        subjects: dataset.subjects,
        chapters: dataset.chapters.filter((c) => c.is_published && c.grade === user.grade),
        questions: dataset.questions,
      }),
    [dataset.chapters, dataset.questions, dataset.subjects, user.grade, user.id]
  );

  const missedChapterCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const qById = new Map(dataset.questions.map((q) => [q.id, q]));
    for (const qId of pattern.missedQuestionIds) {
      const chId = qById.get(qId)?.chapter_id;
      if (chId) counts.set(chId, (counts.get(chId) ?? 0) + 1);
    }
    return counts;
  }, [dataset.questions, pattern.missedQuestionIds]);

  const pathwayItems = useMemo(() => {
    const subById = new Map(dataset.subjects.map((s) => [s.id, s]));
    const progByCh = new Map(userProgress.map((p) => [p.chapter_id, p]));

    return dataset.chapters
      .filter((c) => c.is_published && c.grade === user.grade)
      .map((ch) => {
        const sub = subById.get(ch.subject_id);
        const prog = progByCh.get(ch.id);
        const mastery = prog?.mastery_pct ?? 0;
        const fcTotal = dataset.flashcards.filter((f) => f.chapter_id === ch.id).length;
        const step1Done = Boolean(prog?.concepts_done);
        const step2Done = (prog?.best_quiz_score ?? 0) >= 70 && (prog?.flashcards_mastered ?? 0) >= Math.min(2, fcTotal);
        const step3Done = Boolean(prog?.boss_defeated);
        const missedCount = missedChapterCounts.get(ch.id) ?? 0;
        const status =
          mastery >= 80 && step3Done
            ? 'Recovered'
            : mastery > 0 || missedCount > 0
            ? 'In Recovery'
            : 'Needs Attention';

        return {
          chapter: ch,
          subject: sub,
          mastery,
          missedCount,
          step1Done,
          step2Done,
          step3Done,
          status,
          examTrap: ch.concept_notes[0]?.exam_trap || 'Review NCERT examples carefully.',
        };
      })
      .sort((a, b) => {
        // 1. Chapters with active unrecovered mistakes come first
        if (b.missedCount !== a.missedCount) return b.missedCount - a.missedCount;
        // 2. Unrecovered preferred-subject chapters next
        const aPref = a.status !== 'Recovered' && a.chapter.subject_id === preferredSubjectId ? 1 : 0;
        const bPref = b.status !== 'Recovered' && b.chapter.subject_id === preferredSubjectId ? 1 : 0;
        if (bPref !== aPref) return bPref - aPref;
        // 3. Otherwise lowest mastery first
        return a.mastery - b.mastery;
      });
  }, [dataset.chapters, dataset.flashcards, dataset.subjects, missedChapterCounts, preferredSubjectId, user.grade, userProgress]);

  const primaryWeak = pathwayItems.find((item) => item.status !== 'Recovered') || pathwayItems[0];

  return (
    <div className="animate-stage-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-[#262934] bg-[#13151B] px-2.5 py-1 text-xs font-semibold text-zinc-300">
            <Compass className="h-3.5 w-3.5 text-[#8E9BFF]" /> Personalized Tuition Roadmap
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
            Your Recovery Pathway
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Wherever you are lacking, follow these 3 steps per chapter to fix the gap and prove mastery.
          </p>
        </div>

        <Link
          to="/diagnose"
          className="rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-[#1C202B]"
        >
          Re-Run Weakness Check →
        </Link>
      </div>

      {/* #1 Priority Focus Card */}
      {primaryWeak && primaryWeak.subject && (
        <div className="paper-card rounded-xl border-amber-800/60 bg-amber-950/30 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Top Priority Fix · {primaryWeak.subject.name}
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-zinc-100">
                Ch {primaryWeak.chapter.chapter_number}: {primaryWeak.chapter.title}
              </h2>
              <p className="mt-1 text-xs text-zinc-300">
                Current Mastery: <span className="font-bold text-amber-300">{primaryWeak.mastery}%</span> ·{' '}
                Key Trap to Fix: {primaryWeak.examTrap}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/subjects/${primaryWeak.subject.slug}/${primaryWeak.chapter.slug}`}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Start Recovery Loop <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to={`/tutor?subject=${encodeURIComponent(
                  primaryWeak.subject.name
                )}&chapter=${encodeURIComponent(primaryWeak.chapter.title)}`}
                className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-[#1C202B]"
              >
                <Bot className="h-3.5 w-3.5 text-[#8E9BFF]" /> Ask CogniTutor
              </Link>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#262934] bg-[#13151B] p-4">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 text-[#8E9BFF]">
                  <BookOpen className="h-3.5 w-3.5" /> Step 1: Fix Concept
                </span>
                {primaryWeak.step1Done && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              </div>
              <p className="mt-1.5 text-xs text-zinc-400">
                Read the NCERT concept notes &amp; exam trap sheet.
              </p>
            </div>
            <div className="rounded-xl border border-[#262934] bg-[#13151B] p-4">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 text-sky-400">
                  <Layers className="h-3.5 w-3.5" /> Step 2: Drill Mistakes
                </span>
                {primaryWeak.step2Done && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              </div>
              <p className="mt-1.5 text-xs text-zinc-400">
                Flip flashcards &amp; hit 70%+ on the Practice Quiz.
              </p>
            </div>
            <div className="rounded-xl border border-[#262934] bg-[#13151B] p-4">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 text-rose-400">
                  <Sword className="h-3.5 w-3.5" /> Step 3: Prove Mastery
                </span>
                {primaryWeak.step3Done && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              </div>
              <p className="mt-1.5 text-xs text-zinc-400">
                Defeat {primaryWeak.chapter.boss_name} to mark Recovered.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Full Ordered Pathway Queue */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold text-zinc-100">
          Ordered Recovery Queue (Lowest Mastery First)
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {pathwayItems.map((item) => (
            <Link
              key={item.chapter.id}
              to={`/subjects/${item.subject?.slug}/${item.chapter.slug}`}
              className="paper-card paper-card-hover flex items-center justify-between gap-4 rounded-xl p-4"
            >
              <div>
                <div className="flex items-center gap-2 text-[11px] font-semibold">
                  <span className="text-[#8E9BFF]">{item.subject?.name}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 ${
                      item.status === 'Recovered'
                        ? 'bg-emerald-950/35 text-emerald-300'
                        : item.status === 'In Recovery'
                        ? 'bg-amber-950/35 text-amber-300'
                        : 'bg-rose-950/40 text-rose-300'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="mt-1 font-display text-sm font-bold text-zinc-100">
                  Ch {item.chapter.chapter_number}: {item.chapter.title}
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  Steps: {item.step1Done ? '✓ Concept' : '○ Concept'} ·{' '}
                  {item.step2Done ? '✓ Drill' : '○ Drill'} ·{' '}
                  {item.step3Done ? '✓ Boss' : '○ Boss'}
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-lg font-bold tabular-nums text-zinc-100">
                  {item.mastery}%
                </div>
                <div className="text-[11px] font-semibold text-[#8E9BFF]">Open →</div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};
