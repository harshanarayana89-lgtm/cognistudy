import type { Plugin, ViteDevServer } from 'vite';

interface NodeFsLike {
  existsSync: (p: string) => boolean;
  readFileSync: (p: string, enc: string) => string;
  mkdirSync: (p: string, opts?: { recursive?: boolean }) => void;
  writeFileSync: (p: string, data: string, enc: string) => void;
}

interface NodePathLike {
  join: (...parts: string[]) => string;
  dirname: (p: string) => string;
}

interface NodeProcessLike {
  cwd: () => string;
  getBuiltinModule?: (id: string) => unknown;
}

function getNodeModules(): { fs: NodeFsLike; path: NodePathLike; cwd: string } | null {
  try {
    const proc = (globalThis as unknown as { process?: NodeProcessLike }).process;
    if (!proc?.getBuiltinModule || typeof proc.cwd !== 'function') return null;
    const fsMod = proc.getBuiltinModule('node:fs') as NodeFsLike | undefined;
    const pathMod = proc.getBuiltinModule('node:path') as NodePathLike | undefined;
    if (!fsMod || !pathMod) return null;
    return { fs: fsMod, path: pathMod, cwd: proc.cwd() };
  } catch {
    return null;
  }
}

interface SyncedProfile {
  id: string;
  username: string;
  full_name: string;
  avatar_url?: string | null;
  role: 'student' | 'admin';
  grade: number;
  section: string;
  xp: number;
  level: number;
  streak_days: number;
  is_blocked?: boolean;
  blocked_reason?: string | null;
  last_active_at: string;
  created_at: string;
}

const QA_IGNORED_USERNAMES = new Set(['kabir_bio9', 'rohan_lazy9', 'ananya_std9', 'qa_verify_9']);
const syncedProfiles = new Map<string, SyncedProfile>();
let profileStoreLoaded = false;

interface StoredAccountCred {
  userId: string;
  email: string;
  username: string;
  passwordHash: string;
}

interface UserSyncState {
  profile?: SyncedProfile | null;
  progress: Array<{
    id: string;
    user_id: string;
    chapter_id: string;
    concepts_done: boolean;
    flashcards_mastered: number;
    best_quiz_score: number;
    boss_defeated: boolean;
    mastery_pct: number;
    updated_at: string;
  }>;
  attempts: Array<Record<string, unknown> & { id: string; created_at?: string }>;
  duels: Array<Record<string, unknown> & { id: string; status?: string; created_at?: string }>;
  userBadges: Array<Record<string, unknown> & { badge_code: string }>;
  dailyPrizes?: Record<string, unknown> | null;
  marketState?: Record<string, unknown> | null;
  updatedAt: string;
}

const syncedAccounts = new Map<string, StoredAccountCred>();
const syncedUserStates = new Map<string, UserSyncState>();
let accountSyncLoaded = false;

function loadAccountSyncFromDisk() {
  if (accountSyncLoaded) return;
  accountSyncLoaded = true;
  try {
    const mods = getNodeModules();
    if (!mods) return;
    const accPath = mods.path.join(mods.cwd, '.vite', 'cogni-accounts-sync.json');
    if (mods.fs.existsSync(accPath)) {
      const parsed = JSON.parse(mods.fs.readFileSync(accPath, 'utf8')) as StoredAccountCred[];
      if (Array.isArray(parsed)) {
        for (const a of parsed) {
          if (a?.userId && a?.username) syncedAccounts.set(a.userId, a);
        }
      }
    }
    const statePath = mods.path.join(mods.cwd, '.vite', 'cogni-user-states.json');
    if (mods.fs.existsSync(statePath)) {
      const parsed = JSON.parse(mods.fs.readFileSync(statePath, 'utf8')) as Record<string, UserSyncState>;
      if (parsed && typeof parsed === 'object') {
        for (const [uid, st] of Object.entries(parsed)) {
          if (uid && st) syncedUserStates.set(uid, st);
        }
      }
    }
  } catch {
    // ignore corrupt cache file
  }
}

function saveAccountSyncToDisk() {
  try {
    const mods = getNodeModules();
    if (!mods) return;
    const dir = mods.path.join(mods.cwd, '.vite');
    mods.fs.mkdirSync(dir, { recursive: true });
    mods.fs.writeFileSync(
      mods.path.join(dir, 'cogni-accounts-sync.json'),
      JSON.stringify(Array.from(syncedAccounts.values()), null, 2),
      'utf8'
    );
    mods.fs.writeFileSync(
      mods.path.join(dir, 'cogni-user-states.json'),
      JSON.stringify(Object.fromEntries(syncedUserStates.entries()), null, 2),
      'utf8'
    );
  } catch {
    // ignore disk write issues
  }
}

