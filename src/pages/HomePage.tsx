import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Coins,
  Crown,
  Flame,
  Gift,
  Megaphone,
  Play,
  RefreshCw,
  Sparkles,
  Sword,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { SkillRadarChart } from '../components/SkillRadarChart';
import { StudentAvatar } from '../components/StudentAvatar';
import { getSubjectIcon, SUBJECT_STYLE_MAP } from '../components/SubjectTheme';
import { getOnboardingPrefs, useAuth } from '../context/AuthContext';
import { getOpeningQuote } from '../data/quotes';
import {
  canClaimDailyCheckIn,
  claimDailyCheckInPrize,
  claimQuestPrizeState,
  DAILY_CHEST_TIERS,
  getNextDailyChest,
  isMilestoneChestDay,
  isQuestPrizeClaimed,
  loadDailyPrizeState,
} from '../services/dailyPrizes';
import { computeMoneyBankSummary } from '../services/moneyBank';
import { musicEngine } from '../services/musicEngine';
import { analyzeStudentPattern } from '../services/patternEngine';

export const HomePage: React.FC = () => {
  const { user, dataset, awardXpBonus } = useAuth();
  const [quoteOffset, setQuoteOffset] = useState(0);
  const [prizeState, setPrizeState] = useState(() =>
    user ? loadDailyPrizeState(user.id) : loadDailyPrizeState('guest')
  );
  const [masteryChartMode, setMasteryChartMode] = useState<'radar' | 'bar'>('radar');
  if (!user) return null;

  const preferredSubSlug = getOnboardingPrefs()?.subjectSlug;
  const preferredSubjectId = dataset.subjects.find((s) => s.slug === preferredSubSlug)?.id;

  const publishedChapters = useMemo(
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
        chapters: publishedChapters,
        questions: dataset.questions,
      }),
    [dataset.questions, dataset.subjects, publishedChapters, user.id]
  );

  // Recommended next chapter: matches pattern engine CTA chapter -> lowest mastery in-progress -> chosen subject
  const recommendedChapter = useMemo(() => {
    const progressByChapter = new Map(userProgress.map((p) => [p.chapter_id, p]));
    if (pattern.recommendedAction.to.startsWith('/subjects/')) {
      const parts = pattern.recommendedAction.to.split('/').filter(Boolean);
      const targetSubjSlug = parts[1];
      const targetChSlug = parts[2];
      const matchedActionCh = publishedChapters.find((c) => {
        if (c.slug !== targetChSlug) return false;
        const subj = dataset.subjects.find((s) => s.id === c.subject_id);
        return !targetSubjSlug || subj?.slug === targetSubjSlug;
      });
      if (matchedActionCh) return matchedActionCh;
    }
    const inProgress = publishedChapters
      .filter((ch) => {
        const p = progressByChapter.get(ch.id);
        return p && p.mastery_pct < 100;
      })
      .sort((a, b) => {
        const aPref = a.subject_id === preferredSubjectId ? -15 : 0;
        const bPref = b.subject_id === preferredSubjectId ? -15 : 0;
        return (
          (progressByChapter.get(a.id)?.mastery_pct ?? 0) +
          aPref -
          ((progressByChapter.get(b.id)?.mastery_pct ?? 0) + bPref)
        );
      });
    if (inProgress.length > 0) return inProgress[0];
    if (preferredSubjectId) {
      const prefUnstarted = publishedChapters.find(
        (ch) => ch.subject_id === preferredSubjectId && !progressByChapter.has(ch.id)
      );
      if (prefUnstarted) return prefUnstarted;
    }
    return (
      publishedChapters.find((ch) => !progressByChapter.has(ch.id)) ||
      publishedChapters[0] ||
      null
    );
  }, [dataset.subjects, pattern.recommendedAction.to, preferredSubjectId, publishedChapters, userProgress]);

  const recommendedSubject = dataset.subjects.find(
    (s) => s.id === recommendedChapter?.subject_id
  );

  const gradeSubjects = useMemo(
    () => dataset.subjects.filter((sub) => publishedChapters.some((c) => c.subject_id === sub.id)),
    [dataset.subjects, publishedChapters]
  );

  // Bar graph across active class subjects + boss mastery
  const radarData = useMemo(() => {
    const subjectAxes = gradeSubjects.map((sub) => {
      const subChapters = publishedChapters.filter((c) => c.subject_id === sub.id);
      if (subChapters.length === 0) return { axis: sub.name, score: 0 };
      const sum = subChapters.reduce((acc, ch) => {
        const prog = userProgress.find((p) => p.chapter_id === ch.id);
        return acc + (prog?.mastery_pct ?? 0);
      }, 0);
      return { axis: sub.name.replace('Social Science', 'SST'), score: Math.round(sum / subChapters.length) };
    });

    const bossCount = userProgress.filter((p) => p.boss_defeated).length;
    const bossAxis = {
      axis: 'Boss Mastery',
      score: Math.min(100, Math.round((bossCount / Math.max(1, publishedChapters.length)) * 100)),
    };
    return [...subjectAxes, bossAxis];
  }, [gradeSubjects, publishedChapters, userProgress]);

  // Daily Quests & Claimable Prizes derived from real state
  const dailyQuests = useMemo(() => {
    const conceptsRead = userProgress.filter((p) => p.concepts_done).length;
    const bossesBeaten = userProgress.filter((p) => p.boss_defeated).length;
    const highAccuracyAttempt = userAttempts.some(
      (a) => a.total > 0 && a.score / a.total >= 0.8
    );

    return [
      {
        id: 'quest-concept',
        title: 'Study 1 Chapter Concept Sheet',
        done: conceptsRead >= 1,
        xpReward: 40,
        reward: '+40 XP',
      },
      {
        id: 'quest-accuracy',
        title: 'Score 80%+ on any Quiz or Boss Battle',
        done: highAccuracyAttempt,
        xpReward: 100,
        reward: '+100 XP',
      },
      {
        id: 'quest-boss',
        title: 'Defeat a Chapter Boss',
        done: bossesBeaten >= 1,
        xpReward: 150,
        reward: '+150 XP Boss Prize',
      },
    ];
  }, [userAttempts, userProgress]);

  const dailyChestAvailable = canClaimDailyCheckIn(prizeState);
  const nextDailyChest = getNextDailyChest(prizeState);
  const currentChestStep = prizeState.checkInCycleCount % DAILY_CHEST_TIERS.length;
  const displayDayNumber = dailyChestAvailable
    ? currentChestStep + 1
    : ((prizeState.checkInCycleCount - 1) % DAILY_CHEST_TIERS.length) + 1;

  const handleClaimDailyChest = async () => {
    const res = claimDailyCheckInPrize(user.id);
    setPrizeState(res.nextState);
    if (res.claimed) {
      musicEngine.playSfx('victory');
      await awardXpBonus(res.tier.xpReward, `Daily Prize (${res.tier.label})`);
    }
  };

  const handleClaimQuestPrize = async (questId: string, xpReward: number, label: string) => {
    const res = claimQuestPrizeState(user.id, questId);
    setPrizeState(res.nextState);
    if (res.claimed) {
      musicEngine.playSfx('victory');
      await awardXpBonus(xpReward, `Daily Quest Prize (${label})`);
    }
  };

  const leaderboard = useMemo(() => {
    const ranked = [...dataset.profiles]
      .filter(
        (p) => !p.is_blocked && p.grade === user.grade && (p.role === 'student' || p.id === user.id)
      )
      .sort((a, b) => b.xp - a.xp || (a.id === user.id ? -1 : b.id === user.id ? 1 : 0));
    const top = ranked.slice(0, 6);
    if (!top.some((p) => p.id === user.id)) {
      const me = ranked.find((p) => p.id === user.id);
      if (me) top.push(me);
    }
    return top;
  }, [dataset.profiles, user.grade, user.id]);

  const activeAnnouncement = dataset.announcements.find((a) => a.is_active);
  const bossesDefeated = userProgress.filter((p) => p.boss_defeated).length;
  const openingQuote = useMemo(() => getOpeningQuote(quoteOffset), [quoteOffset]);
  const moneyBank = useMemo(
    () => computeMoneyBankSummary(user.id, user.xp),
    [user.id, user.xp]
  );

  return (
    <div className="animate-stage-enter space-y-6">
      {/* Daily Opening Quote on App Entry */}
      <div className="paper-card flex items-center justify-between gap-3 rounded-xl px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-800/60 bg-amber-950/35 text-amber-400">
            <Flame className="h-4 w-4" />
          </span>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Today&apos;s Vibe Check · Lock In
            </div>
            <p className="text-sm font-medium text-zinc-100">&ldquo;{openingQuote}&rdquo;</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            musicEngine.playSfx('click');
            setQuoteOffset((n) => n + 1);
          }}
          title="Show another vibe quote"
          aria-label="Next vibe quote"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#262934] bg-[#13151B] px-3 py-1.5 text-[11px] font-semibold text-zinc-300 transition hover:bg-[#181B24]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Next Vibe</span>
        </button>
      </div>

      {/* Admin Announcement Banner */}
      {activeAnnouncement && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-800/60 bg-amber-950/35 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-amber-950/60 p-2 text-amber-400">
              <Megaphone className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-amber-100">
                {activeAnnouncement.title}
              </div>
              <p className="text-xs text-amber-200/80">{activeAnnouncement.body}</p>
            </div>
          </div>
        </div>
      )}

      {/* Step 1: Choose Your Subject Mission */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
              Class {user.grade} Subjects
            </h1>
            <p className="text-xs text-zinc-400">
              Pick a CBSE Class {user.grade} New NCERT subject, defeat each chapter&apos;s Boss Battle, and retry weak spots until 100% mastered.
            </p>
          </div>
          <Link to="/subjects" className="text-xs font-semibold text-[#8E9BFF] hover:text-[#8E9BFF]">
            Browse all chapters →
          </Link>
        </div>

        <div
          className={`grid gap-4 sm:grid-cols-2 ${
            gradeSubjects.length === 4 || gradeSubjects.length >= 7
              ? 'lg:grid-cols-4'
              : 'lg:grid-cols-3'
          }`}
        >
          {gradeSubjects.map((sub) => {
            const style = SUBJECT_STYLE_MAP[sub.accent_color];
            const Icon = getSubjectIcon(sub.icon);
            const subChapters = publishedChapters.filter((c) => c.subject_id === sub.id);
            const masteredInSub = subChapters.filter((ch) => {
              const p = userProgress.find((pr) => pr.chapter_id === ch.id);
              return Boolean(p?.boss_defeated && (p?.mastery_pct ?? 0) >= 75);
            }).length;
            const avgMastery =
              subChapters.length > 0
                ? Math.round(
                    subChapters.reduce((sum, ch) => {
                      const p = userProgress.find((pr) => pr.chapter_id === ch.id);
                      return sum + (p?.mastery_pct ?? 0);
                    }, 0) / subChapters.length
                  )
                : 0;

            return (
              <Link
                key={sub.id}
                to={`/subjects/${sub.slug}`}
                className={`paper-card paper-card-hover group rounded-xl p-5 ${style.border}`}
              >
                <div className="flex items-center justify-between">
                  <span className={`inline-flex rounded-lg border p-2 ${style.badge}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-semibold text-zinc-400">
                    {masteredInSub}/{subChapters.length} mastered
                  </span>
                </div>
                <h2 className="mt-4 font-display text-base font-bold text-zinc-100 group-hover:text-[#8E9BFF]">
                  {sub.name}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{sub.description}</p>
                <div className="mt-4">
                  <div className="flex justify-between text-[11px] font-medium text-zinc-400">
                    <span>Mastery</span>
                    <span className="tabular-nums font-semibold text-zinc-100">{avgMastery}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1A1D26]">
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${avgMastery}%` }}
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-end text-xs font-semibold text-[#8E9BFF] transition-transform group-hover:translate-x-0.5">
                  {avgMastery > 0 && masteredInSub < subChapters.length
                    ? 'Keep Trying Trail →'
                    : masteredInSub === subChapters.length && subChapters.length > 0
                    ? 'Mastered · Review →'
                    : 'Open Subject Trail →'}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Money Bank Interactive Spotlight */}
      <div className="paper-card rounded-xl border-[#2E3556] bg-[#161924] p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-800/60 bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                <Coins className="h-3.5 w-3.5" /> Money Bank · Live Market &amp; Quests
              </span>
              <span className="rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-0.5 text-[11px] font-semibold text-[#8E9BFF]">
                Rank: {moneyBank.rank.title}
              </span>
            </div>
            <h2 className="font-display text-lg font-bold text-zinc-100 sm:text-xl">
              Think you can master Money Bank? Enjoy Money Bank right now!
            </h2>
            <p className="text-xs text-zinc-400">
              Turn your study XP into tradable Study Coins, conquer real-world Money Quests, grow your Safe Vault, and unlock Net Worth Milestones for bonus Class XP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#262934] bg-[#13151B] px-3.5 py-2.5 text-center">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Coins
                </div>
                <div className="font-display text-sm font-bold tabular-nums text-amber-400">
                  {moneyBank.cashCoins}
                </div>
              </div>
              <div className="border-x border-[#262934] px-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Net Worth
                </div>
                <div className="font-display text-sm font-bold tabular-nums text-[#8E9BFF]">
                  {moneyBank.netWorth}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Week
                </div>
                <div className="font-display text-sm font-bold tabular-nums text-emerald-400">
                  W{moneyBank.state.week}
                </div>
              </div>
            </div>

            <Link
              to="/market"
              onClick={() => musicEngine.playSfx('click')}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#6D7BFF] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#5B69F0]"
            >
              <TrendingUp className="h-4 w-4" />
              Open Money Bank
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Hero: Recommended Next Step */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="paper-card rounded-xl p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-1 text-[#8E9BFF]">
              1-on-1 Tutor Plan · {pattern.learningStyle}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-800/60 bg-amber-950/35 px-2.5 py-1 text-amber-300">
              <Flame className="h-3.5 w-3.5 text-amber-400" /> {user.streak_days}-day streak active
            </span>
          </div>

          <div className="mt-3 rounded-lg border border-[#262934] bg-[#181B24] px-4 py-3 text-xs leading-relaxed text-zinc-300">
            <span className="font-bold text-zinc-100">Cogni Study Read: </span>
            {pattern.aiInsight}
          </div>

          {recommendedChapter && recommendedSubject ? (
            <>
              <h2 className="mt-4 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
                Ch {recommendedChapter.chapter_number}: {recommendedChapter.title}
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">
                {recommendedSubject.name} · {recommendedChapter.summary}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <Link
                  to={
                    pattern.missedQuestionIds.length > 0
                      ? pattern.recommendedAction.to
                      : `/subjects/${recommendedSubject.slug}/${recommendedChapter.slug}`
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#6D7BFF] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5B69F0]"
                >
                  <Play className="h-4 w-4 fill-current" />{' '}
                  {pattern.missedQuestionIds.length > 0
                    ? pattern.recommendedAction.label
                    : `Start Ch ${recommendedChapter.chapter_number}: ${recommendedChapter.title}`}
                </Link>
                {!(pattern.missedQuestionIds.length > 0 && pattern.recommendedAction.to === '/diagnose') && (
                  <Link
                    to={`/subjects/${recommendedSubject.slug}/${recommendedChapter.slug}?mode=fast`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-800/60 bg-amber-950/35 px-4 py-2.5 text-sm font-semibold text-amber-200 hover:bg-amber-950/60"
                  >
                    <Zap className="h-4 w-4 text-amber-400" /> Exam Fast Revision
                  </Link>
                )}
                {!(pattern.missedQuestionIds.length > 0 && pattern.recommendedAction.to === '/diagnose') && (
                  <Link
                    to="/diagnose"
                    className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-[#181B24]"
                  >
                    Weakness Check
                  </Link>
                )}
                {!(pattern.missedQuestionIds.length > 0 && pattern.recommendedAction.to === '/pathway') && (
                  <Link
                    to="/pathway"
                    className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-[#181B24]"
                  >
                    Recovery Path <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-zinc-400">
              Explore the Class {user.grade} curriculum map to start earning XP.
            </p>
          )}

          {/* Quick Stats Row */}
          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#262934] pt-5">
            <div>
              <div className="text-xs text-zinc-400">Chapters Started</div>
              <div className="mt-0.5 font-display text-xl font-bold tabular-nums text-zinc-100">
                {userProgress.length} / {publishedChapters.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Bosses Defeated</div>
              <div className="mt-0.5 flex items-center gap-1.5 font-display text-xl font-bold tabular-nums text-emerald-400">
                <Sword className="h-4 w-4" /> {bossesDefeated}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Total Quizzes</div>
              <div className="mt-0.5 font-display text-xl font-bold tabular-nums text-[#8E9BFF]">
                {userAttempts.length}
              </div>
            </div>
          </div>
        </div>

        {/* Daily Prizes & Study Quests Card */}
        <div className="paper-card space-y-4 rounded-xl p-5">
          {/* 30-Day Monthly Daily Check-in Prize Chest */}
          <div className="rounded-xl border border-amber-800/60 bg-amber-950/30 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-100">
                <Gift className="h-4 w-4 text-amber-400" /> Monthly Daily Prizes
              </div>
              <span className="rounded-md bg-amber-950/60 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                Day {displayDayNumber} / 30
              </span>
            </div>
            <p className="mt-1 text-xs text-amber-200/80">
              {dailyChestAvailable
                ? `Claim ${nextDailyChest.label}: +${nextDailyChest.xpReward} XP & +${nextDailyChest.coinBonus} Study Coins!`
                : 'Today’s prize claimed! Come back tomorrow to unlock the next day in your 30-day streak.'}
            </p>
            <div className="mt-2.5 grid grid-cols-6 gap-1 sm:grid-cols-10">
              {DAILY_CHEST_TIERS.map((tier, idx) => {
                const claimedInCycle = dailyChestAvailable
                  ? idx < currentChestStep
                  : idx < displayDayNumber;
                const isToday = dailyChestAvailable && idx === currentChestStep;
                const isMilestone = isMilestoneChestDay(tier.day);
                return (
                  <div
                    key={tier.day}
                    className={`rounded-md border py-1 text-center text-[10px] font-bold ${
                      isToday
                        ? 'border-amber-500 bg-amber-950/350 text-white'
                        : claimedInCycle
                        ? 'border-emerald-800/60 bg-emerald-950/60 text-emerald-300'
                        : isMilestone
                        ? 'border-[#2E3556] bg-[#1D2136] text-[#8E9BFF]'
                        : 'border-[#262934] bg-[#13151B] text-zinc-400'
                    }`}
                    title={`${tier.label}: +${tier.xpReward} XP`}
                  >
                    {tier.day}
                    {isMilestone ? '★' : ''}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              disabled={!dailyChestAvailable}
              onClick={() => void handleClaimDailyChest()}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:bg-emerald-950/60 disabled:text-emerald-300"
            >
              {dailyChestAvailable ? (
                <>
                  <Sparkles className="h-3.5 w-3.5" /> Claim Today&apos;s +{nextDailyChest.xpReward} XP Prize
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Today&apos;s Daily Prize Claimed
                </>
              )}
            </button>
          </div>

          {/* Daily Quest Prizes */}
          <div>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-zinc-100">
                <Target className="h-4 w-4 text-[#8E9BFF]" /> Daily Quest Prizes
              </h2>
              <span className="text-xs font-medium text-zinc-400">
                {dailyQuests.filter((q) => q.done).length}/{dailyQuests.length} done
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {dailyQuests.map((quest) => {
                const prizeClaimed = isQuestPrizeClaimed(prizeState, quest.id);
                return (
                  <div
                    key={quest.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                      quest.done
                        ? 'border-emerald-800/60 bg-emerald-950/35'
                        : 'border-[#262934] bg-[#181B24]/80'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {quest.done ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                      )}
                      <span
                        className={`text-xs font-medium leading-snug ${
                          prizeClaimed
                            ? 'text-emerald-300 line-through'
                            : quest.done
                            ? 'text-emerald-100'
                            : 'text-zinc-300'
                        }`}
                      >
                        {quest.title}
                      </span>
                    </div>
                    {quest.done && !prizeClaimed ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleClaimQuestPrize(quest.id, quest.xpReward, quest.title)
                        }
                        className="shrink-0 rounded-md bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                      >
                        Claim +{quest.xpReward} XP
                      </button>
                    ) : (
                      <span className="shrink-0 rounded-md border border-[#262934] bg-[#13151B] px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                        {prizeClaimed ? 'Claimed ✓' : quest.reward}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Skill Radar + Leaderboard */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="paper-card rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-100">
                {masteryChartMode === 'radar' ? 'Subject Mastery Hexagon' : 'Subject Mastery Bar Graph'}
              </h2>
              <p className="text-xs text-zinc-400">
                Updates live as you master chapters and beat bosses.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="inline-flex rounded-lg border border-[#262934] bg-[#1A1D26] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setMasteryChartMode('radar')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    masteryChartMode === 'radar'
                      ? 'bg-[#13151B] text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Hexagon
                </button>
                <button
                  type="button"
                  onClick={() => setMasteryChartMode('bar')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    masteryChartMode === 'bar'
                      ? 'bg-[#13151B] text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Bar
                </button>
              </div>
              <Link to="/progress" className="text-xs font-semibold text-[#8E9BFF] hover:text-[#8E9BFF]">
                Full Analytics →
              </Link>
            </div>
          </div>
          <SkillRadarChart data={radarData} mode={masteryChartMode} />
        </div>

        <div className="paper-card rounded-xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
              <Trophy className="h-5 w-5 text-amber-500" /> Class {user.grade} Leaderboard
            </h2>
            <Link to="/arena" className="text-xs font-semibold text-[#8E9BFF] hover:text-[#8E9BFF]">
              Challenge in Arena →
            </Link>
          </div>

          <div className="mt-4 space-y-2">
            {leaderboard.map((student, idx) => {
              const isMe = student.id === user.id;
              return (
                <div
                  key={student.id}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                    isMe
                      ? 'border-[#2E3556] bg-[#1D2136]'
                      : 'border-[#262934] bg-[#181B24]/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                        idx === 0
                          ? 'bg-amber-950/60 text-amber-300'
                          : idx === 1
                          ? 'bg-[#262934] text-zinc-200'
                          : idx === 2
                          ? 'bg-orange-100 text-orange-800'
                          : 'bg-[#1A1D26] text-zinc-400'
                      }`}
                    >
                      {idx === 0 ? <Crown className="h-3.5 w-3.5" /> : idx + 1}
                    </div>
                    <StudentAvatar name={student.full_name} avatarUrl={student.avatar_url} size="sm" />
                    <div>
                      <div className="text-sm font-semibold text-zinc-100">
                        {student.full_name}{' '}
                        {isMe && <span className="text-xs text-[#8E9BFF]">(You)</span>}
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        @{student.username} · {student.section} · Lvl {student.level}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold tabular-nums text-[#8E9BFF]">{student.xp} XP</div>
                    <div className="text-[11px] font-medium text-amber-400">{student.streak_days}d streak</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
