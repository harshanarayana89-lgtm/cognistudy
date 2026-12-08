import {
  DEMO_ATTEMPTS,
  DEMO_DUELS,
  DEMO_PROFILES,
  DEMO_PROGRESS,
  DEMO_USER_BADGES,
  SEED_ANNOUNCEMENTS,
  SEED_BADGES,
  SEED_CHAPTERS,
  SEED_FLASHCARDS,
  SEED_QUESTIONS,
  SEED_SUBJECTS,
} from '../data/seedContent';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  computeRank,
  type Announcement,
  type AttemptMode,
  type BadgeDef,
  type Chapter,
  type ChapterProgress,
  type Duel,
  type Flashcard,
  type Profile,
  type Question,
  type QuizAttempt,
  type GradeLevel,
  type Subject,
  type UserBadge,
} from '../types/domain';

export interface AppDataset {
  subjects: Subject[];
  chapters: Chapter[];
  flashcards: Flashcard[];
  questions: Question[];
  profiles: Profile[];
  progress: ChapterProgress[];
  attempts: QuizAttempt[];
  duels: Duel[];
  badges: BadgeDef[];
  userBadges: UserBadge[];
  announcements: Announcement[];
}

export const DEMO_STORAGE_KEY = 'cognistudy_v2_personal_store_v2';
const DEMO_USER_KEY = 'cognistudy_v2_active_user_v2';
const ADMIN_PIN_KEY = 'cognistudy_v2_owner_pin';
const QA_TEST_USERNAMES = new Set(['kabir_bio9', 'rohan_lazy9', 'ananya_std9', 'qa_verify_9']);

function isSyncableProfile(profile: Profile, _activeUserId: string): boolean {
  if (!profile?.id || profile.id === 'owner-local' || !profile?.username) return false;
  if (QA_TEST_USERNAMES.has(profile.username.toLowerCase())) return false;
  return true;
}

function mergeProfilePair(local: Profile | undefined, remote: Profile): Profile {
  if (!local) return remote;
  const localTs = Date.parse(local.last_active_at || '') || 0;
  const remoteTs = Date.parse(remote.last_active_at || '') || 0;
  const useRemoteMeta = remoteTs >= localTs;
  const xp = Math.max(local.xp, remote.xp);

  return {
    ...(useRemoteMeta ? remote : local),
    id: local.id,
    xp,
    level: computeRank(xp).level,
    streak_days: Math.max(local.streak_days, remote.streak_days),
    // Server moderation state (ban/unban) is always authoritative
    is_blocked: Boolean(remote.is_blocked),
    blocked_reason: remote.is_blocked ? (remote.blocked_reason || 'Blocked by Owner Admin') : null,
    created_at: local.created_at || remote.created_at,
    last_active_at: useRemoteMeta ? remote.last_active_at : local.last_active_at,
  };
}

interface RelayProfilesPayload {
  profiles?: Profile[];
  deletedIds?: string[];
  bannedMap?: Record<string, { reason: string; updatedAt: string }>;
  error?: string;
}

async function postRelayProfilesRaw(
  endpoint: '/api/arena/profiles/sync' | '/api/arena/profiles/delete' | '/api/arena/admin/user-ban',
  payload: unknown
): Promise<{ ok: boolean; status: number; data: RelayProfilesPayload | null }> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return { ok: false, status: 0, data: null };
  }
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3500);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (endpoint === '/api/arena/profiles/delete' || endpoint === '/api/arena/admin/user-ban') {
      const tok = sessionStorage.getItem('cognistudy_owner_admin_token');
      if (tok) headers['x-admin-token'] = tok;
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as RelayProfilesPayload | null;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    window.clearTimeout(timeout);
  }
}

async function postRelayProfiles(
  endpoint: '/api/arena/profiles/sync' | '/api/arena/profiles/delete',
  payload: unknown
): Promise<Profile[] | null> {
  const res = await postRelayProfilesRaw(endpoint, payload);
  if (!res.ok || !res.data) return null;
  return Array.isArray(res.data.profiles) ? res.data.profiles : null;
}

interface RemoteUserSyncState {
  deleted?: boolean;
  profile?: Profile | null;
  progress: ChapterProgress[];
  attempts: QuizAttempt[];
  duels: Duel[];
  userBadges: UserBadge[];
  dailyPrizes?: Record<string, unknown> | null;
  marketState?: Record<string, unknown> | null;
  updatedAt?: string;
}

const syncInFlightByUser = new Map<string, Promise<RemoteUserSyncState | null>>();

function readUserAuxLocal<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function applyRemoteUserStateToLocal(userId: string, remote: RemoteUserSyncState | null | undefined): void {
  if (!remote || typeof window === 'undefined') return;
  const store = loadDemoStore();

  if (remote.profile && remote.profile.id === userId) {
    const idx = store.profiles.findIndex((p) => p.id === userId);
    if (idx >= 0) {
      store.profiles[idx] = mergeProfilePair(store.profiles[idx], remote.profile);
    } else {
      store.profiles.push(remote.profile);
    }
  }

  if (Array.isArray(remote.progress)) {
    for (const rp of remote.progress) {
      if (!rp?.chapter_id) continue;
      const idx = store.progress.findIndex(
        (p) => p.user_id === userId && p.chapter_id === rp.chapter_id
      );
      if (idx < 0) {
        store.progress.push({ ...rp, user_id: userId });
      } else {
        const prev = store.progress[idx];
        const prevTime = Date.parse(prev.updated_at || '') || 0;
        const nextTime = Date.parse(rp.updated_at || '') || 0;
        store.progress[idx] = {
          ...prev,
          concepts_done: Boolean(prev.concepts_done || rp.concepts_done),
          flashcards_mastered: Math.max(prev.flashcards_mastered || 0, rp.flashcards_mastered || 0),
          best_quiz_score: Math.max(prev.best_quiz_score || 0, rp.best_quiz_score || 0),
          boss_defeated: Boolean(prev.boss_defeated || rp.boss_defeated),
          mastery_pct: Math.max(prev.mastery_pct || 0, rp.mastery_pct || 0),
          updated_at: nextTime >= prevTime ? rp.updated_at : prev.updated_at,
        };
      }
    }
  }

  if (Array.isArray(remote.attempts)) {
    const existingIds = new Set(store.attempts.map((a) => a.id));
    for (const ra of remote.attempts) {
      if (ra?.id && !existingIds.has(ra.id)) {
        store.attempts.push({ ...ra, user_id: userId });
        existingIds.add(ra.id);
      }
    }
    store.attempts.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  }

  if (Array.isArray(remote.duels)) {
    for (const rd of remote.duels) {
      if (!rd?.id) continue;
      const idx = store.duels.findIndex((d) => d.id === rd.id);
      if (idx < 0) {
        store.duels.push(rd);
      } else if (store.duels[idx].status !== 'completed' && rd.status === 'completed') {
        store.duels[idx] = rd;
      }
    }
    store.duels.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  }

  if (Array.isArray(remote.userBadges)) {
    for (const rb of remote.userBadges) {
      if (
        rb?.badge_code &&
        !store.userBadges.some((b) => b.user_id === userId && b.badge_code === rb.badge_code)
      ) {
        store.userBadges.push({ ...rb, user_id: userId });
      }
    }
  }

  saveDemoStore(store);

  if (remote.dailyPrizes) {
    try {
      localStorage.setItem(
        `cognistudy_v2_daily_prizes_${userId}`,
        JSON.stringify(remote.dailyPrizes)
      );
    } catch {
      // ignore
    }
  }
  if (remote.marketState) {
    try {
      localStorage.setItem(`cognistudy_market_v1_${userId}`, JSON.stringify(remote.marketState));
    } catch {
      // ignore
    }
  }
}