async function hashPasswordSha256(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function mergeUserSyncState(existing: UserSyncState, incoming: Partial<UserSyncState>): UserSyncState {
  const cleanProf = incoming.profile ? sanitizeIncomingProfile(incoming.profile) : null;
  if (cleanProf) mergeSyncedProfile(cleanProf);
  const mergedProfile = cleanProf
    ? syncedProfiles.get(cleanProf.id) || cleanProf
    : existing.profile ?? null;

  const progMap = new Map<string, UserSyncState['progress'][number]>();
  for (const p of existing.progress || []) {
    if (p?.chapter_id) progMap.set(p.chapter_id, p);
  }
  for (const p of incoming.progress || []) {
    if (!p?.chapter_id) continue;
    const prev = progMap.get(p.chapter_id);
    if (!prev) {
      progMap.set(p.chapter_id, p);
    } else {
      const prevTime = Date.parse(prev.updated_at || '') || 0;
      const nextTime = Date.parse(p.updated_at || '') || 0;
      progMap.set(p.chapter_id, {
        ...prev,
        id: prev.id || p.id,
        concepts_done: Boolean(prev.concepts_done || p.concepts_done),
        flashcards_mastered: Math.max(prev.flashcards_mastered || 0, p.flashcards_mastered || 0),
        best_quiz_score: Math.max(prev.best_quiz_score || 0, p.best_quiz_score || 0),
        boss_defeated: Boolean(prev.boss_defeated || p.boss_defeated),
        mastery_pct: Math.max(prev.mastery_pct || 0, p.mastery_pct || 0),
        updated_at: nextTime >= prevTime ? p.updated_at : prev.updated_at,
      });
    }
  }

  const attemptMap = new Map<string, UserSyncState['attempts'][number]>();
  for (const a of existing.attempts || []) if (a?.id) attemptMap.set(a.id, a);
  for (const a of incoming.attempts || []) if (a?.id && !attemptMap.has(a.id)) attemptMap.set(a.id, a);
  const mergedAttempts = Array.from(attemptMap.values())
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, 400);

  const duelMap = new Map<string, UserSyncState['duels'][number]>();
  for (const d of existing.duels || []) if (d?.id) duelMap.set(d.id, d);
  for (const d of incoming.duels || []) {
    if (!d?.id) continue;
    const prev = duelMap.get(d.id);
    if (!prev || (prev.status !== 'completed' && d.status === 'completed')) duelMap.set(d.id, d);
  }
  const mergedDuels = Array.from(duelMap.values())
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, 200);

  const badgeMap = new Map<string, UserSyncState['userBadges'][number]>();
  for (const b of [...(existing.userBadges || []), ...(incoming.userBadges || [])]) {
    if (b?.badge_code && !badgeMap.has(b.badge_code)) badgeMap.set(b.badge_code, b);
  }

  let dailyPrizes = existing.dailyPrizes ?? null;
  if (incoming.dailyPrizes) {
    if (!dailyPrizes) {
      dailyPrizes = incoming.dailyPrizes;
    } else {
      const exCycle = Number(dailyPrizes.checkInCycleCount || 0) || 0;
      const inCycle = Number(incoming.dailyPrizes.checkInCycleCount || 0) || 0;
      const exClaims = (dailyPrizes.claimedQuestsByDate as Record<string, string[]>) || {};
      const inClaims = (incoming.dailyPrizes.claimedQuestsByDate as Record<string, string[]>) || {};
      const mergedClaims: Record<string, string[]> = { ...exClaims };
      for (const [dateKey, list] of Object.entries(inClaims)) {
        mergedClaims[dateKey] = Array.from(new Set([...(mergedClaims[dateKey] || []), ...(list || [])]));
      }
      const exDate = String(dailyPrizes.lastCheckInDate || '');
      const inDate = String(incoming.dailyPrizes.lastCheckInDate || '');
      dailyPrizes = {
        lastCheckInDate: inDate > exDate ? inDate : exDate || null,
        checkInCycleCount: Math.max(exCycle, inCycle),
        claimedQuestsByDate: mergedClaims,
      };
    }
  }

  let marketState = existing.marketState ?? null;
  if (incoming.marketState) {
    if (!marketState) {
      marketState = incoming.marketState;
    } else {
      const exWeek = Number(marketState.week || 1) || 1;
      const inWeek = Number(incoming.marketState.week || 1) || 1;
      const exLessons = Array.isArray(marketState.completedLessons) ? marketState.completedLessons.length : 0;
      const inLessons = Array.isArray(incoming.marketState.completedLessons) ? incoming.marketState.completedLessons.length : 0;
      marketState = (inWeek > exWeek || (inWeek === exWeek && inLessons >= exLessons)) ? incoming.marketState : marketState;
    }
  }

  return {
    profile: mergedProfile,
    progress: Array.from(progMap.values()),
    attempts: mergedAttempts,
    duels: mergedDuels,
    userBadges: Array.from(badgeMap.values()),
    dailyPrizes,
    marketState,
    updatedAt: new Date().toISOString(),
  };
}

function getProfileStorePath(): { fs: NodeFsLike; storePath: string } | null {
  const mods = getNodeModules();
  if (!mods) return null;
  return { fs: mods.fs, storePath: mods.path.join(mods.cwd, '.vite', 'cogni-profiles-sync.json') };
}

function loadProfileStoreFromDisk() {
  if (profileStoreLoaded) return;
  profileStoreLoaded = true;
  try {
    const store = getProfileStorePath();
    if (!store || !store.fs.existsSync(store.storePath)) return;
    const raw = store.fs.readFileSync(store.storePath, 'utf8');
    const parsed = JSON.parse(raw) as SyncedProfile[];
    if (Array.isArray(parsed)) {
      for (const p of parsed) {
        if (p?.id && p?.username && !QA_IGNORED_USERNAMES.has(String(p.username).toLowerCase())) {
          syncedProfiles.set(p.id, p);
        }
      }
    }
  } catch {
    // ignore corrupt cache file
  }
}

function saveProfileStoreToDisk() {
  try {
    const mods = getNodeModules();
    if (!mods) return;
    const storePath = mods.path.join(mods.cwd, '.vite', 'cogni-profiles-sync.json');
    mods.fs.mkdirSync(mods.path.dirname(storePath), { recursive: true });
    mods.fs.writeFileSync(storePath, JSON.stringify(getSortedSyncedProfiles(), null, 2), 'utf8');
  } catch {
    // ignore disk write issues
  }
}

interface TelemetryVisitorRecord {
  visitorId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  source: string;
  openedSignIn: boolean;
  clickedGoogle: boolean;
  createdAccount: boolean;
  pickedClassSubject: boolean;
  completedActivity: boolean;
  pageViews: number;
}

interface TelemetrySessionRecord {
  userId: string;
  name: string;
  username: string;
  lastSeenAt: string;
  lastOpened: string;
  where: string;
  signIns: number;
  studySec: number;
}

interface TelemetryStudyEventRecord {
  id: string;
  kind: 'note_open' | 'flashcard_open' | 'quiz_taken' | 'question_asked' | 'page_view';
  userId?: string;
  userName?: string;
  username?: string;
  subjectId?: string;
  subjectName?: string;
  chapterId?: string;
  chapterTitle?: string;
  where?: string;
  detail?: string;
  durationSec?: number;
  createdAt: string;
}

interface TelemetryFeedbackRecord {
  id: string;
  userId?: string;
  name: string;
  username?: string;
  where: string;
  message: string;
  createdAt: string;
}

interface TelemetryDiskStore {
  visitors: Record<string, TelemetryVisitorRecord>;
  sessions: Record<string, TelemetrySessionRecord>;
  events: TelemetryStudyEventRecord[];
  feedback: TelemetryFeedbackRecord[];
}

const telemetryStore: TelemetryDiskStore = {
  visitors: {},
  sessions: {},
  events: [],
  feedback: [],
};
let telemetryLoaded = false;

function loadTelemetryFromDisk() {
  if (telemetryLoaded) return;
  telemetryLoaded = true;
  try {
    const mods = getNodeModules();
    if (!mods) return;
    const filePath = mods.path.join(mods.cwd, '.vite', 'cogni-telemetry-sync.json');
    if (!mods.fs.existsSync(filePath)) return;
    const parsed = JSON.parse(mods.fs.readFileSync(filePath, 'utf8')) as Partial<TelemetryDiskStore>;
    if (parsed.visitors && typeof parsed.visitors === 'object') telemetryStore.visitors = parsed.visitors;
    if (parsed.sessions && typeof parsed.sessions === 'object') telemetryStore.sessions = parsed.sessions;
    if (Array.isArray(parsed.events)) telemetryStore.events = parsed.events.slice(0, 2000);
    if (Array.isArray(parsed.feedback)) telemetryStore.feedback = parsed.feedback.slice(0, 500);
  } catch {
    // ignore corrupt telemetry file
  }
}

