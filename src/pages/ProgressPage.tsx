import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Award, CheckCircle2, Clock, Flame, Sparkles, Sword, Target, Trophy } from 'lucide-react';
import { getOnboardingPrefs, useAuth } from '../context/AuthContext';

export const ProgressPage: React.FC = () => {
  const { user, dataset } = useAuth();
  if (!user) return null;

  const preferredSubSlug = getOnboardingPrefs()?.subjectSlug;
  const preferredSubjectId = dataset.subjects.find((s) => s.slug === preferredSubSlug)?.id;

  const userProgress = useMemo(
    () => dataset.progress.filter((p) => p.user_id === user.id),
    [dataset.progress, user.id]
  );

  const userAttempts = useMemo(
    () => dataset.attempts.filter((a) => a.user_id === user.id),
    [dataset.attempts, user.id]
  );

  const earnedBadgeCodes = useMemo(
    () => new Set(dataset.userBadges.filter((b) => b.user_id === user.id).map((b) => b.badge_code)),
    [dataset.userBadges, user.id]
  );

  const overallAccuracy = useMemo(() => {
    const totals = userAttempts.reduce(
      (acc, a) => ({ score: acc.score + a.score, total: acc.total + a.total }),
      { score: 0, total: 0 }
    );
    return totals.total > 0 ? Math.round((totals.score / totals.total) * 100) : 0;
  }, [userAttempts]);

  const weakChapters = useMemo(() => {
    const subjectById = new Map(dataset.subjects.map((s) => [s.id, s]));
    return dataset.chapters
      .filter((c) => c.is_published && c.grade === user.grade)
      .map((ch) => {
        const prog = userProgress.find((p) => p.chapter_id === ch.id);
        return {
          chapter: ch,
          subject: subjectById.get(ch.subject_id),
          mastery: prog?.mastery_pct ?? 0,
        };
      })
      .filter((item) => item.mastery < 70)
      .sort((a, b) => {
        const aPref = a.chapter.subject_id === preferredSubjectId ? 1 : 0;
        const bPref = b.chapter.subject_id === preferredSubjectId ? 1 : 0;
        if (bPref !== aPref) return bPref - aPref;
        return a.mastery - b.mastery;
      })
      .slice(0, 4);
  }, [dataset.chapters, dataset.subjects, preferredSubjectId, user.grade, userProgress]);

  const badgeIcon = (icon: string) => {
    switch (icon) {
      case 'sword':
        return Sword;
      case 'flame':
        return Flame;
      case 'target':
        return Target;
      case 'trophy':
        return Trophy;
      default:
        return Sparkles;
    }
  };

  return (
    <div className="animate-stage-enter space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
            My Progress & Achievements
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Track accuracy, spot weak NCERT chapters early, and collect mastery badges.
          </p>
        </div>
        <Link
          to="/parent-report"
          className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#1C202B]"
        >
          View Parental Report →
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="paper-card rounded-xl p-5">
          <div className="text-xs text-zinc-400">Total XP</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#8E9BFF]">
            {user.xp}
          </div>
        </div>
        <div className="paper-card rounded-xl p-5">
          <div className="text-xs text-zinc-400">Overall Accuracy</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-zinc-100">
            {overallAccuracy}%
          </div>
        </div>
        <div className="paper-card rounded-xl p-5">
          <div className="text-xs text-zinc-400">Bosses Defeated</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-400">
            {userProgress.filter((p) => p.boss_defeated).length}
          </div>
        </div>
        <div className="paper-card rounded-xl p-5">
          <div className="text-xs text-zinc-400">Badges Earned</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-400">
            {earnedBadgeCodes.size} / {dataset.badges.length}
          </div>
        </div>
      </div>

      {/* Weak Chapters & Badges */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="paper-card rounded-xl p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
            <AlertCircle className="h-5 w-5 text-amber-400" /> Focus Next (Chapters Below 70%)
          </h2>
          <div className="mt-4 space-y-2.5">
            {weakChapters.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-emerald-400">
                <CheckCircle2 className="h-4 w-4" /> Every chapter is above 70% mastery!
              </div>
            ) : (
              weakChapters.map(({ chapter, subject, mastery }) => (
                <Link
                  key={chapter.id}
                  to={`/subjects/${subject?.slug}/${chapter.slug}`}
                  className="flex items-center justify-between rounded-xl border border-[#262934] bg-[#181B24]/80 p-3.5 hover:border-[#3A4050] hover:bg-[#1C202B]"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#8E9BFF]">{subject?.name}</div>
                    <div className="text-sm font-semibold text-zinc-100">
                      Ch {chapter.chapter_number}: {chapter.title}
                    </div>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-md bg-amber-950/60 px-2.5 py-1 text-xs font-bold text-amber-200">
                    {mastery}% mastery
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="paper-card rounded-xl p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
            <Award className="h-5 w-5 text-[#8E9BFF]" /> Trophies & Badges
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {dataset.badges.map((badge) => {
              const unlocked = earnedBadgeCodes.has(badge.code);
              const Icon = badgeIcon(badge.icon);
              return (
                <div
                  key={badge.code}
                  className={`rounded-xl border p-4 ${
                    unlocked
                      ? 'border-[#2E3556] bg-[#1D2136]/90'
                      : 'border-[#262934] bg-[#181B24] opacity-55'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className={`h-5 w-5 ${unlocked ? 'text-amber-400' : 'text-zinc-500'}`}
                    />
                    <div className="text-sm font-bold text-zinc-100">{badge.title}</div>
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-400">{badge.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Attempts Table */}
      <div className="paper-card rounded-xl p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
          <Clock className="h-5 w-5 text-zinc-400" /> Recent Quiz & Battle History
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#262934] text-xs uppercase text-zinc-400">
                <th className="py-2.5 pr-4">Mode</th>
                <th className="py-2.5 pr-4">Chapter / Scope</th>
                <th className="py-2.5 pr-4">Score</th>
                <th className="py-2.5 pr-4">XP</th>
                <th className="py-2.5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {userAttempts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-zinc-400">
                    No quiz attempts yet. Start a chapter quiz or Arena mock test!
                  </td>
                </tr>
              ) : (
                userAttempts.slice(0, 12).map((att) => {
                  const ch = dataset.chapters.find((c) => c.id === att.chapter_id);
                  const sub = dataset.subjects.find((s) => s.id === att.subject_id);
                  return (
                    <tr key={att.id} className="text-zinc-200">
                      <td className="py-3 pr-4">
                        <span className="rounded-md bg-[#1A1D26] px-2 py-1 text-xs font-semibold uppercase text-zinc-300">
                          {att.mode}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        {ch ? `${sub?.name || ''} · ${ch.title}` : sub?.name || `Class ${user.grade} Mix`}
                      </td>
                      <td className="py-3 pr-4 font-semibold">
                        {att.score}/{att.total} (
                        {att.total > 0 ? Math.round((att.score / att.total) * 100) : 0}%)
                      </td>
                      <td className="py-3 pr-4 font-semibold text-emerald-400">
                        +{att.xp_earned} XP
                      </td>
                      <td className="py-3 text-xs text-zinc-400">{att.duration_sec}s</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