export async function syncUserState(userId: string): Promise<RemoteUserSyncState | null> {
  if (isSupabaseConfigured || typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  if (!userId || userId === 'owner-local') return null;

  const inFlight = syncInFlightByUser.get(userId);
  if (inFlight) return inFlight;

  const task = (async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3500);
    try {
      const store = loadDemoStore();
      const profile = store.profiles.find((p) => p.id === userId) || null;
      const cred = loadLocalCreds().find((c) => c.userId === userId) || undefined;
      const dailyPrizes = readUserAuxLocal<Record<string, unknown>>(
        `cognistudy_v2_daily_prizes_${userId}`
      );
      const marketState = readUserAuxLocal<Record<string, unknown>>(
        `cognistudy_market_v1_${userId}`
      );

      const res = await fetch('/api/arena/user-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          profile,
          cred,
          progress: store.progress.filter((p) => p.user_id === userId),
          attempts: store.attempts.filter((a) => a.user_id === userId).slice(0, 300),
          duels: store.duels
            .filter((d) => d.challenger_id === userId || d.opponent_id === userId)
            .slice(0, 150),
          userBadges: store.userBadges.filter((b) => b.user_id === userId),
          dailyPrizes,
          marketState,
        }),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { deleted?: boolean; state?: RemoteUserSyncState | null };
      if (data.deleted) {
        const cur = loadDemoStore();
        cur.profiles = cur.profiles.filter((p) => p.id !== userId);
        cur.progress = cur.progress.filter((p) => p.user_id !== userId);
        cur.attempts = cur.attempts.filter((a) => a.user_id !== userId);
        cur.userBadges = cur.userBadges.filter((b) => b.user_id !== userId);
        saveDemoStore(cur);
        saveLocalCreds(loadLocalCreds().filter((c) => c.userId !== userId));
        return { deleted: true, progress: [], attempts: [], duels: [], userBadges: [] };
      }
      if (data.state) {
        applyRemoteUserStateToLocal(userId, data.state);
        return data.state;
      }
      return null;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timeout);
      syncInFlightByUser.delete(userId);
    }
  })();

  syncInFlightByUser.set(userId, task);
  return task;
}

export function pushUserStateToRelay(userId: string): void {
  if (!userId || userId === 'owner-local' || isSupabaseConfigured) return;
  void syncUserState(userId);
}

function pushProfileToRelay(profile?: Profile | null): void {
  if (!profile) return;
  const activeId = getActiveDemoUserId();
  if (!isSyncableProfile(profile, activeId)) return;
  void postRelayProfiles('/api/arena/profiles/sync', { profile });
  if (profile.id === activeId && profile.id !== 'owner-local') {
    void syncUserState(profile.id);
  }
}

export async function syncLeaderboardProfiles(activeUserId: string): Promise<Profile[] | null> {
  if (isSupabaseConfigured || typeof window === 'undefined') return null;
  const initialStore = loadDemoStore();
  const outgoing = initialStore.profiles.filter((p) => isSyncableProfile(p, activeUserId));
  const rawRes = await postRelayProfilesRaw('/api/arena/profiles/sync', {
    profiles: outgoing,
  });
  if (!rawRes.ok || !rawRes.data?.profiles) return null;
  const remoteProfiles = rawRes.data.profiles;
  const deletedSet = new Set(rawRes.data.deletedIds || []);
  const bannedMap = rawRes.data.bannedMap || {};

  // Re-read latest store after async network call so concurrent chapter_progress / attempts writes are never overwritten
  const store = loadDemoStore();
  if (deletedSet.size > 0) {
    store.progress = store.progress.filter((p) => !deletedSet.has(p.user_id));
    store.attempts = store.attempts.filter((a) => !deletedSet.has(a.user_id));
    store.userBadges = store.userBadges.filter((b) => !deletedSet.has(b.user_id));
    store.duels = store.duels.filter(
      (d) => !deletedSet.has(d.challenger_id) && (!d.opponent_id || !deletedSet.has(d.opponent_id))
    );
    const remainingCreds = loadLocalCreds().filter((c) => !deletedSet.has(c.userId));
    saveLocalCreds(remainingCreds);
  }

      const mergedMap = new Map<string, Profile>();
  for (const localProf of store.profiles) {
    if (
      localProf.id !== 'owner-local' &&
      !QA_TEST_USERNAMES.has(localProf.username.toLowerCase()) &&
      !deletedSet.has(localProf.id)
    ) {
      mergedMap.set(localProf.id, localProf);
    }
  }
  for (const remoteProf of remoteProfiles) {
    if (
      !remoteProf?.id ||
      remoteProf.id === 'owner-local' ||
      QA_TEST_USERNAMES.has(remoteProf.username.toLowerCase()) ||
      deletedSet.has(remoteProf.id)
    ) {
      continue;
    }
    const mergedProf = mergeProfilePair(mergedMap.get(remoteProf.id), remoteProf);
    if (bannedMap[remoteProf.id]) {
      mergedProf.is_blocked = true;
      mergedProf.blocked_reason = bannedMap[remoteProf.id].reason || 'Blocked by Owner Admin';
    }
    mergedMap.set(remoteProf.id, mergedProf);
  }

  const merged = Array.from(mergedMap.values()).sort(
    (a, b) => b.xp - a.xp || b.last_active_at.localeCompare(a.last_active_at)
  );
  store.profiles = merged;
  saveDemoStore(store);
  return merged;
}