function saveTelemetryToDisk() {
  try {
    const mods = getNodeModules();
    if (!mods) return;
    const filePath = mods.path.join(mods.cwd, '.vite', 'cogni-telemetry-sync.json');
    mods.fs.mkdirSync(mods.path.dirname(filePath), { recursive: true });
    mods.fs.writeFileSync(filePath, JSON.stringify(telemetryStore, null, 2), 'utf8');
  } catch {
    // ignore write issues
  }
}

function getSortedSyncedProfiles(): SyncedProfile[] {
  return Array.from(syncedProfiles.values()).sort(
    (a, b) => b.xp - a.xp || b.last_active_at.localeCompare(a.last_active_at)
  );
}

function sanitizeIncomingProfile(raw: unknown): SyncedProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = String(r.id || '').trim();
  const username = String(r.username || '').trim();
  if (!id || id === 'owner-local' || !username || QA_IGNORED_USERNAMES.has(username.toLowerCase())) return null;

  const xp = Math.max(0, Number(r.xp || 0) || 0);
  const level = Math.max(1, Number(r.level || 1) || 1);
  const grade = Number(r.grade || 9);
  const validGrade = [6, 7, 8, 9, 10].includes(grade) ? grade : 9;
  const nowIso = new Date().toISOString();

  return {
    id,
    username,
    full_name: String(r.full_name || username).trim() || username,
    avatar_url: typeof r.avatar_url === 'string' || r.avatar_url === null ? r.avatar_url : null,
    role: r.role === 'admin' ? 'admin' : 'student',
    grade: validGrade,
    section: String(r.section || 'Board Mastery'),
    xp,
    level,
    streak_days: Math.max(0, Number(r.streak_days ?? 1) || 0),
    is_blocked: Boolean(r.is_blocked),
    blocked_reason: typeof r.blocked_reason === 'string' ? r.blocked_reason : null,
    last_active_at: typeof r.last_active_at === 'string' && r.last_active_at ? r.last_active_at : nowIso,
    created_at: typeof r.created_at === 'string' && r.created_at ? r.created_at : nowIso,
  };
}

function mergeSyncedProfile(incoming: SyncedProfile) {
  const existing = syncedProfiles.get(incoming.id);
  if (!existing) {
    syncedProfiles.set(incoming.id, incoming);
    return;
  }

  const isUntouchedOwnerDefault =
    incoming.id === 'owner-local' &&
    incoming.username === 'student' &&
    incoming.full_name === 'Student Workspace' &&
    incoming.xp === 0;
  const existingCustomized = existing.username !== 'student' || existing.xp > 0;

  const incomingTime = Date.parse(incoming.last_active_at || '') || 0;
  const existingTime = Date.parse(existing.last_active_at || '') || 0;
  const preferIncomingMeta =
    !(isUntouchedOwnerDefault && existingCustomized) && incomingTime >= existingTime;
  const bestXp = Math.max(existing.xp, incoming.xp);
  const bestLevel = Math.max(1, Math.floor(Math.sqrt(bestXp / 120)) + 1);

  syncedProfiles.set(incoming.id, {
    ...(preferIncomingMeta ? incoming : existing),
    id: existing.id,
    xp: bestXp,
    level: bestLevel,
    streak_days: Math.max(existing.streak_days, incoming.streak_days),
    created_at: existing.created_at || incoming.created_at,
    last_active_at: preferIncomingMeta ? incoming.last_active_at : existing.last_active_at,
  });
}

interface HttpReqLike {
  method?: string;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
  on: (event: string, cb: (chunk?: unknown) => void) => void;
}

interface LocalAdminConfig {
  ownerEmail: string;
  salt: string;
  pinHash: string;
  tokens: Array<{ token: string; expiresAt: number }>;
  updatedAt: string;
}

let cachedAdminConfig: LocalAdminConfig | null = null;
let adminConfigLoaded = false;

function getAllowedOwnerEmail(): string {
  try {
    const proc = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process;
    const v = proc?.env?.COGNISTUDY_OWNER_EMAIL;
    if (v && v.trim()) return v.trim().toLowerCase();
  } catch {
    // ignore
  }
  return 'harshanarayana89@gmail.com';
}

function loadAdminConfigFromDisk(): LocalAdminConfig | null {
  if (adminConfigLoaded) return cachedAdminConfig;
  adminConfigLoaded = true;
  try {
    const mods = getNodeModules();
    if (!mods) return null;
    const p = mods.path.join(mods.cwd, '.vite', 'cogni-admin-config.json');
    if (mods.fs.existsSync(p)) {
      cachedAdminConfig = JSON.parse(mods.fs.readFileSync(p, 'utf8')) as LocalAdminConfig;
    }
  } catch {
    // ignore
  }
  return cachedAdminConfig;
}

function saveAdminConfigToDisk(cfg: LocalAdminConfig) {
  cachedAdminConfig = cfg;
  adminConfigLoaded = true;
  try {
    const mods = getNodeModules();
    if (!mods) return;
    const p = mods.path.join(mods.cwd, '.vite', 'cogni-admin-config.json');
    mods.fs.mkdirSync(mods.path.dirname(p), { recursive: true });
    mods.fs.writeFileSync(p, JSON.stringify(cfg, null, 2), 'utf8');
  } catch {
    // ignore
  }
}

function getHeaderToken(req: HttpReqLike): string {
  const raw = req.headers?.['x-admin-token'];
  return (Array.isArray(raw) ? raw[0] : raw || '').trim();
}

function verifyLocalAdminToken(req: HttpReqLike): boolean {
  const cfg = loadAdminConfigFromDisk();
  const token = getHeaderToken(req);
  if (!cfg || !token || !Array.isArray(cfg.tokens)) return false;
  const now = Date.now();
  return cfg.tokens.some((t) => t.token === token && t.expiresAt > now);
}

interface ModerationDoc {
  banned: Record<string, { reason: string; updatedAt: string }>;
  deleted: Record<string, string>;
}

const localModeration: ModerationDoc = { banned: {}, deleted: {} };
let moderationLoaded = false;

function loadModerationFromDisk(): ModerationDoc {
  if (moderationLoaded) return localModeration;
  moderationLoaded = true;
  try {
    const mods = getNodeModules();
    if (!mods) return localModeration;
    const p = mods.path.join(mods.cwd, '.vite', 'cogni-moderation.json');
    if (mods.fs.existsSync(p)) {
      const parsed = JSON.parse(mods.fs.readFileSync(p, 'utf8')) as Partial<ModerationDoc>;
      if (parsed.banned) localModeration.banned = parsed.banned;
      if (parsed.deleted) localModeration.deleted = parsed.deleted;
    }
  } catch {
    // ignore
  }
  return localModeration;
}

