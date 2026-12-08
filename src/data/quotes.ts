export const APP_OPEN_QUOTES: string[] = [
  'Zero textbook yapping today — 15 minutes locked in = +1 chapter aura.',
  'Every trap you catch right now is 4 marks the examiner cannot steal from you.',
  'Procrastination is a skill issue. Clear one chapter and keep your streak alive.',
  'Do it for that main-character moment when marks drop and everyone asks how you cooked.',
  'POV: You actually understood the formula instead of mugging it at 2 AM.',
  'Small streaks compound faster than excuses — no cap, go claim a W today.',
  'Your future exam-hall self is begging you to finish just one topic loop right now.',
];

export const WRONG_ANSWER_QUOTES: string[] = [
  'Plot twist — examiner bait got you. Read the cheat code above and lock it in!',
  'Tiny L right now = massive W in the exam hall. Save that rule to RAM.',
  'Examiner really tried to finesse you with that option. Now you know their playbook!',
  'Even main characters take an L in Episode 1. Fix why and cook the next one!',
  'Skill issue? Nah, just a radar ping. Read the NCERT clue once and strike back.',
  'Better to fumble here for 0 lost marks than in the board hall. Lock the trap in!',
];

export const RIGHT_ANSWER_HYPE: string[] = [
  'Clean W — No Cap! NCERT Breakdown:',
  'Let them cook! Spot-On NCERT:',
  'Certified Ball Knowledge! Explanation:',
  '+Aura Secured! Why This Works:',
  'Examiner Could Not Trap You! NCERT Fact:',
  'Locked In Energy! Proof:',
];

export function getOpeningQuote(offset = 0): string {
  const daySeed = Math.floor(Date.now() / (1000 * 60 * 60)) + offset;
  return APP_OPEN_QUOTES[Math.abs(daySeed) % APP_OPEN_QUOTES.length];
}

export function getWrongAnswerQuote(seed: number): string {
  return WRONG_ANSWER_QUOTES[Math.abs(seed) % WRONG_ANSWER_QUOTES.length];
}

export function getRightAnswerHype(seed: number): string {
  return RIGHT_ANSWER_HYPE[Math.abs(seed) % RIGHT_ANSWER_HYPE.length];
}