function loadDemoStore(): AppDataset {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDataset;
      const activeId = getActiveDemoUserId();
      // Sync updated seed subjects & newly added seed chapters/cards/questions while preserving user progress
      const seedChMap = new Map(SEED_CHAPTERS.map((c) => [c.id, c]));
      const legacySciIds = new Set(['sub-bio', 'sub-phy', 'sub-chem']);
      const remapSubjectId = (id: string) => (legacySciIds.has(id) ? 'sub-sci' : id);
      const mergedChapters = parsed.chapters
        .filter((c) => seedChMap.has(c.id) || /^ch-\d{10,}$/.test(c.id))
        .map((c) => {
          const base = seedChMap.get(c.id) || { ...c, grade: c.grade ?? 9 };
          return { ...base, subject_id: remapSubjectId(base.subject_id) };
        });
      for (const sc of SEED_CHAPTERS) {
        if (!mergedChapters.some((c) => c.id === sc.id)) mergedChapters.push(sc);
      }
      const normalizedAttempts = (parsed.attempts || []).map((a) =>
        a.subject_id && legacySciIds.has(a.subject_id) ? { ...a, subject_id: 'sub-sci' } : a
      );
      // Always strip legacy Student Workspace (owner-local) and QA dummy profiles forever
      const normalizedProfiles = (parsed.profiles || DEMO_PROFILES)
        .filter(
          (p) =>
            p.id !== 'owner-local' &&
            !(p.username === 'student' && p.full_name === 'Student Workspace') &&
            (p.id === activeId || !QA_TEST_USERNAMES.has(p.username.toLowerCase()))
        )
        .map((p) => ({
          ...p,
          grade: (p.grade ?? 9) as GradeLevel,
          level: computeRank(p.xp ?? 0).level,
        }));
      const validIds = new Set(normalizedProfiles.map((p) => p.id));
      // Purge leftover offline open-slot dummy duels
      const cleanedDuels = (parsed.duels || []).filter(
        (d) =>
          d.opponent_id !== null &&
          validIds.has(d.challenger_id) &&
          validIds.has(d.opponent_id)
      );
      const validChIds = new Set(mergedChapters.map((c) => c.id));
      const existingFcIds = new Set(parsed.flashcards.map((f) => f.id));
      const mergedFlashcards = [
        ...parsed.flashcards.filter((f) => validChIds.has(f.chapter_id)),
        ...SEED_FLASHCARDS.filter((f) => !existingFcIds.has(f.id)),
      ];
      const existingQIds = new Set(parsed.questions.map((q) => q.id));
      const mergedQuestions = [
        ...parsed.questions.filter((q) => validChIds.has(q.chapter_id)),
        ...SEED_QUESTIONS.filter((q) => !existingQIds.has(q.id)),
      ];
      return {
        ...parsed,
        profiles: normalizedProfiles,
        progress: (parsed.progress || []).filter((p) => validChIds.has(p.chapter_id)),
        attempts: normalizedAttempts,
        duels: cleanedDuels,
        subjects: SEED_SUBJECTS,
        chapters: mergedChapters,
        flashcards: mergedFlashcards,
        questions: mergedQuestions,
      };
    }
  } catch {
    // ignore corrupted storage
  }
  const initial: AppDataset = {
    subjects: SEED_SUBJECTS,
    chapters: SEED_CHAPTERS,
    flashcards: SEED_FLASHCARDS,
    questions: SEED_QUESTIONS,
    profiles: DEMO_PROFILES,
    progress: DEMO_PROGRESS,
    attempts: DEMO_ATTEMPTS,
    duels: DEMO_DUELS,
    badges: SEED_BADGES,
    userBadges: DEMO_USER_BADGES,
    announcements: SEED_ANNOUNCEMENTS,
  };
  saveDemoStore(initial);
  return initial;
}

function saveDemoStore(store: AppDataset): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export function resetDemoStore(): AppDataset {
  localStorage.removeItem(DEMO_STORAGE_KEY);
  return loadDemoStore();
}

export function getActiveDemoUserId(): string {
  const id = localStorage.getItem(DEMO_USER_KEY) || '';
  if (id === 'owner-local') {
    localStorage.removeItem(DEMO_USER_KEY);
    return '';
  }
  return id;
}

export async function loadAdminDataset(): Promise<AppDataset> {
  return fetchDataset('', true);
}

export const ADMIN_TOKEN_STORAGE_KEY = 'cognistudy_owner_admin_token';

export function getAdminSessionToken(): string | null {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function fetchAdminLockStatus(): Promise<{
  configured: boolean;
  unlocked: boolean;
  serverReachable: boolean;
}> {
  try {
    const token = getAdminSessionToken();
    const res = await fetch('/api/arena/admin/status', {
      headers: token ? { 'x-admin-token': token } : {},
    });
    if (!res.ok) return { configured: true, unlocked: false, serverReachable: false };
    const data = (await res.json()) as { configured?: boolean; unlocked?: boolean };
    if (!data.unlocked && token) {
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
    return {
      configured: Boolean(data.configured),
      unlocked: Boolean(data.unlocked),
      serverReachable: true,
    };
  } catch {
    return { configured: true, unlocked: false, serverReachable: false };
  }
}

export async function claimOwnerAdmin(
  ownerEmail: string,
  pin: string
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/arena/admin/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerEmail, pin }),
    });
    const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
    if (!res.ok || !data.token) {
      return { error: data.error || 'Could not claim Admin Console.' };
    }
    sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, data.token);
    return { ok: true };
  } catch {
    return { error: 'Admin verification server unreachable.' };
  }
}

export async function unlockOwnerAdmin(
  ownerEmail: string,
  pin: string
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/arena/admin/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerEmail, pin }),
    });
    const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
    if (!res.ok || !data.token) {
      return { error: data.error || 'Invalid owner email or passcode.' };
    }
    sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, data.token);
    return { ok: true };
  } catch {
    return { error: 'Admin verification server unreachable.' };
  }
}

export async function changeOwnerAdminPin(
  nextPin: string
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const token = getAdminSessionToken();
    const res = await fetch('/api/arena/admin/change-pin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'x-admin-token': token } : {}),
      },
      body: JSON.stringify({ nextPin }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok) return { error: data.error || 'Failed to update passcode.' };
    return { ok: true };
  } catch {
    return { error: 'Admin server unreachable.' };
  }
}

export async function lockOwnerAdmin(): Promise<void> {
  try {
    const token = getAdminSessionToken();
    sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    if (token) {
      await fetch('/api/arena/admin/lock', {
        method: 'POST',
        headers: { 'x-admin-token': token },
      });
    }
  } catch {
    // ignore
  }
}

