export interface DailyPrizeState {
  /** ISO date YYYY-MM-DD of last daily check-in chest claim */
  lastCheckInDate: string | null;
  /** Number of consecutive/cumulative daily chests claimed (mod 7 cycle) */
  checkInCycleCount: number;
  /** Map of YYYY-MM-DD -> claimed quest IDs for that day */
  claimedQuestsByDate: Record<string, string[]>;
}

import { pushUserStateToRelay } from './dataService';

export interface DailyChestTier {
  day: number;
  label: string;
  xpReward: number;
  coinBonus: number;
}

export const DAILY_CHEST_TIERS: DailyChestTier[] = Array.from({ length: 30 }, (_, idx) => {
  const day = idx + 1;
  if (day === 30) {
    return { day, label: 'Day 30 Grand Monthly Chest', xpReward: 1000, coinBonus: 1000 };
  }
  if (day === 28) {
    return { day, label: 'Week 4 Mega Chest', xpReward: 750, coinBonus: 750 };
  }
  if (day === 21) {
    return { day, label: 'Week 3 Champion Chest', xpReward: 500, coinBonus: 500 };
  }
  if (day === 14) {
    return { day, label: 'Week 2 Scholar Chest', xpReward: 350, coinBonus: 350 };
  }
  if (day === 7) {
    return { day, label: 'Week 1 Milestone Chest', xpReward: 250, coinBonus: 250 };
  }
  const xpReward = 50 + Math.floor(idx / 7) * 25 + (idx % 7) * 10;
  return {
    day,
    label: `Day ${day} Study Prize`,
    xpReward,
    coinBonus: xpReward,
  };
});

export function isMilestoneChestDay(day: number): boolean {
  return day === 7 || day === 14 || day === 21 || day === 28 || day === 30;
}

const PRIZE_STORAGE_PREFIX = 'cognistudy_v2_daily_prizes_';

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadDailyPrizeState(userId: string): DailyPrizeState {
  try {
    const raw = localStorage.getItem(`${PRIZE_STORAGE_PREFIX}${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyPrizeState>;
      return {
        lastCheckInDate: parsed.lastCheckInDate ?? null,
        checkInCycleCount: typeof parsed.checkInCycleCount === 'number' ? parsed.checkInCycleCount : 0,
        claimedQuestsByDate: parsed.claimedQuestsByDate ?? {},
      };
    }
  } catch {
    // ignore corrupted local storage
  }
  return {
    lastCheckInDate: null,
    checkInCycleCount: 0,
    claimedQuestsByDate: {},
  };
}

export function saveDailyPrizeState(userId: string, state: DailyPrizeState): void {
  try {
    localStorage.setItem(`${PRIZE_STORAGE_PREFIX}${userId}`, JSON.stringify(state));
    pushUserStateToRelay(userId);
  } catch {
    // ignore storage quota
  }
}

export function canClaimDailyCheckIn(state: DailyPrizeState, today = getTodayKey()): boolean {
  return state.lastCheckInDate !== today;
}

export function getNextDailyChest(state: DailyPrizeState): DailyChestTier {
  const idx = state.checkInCycleCount % DAILY_CHEST_TIERS.length;
  return DAILY_CHEST_TIERS[idx];
}

export function claimDailyCheckInPrize(userId: string): {
  claimed: boolean;
  tier: DailyChestTier;
  nextState: DailyPrizeState;
} {
  const today = getTodayKey();
  const state = loadDailyPrizeState(userId);
  if (!canClaimDailyCheckIn(state, today)) {
    const prevIdx = Math.max(0, state.checkInCycleCount - 1) % DAILY_CHEST_TIERS.length;
    return { claimed: false, tier: DAILY_CHEST_TIERS[prevIdx], nextState: state };
  }
  const tier = getNextDailyChest(state);
  const nextState: DailyPrizeState = {
    ...state,
    lastCheckInDate: today,
    checkInCycleCount: state.checkInCycleCount + 1,
  };
  saveDailyPrizeState(userId, nextState);
  return { claimed: true, tier, nextState };
}

export function isQuestPrizeClaimed(
  state: DailyPrizeState,
  questId: string,
  today = getTodayKey()
): boolean {
  return (state.claimedQuestsByDate[today] ?? []).includes(questId);
}

export function claimQuestPrizeState(
  userId: string,
  questId: string
): { claimed: boolean; nextState: DailyPrizeState } {
  const today = getTodayKey();
  const state = loadDailyPrizeState(userId);
  const claimedToday = state.claimedQuestsByDate[today] ?? [];
  if (claimedToday.includes(questId)) {
    return { claimed: false, nextState: state };
  }
  const nextState: DailyPrizeState = {
    ...state,
    claimedQuestsByDate: {
      ...state.claimedQuestsByDate,
      [today]: [...claimedToday, questId],
    },
  };
  saveDailyPrizeState(userId, nextState);
  return { claimed: true, nextState };
}
