import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  FileText,
  Flame,
  Printer,
  Sword,
  Target,
} from 'lucide-react';
import { CogniLogo } from '../components/CogniLogo';
import { StudentAvatar } from '../components/StudentAvatar';
import { useAuth } from '../context/AuthContext';
import { analyzeStudentPattern } from '../services/patternEngine';
import { computeRank } from '../types/domain';

export const ParentalReportPage: React.FC = () => {
  const { user, dataset, showToast } = useAuth();
  const [copied, setCopied] = useState(false);

  if (!user) return null;

  const gradeChapters = useMemo(
    () => dataset.chapters.filter((c) => c.is_published && c.grade === user.grade),
    [dataset.chapters, user.grade]
  );

  const userProgress = useMemo(
    () => dataset.progress.filter((p) => p.user_id === user.id),
    [dataset.progress, user.id]
  );

  const userAttempts = useMemo(
    () => dataset.attempts.filter((a) => a.user_id === user.id),
    [dataset.attempts, user.id]
  );

  const pattern = useMemo(
    () =>
      analyzeStudentPattern({
        userId: user.id,
        subjects: dataset.subjects,
        chapters: gradeChapters,
        questions: dataset.questions,
      }),
    [dataset.questions, dataset.subjects, gradeChapters, user.id]
  );

  const rank = computeRank(user.xp);

  const overallAccuracy = useMemo(() => {
    const totals = userAttempts.reduce(
      (acc, a) => ({ score: acc.score + a.score, total: acc.total + a.total }),
      { score: 0, total: 0 }
    );
    return totals.total > 0 ? Math.round((totals.score / totals.total) * 100) : 0;
  }, [userAttempts]);

  const bossesDefeated = useMemo(() => {
    const gradeChIds = new Set(gradeChapters.map((c) => c.id));
    return userProgress.filter((p) => gradeChIds.has(p.chapter_id) && p.boss_defeated).length;
  }, [gradeChapters, userProgress]);

  const subjectBreakdown = useMemo(() => {
    return dataset.subjects.map((sub) => {
      const chapters = gradeChapters.filter((c) => c.subject_id === sub.id);
      const totalCh = chapters.length;
      const masteredCount = chapters.filter((ch) => {
        const p = userProgress.find((pr) => pr.chapter_id === ch.id);
        return (p?.mastery_pct ?? 0) >= 80 && Boolean(p?.boss_defeated);
      }).length;
      const avgMastery =
        totalCh > 0
          ? Math.round(
              chapters.reduce((sum, ch) => {
                const p = userProgress.find((pr) => pr.chapter_id === ch.id);
                return sum + (p?.mastery_pct ?? 0);
              }, 0) / totalCh
            )
          : 0;

      const chIds = new Set(chapters.map((c) => c.id));
      const subAttempts = userAttempts.filter(
        (a) => a.subject_id === sub.id || (a.chapter_id && chIds.has(a.chapter_id))
      );
      const totals = subAttempts.reduce(
        (acc, a) => ({ score: acc.score + a.score, total: acc.total + a.total }),
        { score: 0, total: 0 }
      );
      const accuracy = totals.total > 0 ? Math.round((totals.score / totals.total) * 100) : null;

      let status = 'Not Started';
      if (avgMastery >= 80) status = 'Mastered';
      else if (avgMastery >= 40) status = 'On Track';
      else if (avgMastery > 0 || subAttempts.length > 0) status = 'Needs Revision';

      return {
        subject: sub,
        totalCh,
        masteredCount,
        avgMastery,
        accuracy,
        attemptsCount: subAttempts.length,
        status,
      };
    });
  }, [dataset.subjects, gradeChapters, userAttempts, userProgress]);

  const attentionChapters = useMemo(() => {
    const subMap = new Map(dataset.subjects.map((s) => [s.id, s]));
    const progMap = new Map(userProgress.map((p) => [p.chapter_id, p]));
    const qMap = new Map(dataset.questions.map((q) => [q.id, q]));
    const missedByCh = new Map<string, number>();
    for (const qId of pattern.missedQuestionIds) {
      const chId = qMap.get(qId)?.chapter_id;
      if (chId) missedByCh.set(chId, (missedByCh.get(chId) ?? 0) + 1);
    }

    return gradeChapters
      .map((ch) => ({
        chapter: ch,
        subject: subMap.get(ch.subject_id),
        prog: progMap.get(ch.id),
        missedCount: missedByCh.get(ch.id) ?? 0,
      }))
      .filter(
        (item) =>
          item.missedCount > 0 ||
          (item.prog && (item.prog.mastery_pct < 75 || !item.prog.boss_defeated))
      )
      .sort(
        (a, b) =>
          b.missedCount - a.missedCount ||
          (a.prog?.mastery_pct ?? 0) - (b.prog?.mastery_pct ?? 0)
      )
      .slice(0, 5);
  }, [dataset.questions, dataset.subjects, gradeChapters, pattern.missedQuestionIds, userProgress]);

  const parentGuidance = useMemo(() => {
    if (userAttempts.length === 0) {
      return `${user.full_name} has just joined Class ${user.grade}. Encourage completing one 15-minute chapter loop (5-Scene Explainer -> Practice -> Boss Battle) to establish a baseline study report.`;
    }
    if (pattern.learningStyle === 'Fast Rusher') {
      return `${user.full_name} answers rapidly (${pattern.avgThinkSec}s avg) and sometimes loses marks to avoidable traps. Ask them to read each NCERT Exam Trap slowly before locking answers.`;
    }
    if (overallAccuracy >= 80 && attentionChapters.length === 0) {
      return `${user.full_name} shows strong accuracy (${overallAccuracy}%) with ${bossesDefeated} Boss victories. Encourage tackling new Class ${user.grade} chapters and weekly timed Arena mocks.`;
    }
    if (attentionChapters.length > 0) {
      return `${user.full_name} is actively practising (${overallAccuracy}% overall accuracy). Focusing on the weak chapters listed below using the 5-Scene Explainer & Retry Missed loop will raise confidence quickly.`;
    }
    return `${user.full_name} has ${overallAccuracy}% accuracy across ${userAttempts.length} attempt(s) with ${pattern.missedQuestionIds.length} missed question(s) queued for revision. Revisiting recent chapters and conquering pending Boss Battles will boost mastery.`;
  }, [attentionChapters.length, bossesDefeated, overallAccuracy, pattern.avgThinkSec, pattern.learningStyle, pattern.missedQuestionIds.length, user.full_name, user.grade, userAttempts.length]);

  const reportSummaryText = useMemo(() => {
    const lines = [
      `cogni Parental Progress Report — ${user.full_name} (Class ${user.grade} · New NCERT)`,
      `Generated: ${new Date().toLocaleDateString()}`,
      `Level ${rank.level} (${rank.title}) | XP: ${user.xp} | Streak: ${user.streak_days} day(s)`,
      `Quizzes Taken: ${userAttempts.length} | Overall Accuracy: ${overallAccuracy}% | Bosses Defeated: ${bossesDefeated}`,
      `Study Pattern: ${pattern.learningStyle} (Avg think time: ${pattern.avgThinkSec}s, Active missed questions: ${pattern.missedQuestionIds.length})`,
      '',
      'Subject Summary:',
      ...subjectBreakdown.map(
        (s) =>
          `- ${s.subject.name}: ${s.avgMastery}% mastery (${s.masteredCount}/${s.totalCh} chapters mastered) · ${s.status}`
      ),
      '',
      `Parent Guidance: ${parentGuidance}`,
    ];
    return lines.join('\n');
  }, [
    bossesDefeated,
    overallAccuracy,
    parentGuidance,
    pattern.avgThinkSec,
    pattern.learningStyle,
    pattern.missedQuestionIds.length,
    rank.level,
    rank.title,
    subjectBreakdown,
    user.full_name,
    user.grade,
    user.streak_days,
    user.xp,
    userAttempts.length,
  ]);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(reportSummaryText);
      setCopied(true);
      showToast('Parental progress summary copied! Ready to paste in WhatsApp or email.');
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      showToast('Could not access clipboard — use Print / Save PDF instead.');
    }
  };

  return (
    <div className="animate-stage-enter mx-auto max-w-4xl space-y-6">
      {/* Header & Share Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-800/60 bg-emerald-950/35 px-2.5 py-1 text-xs font-semibold text-emerald-300">
            <FileText className="h-3.5 w-3.5" /> Official Parent &amp; Guardian Report Card
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
            Parental Progress Report
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Clear breakdown of {user.full_name}&apos;s Class {user.grade} mastery, accuracy, and learning habits.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#1C202B]"
          >
            {copied ? (
              <>
                <ClipboardCheck className="h-4 w-4 text-emerald-400" /> Copied Summary
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#8E9BFF]" /> Copy Summary
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6D7BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B69F0]"
          >
            <Printer className="h-4 w-4" /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Report Header Card */}
      <div className="paper-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#262934] pb-5">
          <div className="flex items-center gap-4">
            <CogniLogo size="sm" />
            <StudentAvatar name={user.full_name} avatarUrl={user.avatar_url} size="md" />
            <div className="border-l border-[#262934] pl-4">
              <div className="font-display text-xl font-bold text-zinc-100">{user.full_name}</div>
              <div className="text-xs text-zinc-400">
                Class {user.grade} (New NCERT) · Focus: {user.section} · @{user.username}
              </div>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Report Date</div>
            <div className="text-sm font-semibold text-zinc-200">
              {new Date().toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </div>
          </div>
        </div>

        {/* 4 Key Parent Metrics */}
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-[#262934] bg-[#181B24] p-4">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Target className="h-3.5 w-3.5 text-[#8E9BFF]" /> Overall Accuracy
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-zinc-100">
              {userAttempts.length > 0 ? `${overallAccuracy}%` : 'No quizzes yet'}
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-400">
              Across {userAttempts.length} attempt(s)
            </div>
          </div>

          <div className="rounded-xl border border-[#262934] bg-[#181B24] p-4">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Sword className="h-3.5 w-3.5 text-emerald-400" /> Bosses Conquered
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-emerald-400">
              {bossesDefeated} / {gradeChapters.length}
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-400">Chapters passed 70%+</div>
          </div>

          <div className="rounded-xl border border-[#262934] bg-[#181B24] p-4">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Award className="h-3.5 w-3.5 text-[#8E9BFF]" /> Scholar Level
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-zinc-100">Lvl {rank.level}</div>
            <div className="mt-0.5 text-[11px] text-[#8E9BFF]">
              {rank.title} ({user.xp} XP)
            </div>
          </div>

          <div className="rounded-xl border border-[#262934] bg-[#181B24] p-4">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Flame className="h-3.5 w-3.5 text-amber-400" /> Study Consistency
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-amber-400">
              {user.streak_days} day(s)
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-400">
              Avg think time: {pattern.avgThinkSec}s
            </div>
          </div>
        </div>
      </div>

      {/* Cogni AI Habit Insight for Parents */}
      <div className="paper-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
            <Brain className="h-5 w-5 text-[#8E9BFF]" /> Cogni AI Learning Habit Summary
          </h2>
          <span className="rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-0.5 text-xs font-bold text-[#8E9BFF]">
            Style: {pattern.learningStyle}
          </span>
        </div>
        <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">{parentGuidance}</p>
        {pattern.missedQuestionIds.length > 0 && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-800/60 bg-amber-950/35 px-3 py-1.5 text-xs text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            {pattern.missedQuestionIds.length} active missed question(s) queued for revision in Retry Missed.
          </div>
        )}
      </div>

      {/* Subject-by-Subject Report Card */}
      <div className="paper-card rounded-xl p-6">
        <h2 className="font-display text-lg font-bold text-zinc-100">
          Class {user.grade} Subject Report Card
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#262934] text-xs uppercase text-zinc-400">
                <th className="py-2.5 pr-4">Subject</th>
                <th className="py-2.5 pr-4">Chapters Mastered</th>
                <th className="py-2.5 pr-4">Avg Mastery</th>
                <th className="py-2.5 pr-4">Quiz Accuracy</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {subjectBreakdown.map((row) => (
                <tr key={row.subject.id} className="text-zinc-300">
                  <td className="py-3 pr-4 font-semibold text-zinc-100">{row.subject.name}</td>
                  <td className="py-3 pr-4">
                    {row.masteredCount} / {row.totalCh}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#262934]">
                        <div
                          className="h-full rounded-full bg-[#6D7BFF]"
                          style={{ width: `${row.avgMastery}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-zinc-100">{row.avgMastery}%</span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-xs">
                    {row.accuracy !== null ? `${row.accuracy}% (${row.attemptsCount} runs)` : '—'}
                  </td>
                  <td className="py-3">
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                        row.status === 'Mastered'
                          ? 'bg-emerald-950/35 text-emerald-300'
                          : row.status === 'On Track'
                          ? 'bg-[#1D2136] text-[#8E9BFF]'
                          : row.status === 'Needs Revision'
                          ? 'bg-amber-950/35 text-amber-300'
                          : 'bg-[#1A1D26] text-zinc-400'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Chapters Needing Follow-Up & Recent History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="paper-card rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-zinc-100">
            Focus Areas for Home Study
          </h2>
          <div className="mt-4 space-y-2.5">
            {attentionChapters.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-800/60 bg-emerald-950/35 p-4 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                No stalled chapters flagged right now! Keep progressing through the Class {user.grade} trail.
              </div>
            ) : (
              attentionChapters.map((item) => (
                <div
                  key={item.chapter.id}
                  className="flex items-center justify-between rounded-xl border border-[#262934] bg-[#181B24] px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-zinc-100">
                      {item.subject?.name}: Ch {item.chapter.chapter_number} — {item.chapter.title}
                    </div>
                    <div className="mt-0.5 text-zinc-400">
                      Mastery {item.prog?.mastery_pct ?? 0}% · Quiz {item.prog?.best_quiz_score ?? 0}%
                      {item.missedCount > 0 ? ` · ${item.missedCount} missed Q(s) to fix` : ''}
                    </div>
                  </div>
                  <Link
                    to={`/subjects/${item.subject?.slug}/${item.chapter.slug}`}
                    className="rounded-md bg-amber-950/60 px-2.5 py-1 font-bold text-amber-200 hover:bg-amber-900/60 print:hidden"
                  >
                    Revise →
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="paper-card rounded-xl p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
            <Clock className="h-5 w-5 text-zinc-400" /> Latest Activity Log
          </h2>
          <div className="mt-4 space-y-2.5">
            {userAttempts.length === 0 ? (
              <p className="text-xs text-zinc-400">
                Quiz scores and completion timestamps will appear here as soon as tests are taken.
              </p>
            ) : (
              userAttempts.slice(0, 6).map((att) => {
                const ch = dataset.chapters.find((c) => c.id === att.chapter_id);
                const sub = dataset.subjects.find((s) => s.id === att.subject_id);
                const pct = att.total > 0 ? Math.round((att.score / att.total) * 100) : 0;
                return (
                  <div
                    key={att.id}
                    className="flex items-center justify-between rounded-xl border border-[#262934] bg-[#181B24] px-4 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-zinc-100">
                        {ch ? ch.title : sub?.name || `Class ${user.grade} Assessment`}
                      </div>
                      <div className="text-zinc-400">
                        {att.mode.toUpperCase()} · {new Date(att.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-zinc-100">
                        {att.score}/{att.total} ({pct}%)
                      </div>
                      <div className="font-semibold text-emerald-400">+{att.xp_earned} XP</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
