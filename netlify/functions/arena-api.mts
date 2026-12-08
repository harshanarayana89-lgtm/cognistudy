import { getStore } from '@netlify/blobs';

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

interface StoredAccountCred {
  userId: string;
  email: string;
  username: string;
  passwordHash: string;
}

interface ChapterProgressRecord {
  id: string;
  user_id: string;
  chapter_id: string;
  concepts_done: boolean;
  flashcards_mastered: number;
  best_quiz_score: number;
  boss_defeated: boolean;
  mastery_pct: number;
  updated_at: string;
}

interface QuizAttemptRecord {
  id: string;
  user_id: string;
  chapter_id: string | null;
  subject_id: string | null;
  mode: string;
  score: number;
  total: number;
  xp_earned: number;
  duration_sec: number;
  created_at: string;
}

interface DuelRecord {
  id: string;
  challenger_id: string;
  opponent_id: string | null;
  subject_id: string;
  question_ids: string[];
  challenger_score: number;
  opponent_score: number | null;
  status: string;
  winner_id: string | null;
  created_at: string;
}

interface UserBadgeRecord {
  user_id: string;
  badge_code: string;
  earned_at: string;
}

interface UserSyncState {
  profile?: SyncedProfile | null;
  progress: ChapterProgressRecord[];
  attempts: QuizAttemptRecord[];
  duels: DuelRecord[];
  userBadges: UserBadgeRecord[];
  dailyPrizes?: Record<string, unknown> | null;
  marketState?: Record<string, unknown> | null;
  updatedAt: string;
}

