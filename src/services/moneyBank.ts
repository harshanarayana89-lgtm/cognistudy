import { pushUserStateToRelay } from './dataService';

export interface MarketAsset {
  ticker: string;
  name: string;
  sector: 'Index' | 'Tech' | 'Clean Energy' | 'Consumer' | 'Safe Haven';
  risk: 'Low' | 'Moderate' | 'High';
  basePrice: number;
  lesson: string;
}

export const ASSETS: MarketAsset[] = [
  {
    ticker: 'NIFTY50',
    name: 'Nifty 50 Index ETF',
    sector: 'Index',
    risk: 'Moderate',
    basePrice: 100,
    lesson: 'Owns India’s top 50 companies in one basket—automatically diversified!',
  },
  {
    ticker: 'TECHAI',
    name: 'TechPulse AI Labs',
    sector: 'Tech',
    risk: 'High',
    basePrice: 65,
    lesson: 'High-growth AI firm: big rallies on good earnings, sharp drops on supply shocks.',
  },
  {
    ticker: 'SOLARX',
    name: 'GreenGrid Solar',
    sector: 'Clean Energy',
    risk: 'High',
    basePrice: 48,
    lesson: 'Clean energy scales with policy incentives & battery costs.',
  },
  {
    ticker: 'BITEK',
    name: 'BiteKart FMCG',
    sector: 'Consumer',
    risk: 'Low',
    basePrice: 80,
    lesson: 'Everyday snacks & essentials stay steady even when tech stocks swing.',
  },
  {
    ticker: 'GOLDTB',
    name: 'Sovereign Gold Bond',
    sector: 'Safe Haven',
    risk: 'Low',
    basePrice: 120,
    lesson: 'Tends to hold value or rise when inflation or market fear spikes.',
  },
];

export interface MarketEvent {
  headline: string;
  explanation: string;
  changes: Record<string, number>;
}

export const MARKET_EVENTS: MarketEvent[] = [
  {
    headline: 'Strong Monsoon Boosts Rural Demand',
    explanation: 'Good crops lift household spending, helping Consumer (FMCG) and broad Index stocks.',
    changes: { NIFTY50: 0.04, TECHAI: 0.01, SOLARX: 0.02, BITEK: 0.07, GOLDTB: -0.01 },
  },
  {
    headline: 'AI Chip Shortage Delays Server Shipments',
    explanation: 'High-growth tech takes a short-term hit while investors rotate to Safe Havens.',
    changes: { NIFTY50: -0.02, TECHAI: -0.12, SOLARX: -0.04, BITEK: 0.02, GOLDTB: 0.05 },
  },
  {
    headline: 'New Renewable Grid Subsidy Announced',
    explanation: 'Clean energy companies jump on long-term power contracts.',
    changes: { NIFTY50: 0.03, TECHAI: 0.04, SOLARX: 0.14, BITEK: 0.01, GOLDTB: 0.0 },
  },
  {
    headline: 'Global Inflation Ticks Higher',
    explanation: 'Rising prices squeeze margins on risky stocks, lifting Gold & staples.',
    changes: { NIFTY50: -0.03, TECHAI: -0.07, SOLARX: -0.05, BITEK: 0.02, GOLDTB: 0.06 },
  },
  {
    headline: 'Quarterly Earnings Beat Expectations Across Tech',
    explanation: 'Strong profits reward patient investors in Index & Tech.',
    changes: { NIFTY50: 0.05, TECHAI: 0.13, SOLARX: 0.04, BITEK: 0.02, GOLDTB: -0.02 },
  },
];

export interface MarketLesson {
  id: string;
  title: string;
  question: string;
  options: [string, string, string];
  correct: number;
  explanation: string;
}

