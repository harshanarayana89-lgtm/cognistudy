import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Stethoscope,
  Sword,
} from 'lucide-react';
import { getSubjectIcon, SUBJECT_STYLE_MAP } from '../components/SubjectTheme';
import { useAuth } from '../context/AuthContext';

export const SubjectCampaignPage: React.FC = () => {
  const { subjectSlug } = useParams();
  const { user, dataset } = useAuth();
  if (!user) return null;

  const resolvedSubjectSlug = ['biology', 'physics', 'chemistry'].includes(subjectSlug || '')
    ? 'science'
    : subjectSlug;
  const subject = dataset.subjects.find((s) => s.slug === resolvedSubjectSlug);

  if (!subject) {
    return (
      <div className="paper-card rounded-xl p-8 text-center">
        <p className="text-zinc-400">Subject not found.</p>
        <Link to="/" className="mt-3 inline-block text-sm font-semibold text-[#8E9BFF]">
          ← Choose a Subject
        </Link>
      </div>
    );
  }

  const chapters = useMemo(
    () =>
      dataset.chapters
        .filter(
          (c) =>
            c.subject_id === subject.id &&
            c.grade === user.grade &&
            (c.is_published || user.role === 'admin')
        )
        .sort((a, b) => a.chapter_number - b.chapter_number),
    [dataset.chapters, subject.id, user.grade, user.role]
  );

  const userProgress = useMemo(
    () => dataset.progress.filter((p) => p.user_id === user.id),
    [dataset.progress, user.id]
  );

  const progByCh = new Map(userProgress.map((p) => [p.chapter_id, p]));
  const masteredCount = chapters.filter((ch) => {
    const p = progByCh.get(ch.id);
    return Boolean(p?.boss_defeated && (p?.mastery_pct ?? 0) >= 75);
  }).length;

  const avgMastery =
    chapters.length > 0
      ? Math.round(
          chapters.reduce((sum, ch) => sum + (progByCh.get(ch.id)?.mastery_pct ?? 0), 0) /
            chapters.length
        )
      : 0;

  const subjectMastered = chapters.length > 0 && masteredCount === chapters.length;
  const style = SUBJECT_STYLE_MAP[subject.accent_color];
  const Icon = getSubjectIcon(subject.icon);

  // Determine the first non-mastered chapter as the current active mission
  const firstUnmasteredIdx = chapters.findIndex((ch) => {
    const p = progByCh.get(ch.id);
    return !(p?.boss_defeated && (p?.mastery_pct ?? 0) >= 75);
  });

  return (
    <div className="animate-stage-enter mx-auto max-w-4xl space-y-6">
      <Link
        to="/subjects"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 transition hover:text-zinc-100"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to All Subjects
      </Link>

      {/* Subject Mission Banner */}
      <div className="paper-card rounded-xl p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`rounded-xl border p-3 ${style.badge}`}>
              <Icon className="h-7 w-7" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                CBSE Class {user.grade} · New NCERT Campaign
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
                {subject.name} Mastery Trail
              </h1>
              <p className="mt-1 max-w-xl text-sm text-zinc-400">{subject.description}</p>
            </div>
          </div>

          <Link
            to="/diagnose"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#13151B] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#181B24]"
          >
            <Stethoscope className="h-3.5 w-3.5 text-[#8E9BFF]" /> Diagnose {subject.name}
          </Link>
        </div>

        <div className="mt-6 grid gap-4 border-t border-[#262934] pt-5 sm:grid-cols-3">
          <div>
            <div className="text-xs text-zinc-400">Subject Mastery</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-zinc-100">
              {avgMastery}%
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Chapters Mastered</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-400">
              {masteredCount} / {chapters.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Campaign Goal</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-amber-400">
              <Crown className="h-4 w-4 text-amber-400" />
              {subjectMastered ? 'Subject Mastered!' : 'Defeat every Chapter Boss'}
            </div>
          </div>
        </div>
      </div>

      {/* Connected Chapter Trail */}
      <div className="relative space-y-4 pl-4 before:absolute before:bottom-6 before:left-7 before:top-6 before:w-0.5 before:bg-[#262934]">
        {chapters.map((ch, idx) => {
          const prog = progByCh.get(ch.id);
          const mastery = prog?.mastery_pct ?? 0;
          const isMastered = Boolean(prog?.boss_defeated && mastery >= 75);
          const isCurrent = idx === (firstUnmasteredIdx === -1 ? chapters.length - 1 : firstUnmasteredIdx);
          const needsRetry = Boolean(prog && !isMastered);
          const unlocked = idx <= (firstUnmasteredIdx === -1 ? chapters.length : firstUnmasteredIdx);

          return (
            <div key={ch.id} className="relative flex items-start gap-4">
              {/* Node Dot */}
              <div
                className={`relative z-10 mt-5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                  isMastered
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : isCurrent
                    ? 'border-[#6D7BFF] bg-[#6D7BFF] text-white shadow-sm'
                    : 'border-[#2E3340] bg-[#13151B] text-zinc-400'
                }`}
              >
                {isMastered ? <CheckCircle2 className="h-4 w-4" /> : ch.chapter_number}
              </div>

              {/* Chapter Card */}
              <div
                className={`paper-card flex-1 rounded-xl p-5 transition ${
                  isMastered
                    ? 'border-emerald-800/60 bg-emerald-950/25'
                    : isCurrent
                    ? 'border-[#6D7BFF]/50 ring-1 ring-[#6D7BFF]/20'
                    : ''
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Chapter {ch.chapter_number}
                      </span>
                      {isMastered ? (
                        <span className="rounded-md bg-emerald-950/60 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                          MASTERED
                        </span>
                      ) : needsRetry ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-950/60 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                          <Flame className="h-3 w-3" /> KEEP TRYING ({mastery}%)
                        </span>
                      ) : isCurrent ? (
                        <span className="rounded-md bg-[#1D2136] px-2 py-0.5 text-[11px] font-bold text-[#8E9BFF]">
                          ACTIVE MISSION
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#1A1D26] px-2 py-0.5 text-[11px] font-semibold text-zinc-400">
                          <Lock className="h-3 w-3" />{' '}
                          {idx > 0
                            ? `Recommended After Ch ${chapters[idx - 1].chapter_number}`
                            : 'Up Next'}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-1 font-display text-xl font-bold text-zinc-100">{ch.title}</h2>
                    <p className="mt-1 text-xs text-zinc-400">{ch.summary}</p>
                  </div>

                  <Link
                    to={`/subjects/${subject.slug}/${ch.slug}`}
                    className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                      isMastered
                        ? 'border border-emerald-800/60 bg-emerald-950/35 text-emerald-300 hover:bg-emerald-950/60'
                        : needsRetry
                        ? 'bg-amber-600 text-white hover:bg-amber-700'
                        : unlocked
                        ? 'bg-[#6D7BFF] text-white hover:bg-[#5B69F0]'
                        : 'border border-[#262934] bg-[#13151B] text-zinc-300 hover:bg-[#181B24]'
                    }`}
                  >
                    {isMastered ? (
                      <>
                        Replay / Review <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    ) : needsRetry ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" /> Retry &amp; Master
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" /> Start Chapter
                      </>
                    )}
                  </Link>
                </div>

                {/* 4 Checkpoints */}
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#262934] pt-3 text-[11px] sm:grid-cols-4">
                  <div className={prog?.concepts_done ? 'text-emerald-400 font-semibold' : 'text-zinc-400'}>
                    {prog?.concepts_done ? '✓' : '○'} 5-Scene Explainer
                  </div>
                  <div className={(prog?.flashcards_mastered ?? 0) > 0 ? 'text-emerald-400 font-semibold' : 'text-zinc-400'}>
                    {(prog?.flashcards_mastered ?? 0) > 0 ? '✓' : '○'} Flashcards ({prog?.flashcards_mastered ?? 0})
                  </div>
                  <div className={(prog?.best_quiz_score ?? 0) >= 70 ? 'text-emerald-400 font-semibold' : 'text-zinc-400'}>
                    {(prog?.best_quiz_score ?? 0) >= 70 ? '✓' : '○'} Practice ({prog?.best_quiz_score ?? 0}%)
                  </div>
                  <div className={prog?.boss_defeated ? 'text-emerald-400 font-semibold' : 'text-rose-400'}>
                    {prog?.boss_defeated ? '✓' : <Sword className="mr-1 inline h-3 w-3" />}
                    {prog?.boss_defeated ? 'Boss Defeated' : `Boss: ${ch.boss_name}`}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Final Subject Crown Node */}
        <div className="relative flex items-start gap-4">
          <div
            className={`relative z-10 mt-3 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
              subjectMastered
                ? 'border-amber-500 bg-amber-950/350 text-white'
                : 'border-[#2E3340] bg-[#13151B] text-zinc-400'
            }`}
          >
            <Crown className="h-4 w-4" />
          </div>
          <div
            className={`flex-1 rounded-xl border p-4 ${
              subjectMastered
                ? 'border-amber-800/60 bg-amber-950/35 text-amber-100'
                : 'border-[#262934] bg-[#13151B] text-zinc-400'
            }`}
          >
            <div className="font-display text-sm font-bold">
              {subjectMastered
                ? `${subject.name} Mastered! Pick your next subject.`
                : `Final Goal: Master all ${chapters.length} chapters to crown ${subject.name}`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