function saveModerationToDisk() {
  try {
    const mods = getNodeModules();
    if (!mods) return;
    const p = mods.path.join(mods.cwd, '.vite', 'cogni-moderation.json');
    mods.fs.mkdirSync(mods.path.dirname(p), { recursive: true });
    mods.fs.writeFileSync(p, JSON.stringify(localModeration, null, 2), 'utf8');
  } catch {
    // ignore
  }
}

function applyLocalModerationToProfile(p: SyncedProfile): SyncedProfile | null {
  const mod = loadModerationFromDisk();
  if (p.id === 'owner-local' || mod.deleted[p.id]) return null;
  const ban = mod.banned[p.id];
  if (ban) return { ...p, is_blocked: true, blocked_reason: ban.reason || 'Blocked by Owner Admin' };
  return { ...p, is_blocked: false, blocked_reason: null };
}

function getModeratedSortedProfiles(): SyncedProfile[] {
  const mod = loadModerationFromDisk();
  for (const delId of Object.keys(mod.deleted)) syncedProfiles.delete(delId);
  return getSortedSyncedProfiles()
    .map((p) => applyLocalModerationToProfile(p))
    .filter((p): p is SyncedProfile => Boolean(p));
}

interface HttpResLike {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (chunk?: string) => void;
}

interface QueueTicket {
  clientId: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  grade: number;
  subjectId: string;
  questionIds: string[];
  lastSeen: number;
}

interface RoomPlayer {
  clientId: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  level: number;
  score: number;
  answeredCount: number;
  finished: boolean;
}

interface LiveArenaRoom {
  roomId: string;
  code: string;
  targetUsername?: string | null;
  subjectId: string;
  grade: number;
  questionIds: string[];
  players: RoomPlayer[];
  status: 'waiting' | 'matched' | 'finished';
  createdAt: number;
  updatedAt: number;
}

const waitingQueue = new Map<string, QueueTicket>();
const rooms = new Map<string, LiveArenaRoom>();
const matchedRoomByClient = new Map<string, string>();

const QUEUE_TTL_MS = 18_000;
const ROOM_TTL_MS = 15 * 60_000;

function pruneStale() {
  const now = Date.now();
  for (const [id, t] of waitingQueue.entries()) {
    if (now - t.lastSeen > QUEUE_TTL_MS) waitingQueue.delete(id);
  }
  for (const [roomId, r] of rooms.entries()) {
    if (now - r.updatedAt > ROOM_TTL_MS) {
      for (const p of r.players) {
        if (matchedRoomByClient.get(p.clientId) === roomId) {
          matchedRoomByClient.delete(p.clientId);
        }
      }
      rooms.delete(roomId);
    }
  }
}