export const MARKET_LESSONS: MarketLesson[] = [
  {
    id: 'ml-1',
    title: 'Index Funds vs Single Stock Risk',
    question: 'Why does an Index ETF (like Nifty 50) carry lower risk than buying just one startup stock?',
    options: [
      'Because index funds guarantee 50% profit every month',
      'Because spreading across 50 companies cushions you if one company crashes',
      'Because index funds never fall in value',
    ],
    correct: 1,
    explanation:
      'Diversification spreads risk across 50 businesses. Markets still dip, but one bad company won’t wipe you out.',
  },
  {
    id: 'ml-2',
    title: 'The Rule of 72 (Compounding)',
    question: 'At 12% annual return, roughly how many years does money take to DOUBLE?',
    options: ['6 years (72 ÷ 12)', '12 years', '24 years'],
    correct: 0,
    explanation:
      'Rule of 72: Years to double ≈ 72 ÷ annual interest rate. 72 ÷ 12 = 6 years!',
  },
  {
    id: 'ml-3',
    title: 'UPI & "Guaranteed 2x" Scam Defense',
    question: 'A Telegram group promises "Double your money in 7 days via VIP IPO tip — send ₹500 via UPI". What is true?',
    options: [
      'It is a regulated SEBI investment',
      'No real investment guarantees risk-free doubling; this is a classic financial scam',
      'You should try with ₹100 first to check',
    ],
    correct: 1,
    explanation:
      'High guaranteed short-term returns are always fraud. Never share UPI PINs or send money to "tip" groups.',
  },
  {
    id: 'ml-4',
    title: 'Inflation & Idle Cash',
    question: 'If prices rise 6% a year (inflation) and you keep ₹10,000 in cash earning 0%, what happens after 1 year?',
    options: [
      'Your ₹10,000 buys roughly 6% LESS stuff than before',
      'Your ₹10,000 buys more because you saved it',
      'Inflation only affects banks',
    ],
    correct: 0,
    explanation:
      'Cash stays ₹10,000 on paper, but its purchasing power drops when prices rise faster than 0%.',
  },
  {
    id: 'ml-5',
    title: 'Emergency Vault First',
    question: 'Before putting all coins into volatile tech stocks, why build a Safe Vault / emergency buffer?',
    options: [
      'So a sudden shock doesn’t force you to sell stocks at a loss',
      'Because banks ban stock buying without a vault',
      'Because emergency funds earn 80% per month',
    ],
    correct: 0,
    explanation:
      'An emergency cushion protects you from selling good investments at the bottom when urgent costs pop up.',
  },
  {
    id: 'ml-6',
    title: 'Needs vs Impulse Wants',
    question: 'You get 500 Study Coins. Using a 50-30-20 mindset, what should "Pay Yourself First" mean?',
    options: [
      'Spend everything on upgrades first, save leftovers',
      'Set aside savings/investments FIRST before fun spending',
      'Borrow extra coins from friends every week',
    ],
    correct: 1,
    explanation:
      'Paying yourself first means locking savings & investments at the start so wealth grows automatically.',
  },
];

export interface MoneyChallengeOption {
  label: string;
  coinDelta: number;
  xpBonus: number;
  outcome: string;
  isOptimal: boolean;
}

export interface MoneyChallenge {
  id: string;
  badge: string;
  prompt: string;
  options: MoneyChallengeOption[];
}

export const MONEY_CHALLENGES: MoneyChallenge[] = [
  {
    id: 'mc-crash-dip',
    badge: 'Market Psychology',
    prompt: 'Tech stocks just dropped -12% in one headline week, and panic posts are everywhere. What is the disciplined move?',
    options: [
      {
        label: 'Sell everything in panic right at the bottom',
        coinDelta: -35,
        xpBonus: 5,
        outcome: 'Selling during temporary fear locks in your losses right before recoveries.',
        isOptimal: false,
      },
      {
        label: 'Stay calm, review diversification, and keep your long-term plan',
        coinDelta: 80,
        xpBonus: 35,
        outcome: 'Smart discipline! Staying diversified avoids panic losses and earns +80 Study Coins & +35 XP.',
        isOptimal: true,
      },
      {
        label: 'Borrow coins to go 100% all-in on one risky stock',
        coinDelta: -45,
        xpBonus: 5,
        outcome: 'Concentrating 100% on a single volatile ticker exposes your entire bank to huge swings.',
        isOptimal: false,
      },
    ],
  },
  {
    id: 'mc-otp-trap',
    badge: 'Cyber & Scam Defense',
    prompt: 'A popup says: "Congrats! Claim 1,000 FREE Study Coins — enter your bank OTP to verify your ₹1 refund!"',
    options: [
      {
        label: 'Share the OTP quickly before the timer hits zero',
        coinDelta: -90,
        xpBonus: 0,
        outcome: 'Trap! Real prizes NEVER ask for OTPs or UPI PINs to "receive" money.',
        isOptimal: false,
      },
      {
        label: 'Close immediately and report/block the phishing link',
        coinDelta: 75,
        xpBonus: 35,
        outcome: 'Sharp eyes! Defeating the fake urgency trap earned +75 Safe Coins & +35 XP.',
        isOptimal: true,
      },
    ],
  },
  {
    id: 'mc-windfall',
    badge: 'Smart Budgeting',
    prompt: 'You crushed a Science Boss Battle and unlocked a surprise 200-coin bonus. How do you allocate it?',
    options: [
      {
        label: 'Split 50% Safe Vault, 35% Nifty 50 ETF, 15% Growth Watchlist',
        coinDelta: 95,
        xpBonus: 40,
        outcome: 'Balanced wealth builder! Compounding + diversification awarded +95 Coins & +40 XP.',
        isOptimal: true,
      },
      {
        label: 'Leave it sitting idle forever with 0% growth',
        coinDelta: 10,
        xpBonus: 10,
        outcome: 'Safe from volatility, but idle coins lose real value against inflation over time.',
        isOptimal: false,
      },
    ],
  },
  {
    id: 'mc-sub-creep',
    badge: 'Expense Audit',
    prompt: 'You notice 3 unused game/app trial memberships silently charging coins every single month.',
    options: [
      {
        label: 'Audit statements and cancel all unused recurring drains',
        coinDelta: 85,
        xpBonus: 35,
        outcome: 'Leak plugged! Redirecting small monthly leaks into compounding adds +85 Coins & +35 XP.',
        isOptimal: true,
      },
      {
        label: 'Ignore them—small monthly charges don’t matter',
        coinDelta: -40,
        xpBonus: 5,
        outcome: 'Silent leaks compound against you over months and shrink investable cash.',
        isOptimal: false,
      },
    ],
  },
];

