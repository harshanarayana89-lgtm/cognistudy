import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Crown,
  FastForward,
  Flame,
  Landmark,
  LineChart,
  PieChart,
  ShieldAlert,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { recordQuizAttempt } from '../services/dataService';
import {
  ASSETS,
  getMoneyBankRank,
  loadMarketState,
  MARKET_EVENTS,
  MARKET_LESSONS,
  MarketLesson,
  MONEY_CHALLENGES,
  MoneyChallenge,
  MoneyChallengeOption,
  NET_WORTH_MILESTONES,
  saveMarketState,
  UserMarketState,
} from '../services/moneyBank';
import { musicEngine } from '../services/musicEngine';

export const MarketLabPage: React.FC = () => {
  const { user, dataset, refreshData, showToast, awardXpBonus } = useAuth();
  const [tab, setTab] = useState<'floor' | 'quests' | 'sip' | 'academy'>('floor');
  const [market, setMarket] = useState<UserMarketState>(() =>
    loadMarketState(user?.id || 'guest')
  );
  const [vaultInput, setVaultInput] = useState(50);

  // SIP sliders
  const [monthlySip, setMonthlySip] = useState(1000);
  const [sipYears, setSipYears] = useState(10);
  const [sipRate, setSipRate] = useState(12);

  // Academy selected answers
  const [lessonPicks, setLessonPicks] = useState<Record<string, number>>({});

  if (!user) return null;

  // Purse: 500 starter study coins + 1 coin per XP earned + scenario/dividend bonusCoins - spentCoins
  const totalEarnedPurse = 500 + user.xp + (market.bonusCoins ?? 0);
  const cashCoins = Math.max(0, totalEarnedPurse - market.spentCoins);

  const holdingsValue = ASSETS.reduce(
    (sum, a) => sum + (market.holdings[a.ticker] || 0) * (market.prices[a.ticker] || a.basePrice),
    0
  );
  const netWorth = Math.round(cashCoins + market.vaultCoins + holdingsValue);
  const bankRank = getMoneyBankRank(netWorth);

  // Diversification score
  const diversification = useMemo(() => {
    if (holdingsValue <= 0) {
      return { score: 0, advice: 'Buy at least 2 different assets to start diversifying.' };
    }
    const weights = ASSETS.map(
      (a) => ((market.holdings[a.ticker] || 0) * (market.prices[a.ticker] || a.basePrice)) / holdingsValue
    ).filter((w) => w > 0);
    const maxWeight = Math.max(...weights);
    const score = Math.round((1 - maxWeight) * 100 + Math.min(20, weights.length * 5));
    const capped = Math.min(100, Math.max(10, score));
    const advice =
      weights.length === 1
        ? 'All your investments sit in 1 asset! Spread across Index, Consumer, or Gold to lower crash risk.'
        : maxWeight > 0.6
        ? 'Over 60% is in a single asset. Rebalance into Nifty 50 or Safe Haven for steadier growth.'
        : 'Well-balanced portfolio across multiple sectors!';
    return { score: capped, advice };
  }, [holdingsValue, market.holdings, market.prices]);

  const updateMarket = (next: UserMarketState) => {
    setMarket(next);
    saveMarketState(user.id, next);
  };

  const handleBuy = (ticker: string, qty: number) => {
    const price = market.prices[ticker];
    const cost = price * qty;
    if (cashCoins < cost) {
      showToast(`Need ${cost} Study Coins (you have ${cashCoins}). Earn XP by studying!`);
      return;
    }
    const prevQty = market.holdings[ticker] || 0;
    const prevAvg = market.avgCost?.[ticker] ?? price;
    const newQty = prevQty + qty;
    const newAvg = Math.round(((prevQty * prevAvg + cost) / newQty) * 10) / 10;

    musicEngine.playSfx('click');
    updateMarket({
      ...market,
      spentCoins: market.spentCoins + cost,
      holdings: {
        ...market.holdings,
        [ticker]: newQty,
      },
      avgCost: {
        ...(market.avgCost ?? {}),
        [ticker]: newAvg,
      },
    });
    showToast(`Bought ${qty} × ${ticker} for ${cost} coins`);
  };

  const handleSell = (ticker: string, qty: number) => {
    const owned = market.holdings[ticker] || 0;
    const sellQty = Math.min(owned, qty);
    if (sellQty <= 0) return;
    const proceeds = market.prices[ticker] * sellQty;
    const nextQty = owned - sellQty;
    const nextAvgCost = { ...(market.avgCost ?? {}) };
    if (nextQty <= 0) {
      delete nextAvgCost[ticker];
    }

    musicEngine.playSfx('click');
    updateMarket({
      ...market,
      spentCoins: market.spentCoins - proceeds,
      holdings: {
        ...market.holdings,
        [ticker]: nextQty,
      },
      avgCost: nextAvgCost,
    });
    showToast(`Sold ${sellQty} × ${ticker} (+${proceeds} coins)`);
  };

  const handleDepositVault = (customAmount?: number) => {
    const amt = Math.min(cashCoins, Math.max(10, Math.round(customAmount ?? vaultInput)));
    if (amt <= 0 || cashCoins < amt) {
      showToast('Not enough Study Coins to deposit.');
      return;
    }
    musicEngine.playSfx('click');
    updateMarket({
      ...market,
      spentCoins: market.spentCoins + amt,
      vaultCoins: market.vaultCoins + amt,
    });
    showToast(`Deposited ${amt} coins into Safe Vault (+1% weekly interest)`);
  };

  const handleWithdrawVault = () => {
    if (market.vaultCoins <= 0) return;
    const amt = market.vaultCoins;
    musicEngine.playSfx('click');
    updateMarket({
      ...market,
      spentCoins: market.spentCoins - amt,
      vaultCoins: 0,
    });
    showToast(`Withdrew ${amt} coins from Vault`);
  };

  const handleAdvanceWeek = () => {
    const ev = MARKET_EVENTS[market.week % MARKET_EVENTS.length];
    const nextPrices: Record<string, number> = {};
    for (const a of ASSETS) {
      const pct = ev.changes[a.ticker] ?? 0;
      nextPrices[a.ticker] = Math.max(10, Math.round(market.prices[a.ticker] * (1 + pct)));
    }
    const nextVault = market.vaultCoins > 0 ? Math.round(market.vaultCoins * 1.01 + 1) : 0;
    const nextHoldingsVal = ASSETS.reduce(
      (sum, a) => sum + (market.holdings[a.ticker] || 0) * nextPrices[a.ticker],
      0
    );
    const nextNetWorth = Math.round(cashCoins + nextVault + nextHoldingsVal);
    const nextWeek = market.week + 1;

    const existingHistory =
      market.history && market.history.length > 0
        ? market.history
        : [{ label: `W${market.week}`, netWorth, portfolio: Math.round(holdingsValue), vault: market.vaultCoins }];

    const nextHistory = [
      ...existingHistory,
      {
        label: `W${nextWeek}`,
        netWorth: nextNetWorth,
        portfolio: Math.round(nextHoldingsVal),
        vault: nextVault,
      },
    ].slice(-12);

    musicEngine.playSfx('click');
    updateMarket({
      ...market,
      week: nextWeek,
      prevPrices: { ...market.prices },
      prices: nextPrices,
      vaultCoins: nextVault,
      lastEvent: ev,
      history: nextHistory,
    });
  };

  // Study Streak Dividend: collectible every 2 simulated weeks (and immediately on Week 1)
  const lastDividendWeek = market.lastDividendWeek ?? 0;
  const dividendReady = lastDividendWeek === 0 || market.week - lastDividendWeek >= 2;
  const dividendAmount = 25 + Math.max(1, user.streak_days) * 10;

  const handleCollectDividend = () => {
    if (!dividendReady) return;
    musicEngine.playSfx('victory');
    updateMarket({
      ...market,
      bonusCoins: (market.bonusCoins ?? 0) + dividendAmount,
      lastDividendWeek: market.week,
    });
    showToast(`Collected Study Streak Dividend: +${dividendAmount} Coins!`);
  };

  // Claim Net Worth Milestone -> awards Study XP back to user profile!
  const handleClaimMilestone = async (milestoneId: string, xpReward: number, title: string) => {
    const claimed = market.claimedMilestones ?? [];
    if (claimed.includes(milestoneId)) return;
    musicEngine.playSfx('victory');
    updateMarket({
      ...market,
      claimedMilestones: [...claimed, milestoneId],
    });
    await awardXpBonus(xpReward, `Money Bank Milestone: ${title}`);
  };

  // Interactive Money Challenge choice
  const handleChallengeAnswer = async (
    challenge: MoneyChallenge,
    optIdx: number,
    opt: MoneyChallengeOption
  ) => {
    const completed = market.completedChallenges ?? {};
    if (completed[challenge.id] !== undefined) return;

    if (opt.isOptimal) {
      musicEngine.playSfx('victory');
    } else {
      musicEngine.playSfx('click');
    }

    const nextBonus = Math.max(0, (market.bonusCoins ?? 0) + opt.coinDelta);
    updateMarket({
      ...market,
      bonusCoins: nextBonus,
      completedChallenges: {
        ...completed,
        [challenge.id]: optIdx,
      },
    });

    if (opt.xpBonus > 0) {
      await awardXpBonus(opt.xpBonus, `Money Quest: ${challenge.badge}`);
    } else {
      showToast(opt.outcome);
    }
  };

  // Net Worth History Chart data
  const netWorthChartData = useMemo(() => {
    const base =
      market.history && market.history.length > 0
        ? market.history
        : [{ label: `W${market.week}`, netWorth, portfolio: Math.round(holdingsValue), vault: market.vaultCoins }];
    return base;
  }, [market.history, market.week, netWorth, holdingsValue, market.vaultCoins]);

  // SIP Projection Data
  const sipProjection = useMemo(() => {
    const rows = [];
    const rMonthly = sipRate / 100 / 12;
    const rFd = 0.06 / 12;
    for (let yr = 0; yr <= sipYears; yr++) {
      const n = yr * 12;
      const invested = monthlySip * n;
      const sipVal =
        n === 0
          ? 0
          : Math.round(monthlySip * ((Math.pow(1 + rMonthly, n) - 1) / rMonthly) * (1 + rMonthly));
      const fdVal =
        n === 0
          ? 0
          : Math.round(monthlySip * ((Math.pow(1 + rFd, n) - 1) / rFd) * (1 + rFd));
      rows.push({
        year: `Y${yr}`,
        Cash: invested,
        FD6: fdVal,
        MarketSIP: sipVal,
      });
    }
    return rows;
  }, [monthlySip, sipRate, sipYears]);

  const finalSipRow = sipProjection[sipProjection.length - 1];

  const handleLessonAnswer = async (lesson: MarketLesson, optIdx: number) => {
    setLessonPicks((prev) => ({ ...prev, [lesson.id]: optIdx }));
    if (optIdx === lesson.correct && !market.completedLessons.includes(lesson.id)) {
      musicEngine.playSfx('victory');
      const nextLessons = [...market.completedLessons, lesson.id];
      updateMarket({ ...market, completedLessons: nextLessons });
      await recordQuizAttempt({
        userId: user.id,
        chapterId: null,
        subjectId: null,
        mode: 'practice',
        score: 1,
        total: 1,
        xpEarned: 25,
        durationSec: 20,
      });
      await refreshData();
      showToast(`Market Lesson Mastered! +25 XP (+25 Study Coins)`);
    }
  };

  // Class Leaderboard Snapshot (shows how Study XP + Money Bank connect)
  const classXpRank = useMemo(() => {
    const peers = dataset.profiles
      .filter((p) => !p.is_blocked && p.grade === user.grade && (p.role === 'student' || p.id === user.id))
      .sort((a, b) => b.xp - a.xp);
    const idx = peers.findIndex((p) => p.id === user.id);
    return {
      position: idx >= 0 ? idx + 1 : 1,
      total: Math.max(1, peers.length),
    };
  }, [dataset.profiles, user.grade, user.id]);

  const completedQuestsCount = Object.keys(market.completedChallenges ?? {}).length;

  return (
    <div className="animate-stage-enter space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-800/60 bg-emerald-950/35 px-2.5 py-1 text-xs font-semibold text-emerald-300">
            <Coins className="h-3.5 w-3.5" /> Money Bank · Financial &amp; Market Simulator
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
            Money Bank &amp; Market Lab
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Study chapters to mint coins, grow your portfolio across simulated market weeks, and unlock Net Worth Milestones for bonus Class XP.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-[#262934] bg-[#1A1D26] p-1">
          {(
            [
              { key: 'floor', label: 'Trading Floor', icon: LineChart },
              {
                key: 'quests',
                label: `Money Quests (${completedQuestsCount}/${MONEY_CHALLENGES.length})`,
                icon: Target,
              },
              { key: 'sip', label: 'SIP & Compounding', icon: PieChart },
              {
                key: 'academy',
                label: `Academy (${market.completedLessons.length}/${MARKET_LESSONS.length})`,
                icon: BookOpen,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  tab === item.key
                    ? 'bg-[#13151B] text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Wallet & Role Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="paper-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Spendable Study Coins</span>
            <Coins className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-400">
            {cashCoins}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-500">
            500 base + {user.xp} XP + {market.bonusCoins ?? 0} bonus
          </div>
        </div>
        <div className="paper-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Invested Portfolio</span>
            <TrendingUp className="h-4 w-4 text-[#8E9BFF]" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#8E9BFF]">
            {Math.round(holdingsValue)}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-500">
            Week {market.week} · Diversification {diversification.score}%
          </div>
        </div>
        <div className="paper-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Safe Vault (6% FD)</span>
            <Landmark className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-400">
            {market.vaultCoins}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-500">+1% compounded each cycle</div>
        </div>
        <div className="paper-card rounded-xl border-[#2E3556] bg-[#1D2136]/80 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#8E9BFF]">
            <span>Total Net Worth</span>
            <Crown className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-zinc-100">
            {netWorth}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-300">
            {bankRank.title}
            {bankRank.nextTarget ? ` · Next goal ${bankRank.nextTarget}` : ' · Max Rank!'}
          </div>
        </div>
      </div>

      {/* Study Loop Bridge Bar: Streak Dividend + Links to Study */}
      <div className="paper-card flex flex-col justify-between gap-4 rounded-xl border-[#2E3556] bg-[#161923] p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-800/60 bg-amber-950/40 text-amber-400">
              <Flame className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs font-bold text-zinc-100">
                Study ↔ Money Bank Loop · Class #{classXpRank.position} of {classXpRank.total}
              </div>
              <p className="text-[11px] text-zinc-400">
                Your {user.streak_days}d streak pays a{' '}
                <strong className="text-amber-300">+{dividendAmount} coin</strong> dividend every 2 market weeks. Need quick capital? Clear quizzes or Arena duels!
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!dividendReady}
            onClick={handleCollectDividend}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-[#1A1D26] disabled:text-zinc-500"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {dividendReady
              ? `Claim +${dividendAmount} Streak Coins`
              : `Next Dividend W${lastDividendWeek + 2}`}
          </button>
          <Link
            to="/subjects"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#13151B] px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#1C202B]"
          >
            <Zap className="h-3.5 w-3.5 text-[#8E9BFF]" /> Study for Coins
          </Link>
          <Link
            to="/arena"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#13151B] px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#1C202B]"
          >
            <Swords className="h-3.5 w-3.5 text-rose-400" /> Arena Duel
          </Link>
        </div>
      </div>

      {/* TAB 1: TRADING FLOOR */}
      {tab === 'floor' && (
        <div className="space-y-6">
          {/* Macro News Simulator Bar */}
          <div className="paper-card flex flex-col justify-between gap-4 rounded-xl border-[#2E3556] bg-[#1D2136]/60 p-5 sm:flex-row sm:items-center">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#8E9BFF]">
                {market.lastEvent ? `Week ${market.week} Market Driver` : 'Market Simulator Ready'}
              </div>
              <div className="mt-1 font-display text-lg font-bold text-zinc-100">
                {market.lastEvent
                  ? market.lastEvent.headline
                  : 'Buy your first asset below, then advance 1 week to see how news moves sectors!'}
              </div>
              {market.lastEvent && (
                <p className="mt-1 text-xs text-zinc-400">{market.lastEvent.explanation}</p>
              )}
            </div>
            <button
              type="button"
              onClick={handleAdvanceWeek}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#6D7BFF] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#5B69F0]"
            >
              <FastForward className="h-4 w-4" /> Advance 1 Week
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Asset Board */}
            <div className="space-y-3 lg:col-span-2">
              {ASSETS.map((asset) => {
                const price = market.prices[asset.ticker];
                const prev = market.prevPrices[asset.ticker] || price;
                const deltaPct = prev > 0 ? Math.round(((price - prev) / prev) * 100) : 0;
                const owned = market.holdings[asset.ticker] || 0;
                const avgPrice = market.avgCost?.[asset.ticker] ?? price;
                const positionVal = owned * price;
                const unrealizedPnl = owned > 0 ? Math.round((price - avgPrice) * owned) : 0;

                return (
                  <div
                    key={asset.ticker}
                    className="paper-card flex flex-col justify-between gap-4 rounded-xl p-5 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#1A1D26] px-2 py-0.5 font-mono text-xs font-bold text-zinc-100">
                          {asset.ticker}
                        </span>
                        <span className="font-display text-base font-bold text-zinc-100">
                          {asset.name}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            asset.risk === 'High'
                              ? 'bg-rose-950/40 text-rose-400'
                              : asset.risk === 'Moderate'
                              ? 'bg-amber-950/35 text-amber-300'
                              : 'bg-emerald-950/35 text-emerald-300'
                          }`}
                        >
                          {asset.risk} Risk · {asset.sector}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400">{asset.lesson}</p>
                      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#8E9BFF]">
                        <span>
                          Owned: {owned} {owned === 1 ? 'share' : 'shares'} ({positionVal} coins)
                        </span>
                        {owned > 0 && (
                          <span
                            className={`text-[11px] font-bold ${
                              unrealizedPnl > 0
                                ? 'text-emerald-400'
                                : unrealizedPnl < 0
                                ? 'text-rose-400'
                                : 'text-zinc-400'
                            }`}
                          >
                            Avg {avgPrice} · P&amp;L {unrealizedPnl >= 0 ? `+${unrealizedPnl}` : unrealizedPnl}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-4">
                      <div className="text-right">
                        <div className="font-display text-xl font-bold tabular-nums text-zinc-100">
                          {price}
                        </div>
                        <div
                          className={`inline-flex items-center text-xs font-bold ${
                            deltaPct > 0
                              ? 'text-emerald-400'
                              : deltaPct < 0
                              ? 'text-rose-400'
                              : 'text-zinc-400'
                          }`}
                        >
                          {deltaPct > 0 ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : deltaPct < 0 ? (
                            <ArrowDownRight className="h-3.5 w-3.5" />
                          ) : null}
                          {deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleBuy(asset.ticker, 1)}
                          className="rounded-lg bg-[#6D7BFF] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#5B69F0]"
                        >
                          Buy 1
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBuy(asset.ticker, 5)}
                          className="rounded-lg border border-[#2E3556] bg-[#1D2136] px-2.5 py-1.5 text-xs font-semibold text-[#8E9BFF] hover:bg-[#252B46]"
                        >
                          Buy 5
                        </button>
                        <button
                          type="button"
                          disabled={owned <= 0}
                          onClick={() => handleSell(asset.ticker, 1)}
                          className="rounded-lg border border-[#262934] bg-[#13151B] px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-[#1C202B] disabled:opacity-40"
                        >
                          Sell 1
                        </button>
                        <button
                          type="button"
                          disabled={owned <= 0}
                          onClick={() => handleSell(asset.ticker, owned)}
                          className="rounded-lg border border-[#262934] bg-[#13151B] px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-[#1C202B] disabled:opacity-40"
                        >
                          Sell All
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Sidebar: Net Worth Curve, Coach, Vault, Milestones */}
            <div className="space-y-4">
              {/* Live Net Worth History Chart */}
              <div className="paper-card space-y-2 rounded-xl p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-zinc-100">
                    Net Worth Trend
                  </h2>
                  <span className="text-[11px] font-semibold text-[#8E9BFF]">
                    {netWorthChartData.length} {netWorthChartData.length === 1 ? 'week' : 'weeks'}
                  </span>
                </div>
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={netWorthChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#262934" />
                      <XAxis dataKey="label" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                      <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fill: '#9ca3af', fontSize: 10 }}
                        width={38}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#13151B',
                          borderColor: '#2E3556',
                          borderRadius: '8px',
                          fontSize: '11px',
                          color: '#f4f4f5',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="netWorth"
                        name="Net Worth"
                        stroke="#6D7BFF"
                        fill="#6D7BFF"
                        fillOpacity={0.22}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Diversification Coach */}
              <div className="paper-card space-y-3 rounded-xl p-5">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-zinc-100">
                  <ShieldAlert className="h-4 w-4 text-amber-400" /> Diversification Coach
                </h2>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-zinc-400">Balance Score</span>
                  <span className="text-[#8E9BFF]">{diversification.score}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A1D26]">
                  <div
                    className="h-full rounded-full bg-[#6D7BFF]"
                    style={{ width: `${diversification.score}%` }}
                  />
                </div>
                <p className="text-xs leading-relaxed text-zinc-400">{diversification.advice}</p>
              </div>

              {/* Safe Vault */}
              <div className="paper-card space-y-3 rounded-xl p-5">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-zinc-100">
                  <Landmark className="h-4 w-4 text-emerald-400" /> Safe Vault (Fixed Deposit)
                </h2>
                <p className="text-xs text-zinc-400">
                  Vault coins never drop on crashes and compound every week you advance.
                </p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={10}
                    step={10}
                    value={vaultInput}
                    onChange={(e) => setVaultInput(Number(e.target.value))}
                    className="w-24 rounded-lg border border-[#2E3340] bg-[#13151B] px-3 py-2 text-xs text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => handleDepositVault()}
                    className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Deposit
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={cashCoins < 10}
                    onClick={() => handleDepositVault(Math.max(10, Math.floor(cashCoins * 0.25)))}
                    className="rounded-md border border-[#262934] bg-[#13151B] py-1 text-[11px] font-semibold text-zinc-300 hover:bg-[#1C202B] disabled:opacity-40"
                  >
                    25%
                  </button>
                  <button
                    type="button"
                    disabled={cashCoins < 10}
                    onClick={() => handleDepositVault(Math.max(10, Math.floor(cashCoins * 0.5)))}
                    className="rounded-md border border-[#262934] bg-[#13151B] py-1 text-[11px] font-semibold text-zinc-300 hover:bg-[#1C202B] disabled:opacity-40"
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    disabled={cashCoins < 10}
                    onClick={() => handleDepositVault(cashCoins)}
                    className="rounded-md border border-[#262934] bg-[#13151B] py-1 text-[11px] font-semibold text-zinc-300 hover:bg-[#1C202B] disabled:opacity-40"
                  >
                    Max
                  </button>
                </div>
                {market.vaultCoins > 0 && (
                  <button
                    type="button"
                    onClick={handleWithdrawVault}
                    className="w-full rounded-lg border border-[#262934] bg-[#13151B] py-2 text-xs font-semibold text-zinc-300 hover:bg-[#1C202B]"
                  >
                    Withdraw All ({market.vaultCoins} coins)
                  </button>
                )}
              </div>

              {/* Net Worth Milestones -> Converts Wealth into Class XP! */}
              <div className="paper-card space-y-3 rounded-xl p-5">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-display text-sm font-bold text-zinc-100">
                    <Crown className="h-4 w-4 text-amber-400" /> Net Worth XP Rewards
                  </h2>
                  <span className="text-[11px] text-zinc-400">Boosts Class Rank</span>
                </div>
                <div className="space-y-2">
                  {NET_WORTH_MILESTONES.map((m) => {
                    const reached = netWorth >= m.target;
                    const claimed = (market.claimedMilestones ?? []).includes(m.id);
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-zinc-100">{m.title}</div>
                          <div className="text-[11px] text-zinc-400">
                            Reach {m.target.toLocaleString()} Net Worth
                          </div>
                        </div>
                        {claimed ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> +{m.xpReward} XP
                          </span>
                        ) : reached ? (
                          <button
                            type="button"
                            onClick={() => void handleClaimMilestone(m.id, m.xpReward, m.title)}
                            className="rounded-md bg-[#6D7BFF] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#5B69F0]"
                          >
                            Claim +{m.xpReward} XP
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-zinc-500">
                            +{m.xpReward} XP
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INTERACTIVE MONEY QUESTS */}
      {tab === 'quests' && (
        <div className="space-y-4">
          <div className="paper-card rounded-xl p-5">
            <h2 className="font-display text-lg font-bold text-zinc-100">
              Real-World Money Quests
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Face high-stakes financial decisions—scam traps, market panics, and windfall budgeting—to earn Study Coins and bonus Class XP.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {MONEY_CHALLENGES.map((challenge) => {
              const pickedIdx = (market.completedChallenges ?? {})[challenge.id];
              const isSolved = pickedIdx !== undefined;
              const pickedOpt = isSolved ? challenge.options[pickedIdx] : null;

              return (
                <div key={challenge.id} className="paper-card space-y-4 rounded-xl p-6">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-0.5 text-[11px] font-bold text-[#8E9BFF]">
                      <Target className="h-3.5 w-3.5" /> {challenge.badge}
                    </span>
                    {isSolved && (
                      <span
                        className={`text-[11px] font-bold ${
                          pickedOpt?.isOptimal ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {pickedOpt?.isOptimal ? 'Optimal Decision ✓' : 'Completed'}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold leading-relaxed text-zinc-100">
                    {challenge.prompt}
                  </p>

                  <div className="space-y-2">
                    {challenge.options.map((opt, idx) => {
                      const isPicked = pickedIdx === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={isSolved}
                          onClick={() => void handleChallengeAnswer(challenge, idx, opt)}
                          className={`w-full rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                            isSolved
                              ? isPicked
                                ? opt.isOptimal
                                  ? 'border-emerald-500 bg-emerald-950/40 text-emerald-100'
                                  : 'border-rose-500 bg-rose-950/40 text-rose-100'
                                : opt.isOptimal
                                ? 'border-emerald-800/70 bg-emerald-950/20 text-emerald-300'
                                : 'border-[#262934] bg-[#181B24] text-zinc-500'
                              : 'border-[#262934] bg-[#13151B] text-zinc-200 hover:border-[#6D7BFF]/60 hover:bg-[#1D2136]/60'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {isSolved && pickedOpt && (
                    <div className="rounded-lg border border-[#2E3556] bg-[#1D2136] p-3 text-xs text-indigo-100">
                      {pickedOpt.outcome}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: SIP & COMPOUNDING */}
      {tab === 'sip' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="paper-card space-y-5 rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-zinc-100">
              SIP &amp; Compounding Lab
            </h2>
            <p className="text-xs text-zinc-400">
              See why starting small early beats saving idle cash—and test the Rule of 72.
            </p>

            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-300">Monthly Investment</span>
                <span className="text-[#8E9BFF]">₹{monthlySip.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min={500}
                max={10000}
                step={500}
                value={monthlySip}
                onChange={(e) => setMonthlySip(Number(e.target.value))}
                className="mt-2 w-full accent-[#6D7BFF]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-300">Duration</span>
                <span className="text-[#8E9BFF]">{sipYears} years</span>
              </div>
              <input
                type="range"
                min={2}
                max={20}
                value={sipYears}
                onChange={(e) => setSipYears(Number(e.target.value))}
                className="mt-2 w-full accent-[#6D7BFF]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-300">Annual Return</span>
                <span className="text-emerald-400">{sipRate}% p.a.</span>
              </div>
              <input
                type="range"
                min={6}
                max={18}
                value={sipRate}
                onChange={(e) => setSipRate(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-500"
              />
            </div>

            <div className="space-y-1.5 rounded-xl border border-[#2E3556] bg-[#1D2136] p-4 text-xs">
              <div className="font-bold text-indigo-200">
                Rule of 72 Doubling Time: {(72 / sipRate).toFixed(1)} years
              </div>
              <div className="text-zinc-300">
                Cash Invested: ₹{finalSipRow.Cash.toLocaleString()}
              </div>
              <div className="text-sky-400">
                6% Bank FD: ₹{finalSipRow.FD6.toLocaleString()}
              </div>
              <div className="font-bold text-emerald-400">
                {sipRate}% SIP Value: ₹{finalSipRow.MarketSIP.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="paper-card rounded-xl p-6 lg:col-span-2">
            <h2 className="font-display text-lg font-bold text-zinc-100">
              Idle Cash vs 6% FD vs {sipRate}% Market SIP
            </h2>
            <div className="mt-4 h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sipProjection}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#262934" />
                  <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#13151B',
                      borderColor: '#2E3556',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f4f4f5',
                    }}
                  />
                  <Area type="monotone" dataKey="Cash" stroke="#71717a" fill="#71717a" fillOpacity={0.14} />
                  <Area type="monotone" dataKey="FD6" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.16} />
                  <Area type="monotone" dataKey="MarketSIP" stroke="#10b981" fill="#10b981" fillOpacity={0.24} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MARKET ACADEMY */}
      {tab === 'academy' && (
        <div className="grid gap-4 md:grid-cols-2">
          {MARKET_LESSONS.map((lesson) => {
            const picked = lessonPicks[lesson.id];
            const mastered = market.completedLessons.includes(lesson.id);

            return (
              <div
                key={lesson.id}
                className="paper-card space-y-4 rounded-xl p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8E9BFF]">
                    <Award className="h-4 w-4" /> {lesson.title}
                  </span>
                  {mastered ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-950/35 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Mastered (+25 XP)
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-zinc-400">
                      Reward: +25 XP &amp; Coins
                    </span>
                  )}
                </div>

                <p className="text-sm font-semibold text-zinc-100">{lesson.question}</p>

                <div className="space-y-2">
                  {lesson.options.map((opt, idx) => {
                    const isPicked = picked === idx;
                    const isRight = idx === lesson.correct;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void handleLessonAnswer(lesson, idx)}
                        className={`w-full rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                          picked !== undefined
                            ? isRight
                              ? 'border-emerald-500 bg-emerald-950/35 text-emerald-100'
                              : isPicked
                              ? 'border-rose-500 bg-rose-950/40 text-rose-100'
                              : 'border-[#262934] bg-[#181B24] text-zinc-500'
                            : 'border-[#262934] bg-[#13151B] text-zinc-200 hover:border-[#6D7BFF]/60 hover:bg-[#1D2136]/60'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {picked !== undefined && (
                  <div className="rounded-lg border border-[#2E3556] bg-[#1D2136] p-3 text-xs text-indigo-100">
                    {lesson.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