async function readJsonBody(req: HttpReqLike): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c: unknown) => {
      raw += String(c ?? '');
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res: HttpResLike, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function attachArenaMiddleware(
  middlewares: ViteDevServer['middlewares']
) {
  middlewares.use('/api/arena', (rawReq, rawRes, next) => {
    const req = rawReq as unknown as HttpReqLike;
    const res = rawRes as unknown as HttpResLike;
    void (async () => {
    pruneStale();
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const path = urlObj.pathname;

    if (req.method === 'POST' && path === '/join') {
      const body = await readJsonBody(req);
      const clientId = String(body.clientId || '');
      const name = String(body.name || 'Student');
      const username = String(body.username || 'student');
      const avatarUrl = (body.avatarUrl as string | null) ?? null;
      const grade = Number(body.grade || 9);
      const level = Number(body.level || 1);
      const subjectId = String(body.subjectId || 'sub-sci');
      const questionIds = Array.isArray(body.questionIds)
        ? body.questionIds.map(String)
        : [];

      if (!clientId) {
        return sendJson(res, 400, { error: 'Missing clientId' });
      }

      // Already matched into a live room?
      const existingRoomId = matchedRoomByClient.get(clientId);
      if (existingRoomId && rooms.has(existingRoomId)) {
        const r = rooms.get(existingRoomId)!;
        r.updatedAt = Date.now();
        return sendJson(res, 200, { status: 'matched', room: r });
      }

      // Look for another real student waiting in the same grade + subject queue
      let opponentTicket: QueueTicket | null = null;
      for (const ticket of waitingQueue.values()) {
        if (
          ticket.clientId !== clientId &&
          ticket.grade === grade &&
          ticket.subjectId === subjectId
        ) {
          opponentTicket = ticket;
          break;
        }
      }

      if (opponentTicket) {
        waitingQueue.delete(opponentTicket.clientId);
        waitingQueue.delete(clientId);

        const roomId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const code = `C${grade}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const sharedQuestions =
          opponentTicket.questionIds.length > 0 ? opponentTicket.questionIds : questionIds;

        const room: LiveArenaRoom = {
          roomId,
          code,
          subjectId,
          grade,
          questionIds: sharedQuestions,
          status: 'matched',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          players: [
            {
              clientId: opponentTicket.clientId,
              name: opponentTicket.name,
              username: opponentTicket.username,
              avatarUrl: opponentTicket.avatarUrl,
              level: 1,
              score: 0,
              answeredCount: 0,
              finished: false,
            },
            {
              clientId,
              name,
              username,
              avatarUrl,
              level,
              score: 0,
              answeredCount: 0,
              finished: false,
            },
          ],
        };
        rooms.set(roomId, room);
        matchedRoomByClient.set(opponentTicket.clientId, roomId);
        matchedRoomByClient.set(clientId, roomId);
        return sendJson(res, 200, { status: 'matched', room });
      }

      waitingQueue.set(clientId, {
        clientId,
        name,
        username,
        avatarUrl,
        grade,
        subjectId,
        questionIds,
        lastSeen: Date.now(),
      });
      return sendJson(res, 200, {
        status: 'waiting',
        queueCount: waitingQueue.size,
      });
    }

    if (req.method === 'POST' && path === '/challenge-username') {
      const body = await readJsonBody(req);
      const clientId = String(body.clientId || '');
      const name = String(body.name || 'Student');
      const username = String(body.username || 'student').trim().replace(/^@/, '').toLowerCase();
      const targetUsername = String(body.targetUsername || '').trim().replace(/^@/, '').toLowerCase();
      const avatarUrl = (body.avatarUrl as string | null) ?? null;
      const grade = Number(body.grade || 9);
      const level = Number(body.level || 1);
      const subjectId = String(body.subjectId || 'sub-sci');
      const questionIds = Array.isArray(body.questionIds)
        ? body.questionIds.map(String)
        : [];

      if (!targetUsername) {
        return sendJson(res, 400, { error: 'Enter your friend’s @username first.' });
      }
      if (targetUsername === username) {
        return sendJson(res, 400, { error: 'You cannot challenge your own @username.' });
      }

      // Check if friend (targetUsername) is already waiting for you (or created a challenge)
      let found: LiveArenaRoom | null = null;
      for (const r of rooms.values()) {
        if (r.status === 'waiting' && r.players.length === 1) {
          const creatorUser = r.players[0].username.trim().replace(/^@/, '').toLowerCase();
          if (creatorUser === targetUsername) {
            found = r;
            break;
          }
        }
      }

      if (found) {
        found.players.push({
          clientId,
          name,
          username,
          avatarUrl,
          level,
          score: 0,
          answeredCount: 0,
          finished: false,
        });
        found.status = 'matched';
        found.updatedAt = Date.now();
        matchedRoomByClient.set(clientId, found.roomId);
        return sendJson(res, 200, { status: 'matched', room: found });
      }

      const roomId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const room: LiveArenaRoom = {
        roomId,
        code: `@${username}`,
        targetUsername,
        subjectId,
        grade,
        questionIds,
        status: 'waiting',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        players: [
          {
            clientId,
            name,
            username,
            avatarUrl,
            level,
            score: 0,
            answeredCount: 0,
            finished: false,
          },
        ],
      };
      rooms.set(roomId, room);
      matchedRoomByClient.set(clientId, roomId);
      return sendJson(res, 200, { status: 'waiting', room });
    }

    if (req.method === 'POST' && path === '/room-join') {
      const body = await readJsonBody(req);
      const roomIdParam = String(body.roomId || '');
      const targetUser = String(body.code || '').trim().replace(/^@/, '').toLowerCase();
      const clientId = String(body.clientId || '');
      const name = String(body.name || 'Student');
      const username = String(body.username || 'student').trim().replace(/^@/, '').toLowerCase();
      const avatarUrl = (body.avatarUrl as string | null) ?? null;
      const level = Number(body.level || 1);

      let found: LiveArenaRoom | null = null;
      if (roomIdParam && rooms.has(roomIdParam)) {
        const candidate = rooms.get(roomIdParam)!;
        if (candidate.players.length < 2) found = candidate;
      } else {
        for (const r of rooms.values()) {
          if (r.status === 'waiting' && r.players.length === 1) {
            const creatorUser = r.players[0].username.trim().replace(/^@/, '').toLowerCase();
            if (creatorUser === targetUser) {
              found = r;
              break;
            }
          }
        }
      }

      if (!found) {
        return sendJson(res, 404, { error: `No active challenge found from @${targetUser}. Ask them to start or click Challenge @${targetUser}!` });
      }
      if (!found.players.some((p) => p.clientId === clientId)) {
        found.players.push({
          clientId,
          name,
          username,
          avatarUrl,
          level,
          score: 0,
          answeredCount: 0,
          finished: false,
        });
      }
      found.status = 'matched';
      found.updatedAt = Date.now();
      matchedRoomByClient.set(clientId, found.roomId);
      return sendJson(res, 200, { status: 'matched', room: found });
    }

    if (req.method === 'GET' && path === '/poll') {
      const clientId = urlObj.searchParams.get('clientId') || '';
      const myUsername = (urlObj.searchParams.get('username') || '').trim().replace(/^@/, '').toLowerCase();
      const roomIdParam = urlObj.searchParams.get('roomId') || '';
      const roomId = roomIdParam || matchedRoomByClient.get(clientId) || '';
      const incomingInvites: LiveArenaRoom[] = [];
      if (myUsername) {
        for (const r of rooms.values()) {
          if (
            r.status === 'waiting' &&
            r.players.length === 1 &&
            r.targetUsername === myUsername &&
            r.players[0].clientId !== clientId
          ) {
            incomingInvites.push(r);
          }
        }
      }
      const waitingPlayers = Array.from(waitingQueue.values())
        .filter((t) => t.clientId !== clientId)
        .map((t) => ({
          clientId: t.clientId,
          name: t.name,
          username: t.username,
          avatarUrl: t.avatarUrl ?? null,
          grade: t.grade,
          subjectId: t.subjectId,
        }));
      if (roomId && rooms.has(roomId)) {
        const room = rooms.get(roomId)!;
        room.updatedAt = Date.now();
        return sendJson(res, 200, { status: room.status, room, incomingInvites, waitingPlayers });
      }
      const ticket = waitingQueue.get(clientId);
      if (ticket) {
        ticket.lastSeen = Date.now();
        return sendJson(res, 200, { status: 'waiting', queueCount: waitingQueue.size, incomingInvites, waitingPlayers });
      }
      return sendJson(res, 200, { status: 'idle', queueCount: waitingQueue.size, incomingInvites, waitingPlayers });
    }

    if (req.method === 'POST' && path === '/answer') {
      const body = await readJsonBody(req);
      const roomId = String(body.roomId || '');
      const clientId = String(body.clientId || '');
      const isCorrect = Boolean(body.isCorrect);
      const finished = Boolean(body.finished);
      const room = rooms.get(roomId);
      if (!room) return sendJson(res, 404, { error: 'Room not found' });

      const player = room.players.find((p) => p.clientId === clientId);
      if (player) {
        player.answeredCount += 1;
        if (isCorrect) player.score += 1;
        if (finished) player.finished = true;
      }
      if (room.players.length >= 2 && room.players.every((p) => p.finished)) {
        room.status = 'finished';
      }
      room.updatedAt = Date.now();
      return sendJson(res, 200, { room });
    }

    if (req.method === 'POST' && path === '/leave') {
      const body = await readJsonBody(req);
      const clientId = String(body.clientId || '');
      waitingQueue.delete(clientId);
      const rId = matchedRoomByClient.get(clientId);
      if (rId && rooms.has(rId)) {
        const room = rooms.get(rId)!;
        if (room.status === 'waiting' && room.players.length === 1 && room.players[0].clientId === clientId) {
          rooms.delete(rId);
        }
      }
      matchedRoomByClient.delete(clientId);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && path === '/profiles') {
      loadProfileStoreFromDisk();
      const mod = loadModerationFromDisk();
      return sendJson(res, 200, {
        profiles: getModeratedSortedProfiles(),
        deletedIds: Object.keys(mod.deleted),
        bannedMap: mod.banned,
      });
    }

    if (req.method === 'POST' && path === '/profiles/sync') {
      loadProfileStoreFromDisk();
      const mod = loadModerationFromDisk();
      const body = await readJsonBody(req);
      const items: unknown[] = [];
      if (body.profile) items.push(body.profile);
      if (Array.isArray(body.profiles)) items.push(...body.profiles);

      let changed = false;
      for (const delId of Object.keys(mod.deleted)) {
        if (syncedProfiles.delete(delId)) changed = true;
      }
      for (const item of items) {
        const sanitized = sanitizeIncomingProfile(item);
        if (sanitized && !mod.deleted[sanitized.id]) {
          mergeSyncedProfile(sanitized);
          const merged = syncedProfiles.get(sanitized.id);
          if (merged) {
            const moderated = applyLocalModerationToProfile(merged);
            if (moderated) syncedProfiles.set(sanitized.id, moderated);
          }
          changed = true;
        }
      }
      if (changed) saveProfileStoreToDisk();
      return sendJson(res, 200, {
        profiles: getModeratedSortedProfiles(),
        deletedIds: Object.keys(mod.deleted),
        bannedMap: mod.banned,
      });
    }

    if (req.method === 'POST' && (path === '/profiles/delete' || path === '/admin/user-delete')) {
      if (!verifyLocalAdminToken(req)) {
        return sendJson(res, 403, { error: 'Owner admin verification required.' });
      }
      loadProfileStoreFromDisk();
      loadAccountSyncFromDisk();
      loadTelemetryFromDisk();
      const mod = loadModerationFromDisk();
      const body = await readJsonBody(req);
      const userId = String(body.userId || '').trim();
      if (!userId || userId === 'owner-local') {
        return sendJson(res, 400, { error: 'Invalid user ID.' });
      }
      mod.deleted[userId] = new Date().toISOString();
      delete mod.banned[userId];
      saveModerationToDisk();

      syncedProfiles.delete(userId);
      syncedAccounts.delete(userId);
      syncedUserStates.delete(userId);
      delete telemetryStore.sessions[userId];
      saveProfileStoreToDisk();
      saveAccountSyncToDisk();
      saveTelemetryToDisk();
      return sendJson(res, 200, {
        ok: true,
        profiles: getModeratedSortedProfiles(),
        deletedIds: Object.keys(mod.deleted),
      });
    }

    if (req.method === 'POST' && path === '/admin/user-ban') {
      if (!verifyLocalAdminToken(req)) {
        return sendJson(res, 403, { error: 'Owner admin verification required.' });
      }
      loadProfileStoreFromDisk();
      loadAccountSyncFromDisk();
      const mod = loadModerationFromDisk();
      const body = await readJsonBody(req);
      const userId = String(body.userId || '').trim();
      const isBlocked = Boolean(body.isBlocked);
      const reason = String(body.reason || 'Blocked by Owner Admin').trim();
      if (!userId || userId === 'owner-local') {
        return sendJson(res, 400, { error: 'Invalid user ID.' });
      }
      if (isBlocked) {
        mod.banned[userId] = { reason, updatedAt: new Date().toISOString() };
      } else {
        delete mod.banned[userId];
      }
      saveModerationToDisk();

      const prof = syncedProfiles.get(userId);
      if (prof) {
        prof.is_blocked = isBlocked;
        prof.blocked_reason = isBlocked ? reason : null;
        saveProfileStoreToDisk();
      }
      const st = syncedUserStates.get(userId);
      if (st?.profile) {
        st.profile.is_blocked = isBlocked;
        st.profile.blocked_reason = isBlocked ? reason : null;
        saveAccountSyncToDisk();
      }
      return sendJson(res, 200, {
        ok: true,
        profiles: getModeratedSortedProfiles(),
        bannedMap: mod.banned,
      });
    }

    if (req.method === 'POST' && path === '/auth/register') {
      loadProfileStoreFromDisk();
      loadAccountSyncFromDisk();
      const body = await readJsonBody(req);
      const cleanUser = String(body.username || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '');
      const cleanEmail = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const suppliedHash = String(body.passwordHash || '');
      const userId = String(body.userId || `local-user-${Date.now()}`);
      if (cleanUser.length < 3 || !cleanEmail.includes('@')) {
        return sendJson(res, 400, { error: 'Valid username and email required.' });
      }
      const conflict = Array.from(syncedAccounts.values()).find(
        (a) => a.userId !== userId && (a.username === cleanUser || a.email === cleanEmail)
      );
      if (conflict) {
        return sendJson(res, 409, {
          error: 'That username or email is already registered. Please sign in with your password.',
        });
      }
      const passwordHash = suppliedHash || (await hashPasswordSha256(password, userId));
      const cred: StoredAccountCred = { userId, email: cleanEmail, username: cleanUser, passwordHash };
      syncedAccounts.set(userId, cred);

      const incomingProfile = sanitizeIncomingProfile(body.profile) || {
        id: userId,
        username: cleanUser,
        full_name: String(body.fullName || cleanUser).trim() || cleanUser,
        avatar_url: (body.avatarUrl as string | null) || 'preset:dna',
        role: 'student',
        grade: [6, 7, 8, 9, 10].includes(Number(body.grade)) ? Number(body.grade) : 9,
        section: String(body.section || 'Board Mastery'),
        xp: 0,
        level: 1,
        streak_days: 1,
        is_blocked: false,
        blocked_reason: null,
        last_active_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      mergeSyncedProfile(incomingProfile);
      const curState = syncedUserStates.get(userId) || {
        profile: incomingProfile,
        progress: [],
        attempts: [],
        duels: [],
        userBadges: [],
        updatedAt: new Date().toISOString(),
      };
      syncedUserStates.set(userId, mergeUserSyncState(curState, { profile: incomingProfile }));
      saveProfileStoreToDisk();
      saveAccountSyncToDisk();
      return sendJson(res, 200, { profile: incomingProfile, cred });
    }

    if (req.method === 'POST' && path === '/auth/login') {
      loadProfileStoreFromDisk();
      loadAccountSyncFromDisk();
      const body = await readJsonBody(req);
      const identifier = String(body.identifier || '')
        .trim()
        .toLowerCase()
        .replace(/^@/, '');
      const password = String(body.password || '');
      if (!identifier || !password) {
        return sendJson(res, 400, { error: 'Enter both your email/username and password.' });
      }
      const matched = Array.from(syncedAccounts.values()).find(
        (a) => a.email === identifier || a.username === identifier
      );
      if (!matched) {
        return sendJson(res, 401, { error: 'Invalid email/username or password.' });
      }
      const candidateHash = await hashPasswordSha256(password, matched.userId);
      if (candidateHash !== matched.passwordHash) {
        return sendJson(res, 401, { error: 'Invalid email/username or password.' });
      }
      const mod = loadModerationFromDisk();
      if (mod.deleted[matched.userId]) {
        return sendJson(res, 403, { error: 'This account was deleted by the owner.' });
      }
      const state = syncedUserStates.get(matched.userId) || null;
      const baseProfile = state?.profile || syncedProfiles.get(matched.userId) || null;
      const profile = baseProfile ? applyLocalModerationToProfile(baseProfile) : null;
      return sendJson(res, 200, { profile, cred: matched, state });
    }

    if (req.method === 'POST' && path === '/auth/google') {
      loadProfileStoreFromDisk();
      loadAccountSyncFromDisk();
      const mod = loadModerationFromDisk();
      const body = await readJsonBody(req);
      const sub = String(body.sub || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || '').trim();
      const grade = [6, 7, 8, 9, 10].includes(Number(body.grade)) ? Number(body.grade) : 9;
      if (!sub || !email) return sendJson(res, 400, { error: 'Invalid Google payload' });

      const googleId = `google-${sub}`;
      if (mod.deleted[googleId]) {
        return sendJson(res, 403, { error: 'This account was deleted by the owner.' });
      }
      const cleanUser =
        email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') || `google_${Date.now()}`;
      const nowIso = new Date().toISOString();
      const incoming: SyncedProfile = {
        id: googleId,
        username: cleanUser,
        full_name: name || cleanUser,
        role: 'student',
        grade,
        section: 'Board Mastery',
        xp: 0,
        level: 1,
        streak_days: 1,
        is_blocked: false,
        blocked_reason: null,
        last_active_at: nowIso,
        created_at: nowIso,
      };
      const curState = syncedUserStates.get(googleId) || {
        profile: incoming,
        progress: [],
        attempts: [],
        duels: [],
        userBadges: [],
        updatedAt: nowIso,
      };
      const merged = mergeUserSyncState(curState, { profile: incoming });
      if (merged.profile && body.grade) merged.profile.grade = grade;
      syncedUserStates.set(googleId, merged);
      saveProfileStoreToDisk();
      saveAccountSyncToDisk();
      return sendJson(res, 200, { profile: merged.profile || incoming, state: merged });
    }

    if (path === '/user-sync') {
      loadProfileStoreFromDisk();
      loadAccountSyncFromDisk();
      const mod = loadModerationFromDisk();
      if (req.method === 'GET') {
        const userId = String(urlObj.searchParams.get('userId') || '').trim();
        if (!userId) return sendJson(res, 400, { error: 'Missing userId' });
        if (mod.deleted[userId]) return sendJson(res, 200, { deleted: true, state: null });
        const st = syncedUserStates.get(userId) || null;
        if (st?.profile) st.profile = applyLocalModerationToProfile(st.profile);
        return sendJson(res, 200, { state: st });
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const userId = String(body.userId || '').trim();
        if (!userId) return sendJson(res, 400, { error: 'Missing userId' });
        if (mod.deleted[userId]) return sendJson(res, 200, { deleted: true, state: null });
        const cred = body.cred as StoredAccountCred | undefined;
        if (cred?.userId && cred?.username && cred?.email && cred?.passwordHash) {
          syncedAccounts.set(cred.userId, cred);
        }
        const curState = syncedUserStates.get(userId) || {
          profile: null,
          progress: [],
          attempts: [],
          duels: [],
          userBadges: [],
          updatedAt: new Date().toISOString(),
        };
        const merged = mergeUserSyncState(curState, {
          profile: body.profile as SyncedProfile | undefined,
          progress: Array.isArray(body.progress) ? (body.progress as UserSyncState['progress']) : [],
          attempts: Array.isArray(body.attempts) ? (body.attempts as UserSyncState['attempts']) : [],
          duels: Array.isArray(body.duels) ? (body.duels as UserSyncState['duels']) : [],
          userBadges: Array.isArray(body.userBadges) ? (body.userBadges as UserSyncState['userBadges']) : [],
          dailyPrizes: (body.dailyPrizes as Record<string, unknown> | null | undefined) ?? undefined,
          marketState: (body.marketState as Record<string, unknown> | null | undefined) ?? undefined,
        });
        if (merged.profile) merged.profile = applyLocalModerationToProfile(merged.profile);
        syncedUserStates.set(userId, merged);
        saveProfileStoreToDisk();
        saveAccountSyncToDisk();
        return sendJson(res, 200, { state: merged });
      }
    }

    if (req.method === 'GET' && path === '/admin/status') {
      const cfg = loadAdminConfigFromDisk();
      return sendJson(res, 200, {
        configured: Boolean(cfg?.pinHash),
        unlocked: Boolean(cfg?.pinHash) && verifyLocalAdminToken(req),
      });
    }

    if (req.method === 'POST' && path === '/admin/claim') {
      const body = await readJsonBody(req);
      const email = String(body.ownerEmail || '').trim().toLowerCase();
      const pin = String(body.pin || '').trim();
      if (!email || pin.length < 4) {
        return sendJson(res, 400, { error: 'Enter your owner email and a passcode of at least 4 characters.' });
      }
      if (email !== getAllowedOwnerEmail()) {
        return sendJson(res, 403, { error: 'Unauthorized: only the cogni owner account can claim the Admin Console.' });
      }
      const existing = loadAdminConfigFromDisk();
      if (existing?.pinHash) {
        return sendJson(res, 409, { error: 'Admin Console is already initialized. Please unlock with your owner credentials.' });
      }
      const salt = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const pinHash = await hashPasswordSha256(pin, salt);
      const token = globalThis.crypto.randomUUID();
      saveAdminConfigToDisk({
        ownerEmail: email,
        salt,
        pinHash,
        tokens: [{ token, expiresAt: Date.now() + 24 * 60 * 60_000 }],
        updatedAt: new Date().toISOString(),
      });
      return sendJson(res, 200, { token, configured: true });
    }

    if (req.method === 'POST' && path === '/admin/unlock') {
      const body = await readJsonBody(req);
      const email = String(body.ownerEmail || '').trim().toLowerCase();
      const pin = String(body.pin || '').trim();
      const cfg = loadAdminConfigFromDisk();
      if (!cfg?.pinHash) {
        return sendJson(res, 404, { error: 'Admin Console is not initialized yet.' });
      }
      const allowedEmail = (cfg.ownerEmail || getAllowedOwnerEmail()).trim().toLowerCase();
      const candidateHash = await hashPasswordSha256(pin, cfg.salt);
      if (email !== allowedEmail || candidateHash !== cfg.pinHash) {
        return sendJson(res, 403, { error: 'Invalid owner email or passcode.' });
      }
      const token = globalThis.crypto.randomUUID();
      const now = Date.now();
      cfg.tokens = [
        ...(cfg.tokens || []).filter((t) => t.expiresAt > now).slice(-8),
        { token, expiresAt: now + 24 * 60 * 60_000 },
      ];
      cfg.updatedAt = new Date().toISOString();
      saveAdminConfigToDisk(cfg);
      return sendJson(res, 200, { token, configured: true });
    }

    if (req.method === 'POST' && path === '/admin/change-pin') {
      if (!verifyLocalAdminToken(req)) {
        return sendJson(res, 403, { error: 'Owner admin verification required.' });
      }
      const body = await readJsonBody(req);
      const nextPin = String(body.nextPin || '').trim();
      if (nextPin.length < 4) {
        return sendJson(res, 400, { error: 'Passcode must be at least 4 characters.' });
      }
      const cfg = loadAdminConfigFromDisk();
      const salt = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const pinHash = await hashPasswordSha256(nextPin, salt);
      saveAdminConfigToDisk({
        ownerEmail: cfg?.ownerEmail || getAllowedOwnerEmail(),
        salt,
        pinHash,
        tokens: cfg?.tokens || [],
        updatedAt: new Date().toISOString(),
      });
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'POST' && path === '/admin/lock') {
      const token = getHeaderToken(req);
      const cfg = loadAdminConfigFromDisk();
      if (token && cfg) {
        cfg.tokens = (cfg.tokens || []).filter((t) => t.token !== token);
        saveAdminConfigToDisk(cfg);
      }
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && path === '/telemetry') {
      if (!verifyLocalAdminToken(req)) {
        return sendJson(res, 403, { error: 'Owner admin verification required.' });
      }
      loadTelemetryFromDisk();
      const mod = loadModerationFromDisk();
      return sendJson(res, 200, {
        visitors: Object.values(telemetryStore.visitors),
        sessions: Object.values(telemetryStore.sessions).filter((s) => !mod.deleted[s.userId]),
        events: telemetryStore.events,
        feedback: telemetryStore.feedback,
      });
    }

    if (req.method === 'POST' && path === '/telemetry/event') {
      loadTelemetryFromDisk();
      const mod = loadModerationFromDisk();
      const body = await readJsonBody(req);
      const hbUserIdCheck = String(body.userId || '').trim();
      if (hbUserIdCheck && mod.deleted[hbUserIdCheck]) {
        return sendJson(res, 200, { ok: true, deleted: true });
      }
      const nowIso = new Date().toISOString();
      const visitorId = String(body.visitorId || '').trim();
      const source = String(body.source || 'direct').trim().toLowerCase() || 'direct';
      const funnelStep = String(body.funnelStep || '');

      if (visitorId) {
        const existing = telemetryStore.visitors[visitorId] ?? {
          visitorId,
          firstSeenAt: nowIso,
          lastSeenAt: nowIso,
          source,
          openedSignIn: false,
          clickedGoogle: false,
          createdAccount: false,
          pickedClassSubject: false,
          completedActivity: false,
          pageViews: 0,
        };
        existing.lastSeenAt = nowIso;
        if (!existing.source || existing.source === 'direct') {
          if (source && source !== 'direct') existing.source = source;
        }
        if (funnelStep === 'landing_view' || funnelStep === 'page_view') existing.pageViews += 1;
        if (funnelStep === 'opened_signin') {
          existing.openedSignIn = true;
          existing.pageViews += 1;
        }
        if (funnelStep === 'clicked_google') existing.clickedGoogle = true;
        if (funnelStep === 'created_account') existing.createdAccount = true;
        if (funnelStep === 'picked_class_subject') existing.pickedClassSubject = true;
        if (funnelStep === 'completed_activity') existing.completedActivity = true;
        telemetryStore.visitors[visitorId] = existing;
      }

      const hbUserId = String(body.userId || '').trim();
      if (body.heartbeat && hbUserId) {
        const prevSess = telemetryStore.sessions[hbUserId] ?? {
          userId: hbUserId,
          name: String(body.name || 'Student'),
          username: String(body.username || 'student'),
          lastSeenAt: nowIso,
          lastOpened: String(body.lastOpened || 'Command Center'),
          where: String(body.where || '/'),
          signIns: 1,
          studySec: 0,
        };
        prevSess.name = String(body.name || prevSess.name);
        prevSess.username = String(body.username || prevSess.username);
        prevSess.lastSeenAt = nowIso;
        if (body.lastOpened) prevSess.lastOpened = String(body.lastOpened);
        if (body.where) prevSess.where = String(body.where);
        if (body.incrementSignIn) prevSess.signIns += 1;
        const delta = Math.max(0, Math.min(300, Number(body.studySecDelta || 0) || 0));
        prevSess.studySec += delta;
        telemetryStore.sessions[hbUserId] = prevSess;
      }

      const kind = body.kind as TelemetryStudyEventRecord['kind'] | undefined;
      if (kind && ['note_open', 'flashcard_open', 'quiz_taken', 'question_asked', 'page_view'].includes(kind)) {
        const ev: TelemetryStudyEventRecord = {
          id: `tev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind,
          userId: body.userId ? String(body.userId) : undefined,
          userName: body.userName ? String(body.userName) : undefined,
          username: body.username ? String(body.username) : undefined,
          subjectId: body.subjectId ? String(body.subjectId) : undefined,
          subjectName: body.subjectName ? String(body.subjectName) : undefined,
          chapterId: body.chapterId ? String(body.chapterId) : undefined,
          chapterTitle: body.chapterTitle ? String(body.chapterTitle) : undefined,
          where: body.where ? String(body.where) : undefined,
          detail: body.detail ? String(body.detail).slice(0, 400) : undefined,
          durationSec: body.durationSec ? Math.max(0, Number(body.durationSec) || 0) : undefined,
          createdAt: nowIso,
        };
        telemetryStore.events.unshift(ev);
        if (telemetryStore.events.length > 2000) telemetryStore.events.length = 2000;
      }

      saveTelemetryToDisk();
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'POST' && path === '/telemetry/feedback') {
      loadTelemetryFromDisk();
      const body = await readJsonBody(req);
      const message = String(body.message || '').trim();
      if (!message) return sendJson(res, 400, { error: 'Message required' });
      const item: TelemetryFeedbackRecord = {
        id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: body.userId ? String(body.userId) : undefined,
        name: String(body.name || 'Student'),
        username: body.username ? String(body.username) : undefined,
        where: String(body.where || '/'),
        message: message.slice(0, 600),
        createdAt: new Date().toISOString(),
      };
      telemetryStore.feedback.unshift(item);
      if (telemetryStore.feedback.length > 500) telemetryStore.feedback.length = 500;
      saveTelemetryToDisk();
      return sendJson(res, 200, { ok: true, item });
    }

    if (req.method === 'POST' && path === '/telemetry/feedback/delete') {
      if (!verifyLocalAdminToken(req)) {
        return sendJson(res, 403, { error: 'Owner admin verification required.' });
      }
      loadTelemetryFromDisk();
      const body = await readJsonBody(req);
      const id = String(body.id || '');
      telemetryStore.feedback = telemetryStore.feedback.filter((f) => f.id !== id);
      saveTelemetryToDisk();
      return sendJson(res, 200, { ok: true });
    }

    next();
    })();
  });
}

export function arenaRelayPlugin(): Plugin {
  return {
    name: 'cogni-arena-relay',
    configureServer(server) {
      attachArenaMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachArenaMiddleware(server.middlewares);
    },
  };
}