export interface NetWorthMilestone {
  id: string;
  target: number;
  title: string;
  xpReward: number;
}

export const NET_WORTH_MILESTONES: NetWorthMilestone[] = [
  { id: 'nw-750', target: 750, title: 'Starter Investor', xpReward: 30 },
  { id: 'nw-1100', target: 1100, title: 'Portfolio Builder', xpReward: 50 },
  { id: 'nw-1600', target: 1600, title: 'Compound Strategist', xpReward: 75 },
  { id: 'nw-2400', target: 2400, title: 'Vault Commander', xpReward: 100 },
  { id: 'nw-3500', target: 3500, title: 'Money Bank Tycoon', xpReward: 150 },
];

export interface NetWorthHistoryPoint {
  label: string;
  netWorth: number;
  portfolio: number;
  vault: number;
}

export interface UserMarketState {
  week: number;
  spentCoins: number;
  vaultCoins: number;
  bonusCoins?: number;
  holdings: Record<string, number>;
  avgCost?: Record<string, number>;
  prices: Record<string, number>;
  prevPrices: Record<string, number>;
  lastEvent: MarketEvent | null;
  completedLessons: string[];
  completedChallenges?: Record<string, number>;
  claimedMilestones?: string[];
  lastDividendWeek?: number;
  history?: NetWorthHistoryPoint[];
}

export function getMarketKey(userId: string) {
  return `cognistudy_market_v1_${userId}`;
}

export function loadMarketState(userId: string): UserMarketState {
  const initialPrices = Object.fromEntries(ASSETS.map((a) => [a.ticker, a.basePrice]));
  try {
    const raw = localStorage.getItem(getMarketKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw) as UserMarketState;
      return {
        ...parsed,
        bonusCoins: parsed.bonusCoins ?? 0,
        avgCost: parsed.avgCost ?? {},
        completedLessons: parsed.completedLessons ?? [],
        completedChallenges: parsed.completedChallenges ?? {},
        claimedMilestones: parsed.claimedMilestones ?? [],
        lastDividendWeek: parsed.lastDividendWeek ?? 0,
        history: parsed.history ?? [],
      };
    }
  } catch {
    // ignore corrupted state
  }
  return {
    week: 1,
    spentCoins: 0,
    vaultCoins: 0,
    bonusCoins: 0,
    holdings: {},
    avgCost: {},
    prices: initialPrices,
    prevPrices: initialPrices,
    lastEvent: null,
    completedLessons: [],
    completedChallenges: {},
    claimedMilestones: [],
    lastDividendWeek: 0,
    history: [],
  };
}

export function saveMarketState(userId: string, state: UserMarketState) {
  localStorage.setItem(getMarketKey(userId), JSON.stringify(state));
  pushUserStateToRelay(userId);
}

export function getMoneyBankRank(netWorth: number) {
  if (netWorth >= 3500) return { title: 'Money Bank Tycoon', nextTarget: null as number | null };
  if (netWorth >= 2400) return { title: 'Vault Commander', nextTarget: 3500 };
  if (netWorth >= 1600) return { title: 'Compound Strategist', nextTarget: 2400 };
  if (netWorth >= 1100) return { title: 'Portfolio Builder', nextTarget: 1600 };
  if (netWorth >= 750) return { title: 'Starter Investor', nextTarget: 1100 };
  return { title: 'Coin Rookie', nextTarget: 750 };
}

export function computeMoneyBankSummary(userId: string, userXp: number) {
  const state = loadMarketState(userId);
  const totalEarnedPurse = 500 + userXp + (state.bonusCoins ?? 0);
  const cashCoins = Math.max(0, totalEarnedPurse - state.spentCoins);
  const holdingsValue = ASSETS.reduce(
    (sum, a) => sum + (state.holdings[a.ticker] || 0) * (state.prices[a.ticker] || a.basePrice),
    0
  );
  const netWorth = Math.round(cashCoins + state.vaultCoins + holdingsValue);
  const rank = getMoneyBankRank(netWorth);
  return {
    state,
    cashCoins,
    holdingsValue: Math.round(holdingsValue),
    netWorth,
    rank,
    completedScenariosCount: Object.keys(state.completedChallenges ?? {}).length,
    completedLessonsCount: state.completedLessons.length,
  };
}