export function getOwnerPin(): string | null {
  return localStorage.getItem(ADMIN_PIN_KEY);
}

export function setOwnerPin(pin: string): void {
  localStorage.setItem(ADMIN_PIN_KEY, pin.trim());
}

export function updateLocalOwnerProfile(fullName: string, username: string, section: string): void {
  const store = loadDemoStore();
  const owner = store.profiles.find((p) => p.id === getActiveDemoUserId());
  if (owner) {
    owner.full_name = fullName.trim() || owner.full_name;
    owner.username = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || owner.username;
    owner.section = section || owner.section;
    saveDemoStore(store);
  }
}

export function setActiveDemoUserId(id: string): void {
  localStorage.setItem(DEMO_USER_KEY, id);
}

function calcMasteryPct(
  conceptsDone: boolean,
  flashcardsMastered: number,
  totalFlashcards: number,
  bestQuizScore: number,
  bossDefeated: boolean
): number {
  const conceptPts = conceptsDone ? 20 : 0;
  const flashPts =
    totalFlashcards > 0
      ? Math.round(Math.min(1, flashcardsMastered / totalFlashcards) * 20)
      : 20;
  const quizPts = Math.round((Math.min(100, bestQuizScore) / 100) * 35);
  const bossPts = bossDefeated ? 25 : 0;
  return Math.min(100, conceptPts + flashPts + quizPts + bossPts);
}

export async function fetchDataset(currentUserId: string, isAdmin: boolean): Promise<AppDataset> {
  if (!isSupabaseConfigured || !supabase) {
    await Promise.all([
      syncUserState(currentUserId),
      syncLeaderboardProfiles(currentUserId),
    ]);
    return loadDemoStore();
  }

  const [
    subjectsRes,
    chaptersRes,
    flashcardsRes,
    questionsRes,
    profilesRes,
    badgesRes,
    userBadgesRes,
    announcementsRes,
    duelsRes,
  ] = await Promise.all([
    supabase.from('subjects').select('*').order('sort_order'),
    supabase.from('chapters').select('*').order('sort_order'),
    supabase.from('flashcards').select('*'),
    supabase.from('questions').select('*'),
    supabase.from('profiles').select('*').order('xp', { ascending: false }),
    supabase.from('badges').select('*'),
    supabase.from('user_badges').select('*'),
    supabase.from('announcements').select('*').order('created_at', { ascending: false }),
    supabase.from('duels').select('*').order('created_at', { ascending: false }),
  ]);

  const progressQuery = isAdmin
    ? supabase.from('chapter_progress').select('*')
    : supabase.from('chapter_progress').select('*').eq('user_id', currentUserId);

  const attemptsQuery = isAdmin
    ? supabase.from('quiz_attempts').select('*').order('created_at', { ascending: false })
    : supabase
        .from('quiz_attempts')
        .select('*')
        .eq('user_id', currentUserId)
        .order('created_at', { ascending: false });

  const [progressRes, attemptsRes] = await Promise.all([progressQuery, attemptsQuery]);

  return {
    subjects: (subjectsRes.data ?? []) as Subject[],
    chapters: (chaptersRes.data ?? []) as Chapter[],
    flashcards: (flashcardsRes.data ?? []) as Flashcard[],
    questions: (questionsRes.data ?? []) as Question[],
    profiles: (profilesRes.data ?? []) as Profile[],
    progress: (progressRes.data ?? []) as ChapterProgress[],
    attempts: (attemptsRes.data ?? []) as QuizAttempt[],
    duels: (duelsRes.data ?? []) as Duel[],
    badges: (badgesRes.data ?? SEED_BADGES) as BadgeDef[],
    userBadges: (userBadgesRes.data ?? []) as UserBadge[],
    announcements: (announcementsRes.data ?? []) as Announcement[],
  };
}

