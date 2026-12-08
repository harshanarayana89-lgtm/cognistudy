import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Layers,
  Play,
  Stethoscope,
  Target,
  Zap,
} from 'lucide-react';
import { QuizEngine, type QuizResult } from '../components/QuizEngine';
import { useAuth } from '../context/AuthContext';
import { recordQuizAttempt } from '../services/dataService';
import { selectFreshQuestionSlice } from '../services/patternEngine';
import { dedupeQuestionPool, expandChapterMcqsToTarget } from '../services/questionBankExpander';
import type { Chapter, Question } from '../types/domain';

type ScopeMode = 'all' | 'subject' | 'chapter' | 'topic';

function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

export const DiagnosePage: React.FC = () => {
  const { user, dataset, refreshData, showToast } = useAuth();
  const [scopeMode, setScopeMode] = useState<ScopeMode>('chapter');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [selectedTopicIndex, setSelectedTopicIndex] = useState<number>(0);
  const [includeInteractive, setIncludeInteractive] = useState<boolean>(true);
  const [activeQuestions, setActiveQuestions] = useState<Question[] | null>(null);
  const [activeRunMeta, setActiveRunMeta] = useState<{
    title: string;
    subjectId: string | null;
    chapterId: string | null;
    chapterSlug?: string;
    subjectSlug?: string;
    topicTitle?: string;
  } | null>(null);
  const [lastResult, setLastResult] = useState<QuizResult | null>(null);

  const userProgress = useMemo(
    () => (user ? dataset.progress.filter((p) => p.user_id === user.id) : []),
    [dataset.progress, user]
  );

  const gradeChapters = useMemo(
    () =>
      user
        ? dataset.chapters
            .filter((c) => c.is_published && c.grade === user.grade)
            .sort((a, b) => a.chapter_number - b.chapter_number)
        : [],
    [dataset.chapters, user]
  );

  const activeSubjects = useMemo(
    () =>
      dataset.subjects.filter((sub) =>
        gradeChapters.some((ch) => ch.subject_id === sub.id)
      ),
    [dataset.subjects, gradeChapters]
  );

  const effectiveSubjectId = activeSubjects.some((s) => s.id === selectedSubjectId)
    ? selectedSubjectId
    : (activeSubjects[0]?.id ?? '');

  useEffect(() => {
    if (activeSubjects.length > 0 && !activeSubjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(activeSubjects[0].id);
    }
  }, [activeSubjects, selectedSubjectId]);

  const subjectChapters = useMemo(
    () => gradeChapters.filter((c) => c.subject_id === effectiveSubjectId),
    [effectiveSubjectId, gradeChapters]
  );

  useEffect(() => {
    if (subjectChapters.length > 0 && !subjectChapters.some((c) => c.id === selectedChapterId)) {
      setSelectedChapterId(subjectChapters[0].id);
      setSelectedTopicIndex(0);
    }
  }, [selectedChapterId, subjectChapters]);

  const selectedChapter: Chapter | undefined = useMemo(
    () => subjectChapters.find((c) => c.id === selectedChapterId) ?? subjectChapters[0],
    [selectedChapterId, subjectChapters]
  );

  const chapterTopics = useMemo(
    () => selectedChapter?.concept_notes ?? [],
    [selectedChapter]
  );

  useEffect(() => {
    if (selectedTopicIndex >= chapterTopics.length) {
      setSelectedTopicIndex(0);
    }
  }, [chapterTopics.length, selectedTopicIndex]);

  const subjectHealth = useMemo(() => {
    return activeSubjects.map((sub) => {
      const chapters = gradeChapters.filter((c) => c.subject_id === sub.id);
      const avg =
        chapters.length > 0
          ? Math.round(
              chapters.reduce((sum, ch) => {
                const p = userProgress.find((pr) => pr.chapter_id === ch.id);
                return sum + (p?.mastery_pct ?? 0);
              }, 0) / chapters.length
            )
          : 0;
      return { subject: sub, avgMastery: avg, chapterCount: chapters.length };
    });
  }, [activeSubjects, gradeChapters, userProgress]);

  const weakChaptersWatchlist = useMemo(() => {
    const subById = new Map(dataset.subjects.map((s) => [s.id, s]));
    return gradeChapters
      .map((ch) => {
        const prog = userProgress.find((p) => p.chapter_id === ch.id);
        return {
          chapter: ch,
          subject: subById.get(ch.subject_id),
          mastery: prog?.mastery_pct ?? 0,
        };
      })
      .sort((a, b) => a.mastery - b.mastery || a.chapter.chapter_number - b.chapter.chapter_number)
      .slice(0, 4);
  }, [dataset.subjects, gradeChapters, userProgress]);

  if (!user) return null;

  const launchChapterOrTopicDiagnostic = (
    mode: 'chapter' | 'topic',
    targetChapter: Chapter,
    topicIdx: number
  ) => {
    const sub = dataset.subjects.find((s) => s.id === targetChapter.subject_id);
    const chFlash = dataset.flashcards.filter((f) => f.chapter_id === targetChapter.id);
    const base = dataset.questions.filter((q) => q.chapter_id === targetChapter.id);

    // Filter expanded pool cleanly (allow interactive + MCQ when toggled ON, otherwise strict 4-opt MCQs/Assertions)
    const expanded = expandChapterMcqsToTarget({
      chapter: targetChapter,
      baseQuestions: base,
      chapterFlashcards: chFlash,
      allChapters: dataset.chapters,
      allFlashcards: dataset.flashcards,
      targetCount: 28,
      includeInteractive,
    });

    if (mode === 'chapter') {
      setLastResult(null);
      setActiveQuestions(
        selectFreshQuestionSlice(expanded, user.id, 8, `diag-ch-${targetChapter.id}`)
      );
      setActiveRunMeta({
        title: `Chapter Check · Ch ${targetChapter.chapter_number}: ${targetChapter.title}`,
        subjectId: targetChapter.subject_id,
        chapterId: targetChapter.id,
        chapterSlug: targetChapter.slug,
        subjectSlug: sub?.slug,
      });
      return;
    }

    const note = targetChapter.concept_notes[topicIdx] ?? targetChapter.concept_notes[0];
    if (!note) {
      launchChapterOrTopicDiagnostic('chapter', targetChapter, 0);
      return;
    }

    const chapterTitleTokens = new Set(tokenizeText(targetChapter.title));
    const rawTitleTokens = tokenizeText(note.title);
    const titleTokens = new Set(
      rawTitleTokens.filter((t) => !chapterTitleTokens.has(t) && t.length >= 4)
    );
    const fallbackTitleTokens = new Set(rawTitleTokens);
    const activeTopicTokens = titleTokens.size > 0 ? titleTokens : fallbackTitleTokens;
    const bodyTokens = new Set(
      tokenizeText(`${note.summary} ${note.key_points.join(' ')} ${note.exam_trap}`).filter(
        (t) => !chapterTitleTokens.has(t) && t.length >= 4
      )
    );

    // Score strictly against the chapter's real base questions matching THIS specific topic (require >=2 distinctive title hits when topic has >=2 distinctive words)
    const minTitleHitsRequired = activeTopicTokens.size >= 2 ? 6 : 3;
    const matchingBase = base
      .map((q) => {
        const qText = `${q.prompt} ${q.explanation} ${q.options.join(' ')}`.toLowerCase();
        let titleHits = 0;
        let bodyHits = 0;
        for (const tok of activeTopicTokens) {
          if (qText.includes(tok)) titleHits += 3;
        }
        for (const tok of bodyTokens) {
          if (qText.includes(tok)) bodyHits += 1;
        }
        return { q, score: titleHits + bodyHits, titleHits };
      })
      .filter((item) => item.titleHits >= minTitleHitsRequired)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.q);

    // Synthesize topic-locked checks strictly from THIS topic's single concept_note (no Topic 1 leaks!)
    const topicFocusedExpanded = expandChapterMcqsToTarget({
      chapter: { ...targetChapter, concept_notes: [note] },
      baseQuestions: matchingBase,
      chapterFlashcards: chFlash.filter((fc) => {
        const fcText = `${fc.front} ${fc.back}`.toLowerCase();
        for (const tok of titleTokens) {
          if (fcText.includes(tok)) return true;
        }
        return false;
      }),
      allChapters: dataset.chapters,
      allFlashcards: dataset.flashcards,
      targetCount: 8,
      includeInteractive,
    });

    setLastResult(null);
    setActiveQuestions(
      selectFreshQuestionSlice(
        topicFocusedExpanded,
        user.id,
        6,
        `diag-topic-${targetChapter.id}-${topicIdx}`
      )
    );
    setActiveRunMeta({
      title: `Topic Check · ${note.title}`,
      subjectId: targetChapter.subject_id,
      chapterId: targetChapter.id,
      chapterSlug: targetChapter.slug,
      subjectSlug: sub?.slug,
      topicTitle: note.title,
    });
  };

  const startDiagnostic = () => {
    setLastResult(null);
    if (scopeMode === 'all') {
      const picked: Question[] = [];
      for (const sub of activeSubjects) {
        const subChIds = new Set(
          gradeChapters.filter((c) => c.subject_id === sub.id).map((c) => c.id)
        );
        const subQs = selectFreshQuestionSlice(
          dataset.questions.filter(
            (q) =>
              subChIds.has(q.chapter_id) &&
              (includeInteractive ||
                (q.question_type !== 'fill_blank' &&
                  q.question_type !== 'code_fix' &&
                  q.question_type !== 'true_false'))
          ),
          user.id,
          3,
          `diag-all-${sub.id}`
        );
        picked.push(...subQs);
      }
      setActiveQuestions(dedupeQuestionPool(picked));
      setActiveRunMeta({
        title: `Full Class ${user.grade} Diagnostic Check`,
        subjectId: null,
        chapterId: null,
      });
      return;
    }

    if (scopeMode === 'subject') {
      const sub = activeSubjects.find((s) => s.id === selectedSubjectId) ?? activeSubjects[0];
      const subChIds = new Set(
        gradeChapters.filter((c) => c.subject_id === sub?.id).map((c) => c.id)
      );
      const subQs = selectFreshQuestionSlice(
        dataset.questions.filter(
          (q) =>
            subChIds.has(q.chapter_id) &&
            (includeInteractive ||
              (q.question_type !== 'fill_blank' &&
                q.question_type !== 'code_fix' &&
                q.question_type !== 'true_false'))
        ),
        user.id,
        8,
        `diag-sub-${sub?.id || ''}`
      );
      setActiveQuestions(subQs);
      setActiveRunMeta({
        title: `${sub?.name || 'Subject'} Diagnostic Check`,
        subjectId: sub?.id ?? null,
        chapterId: null,
      });
      return;
    }

    if (selectedChapter) {
      launchChapterOrTopicDiagnostic(scopeMode, selectedChapter, selectedTopicIndex);
    }
  };

  const handleComplete = async (res: QuizResult) => {
    const ch = activeRunMeta?.chapterId
      ? gradeChapters.find((c) => c.id === activeRunMeta.chapterId)
      : undefined;
    const totalFc = ch
      ? dataset.flashcards.filter((f) => f.chapter_id === ch.id).length
      : undefined;

    await recordQuizAttempt({
      userId: user.id,
      chapterId: activeRunMeta?.chapterId ?? null,
      subjectId: activeRunMeta?.subjectId ?? null,
      mode: 'mock',
      score: res.score,
      total: res.total,
      xpEarned: res.xpEarned + 50,
      durationSec: res.durationSec,
      totalFlashcardsInChapter: totalFc,
    });
    await refreshData();
    setLastResult(res);
    showToast(`Diagnostic complete! +${res.xpEarned + 50} XP — Recovery Pathway updated.`);
  };

  const weakestSubject = [...subjectHealth].sort((a, b) => a.avgMastery - b.avgMastery)[0];

  return (
    <div className="animate-stage-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-[#262934] bg-[#13151B] px-2.5 py-1 text-xs font-semibold text-zinc-300">
            <Stethoscope className="h-3.5 w-3.5 text-[#8E9BFF]" /> Cogni Weakness Scanner
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
            Find Where You Are Lacking
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Test by <strong className="text-zinc-100">Subject</strong>,{' '}
            <strong className="text-zinc-100">Chapter</strong>, or{' '}
            <strong className="text-zinc-100">Exact Topic</strong> in Class {user.grade} — then patch gaps with Exam Fast Quiz Revision.
          </p>
        </div>

        <Link
          to="/pathway"
          className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-[#181B24]"
        >
          <Compass className="h-4 w-4 text-[#8E9BFF]" /> View My Recovery Pathway →
        </Link>
      </div>

      {activeQuestions ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-zinc-100">
              {activeRunMeta?.title || 'Cogni Weakness Check'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setActiveQuestions(null);
                setLastResult(null);
              }}
              className="rounded-lg border border-[#262934] bg-[#13151B] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-[#181B24]"
            >
              Change Scope
            </button>
          </div>

          <QuizEngine
            questions={activeQuestions}
            mode="practice"
            title={activeRunMeta?.title || 'Cogni Diagnostic Check'}
            bonusXp={50}
            onComplete={handleComplete}
          />

          {lastResult && (
            <div className="mx-auto max-w-2xl rounded-xl border border-emerald-800/60 bg-emerald-950/35 p-5 text-center">
              <div className="text-sm font-bold text-emerald-200">
                Diagnosis Saved ({lastResult.score}/{lastResult.total} ·{' '}
                {Math.round((lastResult.score / Math.max(1, lastResult.total)) * 100)}%)
              </div>
              <p className="mt-1 text-xs text-emerald-200/80">
                {activeRunMeta?.topicTitle
                  ? `Topic tested: ${activeRunMeta.topicTitle}. Drill rapid-fire questions in Exam Fast Revision or follow your Recovery Pathway.`
                  : 'Open your Recovery Pathway or launch Exam Fast Quiz Revision on weak spots.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                {activeRunMeta?.subjectSlug && activeRunMeta?.chapterSlug && (
                  <Link
                    to={`/subjects/${activeRunMeta.subjectSlug}/${activeRunMeta.chapterSlug}?mode=fast`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Zap className="h-3.5 w-3.5" /> Exam Fast Quiz Revision →
                  </Link>
                )}
                <Link
                  to="/pathway"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Open My Recovery Pathway <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Launcher */}
          <div className="paper-card space-y-5 rounded-xl p-6 lg:col-span-2">
            <div>
              <h2 className="font-display text-xl font-bold text-zinc-100">
                Choose Weakness Check Mode
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Scan the whole class, target a subject, drill one chapter, or pinpoint a specific topic.
              </p>
            </div>

            {/* 4 Granularity Tabs */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(
                [
                  { id: 'chapter', label: 'Chapter-Wise', desc: 'Any single chapter', icon: BookOpen },
                  { id: 'topic', label: 'Topic-Wise', desc: 'Exact subtopic drill', icon: Layers },
                  { id: 'subject', label: 'Subject-Wise', desc: 'Full subject mix', icon: Target },
                  { id: 'all', label: 'Full Class', desc: 'All subjects scan', icon: Compass },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = scopeMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScopeMode(tab.id)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#6D7BFF] bg-[#1D2136] text-zinc-100 ring-1 ring-[#6D7BFF]/25'
                        : 'border-[#262934] bg-[#13151B] text-zinc-300 hover:border-[#2E3340] hover:bg-[#181B24]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#8E9BFF]' : 'text-zinc-400'}`} />
                    <div className="mt-2 text-xs font-bold sm:text-sm">{tab.label}</div>
                    <div className="text-[11px] text-zinc-400">{tab.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Selectors for Subject / Chapter / Topic */}
            {scopeMode !== 'all' && (
              <div className="space-y-4 rounded-xl border border-[#262934] bg-[#181B24] p-4">
                {/* Subject Picker */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    1. Select Class {user.grade} Subject
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeSubjects.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setSelectedSubjectId(sub.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          effectiveSubjectId === sub.id
                            ? 'border-[#6D7BFF] bg-[#6D7BFF] text-white'
                            : 'border-[#262934] bg-[#13151B] text-zinc-300 hover:bg-[#1A1D26]'
                        }`}
                      >
                        {sub.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Chapter Picker (Chapter-Wise or Topic-Wise) */}
                {(scopeMode === 'chapter' || scopeMode === 'topic') && (
                  <div>
                    <label
                      htmlFor="diagnose-chapter-select"
                      className="text-[11px] font-bold uppercase tracking-wider text-zinc-400"
                    >
                      2. Select Chapter ({subjectChapters.length} available)
                    </label>
                    <select
                      id="diagnose-chapter-select"
                      value={selectedChapter?.id ?? ''}
                      onChange={(e) => {
                        setSelectedChapterId(e.target.value);
                        setSelectedTopicIndex(0);
                      }}
                      className="mt-2 w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2.5 text-xs font-medium text-zinc-100 focus:border-[#6D7BFF] focus:outline-none sm:text-sm"
                    >
                      {subjectChapters.map((ch) => {
                        const mastery =
                          userProgress.find((p) => p.chapter_id === ch.id)?.mastery_pct ?? 0;
                        return (
                          <option key={ch.id} value={ch.id}>
                            Ch {ch.chapter_number}: {ch.title} ({mastery}% mastery)
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                {/* Topic Picker (Topic-Wise) */}
                {scopeMode === 'topic' && selectedChapter && (
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      3. Pick Exact Topic Inside Ch {selectedChapter.chapter_number}
                    </label>
                    <div className="mt-2 space-y-2">
                      {chapterTopics.map((topic, idx) => {
                        const active = selectedTopicIndex === idx;
                        return (
                          <button
                            key={topic.title}
                            type="button"
                            onClick={() => setSelectedTopicIndex(idx)}
                            className={`flex w-full items-start justify-between gap-3 rounded-lg border p-3 text-left transition ${
                              active
                                ? 'border-[#6D7BFF] bg-[#1D2136] text-zinc-100'
                                : 'border-[#262934] bg-[#13151B] text-zinc-300 hover:border-[#2E3340]'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-bold">
                                Topic {idx + 1}: {topic.title}
                              </div>
                              <div className="mt-0.5 line-clamp-1 text-[11px] text-zinc-400">
                                {topic.summary}
                              </div>
                            </div>
                            {active && (
                              <span className="shrink-0 rounded-md bg-[#1D2136] px-2 py-0.5 text-[10px] font-bold text-[#8E9BFF]">
                                Selected
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Question Mix Toggle */}
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#262934] bg-[#181B24] px-4 py-3 text-xs">
              <div>
                <div className="font-semibold text-zinc-100">
                  Include Interactive Format Mix
                </div>
                <div className="text-[11px] text-zinc-400">
                  Mix MCQ, Assertion–Reason, True/False, Fill-in-Blank &amp; Code Fix questions.
                </div>
              </div>
              <input
                type="checkbox"
                checked={includeInteractive}
                onChange={(e) => setIncludeInteractive(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
            </label>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={startDiagnostic}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#6D7BFF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#5B69F0]"
              >
                <Play className="h-4 w-4 fill-current" />
                {scopeMode === 'chapter'
                  ? 'Run Chapter-Wise Check (+50 Bonus XP)'
                  : scopeMode === 'topic'
                  ? 'Run Topic-Wise Check (+50 Bonus XP)'
                  : scopeMode === 'subject'
                  ? 'Run Subject Check (+50 Bonus XP)'
                  : 'Run Full Class Scan (+50 Bonus XP)'}
              </button>

              {(scopeMode === 'chapter' || scopeMode === 'topic') && selectedChapter && (
                <Link
                  to={`/subjects/${
                    activeSubjects.find((s) => s.id === selectedChapter.subject_id)?.slug || 'english'
                  }/${selectedChapter.slug}?mode=fast`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-800/60 bg-amber-950/35 px-4 py-3 text-xs font-semibold text-amber-200 hover:bg-amber-950/60"
                >
                  <Zap className="h-4 w-4 text-amber-400" /> Exam Fast Revision
                </Link>
              )}
            </div>
          </div>

          {/* Right Column: Subject Snapshot + Weak Chapters Watchlist */}
          <div className="space-y-4">
            <div className="paper-card space-y-4 rounded-xl p-6">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
                <Target className="h-5 w-5 text-amber-400" /> Current Subject Levels
              </h2>

              <div className="space-y-3">
                {subjectHealth.map(({ subject, avgMastery }) => (
                  <div key={subject.id} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-zinc-200">{subject.name}</span>
                      <span className={avgMastery < 60 ? 'text-rose-400' : 'text-emerald-400'}>
                        {avgMastery}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A1D26]">
                      <div
                        className={`h-full rounded-full ${
                          avgMastery < 60 ? 'bg-rose-950/400' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${avgMastery}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {weakestSubject && (
                <div className="rounded-lg border border-amber-800/60 bg-amber-950/35 p-4 text-xs">
                  <div className="font-bold text-amber-200">Priority Area</div>
                  <p className="mt-1 text-amber-200/80">
                    Lowest subject mastery right now:{' '}
                    <span className="font-bold">{weakestSubject.subject.name}</span> (
                    {weakestSubject.avgMastery}%).
                  </p>
                </div>
              )}
            </div>

            {/* Quick Weak-Chapter 1-Click Launchers */}
            <div className="paper-card space-y-3 rounded-xl p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
                Lowest-Mastery Chapters
              </div>
              <div className="space-y-2">
                {weakChaptersWatchlist.map(({ chapter, subject, mastery }) => (
                  <div
                    key={chapter.id}
                    className="rounded-lg border border-[#262934] bg-[#181B24] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#8E9BFF]">
                        {subject?.name} · Ch {chapter.chapter_number}
                      </span>
                      <span className="text-[11px] font-bold text-rose-400">{mastery}%</span>
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-zinc-100">{chapter.title}</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setScopeMode('chapter');
                          setSelectedSubjectId(chapter.subject_id);
                          setSelectedChapterId(chapter.id);
                          launchChapterOrTopicDiagnostic('chapter', chapter, 0);
                        }}
                        className="rounded-md border border-[#262934] bg-[#13151B] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-[#1A1D26]"
                      >
                        Test Chapter
                      </button>
                      {subject && (
                        <Link
                          to={`/subjects/${subject.slug}/${chapter.slug}?mode=fast`}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-800/60 bg-amber-950/35 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-950/60"
                        >
                          <Zap className="h-3 w-3 text-amber-400" /> Exam Fast Quiz
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