interface QueueTicket {
  clientId: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  grade: number;
  level: number;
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

interface TelemetryDiskStore {
  visitors: Record<string, Record<string, unknown>>;
  sessions: Record<string, Record<string, unknown>>;
  events: Array<Record<string, unknown>>;
  feedback: Array<Record<string, unknown>>;
}

const QA_IGNORED_USERNAMES = new Set(['kabir_bio9', 'rohan_lazy9', 'ananya_std9', 'qa_verify_9']);
const QUEUE_TTL_MS = 22_000;
const ROOM_TTL_MS = 15 * 60_000;
const ADMIN_TOKEN_TTL_MS = 24 * 60 * 60_000;

interface AdminOwnerConfig {
  ownerEmail: string;
  salt: string;
  pinHash: string;
  tokens: Array<{ token: string; expiresAt: number }>;
  updatedAt: string;
}

interface ModerationDoc {
  banned: Record<string, { reason: string; updatedAt: string }>;
  deleted: Record<string, string>;
}

function applyModerationToProfile(p: SyncedProfile, mod: ModerationDoc): SyncedProfile | null {
  if (p.id === 'owner-local' || mod.deleted[p.id]) return null;
  const ban = mod.banned[p.id];
  if (ban) {
    return { ...p, is_blocked: true, blocked_reason: ban.reason || 'Blocked by Owner Admin' };
  }
  return { ...p, is_blocked: false, blocked_reason: null };
}

function applyModerationToProfiles(
  map: Record<string, SyncedProfile>,
  mod: ModerationDoc
): SyncedProfile[] {
  const clean: Record<string, SyncedProfile> = {};
  for (const [id, p] of Object.entries(map)) {
    const next = applyModerationToProfile(p, mod);
    if (next) clean[id] = next;
  }
  return sortProfiles(clean);
}

function getAllowedOwnerEmail(): string {
  try {
    const netlifyGlobal = (globalThis as unknown as { Netlify?: { env?: { get: (k: string) => string | undefined } } }).Netlify;
    const configured = netlifyGlobal?.env?.get('COGNISTUDY_OWNER_EMAIL');
    if (configured && configured.trim()) return configured.trim().toLowerCase();
  } catch {
    // ignore
  }
  return 'harshanarayana89@gmail.com';
}

async function verifyAdminSessionToken(
  store: ReturnType<typeof getStore>,
  req: Request
): Promise<boolean> {
  const token = (req.headers.get('x-admin-token') || '').trim();
  if (!token) return false;
  const cfg = (await store.get('admin-config-doc', { type: 'json' })) as AdminOwnerConfig | null;
  if (!cfg || !Array.isArray(cfg.tokens)) return false;
  const now = Date.now();
  return cfg.tokens.some((t) => t.token === token && t.expiresAt > now);
}

function jsonResponse(payload: unknown, status = 200): Response {
  return Response.json(payload, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const txt = await req.text();
    if (!txt) return {};
    return JSON.parse(txt) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function hashPasswordSha256(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function updateJsonDoc<T>(
  store: ReturnType<typeof getStore>,
  key: string,
  createDefault: () => T,
  updater: (current: T) => { next: T; result?: unknown; skipWrite?: boolean }
): Promise<{ data: T; result?: unknown }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const entry = await store.getWithMetadata(key, { type: 'json' });
    const current = (entry && entry.data !== null ? (entry.data as T) : createDefault());
    const { next, result, skipWrite } = updater(current);
    if (skipWrite) {
      return { data: current, result };
    }
    const writeRes = entry
      ? await store.setJSON(key, next, { onlyIfMatch: entry.etag })
      : await store.setJSON(key, next, { onlyIfNew: true });
    if (writeRes.modified) {
      return { data: next, result };
    }
  }
  const latest = ((await store.get(key, { type: 'json' })) as T | null) ?? createDefault();
  const { next, result, skipWrite } = updater(latest);
  if (!skipWrite) {
    await store.setJSON(key, next);
  }
  return { data: next, result };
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
    last_active_at:
      typeof r.last_active_at === 'string' && r.last_active_at ? r.last_active_at : nowIso,
    created_at: typeof r.created_at === 'string' && r.created_at ? r.created_at : nowIso,
  };
}

function mergeProfileRecords(existing: SyncedProfile | undefined, incoming: SyncedProfile): SyncedProfile {
  if (!existing) return incoming;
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

  return {
    ...(preferIncomingMeta ? incoming : existing),
    id: existing.id,
    xp: bestXp,
    level: bestLevel,
    streak_days: Math.max(existing.streak_days, incoming.streak_days),
    created_at: existing.created_at || incoming.created_at,
    last_active_at: preferIncomingMeta ? incoming.last_active_at : existing.last_active_at,
  };
}

function sortProfiles(map: Record<string, SyncedProfile>): SyncedProfile[] {
  return Object.values(map).sort(
    (a, b) => b.xp - a.xp || b.last_active_at.localeCompare(a.last_active_at)
  );
}

function mergeUserSyncState(
  existing: UserSyncState,
  incoming: Partial<UserSyncState>
): UserSyncState {
  const cleanProf = incoming.profile ? sanitizeIncomingProfile(incoming.profile) : null;
  const mergedProfile = cleanProf
    ? mergeProfileRecords(existing.profile ?? undefined, cleanProf)
    : existing.profile ?? null;

  const progMap = new Map<string, ChapterProgressRecord>();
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

  const attemptMap = new Map<string, QuizAttemptRecord>();
  for (const a of existing.attempts || []) {
    if (a?.id) attemptMap.set(a.id, a);
  }
  for (const a of incoming.attempts || []) {
    if (a?.id && !attemptMap.has(a.id)) attemptMap.set(a.id, a);
  }
  const mergedAttempts = Array.from(attemptMap.values())
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .slice(0, 400);

  const duelMap = new Map<string, DuelRecord>();
  for (const d of existing.duels || []) {
    if (d?.id) duelMap.set(d.id, d);
  }
  for (const d of incoming.duels || []) {
    if (!d?.id) continue;
    const prev = duelMap.get(d.id);
    if (!prev || (prev.status !== 'completed' && d.status === 'completed')) {
      duelMap.set(d.id, d);
    }
  }
  const mergedDuels = Array.from(duelMap.values())
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .slice(0, 200);

  const badgeMap = new Map<string, UserBadgeRecord>();
  for (const b of [...(existing.userBadges || []), ...(incoming.userBadges || [])]) {
    if (b?.badge_code && !badgeMap.has(b.badge_code)) {
      badgeMap.set(b.badge_code, b);
    }
  }

  // Merge dailyPrizes cleanly (preserve union of claimed quests & highest checkInCycleCount)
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

  // Merge marketState safely (keep higher week/lessons/spentCoins snapshot)
  let marketState = existing.marketState ?? null;
  if (incoming.marketState) {
    if (!marketState) {
      marketState = incoming.marketState;
    } else {
      const exWeek = Number(marketState.week || 1) || 1;
      const inWeek = Number(incoming.marketState.week || 1) || 1;
      const exLessons = Array.isArray(marketState.completedLessons)
        ? marketState.completedLessons.length
        : 0;
      const inLessons = Array.isArray(incoming.marketState.completedLessons)
        ? incoming.marketState.completedLessons.length
        : 0;
      const preferIncoming = inWeek > exWeek || (inWeek === exWeek && inLessons >= exLessons);
      marketState = preferIncoming ? incoming.marketState : marketState;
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

async function listActiveTickets(store: ReturnType<typeof getStore>): Promise<QueueTicket[]> {
  const { blobs } = await store.list({ prefix: 'queue/' });
  const now = Date.now();
  const tickets: QueueTicket[] = [];
  await Promise.all(
    blobs.map(async (b) => {
      const ticket = (await store.get(b.key, { type: 'json' })) as QueueTicket | null;
      if (!ticket || now - ticket.lastSeen > QUEUE_TTL_MS) {
        await store.delete(b.key).catch(() => undefined);
      } else {
        tickets.push(ticket);
      }
    })
  );
  return tickets;
}

async function listActiveRooms(store: ReturnType<typeof getStore>): Promise<LiveArenaRoom[]> {
  const { blobs } = await store.list({ prefix: 'room/' });
  const now = Date.now();
  const rooms: LiveArenaRoom[] = [];
  await Promise.all(
    blobs.map(async (b) => {
      const room = (await store.get(b.key, { type: 'json' })) as LiveArenaRoom | null;
      if (!room || now - room.updatedAt > ROOM_TTL_MS) {
        await store.delete(b.key).catch(() => undefined);
      } else {
        rooms.push(room);
      }
    })
  );
  return rooms;
}

export default async (req: Request): Promise<Response> => {
  const url = new URL(req.url);
  const rawPath = url.pathname;
  const subPath = rawPath.replace(/^(\/api\/arena|\/\.netlify\/functions\/arena-api)/, '') || '/';
  const store = getStore({ name: 'cogni-sync-v1', consistency: 'strong' });

  // --- LIVE ARENA MATCHMAKING & DUEL SYNC ---
  if (req.method === 'POST' && subPath === '/join') {
    const body = await readBody(req);
    const clientId = String(body.clientId || '');
    const name = String(body.name || 'Student');
    const username = String(body.username || 'student');
    const avatarUrl = (body.avatarUrl as string | null) ?? null;
    const grade = Number(body.grade || 9);
    const level = Number(body.level || 1);
    const subjectId = String(body.subjectId || 'sub-sci');
    const questionIds = Array.isArray(body.questionIds) ? body.questionIds.map(String) : [];

    if (!clientId) return jsonResponse({ error: 'Missing clientId' }, 400);

    const existingPtr = (await store.get(`clientRoom/${clientId}`, { type: 'json' })) as {
      roomId: string;
    } | null;
    if (existingPtr?.roomId) {
      const existingRoom = (await store.get(`room/${existingPtr.roomId}`, {
        type: 'json',
      })) as LiveArenaRoom | null;
      if (existingRoom && Date.now() - existingRoom.updatedAt <= ROOM_TTL_MS) {
        existingRoom.updatedAt = Date.now();
        await store.setJSON(`room/${existingRoom.roomId}`, existingRoom);
        return jsonResponse({ status: 'matched', room: existingRoom });
      }
    }

    const tickets = await listActiveTickets(store);
    const opponent = tickets.find(
      (t) => t.clientId !== clientId && t.grade === grade && t.subjectId === subjectId
    );

    if (opponent) {
      await Promise.all([
        store.delete(`queue/${opponent.clientId}`).catch(() => undefined),
        store.delete(`queue/${clientId}`).catch(() => undefined),
      ]);

      const roomId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const code = `C${grade}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const sharedQuestions =
        opponent.questionIds.length > 0 ? opponent.questionIds : questionIds;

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
            clientId: opponent.clientId,
            name: opponent.name,
            username: opponent.username,
            avatarUrl: opponent.avatarUrl,
            level: opponent.level || 1,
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

      await Promise.all([
        store.setJSON(`room/${roomId}`, room),
        store.setJSON(`clientRoom/${opponent.clientId}`, { roomId }),
        store.setJSON(`clientRoom/${clientId}`, { roomId }),
      ]);
      return jsonResponse({ status: 'matched', room });
    }

    const myTicket: QueueTicket = {
      clientId,
      name,
      username,
      avatarUrl,
      grade,
      level,
      subjectId,
      questionIds,
      lastSeen: Date.now(),
    };
    await store.setJSON(`queue/${clientId}`, myTicket);
    return jsonResponse({ status: 'waiting', queueCount: tickets.length + 1 });
  }

  if (req.method === 'POST' && subPath === '/challenge-username') {
    const body = await readBody(req);
    const clientId = String(body.clientId || '');
    const name = String(body.name || 'Student');
    const username = String(body.username || 'student').trim().replace(/^@/, '').toLowerCase();
    const targetUsername = String(body.targetUsername || '')
      .trim()
      .replace(/^@/, '')
      .toLowerCase();
    const avatarUrl = (body.avatarUrl as string | null) ?? null;
    const grade = Number(body.grade || 9);
    const level = Number(body.level || 1);
    const subjectId = String(body.subjectId || 'sub-sci');
    const questionIds = Array.isArray(body.questionIds) ? body.questionIds.map(String) : [];

    if (!targetUsername) return jsonResponse({ error: 'Enter your friend’s @username first.' }, 400);
    if (targetUsername === username) {
      return jsonResponse({ error: 'You cannot challenge your own @username.' }, 400);
    }

    const activeRooms = await listActiveRooms(store);
    const pendingFromFriend = activeRooms.find(
      (r) =>
        r.status === 'waiting' &&
        r.players.length === 1 &&
        r.players[0].username.trim().replace(/^@/, '').toLowerCase() === targetUsername
    );

    if (pendingFromFriend) {
      const { result } = await updateJsonDoc<LiveArenaRoom>(
        store,
        `room/${pendingFromFriend.roomId}`,
        () => pendingFromFriend,
        (current) => {
          if (!current.players.some((p) => p.clientId === clientId)) {
            current.players.push({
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
          current.status = 'matched';
          current.updatedAt = Date.now();
          return { next: current, result: current };
        }
      );
      await store.setJSON(`clientRoom/${clientId}`, { roomId: pendingFromFriend.roomId });
      return jsonResponse({ status: 'matched', room: result });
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
    await Promise.all([
      store.setJSON(`room/${roomId}`, room),
      store.setJSON(`clientRoom/${clientId}`, { roomId }),
    ]);
    return jsonResponse({ status: 'waiting', room });
  }

  if (req.method === 'POST' && subPath === '/room-join') {
    const body = await readBody(req);
    const roomIdParam = String(body.roomId || '');
    const targetUser = String(body.code || '').trim().replace(/^@/, '').toLowerCase();
    const clientId = String(body.clientId || '');
    const name = String(body.name || 'Student');
    const username = String(body.username || 'student').trim().replace(/^@/, '').toLowerCase();
    const avatarUrl = (body.avatarUrl as string | null) ?? null;
    const level = Number(body.level || 1);

    let found: LiveArenaRoom | null = null;
    if (roomIdParam) {
      const candidate = (await store.get(`room/${roomIdParam}`, {
        type: 'json',
      })) as LiveArenaRoom | null;
      if (candidate && candidate.players.length < 2) found = candidate;
    }
    if (!found) {
      const activeRooms = await listActiveRooms(store);
      found =
        activeRooms.find(
          (r) =>
            r.status === 'waiting' &&
            r.players.length === 1 &&
            r.players[0].username.trim().replace(/^@/, '').toLowerCase() === targetUser
        ) ?? null;
    }

    if (!found) {
      return jsonResponse(
        {
          error: `No active challenge found from @${targetUser}. Ask them to start or click Challenge @${targetUser}!`,
        },
        404
      );
    }

    const targetRoomId = found.roomId;
    const { result } = await updateJsonDoc<LiveArenaRoom>(
      store,
      `room/${targetRoomId}`,
      () => found!,
      (current) => {
        if (!current.players.some((p) => p.clientId === clientId)) {
          current.players.push({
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
        current.status = 'matched';
        current.updatedAt = Date.now();
        return { next: current, result: current };
      }
    );
    await store.setJSON(`clientRoom/${clientId}`, { roomId: targetRoomId });
    return jsonResponse({ status: 'matched', room: result });
  }

  if (req.method === 'GET' && subPath === '/poll') {
    const clientId = url.searchParams.get('clientId') || '';
    const myUsername = (url.searchParams.get('username') || '').trim().replace(/^@/, '').toLowerCase();
    const roomIdParam = url.searchParams.get('roomId') || '';

    const ptr =
      !roomIdParam && clientId
        ? ((await store.get(`clientRoom/${clientId}`, { type: 'json' })) as { roomId: string } | null)
        : null;
    const roomId = roomIdParam || ptr?.roomId || '';

    const [tickets, activeRooms, directRoom] = await Promise.all([
      listActiveTickets(store),
      myUsername ? listActiveRooms(store) : Promise.resolve([] as LiveArenaRoom[]),
      roomId ? (store.get(`room/${roomId}`, { type: 'json' }) as Promise<LiveArenaRoom | null>) : Promise.resolve(null),
    ]);

    const incomingInvites = myUsername
      ? activeRooms.filter(
          (r) =>
            r.status === 'waiting' &&
            r.players.length === 1 &&
            r.targetUsername === myUsername &&
            r.players[0].clientId !== clientId
        )
      : [];

    const waitingPlayers = tickets
      .filter((t) => t.clientId !== clientId)
      .map((t) => ({
        clientId: t.clientId,
        name: t.name,
        username: t.username,
        avatarUrl: t.avatarUrl ?? null,
        grade: t.grade,
        subjectId: t.subjectId,
      }));

    if (directRoom) {
      return jsonResponse({
        status: directRoom.status,
        room: directRoom,
        incomingInvites,
        waitingPlayers,
      });
    }

    const myTicket = tickets.find((t) => t.clientId === clientId);
    if (myTicket) {
      myTicket.lastSeen = Date.now();
      await store.setJSON(`queue/${clientId}`, myTicket);
      return jsonResponse({
        status: 'waiting',
        queueCount: tickets.length,
        incomingInvites,
        waitingPlayers,
      });
    }

    return jsonResponse({
      status: 'idle',
      queueCount: tickets.length,
      incomingInvites,
      waitingPlayers,
    });
  }

  if (req.method === 'POST' && subPath === '/answer') {
    const body = await readBody(req);
    const roomId = String(body.roomId || '');
    const clientId = String(body.clientId || '');
    const isCorrect = Boolean(body.isCorrect);
    const finished = Boolean(body.finished);

    const existing = (await store.get(`room/${roomId}`, { type: 'json' })) as LiveArenaRoom | null;
    if (!existing) return jsonResponse({ error: 'Room not found' }, 404);

    const { result } = await updateJsonDoc<LiveArenaRoom>(
      store,
      `room/${roomId}`,
      () => existing,
      (current) => {
        const player = current.players.find((p) => p.clientId === clientId);
        if (player) {
          player.answeredCount += 1;
          if (isCorrect) player.score += 1;
          if (finished) player.finished = true;
        }
        if (current.players.length >= 2 && current.players.every((p) => p.finished)) {
          current.status = 'finished';
        }
        current.updatedAt = Date.now();
        return { next: current, result: current };
      }
    );
    return jsonResponse({ room: result });
  }

  if (req.method === 'POST' && subPath === '/leave') {
    const body = await readBody(req);
    const clientId = String(body.clientId || '');
    if (clientId) {
      const ptr = (await store.get(`clientRoom/${clientId}`, {
        type: 'json',
      })) as { roomId: string } | null;
      if (ptr?.roomId) {
        const room = (await store.get(`room/${ptr.roomId}`, {
          type: 'json',
        })) as LiveArenaRoom | null;
        if (room && room.status === 'waiting' && room.players.length === 1 && room.players[0].clientId === clientId) {
          await store.delete(`room/${ptr.roomId}`).catch(() => undefined);
        }
      }
      await Promise.all([
        store.delete(`queue/${clientId}`).catch(() => undefined),
        store.delete(`clientRoom/${clientId}`).catch(() => undefined),
      ]);
    }
    return jsonResponse({ ok: true });
  }

  // --- LEADERBOARD / SHARED PROFILES ---
  if (req.method === 'GET' && subPath === '/profiles') {
    const [map, mod] = await Promise.all([
      store.get('profiles-doc', { type: 'json' }) as Promise<Record<string, SyncedProfile> | null>,
      store.get('moderation-doc', { type: 'json' }) as Promise<ModerationDoc | null>,
    ]);
    const safeMod: ModerationDoc = mod || { banned: {}, deleted: {} };
    return jsonResponse({
      profiles: applyModerationToProfiles(map || {}, safeMod),
      deletedIds: Object.keys(safeMod.deleted),
      bannedMap: safeMod.banned,
    });
  }

  if (req.method === 'POST' && subPath === '/profiles/sync') {
    const body = await readBody(req);
    const items: unknown[] = [];
    if (body.profile) items.push(body.profile);
    if (Array.isArray(body.profiles)) items.push(...body.profiles);

    const mod =
      ((await store.get('moderation-doc', { type: 'json' })) as ModerationDoc | null) || {
        banned: {},
        deleted: {},
      };

    const { data } = await updateJsonDoc<Record<string, SyncedProfile>>(
      store,
      'profiles-doc',
      () => ({}),
      (map) => {
        let changed = false;
        if (map['owner-local']) {
          delete map['owner-local'];
          changed = true;
        }
        for (const delId of Object.keys(mod.deleted)) {
          if (map[delId]) {
            delete map[delId];
            changed = true;
          }
        }
        for (const item of items) {
          const clean = sanitizeIncomingProfile(item);
          if (clean && !mod.deleted[clean.id]) {
            const merged = mergeProfileRecords(map[clean.id], clean);
            map[clean.id] = applyModerationToProfile(merged, mod) || merged;
            changed = true;
          }
        }
        return { next: map, skipWrite: !changed };
      }
    );
    return jsonResponse({
      profiles: applyModerationToProfiles(data, mod),
      deletedIds: Object.keys(mod.deleted),
      bannedMap: mod.banned,
    });
  }

  if (req.method === 'POST' && (subPath === '/profiles/delete' || subPath === '/admin/user-delete')) {
    if (!(await verifyAdminSessionToken(store, req))) {
      return jsonResponse({ error: 'Owner admin verification required.' }, 403);
    }
    const body = await readBody(req);
    const userId = String(body.userId || '').trim();
    if (!userId || userId === 'owner-local') {
      return jsonResponse({ error: 'Invalid user ID.' }, 400);
    }

    const { data: mod } = await updateJsonDoc<ModerationDoc>(
      store,
      'moderation-doc',
      () => ({ banned: {}, deleted: {} }),
      (cur) => {
        cur.deleted = cur.deleted || {};
        cur.banned = cur.banned || {};
        cur.deleted[userId] = new Date().toISOString();
        delete cur.banned[userId];
        return { next: cur };
      }
    );

    const [{ data: profilesData }] = await Promise.all([
      updateJsonDoc<Record<string, SyncedProfile>>(
        store,
        'profiles-doc',
        () => ({}),
        (map) => {
          if (!map[userId]) return { next: map, skipWrite: true };
          delete map[userId];
          return { next: map };
        }
      ),
      updateJsonDoc<Record<string, StoredAccountCred>>(
        store,
        'accounts-doc',
        () => ({}),
        (accounts) => {
          if (!accounts[userId]) return { next: accounts, skipWrite: true };
          delete accounts[userId];
          return { next: accounts };
        }
      ),
      updateJsonDoc<TelemetryDiskStore>(
        store,
        'telemetry-doc',
        () => ({ visitors: {}, sessions: {}, events: [], feedback: [] }),
        (t) => {
          if (!t.sessions?.[userId]) return { next: t, skipWrite: true };
          delete t.sessions[userId];
          return { next: t };
        }
      ),
      store.delete(`user-state/${userId}`).catch(() => undefined),
    ]);

    return jsonResponse({
      ok: true,
      profiles: applyModerationToProfiles(profilesData, mod),
      deletedIds: Object.keys(mod.deleted),
    });
  }

  if (req.method === 'POST' && subPath === '/admin/user-ban') {
    if (!(await verifyAdminSessionToken(store, req))) {
      return jsonResponse({ error: 'Owner admin verification required.' }, 403);
    }
    const body = await readBody(req);
    const userId = String(body.userId || '').trim();
    const isBlocked = Boolean(body.isBlocked);
    const reason = String(body.reason || 'Blocked by Owner Admin').trim();
    if (!userId || userId === 'owner-local') {
      return jsonResponse({ error: 'Invalid user ID.' }, 400);
    }

    const { data: mod } = await updateJsonDoc<ModerationDoc>(
      store,
      'moderation-doc',
      () => ({ banned: {}, deleted: {} }),
      (cur) => {
        cur.banned = cur.banned || {};
        cur.deleted = cur.deleted || {};
        if (isBlocked) {
          cur.banned[userId] = { reason, updatedAt: new Date().toISOString() };
        } else {
          delete cur.banned[userId];
        }
        return { next: cur };
      }
    );

    const [{ data: profilesData }] = await Promise.all([
      updateJsonDoc<Record<string, SyncedProfile>>(
        store,
        'profiles-doc',
        () => ({}),
        (map) => {
          if (!map[userId]) return { next: map, skipWrite: true };
          map[userId] = {
            ...map[userId],
            is_blocked: isBlocked,
            blocked_reason: isBlocked ? reason : null,
          };
          return { next: map };
        }
      ),
      updateJsonDoc<UserSyncState>(
        store,
        `user-state/${userId}`,
        () => ({
          profile: null,
          progress: [],
          attempts: [],
          duels: [],
          userBadges: [],
          updatedAt: new Date().toISOString(),
        }),
        (st) => {
          if (!st.profile) return { next: st, skipWrite: true };
          st.profile = {
            ...st.profile,
            is_blocked: isBlocked,
            blocked_reason: isBlocked ? reason : null,
          };
          return { next: st };
        }
      ),
    ]);

    return jsonResponse({
      ok: true,
      profiles: applyModerationToProfiles(profilesData, mod),
      bannedMap: mod.banned,
    });
  }

  // --- MULTI-DEVICE ACCOUNT AUTH & FULL PROGRESS SYNC ---
  if (req.method === 'POST' && subPath === '/auth/register') {
    const body = await readBody(req);
    const cleanUser = String(body.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const suppliedHash = String(body.passwordHash || '');
    const userId = String(body.userId || `local-user-${Date.now()}`);

    if (cleanUser.length < 3 || !cleanEmail.includes('@')) {
      return jsonResponse({ error: 'Valid username and email required.' }, 400);
    }
    const passwordHash = suppliedHash || (await hashPasswordSha256(password, userId));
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

    const { result } = await updateJsonDoc<Record<string, StoredAccountCred>>(
      store,
      'accounts-doc',
      () => ({}),
      (accounts) => {
        const conflict = Object.values(accounts).find(
          (a) => a.userId !== userId && (a.username === cleanUser || a.email === cleanEmail)
        );
        if (conflict) {
          return {
            next: accounts,
            skipWrite: true,
            result: { error: 'That username or email is already registered. Please sign in with your password.' },
          };
        }
        accounts[userId] = { userId, email: cleanEmail, username: cleanUser, passwordHash };
        return { next: accounts, result: { ok: true, cred: accounts[userId] } };
      }
    );

    const regResult = result as { error?: string; ok?: boolean; cred?: StoredAccountCred };
    if (regResult?.error) {
      return jsonResponse({ error: regResult.error }, 409);
    }

    await Promise.all([
      updateJsonDoc<Record<string, SyncedProfile>>(
        store,
        'profiles-doc',
        () => ({}),
        (map) => {
          map[incomingProfile.id] = mergeProfileRecords(map[incomingProfile.id], incomingProfile);
          return { next: map };
        }
      ),
      updateJsonDoc<UserSyncState>(
        store,
        `user-state/${incomingProfile.id}`,
        () => ({
          profile: incomingProfile,
          progress: [],
          attempts: [],
          duels: [],
          userBadges: [],
          updatedAt: new Date().toISOString(),
        }),
        (cur) => ({
          next: mergeUserSyncState(cur, { profile: incomingProfile }),
        })
      ),
    ]);

    return jsonResponse({ profile: incomingProfile, cred: regResult.cred });
  }

  if (req.method === 'POST' && subPath === '/auth/login') {
    const body = await readBody(req);
    const identifier = String(body.identifier || '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');
    const password = String(body.password || '');

    if (!identifier || !password) {
      return jsonResponse({ error: 'Enter both your email/username and password.' }, 400);
    }

    const accounts =
      ((await store.get('accounts-doc', { type: 'json' })) as Record<string, StoredAccountCred> | null) || {};
    const matched = Object.values(accounts).find(
      (a) => a.email === identifier || a.username === identifier
    );
    if (!matched) {
      return jsonResponse({ error: 'Invalid email/username or password.' }, 401);
    }

    const candidateHash = await hashPasswordSha256(password, matched.userId);
    if (candidateHash !== matched.passwordHash) {
      return jsonResponse({ error: 'Invalid email/username or password.' }, 401);
    }

    const [profilesMap, userState, mod] = await Promise.all([
      store.get('profiles-doc', { type: 'json' }) as Promise<Record<string, SyncedProfile> | null>,
      store.get(`user-state/${matched.userId}`, { type: 'json' }) as Promise<UserSyncState | null>,
      store.get('moderation-doc', { type: 'json' }) as Promise<ModerationDoc | null>,
    ]);
    const safeMod: ModerationDoc = mod || { banned: {}, deleted: {} };
    if (safeMod.deleted[matched.userId]) {
      return jsonResponse({ error: 'This account was deleted by the owner.' }, 403);
    }

    const baseProfile =
      userState?.profile ||
      profilesMap?.[matched.userId] || {
        id: matched.userId,
        username: matched.username,
        full_name: matched.username,
        avatar_url: 'preset:dna',
        role: 'student' as const,
        grade: 9,
        section: 'Board Mastery',
        xp: 0,
        level: 1,
        streak_days: 1,
        is_blocked: false,
        blocked_reason: null,
        last_active_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
    const profile = applyModerationToProfile(baseProfile, safeMod) || baseProfile;

    return jsonResponse({
      profile,
      cred: matched,
      state: userState,
    });
  }

  if (req.method === 'POST' && subPath === '/auth/google') {
    const body = await readBody(req);
    const sub = String(body.sub || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const grade = [6, 7, 8, 9, 10].includes(Number(body.grade)) ? Number(body.grade) : 9;
    if (!sub || !email) return jsonResponse({ error: 'Invalid Google payload' }, 400);

    const googleId = `google-${sub}`;
    const mod =
      ((await store.get('moderation-doc', { type: 'json' })) as ModerationDoc | null) || {
        banned: {},
        deleted: {},
      };
    if (mod.deleted[googleId]) {
      return jsonResponse({ error: 'This account was deleted by the owner.' }, 403);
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

    const { data: state } = await updateJsonDoc<UserSyncState>(
      store,
      `user-state/${googleId}`,
      () => ({
        profile: incoming,
        progress: [],
        attempts: [],
        duels: [],
        userBadges: [],
        updatedAt: nowIso,
      }),
      (cur) => {
        const merged = mergeUserSyncState(cur, { profile: incoming });
        if (merged.profile && body.grade) merged.profile.grade = grade;
        return { next: merged };
      }
    );

    if (state.profile) {
      await updateJsonDoc<Record<string, SyncedProfile>>(
        store,
        'profiles-doc',
        () => ({}),
        (map) => {
          map[googleId] = mergeProfileRecords(map[googleId], state.profile!);
          return { next: map };
        }
      );
    }

    const finalProf = applyModerationToProfile(state.profile || incoming, mod) || incoming;
    return jsonResponse({ profile: finalProf, state: { ...state, profile: finalProf } });
  }

  if (subPath === '/user-sync') {
    const mod =
      ((await store.get('moderation-doc', { type: 'json' })) as ModerationDoc | null) || {
        banned: {},
        deleted: {},
      };

    if (req.method === 'GET') {
      const userId = String(url.searchParams.get('userId') || '').trim();
      if (!userId) return jsonResponse({ error: 'Missing userId' }, 400);
      if (mod.deleted[userId]) return jsonResponse({ deleted: true, state: null });
      const state = (await store.get(`user-state/${userId}`, {
        type: 'json',
      })) as UserSyncState | null;
      if (state?.profile) {
        state.profile = applyModerationToProfile(state.profile, mod);
      }
      return jsonResponse({ state });
    }

    if (req.method === 'POST') {
      const body = await readBody(req);
      const userId = String(body.userId || '').trim();
      if (!userId) return jsonResponse({ error: 'Missing userId' }, 400);
      if (mod.deleted[userId]) {
        return jsonResponse({ deleted: true, state: null });
      }

      // Also upsert local credential if provided so pre-existing accounts auto-backfill to server
      const cred = body.cred as StoredAccountCred | undefined;
      if (cred?.userId && cred?.username && cred?.email && cred?.passwordHash) {
        await updateJsonDoc<Record<string, StoredAccountCred>>(
          store,
          'accounts-doc',
          () => ({}),
          (accounts) => {
            if (accounts[cred.userId]?.passwordHash === cred.passwordHash && accounts[cred.userId]?.username === cred.username) {
              return { next: accounts, skipWrite: true };
            }
            accounts[cred.userId] = cred;
            return { next: accounts };
          }
        );
      }

      const incoming: Partial<UserSyncState> = {
        profile: body.profile as SyncedProfile | undefined,
        progress: Array.isArray(body.progress) ? (body.progress as ChapterProgressRecord[]) : [],
        attempts: Array.isArray(body.attempts) ? (body.attempts as QuizAttemptRecord[]) : [],
        duels: Array.isArray(body.duels) ? (body.duels as DuelRecord[]) : [],
        userBadges: Array.isArray(body.userBadges) ? (body.userBadges as UserBadgeRecord[]) : [],
        dailyPrizes: (body.dailyPrizes as Record<string, unknown> | null | undefined) ?? undefined,
        marketState: (body.marketState as Record<string, unknown> | null | undefined) ?? undefined,
      };

      const { data: mergedState } = await updateJsonDoc<UserSyncState>(
        store,
        `user-state/${userId}`,
        () => ({
          profile: null,
          progress: [],
          attempts: [],
          duels: [],
          userBadges: [],
          updatedAt: new Date().toISOString(),
        }),
        (cur) => {
          const nextState = mergeUserSyncState(cur, incoming);
          if (nextState.profile) {
            nextState.profile = applyModerationToProfile(nextState.profile, mod);
          }
          return { next: nextState };
        }
      );

      if (mergedState.profile && !QA_IGNORED_USERNAMES.has(mergedState.profile.username.toLowerCase())) {
        await updateJsonDoc<Record<string, SyncedProfile>>(
          store,
          'profiles-doc',
          () => ({}),
          (map) => {
            const merged = mergeProfileRecords(map[userId], mergedState.profile!);
            map[userId] = applyModerationToProfile(merged, mod) || merged;
            return { next: map };
          }
        );
      }

      return jsonResponse({ state: mergedState });
    }
  }

  // --- OWNER-ONLY ADMIN CONSOLE AUTH ---
  if (req.method === 'GET' && subPath === '/admin/status') {
    const cfg = (await store.get('admin-config-doc', { type: 'json' })) as AdminOwnerConfig | null;
    const configured = Boolean(cfg?.pinHash);
    const unlocked = configured ? await verifyAdminSessionToken(store, req) : false;
    return jsonResponse({ configured, unlocked });
  }

  if (req.method === 'POST' && subPath === '/admin/claim') {
    const body = await readBody(req);
    const email = String(body.ownerEmail || '').trim().toLowerCase();
    const pin = String(body.pin || '').trim();
    if (!email || pin.length < 4) {
      return jsonResponse({ error: 'Enter your owner email and a passcode of at least 4 characters.' }, 400);
    }
    if (email !== getAllowedOwnerEmail()) {
      return jsonResponse({ error: 'Unauthorized: only the cogni owner account can claim the Admin Console.' }, 403);
    }

    const existing = (await store.get('admin-config-doc', { type: 'json' })) as AdminOwnerConfig | null;
    if (existing?.pinHash) {
      return jsonResponse({ error: 'Admin Console is already initialized. Please unlock with your owner credentials.' }, 409);
    }

    const salt = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const pinHash = await hashPasswordSha256(pin, salt);
    const token = crypto.randomUUID();
    const nextCfg: AdminOwnerConfig = {
      ownerEmail: email,
      salt,
      pinHash,
      tokens: [{ token, expiresAt: Date.now() + ADMIN_TOKEN_TTL_MS }],
      updatedAt: new Date().toISOString(),
    };
    await store.setJSON('admin-config-doc', nextCfg);
    return jsonResponse({ token, configured: true });
  }

  if (req.method === 'POST' && subPath === '/admin/unlock') {
    const body = await readBody(req);
    const email = String(body.ownerEmail || '').trim().toLowerCase();
    const pin = String(body.pin || '').trim();
    const cfg = (await store.get('admin-config-doc', { type: 'json' })) as AdminOwnerConfig | null;
    if (!cfg?.pinHash) {
      return jsonResponse({ error: 'Admin Console is not initialized yet.' }, 404);
    }
    const allowedEmail = (cfg.ownerEmail || getAllowedOwnerEmail()).trim().toLowerCase();
    const candidateHash = await hashPasswordSha256(pin, cfg.salt);
    if (email !== allowedEmail || candidateHash !== cfg.pinHash) {
      return jsonResponse({ error: 'Invalid owner email or passcode.' }, 403);
    }
    const token = crypto.randomUUID();
    const now = Date.now();
    await updateJsonDoc<AdminOwnerConfig>(
      store,
      'admin-config-doc',
      () => cfg,
      (cur) => {
        cur.tokens = [
          ...(cur.tokens || []).filter((t) => t.expiresAt > now).slice(-8),
          { token, expiresAt: now + ADMIN_TOKEN_TTL_MS },
        ];
        cur.updatedAt = new Date().toISOString();
        return { next: cur };
      }
    );
    return jsonResponse({ token, configured: true });
  }

  if (req.method === 'POST' && subPath === '/admin/change-pin') {
    if (!(await verifyAdminSessionToken(store, req))) {
      return jsonResponse({ error: 'Owner admin verification required.' }, 403);
    }
    const body = await readBody(req);
    const nextPin = String(body.nextPin || '').trim();
    if (nextPin.length < 4) {
      return jsonResponse({ error: 'Passcode must be at least 4 characters.' }, 400);
    }
    const salt = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const pinHash = await hashPasswordSha256(nextPin, salt);
    await updateJsonDoc<AdminOwnerConfig>(
      store,
      'admin-config-doc',
      () => ({
        ownerEmail: getAllowedOwnerEmail(),
        salt,
        pinHash,
        tokens: [],
        updatedAt: new Date().toISOString(),
      }),
      (cur) => {
        cur.salt = salt;
        cur.pinHash = pinHash;
        cur.updatedAt = new Date().toISOString();
        return { next: cur };
      }
    );
    return jsonResponse({ ok: true });
  }

  if (req.method === 'POST' && subPath === '/admin/lock') {
    const token = (req.headers.get('x-admin-token') || '').trim();
    if (token) {
      const cfg = (await store.get('admin-config-doc', { type: 'json' })) as AdminOwnerConfig | null;
      if (cfg) {
        await updateJsonDoc<AdminOwnerConfig>(
          store,
          'admin-config-doc',
          () => cfg,
          (cur) => {
            cur.tokens = (cur.tokens || []).filter((t) => t.token !== token);
            return { next: cur };
          }
        );
      }
    }
    return jsonResponse({ ok: true });
  }

  // --- TELEMETRY & FEEDBACK ---
  if (req.method === 'GET' && subPath === '/telemetry') {
    if (!(await verifyAdminSessionToken(store, req))) {
      return jsonResponse({ error: 'Owner admin verification required.' }, 403);
    }
    const [tRaw, modRaw] = await Promise.all([
      store.get('telemetry-doc', { type: 'json' }) as Promise<TelemetryDiskStore | null>,
      store.get('moderation-doc', { type: 'json' }) as Promise<ModerationDoc | null>,
    ]);
    const t = tRaw || { visitors: {}, sessions: {}, events: [], feedback: [] };
    const deleted = modRaw?.deleted || {};
    const sessions = Object.values(t.sessions).filter(
      (s) => !deleted[String((s as { userId?: string }).userId || '')]
    );
    return jsonResponse({
      visitors: Object.values(t.visitors),
      sessions,
      events: t.events,
      feedback: t.feedback,
    });
  }

  if (req.method === 'POST' && subPath === '/telemetry/event') {
    const body = await readBody(req);
    const nowIso = new Date().toISOString();
    const visitorId = String(body.visitorId || '').trim();
    const source = String(body.source || 'direct').trim().toLowerCase() || 'direct';
    const funnelStep = String(body.funnelStep || '');
    const mod =
      ((await store.get('moderation-doc', { type: 'json' })) as ModerationDoc | null) || {
        banned: {},
        deleted: {},
      };
    const hbUserIdCheck = String(body.userId || '').trim();
    if (hbUserIdCheck && mod.deleted[hbUserIdCheck]) {
      return jsonResponse({ ok: true, deleted: true });
    }

    await updateJsonDoc<TelemetryDiskStore>(
      store,
      'telemetry-doc',
      () => ({ visitors: {}, sessions: {}, events: [], feedback: [] }),
      (t) => {
        if (visitorId) {
          const existing = t.visitors[visitorId] ?? {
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
          if (funnelStep === 'landing_view' || funnelStep === 'page_view') {
            existing.pageViews = Number(existing.pageViews || 0) + 1;
          }
          if (funnelStep === 'opened_signin') {
            existing.openedSignIn = true;
            existing.pageViews = Number(existing.pageViews || 0) + 1;
          }
          if (funnelStep === 'clicked_google') existing.clickedGoogle = true;
          if (funnelStep === 'created_account') existing.createdAccount = true;
          if (funnelStep === 'picked_class_subject') existing.pickedClassSubject = true;
          if (funnelStep === 'completed_activity') existing.completedActivity = true;
          t.visitors[visitorId] = existing;
        }

        const hbUserId = String(body.userId || '').trim();
        if (body.heartbeat && hbUserId) {
          const prevSess = t.sessions[hbUserId] ?? {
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
          if (body.incrementSignIn) prevSess.signIns = Number(prevSess.signIns || 0) + 1;
          const delta = Math.max(0, Math.min(300, Number(body.studySecDelta || 0) || 0));
          prevSess.studySec = Number(prevSess.studySec || 0) + delta;
          t.sessions[hbUserId] = prevSess;
        }

        const kind = String(body.kind || '');
        if (['note_open', 'flashcard_open', 'quiz_taken', 'question_asked', 'page_view'].includes(kind)) {
          t.events.unshift({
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
          });
          if (t.events.length > 2000) t.events.length = 2000;
        }
        return { next: t };
      }
    );

    return jsonResponse({ ok: true });
  }

  if (req.method === 'POST' && subPath === '/telemetry/feedback') {
    const body = await readBody(req);
    const message = String(body.message || '').trim();
    if (!message) return jsonResponse({ error: 'Message required' }, 400);

    const item = {
      id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: body.userId ? String(body.userId) : undefined,
      name: String(body.name || 'Student'),
      username: body.username ? String(body.username) : undefined,
      where: String(body.where || '/'),
      message: message.slice(0, 600),
      createdAt: new Date().toISOString(),
    };
    await updateJsonDoc<TelemetryDiskStore>(
      store,
      'telemetry-doc',
      () => ({ visitors: {}, sessions: {}, events: [], feedback: [] }),
      (t) => {
        t.feedback.unshift(item);
        if (t.feedback.length > 500) t.feedback.length = 500;
        return { next: t };
      }
    );
    return jsonResponse({ ok: true, item });
  }

  if (req.method === 'POST' && subPath === '/telemetry/feedback/delete') {
    if (!(await verifyAdminSessionToken(store, req))) {
      return jsonResponse({ error: 'Owner admin verification required.' }, 403);
    }
    const body = await readBody(req);
    const id = String(body.id || '');
    await updateJsonDoc<TelemetryDiskStore>(
      store,
      'telemetry-doc',
      () => ({ visitors: {}, sessions: {}, events: [], feedback: [] }),
      (t) => {
        t.feedback = t.feedback.filter((f) => f.id !== id);
        return { next: t };
      }
    );
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Not found' }, 404);
};