export async function markConceptsDone(
  userId: string,
  chapterId: string,
  totalFlashcards: number
): Promise<number> {
  const xpGain = 40;
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const existing = store.progress.find(
      (p) => p.user_id === userId && p.chapter_id === chapterId
    );
    if (existing?.concepts_done) return 0;

    if (existing) {
      existing.concepts_done = true;
      existing.mastery_pct = calcMasteryPct(
        true,
        existing.flashcards_mastered,
        totalFlashcards,
        existing.best_quiz_score,
        existing.boss_defeated
      );
      existing.updated_at = new Date().toISOString();
    } else {
      store.progress.push({
        id: `cp-${Date.now()}`,
        user_id: userId,
        chapter_id: chapterId,
        concepts_done: true,
        flashcards_mastered: 0,
        best_quiz_score: 0,
        boss_defeated: false,
        mastery_pct: calcMasteryPct(true, 0, totalFlashcards, 0, false),
        updated_at: new Date().toISOString(),
      });
    }
    const profile = store.profiles.find((p) => p.id === userId);
    if (profile) {
      profile.xp += xpGain;
      profile.level = computeRank(profile.xp).level;
      profile.last_active_at = new Date().toISOString();
    }
    saveDemoStore(store);
    pushProfileToRelay(profile);
    return xpGain;
  }

  const { data: existing } = await supabase
    .from('chapter_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('chapter_id', chapterId)
    .maybeSingle();

  if (existing?.concepts_done) return 0;

  const masteryPct = calcMasteryPct(
    true,
    existing?.flashcards_mastered ?? 0,
    totalFlashcards,
    existing?.best_quiz_score ?? 0,
    existing?.boss_defeated ?? false
  );

  await supabase.from('chapter_progress').upsert(
    {
      user_id: userId,
      chapter_id: chapterId,
      concepts_done: true,
      flashcards_mastered: existing?.flashcards_mastered ?? 0,
      best_quiz_score: existing?.best_quiz_score ?? 0,
      boss_defeated: existing?.boss_defeated ?? false,
      mastery_pct: masteryPct,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,chapter_id' }
  );

  await addXpToSupabaseProfile(userId, xpGain);
  return xpGain;
}

export async function updateFlashcardsMastered(
  userId: string,
  chapterId: string,
  masteredCount: number,
  totalFlashcards: number
): Promise<number> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    let existing = store.progress.find(
      (p) => p.user_id === userId && p.chapter_id === chapterId
    );
    const prevCount = existing?.flashcards_mastered ?? 0;
    const clamped = Math.min(totalFlashcards, Math.max(prevCount, masteredCount));
    const delta = clamped - prevCount;
    const xpGain = delta * 15;

    if (!existing) {
      existing = {
        id: `cp-${Date.now()}`,
        user_id: userId,
        chapter_id: chapterId,
        concepts_done: false,
        flashcards_mastered: clamped,
        best_quiz_score: 0,
        boss_defeated: false,
        mastery_pct: calcMasteryPct(false, clamped, totalFlashcards, 0, false),
        updated_at: new Date().toISOString(),
      };
      store.progress.push(existing);
    } else {
      existing.flashcards_mastered = clamped;
      existing.mastery_pct = calcMasteryPct(
        existing.concepts_done,
        clamped,
        totalFlashcards,
        existing.best_quiz_score,
        existing.boss_defeated
      );
      existing.updated_at = new Date().toISOString();
    }

    if (xpGain > 0) {
      const profile = store.profiles.find((p) => p.id === userId);
      if (profile) {
        profile.xp += xpGain;
        profile.level = computeRank(profile.xp).level;
        profile.last_active_at = new Date().toISOString();
      }
      saveDemoStore(store);
      pushProfileToRelay(profile);
    } else {
      saveDemoStore(store);
    }
    return xpGain;
  }

  const { data: existing } = await supabase
    .from('chapter_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('chapter_id', chapterId)
    .maybeSingle();

  const prevCount = existing?.flashcards_mastered ?? 0;
  const clamped = Math.min(totalFlashcards, Math.max(prevCount, masteredCount));
  const xpGain = (clamped - prevCount) * 15;

  const masteryPct = calcMasteryPct(
    existing?.concepts_done ?? false,
    clamped,
    totalFlashcards,
    existing?.best_quiz_score ?? 0,
    existing?.boss_defeated ?? false
  );

  await supabase.from('chapter_progress').upsert(
    {
      user_id: userId,
      chapter_id: chapterId,
      concepts_done: existing?.concepts_done ?? false,
      flashcards_mastered: clamped,
      best_quiz_score: existing?.best_quiz_score ?? 0,
      boss_defeated: existing?.boss_defeated ?? false,
      mastery_pct: masteryPct,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,chapter_id' }
  );

  if (xpGain > 0) await addXpToSupabaseProfile(userId, xpGain);
  return xpGain;
}

export async function recordQuizAttempt(params: {
  userId: string;
  chapterId: string | null;
  subjectId: string | null;
  mode: AttemptMode;
  score: number;
  total: number;
  xpEarned: number;
  durationSec: number;
  totalFlashcardsInChapter?: number;
  bossDefeated?: boolean;
}): Promise<{ newBadges: string[] }> {
  const accuracyPct = params.total > 0 ? Math.round((params.score / params.total) * 100) : 0;
  const unlockedBadges: string[] = [];

  const candidateBadges: string[] = ['first_victory'];
  if (params.bossDefeated) candidateBadges.push('boss_slayer');
  if (accuracyPct >= 90) candidateBadges.push('accuracy_ace');
  if (params.mode === 'duel') candidateBadges.push('duel_winner');

  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    store.attempts.unshift({
      id: `qa-${Date.now()}`,
      user_id: params.userId,
      chapter_id: params.chapterId,
      subject_id: params.subjectId,
      mode: params.mode,
      score: params.score,
      total: params.total,
      xp_earned: params.xpEarned,
      duration_sec: params.durationSec,
      created_at: new Date().toISOString(),
    });

    if (params.chapterId) {
      let existing = store.progress.find(
        (p) => p.user_id === params.userId && p.chapter_id === params.chapterId
      );
      const totalFc = params.totalFlashcardsInChapter ?? 4;
      const bestScore = Math.max(existing?.best_quiz_score ?? 0, accuracyPct);
      const defeated = Boolean(existing?.boss_defeated || params.bossDefeated);
      if (!existing) {
        existing = {
          id: `cp-${Date.now()}`,
          user_id: params.userId,
          chapter_id: params.chapterId,
          concepts_done: false,
          flashcards_mastered: 0,
          best_quiz_score: bestScore,
          boss_defeated: defeated,
          mastery_pct: calcMasteryPct(false, 0, totalFc, bestScore, defeated),
          updated_at: new Date().toISOString(),
        };
        store.progress.push(existing);
      } else {
        existing.best_quiz_score = bestScore;
        existing.boss_defeated = defeated;
        existing.mastery_pct = calcMasteryPct(
          existing.concepts_done,
          existing.flashcards_mastered,
          totalFc,
          bestScore,
          defeated
        );
        existing.updated_at = new Date().toISOString();
      }
    }

    const profile = store.profiles.find((p) => p.id === params.userId);
    if (profile) {
      profile.xp += params.xpEarned;
      profile.level = computeRank(profile.xp).level;
      if (profile.streak_days === 0) profile.streak_days = 1;
      profile.last_active_at = new Date().toISOString();
      if (profile.streak_days >= 3) candidateBadges.push('streak_3');
    }

    for (const code of candidateBadges) {
      const already = store.userBadges.some(
        (b) => b.user_id === params.userId && b.badge_code === code
      );
      if (!already) {
        store.userBadges.push({
          user_id: params.userId,
          badge_code: code,
          earned_at: new Date().toISOString(),
        });
        unlockedBadges.push(code);
      }
    }

    saveDemoStore(store);
    pushProfileToRelay(profile);
    return { newBadges: unlockedBadges };
  }

  await supabase.from('quiz_attempts').insert({
    user_id: params.userId,
    chapter_id: params.chapterId,
    subject_id: params.subjectId,
    mode: params.mode,
    score: params.score,
    total: params.total,
    xp_earned: params.xpEarned,
    duration_sec: params.durationSec,
  });

  if (params.chapterId) {
    const { data: existing } = await supabase
      .from('chapter_progress')
      .select('*')
      .eq('user_id', params.userId)
      .eq('chapter_id', params.chapterId)
      .maybeSingle();

    const bestScore = Math.max(existing?.best_quiz_score ?? 0, accuracyPct);
    const defeated = Boolean(existing?.boss_defeated || params.bossDefeated);
    const totalFc = params.totalFlashcardsInChapter ?? 4;

    await supabase.from('chapter_progress').upsert(
      {
        user_id: params.userId,
        chapter_id: params.chapterId,
        concepts_done: existing?.concepts_done ?? false,
        flashcards_mastered: existing?.flashcards_mastered ?? 0,
        best_quiz_score: bestScore,
        boss_defeated: defeated,
        mastery_pct: calcMasteryPct(
          existing?.concepts_done ?? false,
          existing?.flashcards_mastered ?? 0,
          totalFc,
          bestScore,
          defeated
        ),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,chapter_id' }
    );
  }

  await addXpToSupabaseProfile(params.userId, params.xpEarned);

  for (const code of candidateBadges) {
    const { error } = await supabase
      .from('user_badges')
      .insert({ user_id: params.userId, badge_code: code });
    if (!error) unlockedBadges.push(code);
  }

  return { newBadges: unlockedBadges };
}

async function addXpToSupabaseProfile(userId: string, xpGain: number): Promise<void> {
  if (!supabase || xpGain <= 0) return;
  const { data: prof } = await supabase
    .from('profiles')
    .select('xp, streak_days')
    .eq('id', userId)
    .single();
  if (!prof) return;
  const nextXp = (prof.xp ?? 0) + xpGain;
  const nextLevel = computeRank(nextXp).level;
  await supabase
    .from('profiles')
    .update({
      xp: nextXp,
      level: nextLevel,
      last_active_at: new Date().toISOString(),
    })
    .eq('id', userId);
}

/** Award claimable daily check-in or quest prize XP to a student profile. */
export async function awardUserBonusXp(userId: string, xpGain: number): Promise<void> {
  if (xpGain <= 0) return;
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const profile = store.profiles.find((p) => p.id === userId);
    if (profile) {
      profile.xp += xpGain;
      profile.level = computeRank(profile.xp).level;
      if (profile.streak_days === 0) profile.streak_days = 1;
      profile.last_active_at = new Date().toISOString();
      saveDemoStore(store);
      pushProfileToRelay(profile);
    }
    return;
  }
  await addXpToSupabaseProfile(userId, xpGain);
}

export async function createDuelChallenge(params: {
  challengerId: string;
  opponentId: string | null;
  subjectId: string;
  questionIds: string[];
  challengerScore: number;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    store.duels.unshift({
      id: `duel-${Date.now()}`,
      challenger_id: params.challengerId,
      opponent_id: params.opponentId,
      subject_id: params.subjectId,
      question_ids: params.questionIds,
      challenger_score: params.challengerScore,
      opponent_score: null,
      status: 'pending',
      winner_id: null,
      created_at: new Date().toISOString(),
    });
    saveDemoStore(store);
    pushUserStateToRelay(params.challengerId);
    return;
  }

  await supabase.from('duels').insert({
    challenger_id: params.challengerId,
    opponent_id: params.opponentId,
    subject_id: params.subjectId,
    question_ids: params.questionIds,
    challenger_score: params.challengerScore,
    status: 'pending',
  });
}

export async function completeDuelChallenge(
  duelId: string,
  opponentId: string,
  opponentScore: number,
  challengerId: string,
  challengerScore: number
): Promise<void> {
  const winnerId =
    opponentScore > challengerScore
      ? opponentId
      : challengerScore > opponentScore
      ? challengerId
      : null;

  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const duel = store.duels.find((d) => d.id === duelId);
    if (duel) {
      duel.opponent_id = opponentId;
      duel.opponent_score = opponentScore;
      duel.status = 'completed';
      duel.winner_id = winnerId;
    }
    saveDemoStore(store);
    pushUserStateToRelay(opponentId);
    pushUserStateToRelay(challengerId);
    return;
  }

  await supabase
    .from('duels')
    .update({
      opponent_id: opponentId,
      opponent_score: opponentScore,
      status: 'completed',
      winner_id: winnerId,
    })
    .eq('id', duelId);
}

// --- ADMIN ACTIONS ---

export async function updateUserGrade(userId: string, grade: GradeLevel): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const prof = store.profiles.find((p) => p.id === userId);
    if (prof) {
      prof.grade = grade;
      prof.last_active_at = new Date().toISOString();
    }
    saveDemoStore(store);
    pushProfileToRelay(prof);
    return;
  }
  await supabase.from('profiles').update({ grade }).eq('id', userId);
}

export async function updateUserAvatar(userId: string, avatarUrl: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const prof = store.profiles.find((p) => p.id === userId);
    if (prof) {
      prof.avatar_url = avatarUrl;
      prof.last_active_at = new Date().toISOString();
    }
    saveDemoStore(store);
    pushProfileToRelay(prof);
    return;
  }
  await supabase.from('profiles').update({ avatar_url: avatarUrl }).eq('id', userId);
}

export async function updateUserProfile(
  userId: string,
  updates: {
    fullName: string;
    username: string;
    grade: GradeLevel;
    section: string;
    avatarUrl?: string | null;
  }
): Promise<{ profile?: Profile; error?: string }> {
  const cleanUser = updates.username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  const cleanName = updates.fullName.trim();
  if (!cleanName) return { error: 'Full name cannot be empty.' };
  if (cleanUser.length < 3) {
    return { error: 'Username must be at least 3 characters (letters, numbers, underscore).' };
  }

  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const creds = loadLocalCreds();
    const takenInProfiles = store.profiles.some(
      (p) => p.id !== userId && p.username.toLowerCase() === cleanUser
    );
    const takenInCreds = creds.some(
      (c) => c.userId !== userId && c.username.toLowerCase() === cleanUser
    );
    if (takenInProfiles || takenInCreds) {
      return { error: `Username @${cleanUser} is already taken by another student.` };
    }

    const prof = store.profiles.find((p) => p.id === userId);
    if (!prof) return { error: 'Profile not found.' };

    prof.full_name = cleanName;
    prof.username = cleanUser;
    prof.grade = updates.grade;
    prof.section = updates.section || 'Board Mastery';
    if (updates.avatarUrl !== undefined) {
      prof.avatar_url = updates.avatarUrl;
    }
    prof.last_active_at = new Date().toISOString();
    saveDemoStore(store);
    pushProfileToRelay(prof);

    const credIdx = creds.findIndex((c) => c.userId === userId);
    if (credIdx >= 0) {
      creds[credIdx].username = cleanUser;
      saveLocalCreds(creds);
    }
    return { profile: { ...prof } };
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: cleanName,
      username: cleanUser,
      grade: updates.grade,
      section: updates.section,
      ...(updates.avatarUrl !== undefined ? { avatar_url: updates.avatarUrl } : {}),
    })
    .eq('id', userId)
    .select('*')
    .single();
  if (error) return { error: error.message };
  return { profile: data as Profile };
}

export async function adminCreateChapter(input: {
  subject_id: string;
  grade: GradeLevel;
  chapter_number: number;
  title: string;
  summary: string;
  boss_name: string;
  boss_title: string;
  concept_title: string;
  concept_summary: string;
  exam_trap: string;
}): Promise<string | undefined> {
  const slug = `g${input.grade}-${input.title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const conceptNotes = [
    {
      title: input.concept_title || input.title,
      summary: input.concept_summary || input.summary,
      key_points: [input.concept_summary || input.summary],
      exam_trap: input.exam_trap || 'Double check NCERT definitions and units.',
    },
  ];

  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const newId = `ch-${Date.now()}`;
    store.chapters.push({
      id: newId,
      subject_id: input.subject_id,
      grade: input.grade,
      slug,
      chapter_number: input.chapter_number,
      title: input.title,
      summary: input.summary,
      boss_name: input.boss_name || 'Chapter Guardian',
      boss_title: input.boss_title || 'Master of Concepts',
      concept_notes: conceptNotes,
      is_published: true,
      sort_order: store.chapters.length + 1,
    });
    saveDemoStore(store);
    return newId;
  }

  const { data } = await supabase
    .from('chapters')
    .insert({
      subject_id: input.subject_id,
      grade: input.grade,
      slug,
      chapter_number: input.chapter_number,
      title: input.title,
      summary: input.summary,
      boss_name: input.boss_name || 'Chapter Guardian',
      boss_title: input.boss_title || 'Master of Concepts',
      concept_notes: conceptNotes,
      is_published: true,
      sort_order: input.chapter_number,
    })
    .select('id')
    .maybeSingle();
  return (data as { id?: string } | null)?.id;
}

export async function adminToggleChapterPublish(chapterId: string, nextPublished: boolean): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const ch = store.chapters.find((c) => c.id === chapterId);
    if (ch) ch.is_published = nextPublished;
    saveDemoStore(store);
    return;
  }
  await supabase.from('chapters').update({ is_published: nextPublished }).eq('id', chapterId);
}

export async function adminCreateQuestion(input: Omit<Question, 'id'>): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    store.questions.push({ id: `q-${Date.now()}`, ...input });
    saveDemoStore(store);
    return;
  }
  await supabase.from('questions').insert(input);
}

export async function adminDeleteQuestion(questionId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    store.questions = store.questions.filter((q) => q.id !== questionId);
    saveDemoStore(store);
    return;
  }
  await supabase.from('questions').delete().eq('id', questionId);
}

export async function adminCreateFlashcard(input: Omit<Flashcard, 'id'>): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    store.flashcards.push({ id: `fc-${Date.now()}`, ...input });
    saveDemoStore(store);
    return;
  }
  await supabase.from('flashcards').insert(input);
}

export async function adminCreateAnnouncement(title: string, body: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    store.announcements.unshift({
      id: `ann-${Date.now()}`,
      title,
      body,
      is_active: true,
      created_at: new Date().toISOString(),
    });
    saveDemoStore(store);
    return;
  }
  await supabase.from('announcements').insert({ title, body, is_active: true });
}

export async function adminToggleAnnouncement(id: string, isActive: boolean): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const ann = store.announcements.find((a) => a.id === id);
    if (ann) ann.is_active = isActive;
    saveDemoStore(store);
    return;
  }
  await supabase.from('announcements').update({ is_active: isActive }).eq('id', id);
}

export async function adminToggleBlockUser(
  userId: string,
  isBlocked: boolean,
  reason?: string
): Promise<{ ok?: boolean; error?: string }> {
  const cleanReason = reason?.trim() || 'Blocked by Owner Admin';
  if (!isSupabaseConfigured || !supabase) {
    const relayRes = await postRelayProfilesRaw('/api/arena/admin/user-ban', {
      userId,
      isBlocked,
      reason: isBlocked ? cleanReason : undefined,
    });
    if (relayRes.status === 403 || relayRes.status === 400) {
      return { error: relayRes.data?.error || 'Owner admin session expired. Unlock /admin again.' };
    }

    const store = loadDemoStore();
    const prof = store.profiles.find((p) => p.id === userId);
    if (prof) {
      prof.is_blocked = isBlocked;
      prof.blocked_reason = isBlocked ? cleanReason : null;
      prof.last_active_at = new Date().toISOString();
    }
    saveDemoStore(store);
    return { ok: true };
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      is_blocked: isBlocked,
      blocked_reason: isBlocked ? cleanReason : null,
    })
    .eq('id', userId);
  return error ? { error: error.message } : { ok: true };
}

export async function adminDeleteUser(userId: string): Promise<{ ok?: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    const relayRes = await postRelayProfilesRaw('/api/arena/profiles/delete', { userId });
    if (relayRes.status === 403 || relayRes.status === 400) {
      return { error: relayRes.data?.error || 'Owner admin session expired. Unlock /admin again.' };
    }

    const store = loadDemoStore();
    store.profiles = store.profiles.filter((p) => p.id !== userId);
    store.progress = store.progress.filter((p) => p.user_id !== userId);
    store.attempts = store.attempts.filter((a) => a.user_id !== userId);
    store.userBadges = store.userBadges.filter((b) => b.user_id !== userId);
    store.duels = store.duels.filter(
      (d) => d.challenger_id !== userId && d.opponent_id !== userId
    );
    saveDemoStore(store);
    const remainingCreds = loadLocalCreds().filter((c) => c.userId !== userId);
    saveLocalCreds(remainingCreds);
    return { ok: true };
  }

  const { error } = await supabase.from('profiles').delete().eq('id', userId);
  return error ? { error: error.message } : { ok: true };
}

export async function adminUpdateUserRole(
  userId: string,
  role: 'student' | 'admin'
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadDemoStore();
    const prof = store.profiles.find((p) => p.id === userId);
    if (prof) {
      prof.role = role;
      prof.last_active_at = new Date().toISOString();
    }
    saveDemoStore(store);
    pushProfileToRelay(prof);
    return;
  }
  await supabase.from('profiles').update({ role }).eq('id', userId);
}

export async function adminCreateLocalAccount(
  fullName: string,
  username: string,
  section: string,
  grade: GradeLevel = 9
): Promise<Profile> {
  const store = loadDemoStore();
  const cleanUser =
    username.toLowerCase().replace(/[^a-z0-9_]/g, '') || `student_${Date.now()}`;
  const existing = store.profiles.find((p) => p.username === cleanUser);
  if (existing) return existing;

  const created: Profile = {
    id: `local-student-${Date.now()}`,
    username: cleanUser,
    full_name: fullName.trim() || cleanUser,
    role: 'student',
    grade,
    section: section || `${grade}-A`,
    xp: 0,
    level: 1,
    streak_days: 1,
    is_blocked: false,
    blocked_reason: null,
    last_active_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  };
  store.profiles.push(created);
  saveDemoStore(store);
  pushProfileToRelay(created);
  return created;
}

interface LocalCredential {
  userId: string;
  email: string;
  username: string;
  passwordHash: string;
}

const LOCAL_CREDS_KEY = 'cognistudy_v2_local_creds';

function loadLocalCreds(): LocalCredential[] {
  try {
    const raw = localStorage.getItem(LOCAL_CREDS_KEY);
    if (raw) return JSON.parse(raw) as LocalCredential[];
  } catch {
    // ignore
  }
  return [];
}

function saveLocalCreds(creds: LocalCredential[]): void {
  localStorage.setItem(LOCAL_CREDS_KEY, JSON.stringify(creds));
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function registerLocalAccount(params: {
  fullName: string;
  username: string;
  email: string;
  password: string;
  section: string;
  grade?: GradeLevel;
  avatarUrl?: string;
}): Promise<{ profile?: Profile; error?: string }> {
  const cleanUser = params.username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  const cleanEmail = params.email.trim().toLowerCase();

  if (cleanUser.length < 3) {
    return { error: 'Username must be at least 3 characters (letters, numbers, underscore).' };
  }
  if (!cleanEmail.includes('@')) {
    return { error: 'Please enter a valid email address.' };
  }
  if (params.password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  const store = loadDemoStore();
  const creds = loadLocalCreds();

  if (
    creds.some((c) => c.username === cleanUser || c.email === cleanEmail) ||
    store.profiles.some((p) => p.username === cleanUser)
  ) {
    return {
      error: 'That username or email is already registered. Please sign in with your password.',
    };
  }

  const userId = `local-user-${Date.now()}`;
  const passwordHash = await hashPassword(params.password, userId);

  const created: Profile = {
    id: userId,
    username: cleanUser,
    full_name: params.fullName.trim() || cleanUser,
    avatar_url: params.avatarUrl || 'preset:dna',
    role: 'student',
    grade: params.grade ?? 9,
    section: params.section || 'Board Mastery',
    xp: 0,
    level: 1,
    streak_days: 1,
    is_blocked: false,
    blocked_reason: null,
    last_active_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  };

  try {
    const res = await fetch('/api/arena/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        email: cleanEmail,
        username: cleanUser,
        passwordHash,
        profile: created,
      }),
    });
    if (res.status === 409) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        error:
          errJson.error ||
          'That username or email is already registered. Please sign in with your password.',
      };
    }
  } catch {
    // Allow local offline creation if relay unreachable
  }

  store.profiles.push(created);
  saveDemoStore(store);

  creds.push({ userId, email: cleanEmail, username: cleanUser, passwordHash });
  saveLocalCreds(creds);
  setActiveDemoUserId(userId);
  pushProfileToRelay(created);

  return { profile: created };
}

export async function authenticateLocalAccount(
  identifier: string,
  password: string
): Promise<{ profile?: Profile; error?: string }> {
  const cleanId = identifier.trim().toLowerCase().replace(/^@/, '');
  if (!cleanId || !password) {
    return { error: 'Enter both your email/username and password.' };
  }

  // Try shared multi-device server auth first so accounts work seamlessly across devices
  try {
    const res = await fetch('/api/arena/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: cleanId, password }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        profile?: Profile;
        cred?: LocalCredential;
        state?: RemoteUserSyncState | null;
      };
      if (data.profile && data.cred) {
        const creds = loadLocalCreds().filter((c) => c.userId !== data.cred!.userId);
        creds.push(data.cred);
        saveLocalCreds(creds);

        const store = loadDemoStore();
        const idx = store.profiles.findIndex((p) => p.id === data.profile!.id);
        const mergedProf =
          idx >= 0 ? mergeProfilePair(store.profiles[idx], data.profile) : data.profile;
        mergedProf.last_active_at = new Date().toISOString();
        if (idx >= 0) store.profiles[idx] = mergedProf;
        else store.profiles.push(mergedProf);
        saveDemoStore(store);

        if (data.state) {
          applyRemoteUserStateToLocal(mergedProf.id, data.state);
        }
        setActiveDemoUserId(mergedProf.id);
        pushProfileToRelay(mergedProf);
        return { profile: mergedProf };
      }
    } else if (res.status === 401) {
      // Fall through to check pre-existing local browser credentials (backfills server on match)
    }
  } catch {
    // Offline fallback below
  }

  const creds = loadLocalCreds();
  const matched = creds.find((c) => c.email === cleanId || c.username === cleanId);
  if (!matched) {
    return { error: 'Invalid email/username or password.' };
  }

  const candidateHash = await hashPassword(password, matched.userId);
  if (candidateHash !== matched.passwordHash) {
    return { error: 'Invalid email/username or password.' };
  }

  const store = loadDemoStore();
  const profile = store.profiles.find((p) => p.id === matched.userId);
  if (!profile) {
    return { error: 'Account was removed.' };
  }

  profile.last_active_at = new Date().toISOString();
  saveDemoStore(store);
  setActiveDemoUserId(profile.id);
  pushProfileToRelay(profile);
  return { profile };
}

export async function syncGoogleLocalAccount(params: {
  email: string;
  name: string;
  sub: string;
  grade?: GradeLevel;
}): Promise<Profile> {
  const localProfile = upsertGoogleLocalAccount(params);
  try {
    const res = await fetch('/api/arena/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        profile?: Profile;
        state?: RemoteUserSyncState | null;
      };
      if (data.state) {
        applyRemoteUserStateToLocal(localProfile.id, data.state);
      }
      const updated = loadDemoStore().profiles.find((p) => p.id === localProfile.id);
      if (updated) return updated;
    }
  } catch {
    // offline fallback
  }
  return localProfile;
}

export function upsertGoogleLocalAccount(params: {
  email: string;
  name: string;
  sub: string;
  grade?: GradeLevel;
}): Profile {
  const store = loadDemoStore();
  const googleId = `google-${params.sub}`;
  const cleanUser =
    params.email
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '') || `google_${Date.now()}`;

  const existing = store.profiles.find((p) => p.id === googleId);
  if (existing) {
    if (params.grade) existing.grade = params.grade;
    existing.last_active_at = new Date().toISOString();
    saveDemoStore(store);
    setActiveDemoUserId(existing.id);
    pushProfileToRelay(existing);
    return existing;
  }

  const created: Profile = {
    id: googleId,
    username: cleanUser,
    full_name: params.name.trim() || cleanUser,
    role: 'student',
    grade: params.grade ?? 9,
    section: 'Board Mastery',
    xp: 0,
    level: 1,
    streak_days: 1,
    is_blocked: false,
    blocked_reason: null,
    last_active_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  };
  store.profiles.push(created);
  saveDemoStore(store);
  setActiveDemoUserId(created.id);
  pushProfileToRelay(created);
  return created;
}
