import { isSupabaseConfigured, supabase } from '../lib/supabase';

export interface LiveRoomPlayer {
  clientId: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  level: number;
  score: number;
  answeredCount: number;
  finished: boolean;
}

export interface LiveArenaRoom {
  roomId: string;
  code: string;
  targetUsername?: string | null;
  subjectId: string;
  grade: number;
  questionIds: string[];
  players: LiveRoomPlayer[];
  status: 'waiting' | 'matched' | 'finished';
  createdAt: number;
  updatedAt: number;
}

export interface JoinQueuePayload {
  clientId: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  grade: number;
  level: number;
  subjectId: string;
  questionIds: string[];
}

export interface WaitingLobbyPlayer {
  clientId: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  grade: number;
  subjectId: string;
}

export interface PollResponse {
  status: 'waiting' | 'matched' | 'finished' | 'idle';
  queueCount?: number;
  room?: LiveArenaRoom;
  incomingInvites?: LiveArenaRoom[];
  waitingPlayers?: WaitingLobbyPlayer[];
}

// --- Supabase Realtime Internet Matchmaking State (for deployed custom domains) ---
type RtChannel = NonNullable<typeof supabase> extends { channel: (...args: never[]) => infer C }
  ? C
  : never;

interface RtWaitingTicket {
  clientId: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  grade: number;
  level: number;
  subjectId: string;
  questionIds: string[];
  targetUsername?: string | null;
  roomId?: string;
}

const rtRooms = new Map<string, LiveArenaRoom>();
const rtMatchedByClient = new Map<string, string>();
let rtLobbyChannel: RtChannel | null = null;
let rtLobbyReady = false;
const rtWaitingByClient = new Map<string, RtWaitingTicket>();

function ensureRealtimeLobby(): Promise<RtChannel> {
  return new Promise((resolve, reject) => {
    if (!supabase) return reject(new Error('Supabase not configured'));
    if (rtLobbyChannel && rtLobbyReady) return resolve(rtLobbyChannel);

    const ch = supabase.channel('cogni-arena-lobby-v1', {
      config: { presence: { key: 'lobby' }, broadcast: { self: false } },
    });

    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState<RtWaitingTicket>();
      rtWaitingByClient.clear();
      Object.values(state).forEach((entries) => {
        entries.forEach((entry) => {
          if (entry && entry.clientId) {
            rtWaitingByClient.set(entry.clientId, entry);
          }
        });
      });
    });

    ch.on('broadcast', { event: 'room_created' }, ({ payload }) => {
      const room = payload as LiveArenaRoom;
      if (room?.roomId) {
        rtRooms.set(room.roomId, room);
        room.players.forEach((p) => rtMatchedByClient.set(p.clientId, room.roomId));
      }
    });

    ch.on('broadcast', { event: 'room_update' }, ({ payload }) => {
      const room = payload as LiveArenaRoom;
      if (room?.roomId) {
        rtRooms.set(room.roomId, room);
      }
    });

    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        rtLobbyChannel = ch;
        rtLobbyReady = true;
        resolve(ch);
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        reject(new Error('Could not connect to live matchmaking channel.'));
      }
    });
  });
}

export async function joinLiveArenaQueue(payload: JoinQueuePayload): Promise<PollResponse> {
  if (isSupabaseConfigured && supabase) {
    const ch = await ensureRealtimeLobby();
    const existing = Array.from(rtWaitingByClient.values()).find(
      (t) =>
        !t.targetUsername &&
        t.clientId !== payload.clientId &&
        t.grade === payload.grade &&
        t.subjectId === payload.subjectId
    );
    if (existing) {
      const room: LiveArenaRoom = {
        roomId: `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        code: `@${existing.username}`,
        subjectId: payload.subjectId,
        grade: payload.grade,
        questionIds: existing.questionIds.length > 0 ? existing.questionIds : payload.questionIds,
        status: 'matched',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        players: [
          {
            clientId: existing.clientId,
            name: existing.name,
            username: existing.username,
            avatarUrl: existing.avatarUrl,
            level: existing.level,
            score: 0,
            answeredCount: 0,
            finished: false,
          },
          {
            clientId: payload.clientId,
            name: payload.name,
            username: payload.username,
            avatarUrl: payload.avatarUrl,
            level: payload.level,
            score: 0,
            answeredCount: 0,
            finished: false,
          },
        ],
      };
      rtRooms.set(room.roomId, room);
      rtMatchedByClient.set(existing.clientId, room.roomId);
      rtMatchedByClient.set(payload.clientId, room.roomId);
      await ch.send({ type: 'broadcast', event: 'room_created', payload: room });
      await ch.untrack().catch(() => undefined);
      return { status: 'matched', room };
    }

    await ch.track({
      ...payload,
      targetUsername: null,
    });
    return { status: 'waiting', queueCount: Math.max(1, rtWaitingByClient.size + 1) };
  }

  const res = await fetch('/api/arena/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Live matchmaking server unavailable');
  return (await res.json()) as PollResponse;
}

export async function challengeByUsername(
  payload: JoinQueuePayload & { targetUsername: string }
): Promise<PollResponse> {
  if (isSupabaseConfigured && supabase) {
    const ch = await ensureRealtimeLobby();
    const cleanTarget = payload.targetUsername.trim().replace(/^@/, '').toLowerCase();
    const cleanSelf = payload.username.trim().replace(/^@/, '').toLowerCase();
    if (!cleanTarget) throw new Error('Enter your friend’s @username first.');
    if (cleanTarget === cleanSelf) throw new Error('You cannot challenge your own @username.');

    const existing = Array.from(rtWaitingByClient.values()).find(
      (t) => t.username.trim().replace(/^@/, '').toLowerCase() === cleanTarget
    );
    if (existing) {
      const room: LiveArenaRoom = {
        roomId: existing.roomId || `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        code: `@${existing.username}`,
        targetUsername: cleanSelf,
        subjectId: existing.subjectId || payload.subjectId,
        grade: existing.grade || payload.grade,
        questionIds: existing.questionIds.length > 0 ? existing.questionIds : payload.questionIds,
        status: 'matched',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        players: [
          {
            clientId: existing.clientId,
            name: existing.name,
            username: existing.username,
            avatarUrl: existing.avatarUrl,
            level: existing.level,
            score: 0,
            answeredCount: 0,
            finished: false,
          },
          {
            clientId: payload.clientId,
            name: payload.name,
            username: payload.username,
            avatarUrl: payload.avatarUrl,
            level: payload.level,
            score: 0,
            answeredCount: 0,
            finished: false,
          },
        ],
      };
      rtRooms.set(room.roomId, room);
      rtMatchedByClient.set(existing.clientId, room.roomId);
      rtMatchedByClient.set(payload.clientId, room.roomId);
      await ch.send({ type: 'broadcast', event: 'room_created', payload: room });
      await ch.untrack().catch(() => undefined);
      return { status: 'matched', room };
    }

    const roomId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const waitingRoom: LiveArenaRoom = {
      roomId,
      code: `@${cleanSelf}`,
      targetUsername: cleanTarget,
      subjectId: payload.subjectId,
      grade: payload.grade,
      questionIds: payload.questionIds,
      status: 'waiting',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      players: [
        {
          clientId: payload.clientId,
          name: payload.name,
          username: cleanSelf,
          avatarUrl: payload.avatarUrl,
          level: payload.level,
          score: 0,
          answeredCount: 0,
          finished: false,
        },
      ],
    };
    rtRooms.set(roomId, waitingRoom);
    rtMatchedByClient.set(payload.clientId, roomId);
    await ch.track({
      ...payload,
      username: cleanSelf,
      targetUsername: cleanTarget,
      roomId,
    });
    return { status: 'waiting', room: waitingRoom };
  }

  const res = await fetch('/api/arena/challenge-username', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as PollResponse & { error?: string };
  if (!res.ok) throw new Error(json.error || 'Could not start username challenge');
  return json;
}

export async function acceptLiveRoomInvite(params: {
  roomId?: string;
  code?: string;
  clientId: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  level: number;
}): Promise<PollResponse> {
  if (isSupabaseConfigured && supabase) {
    const ticket = Array.from(rtWaitingByClient.values()).find(
      (t) =>
        (params.roomId && t.roomId === params.roomId) ||
        (params.code && t.username.toLowerCase() === params.code.replace(/^@/, '').toLowerCase())
    );
    if (!ticket) throw new Error('Challenge expired or friend already matched.');
    return challengeByUsername({
      clientId: params.clientId,
      name: params.name,
      username: params.username,
      avatarUrl: params.avatarUrl,
      grade: ticket.grade,
      level: params.level,
      subjectId: ticket.subjectId,
      questionIds: ticket.questionIds,
      targetUsername: ticket.username,
    });
  }

  const res = await fetch('/api/arena/room-join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await res.json()) as PollResponse & { error?: string };
  if (!res.ok) throw new Error(json.error || 'Could not join challenge');
  return json;
}

export async function pollLiveArena(
  clientId: string,
  roomId?: string,
  username?: string
): Promise<PollResponse> {
  if (isSupabaseConfigured && supabase) {
    await ensureRealtimeLobby().catch(() => undefined);
    const cleanUser = (username || '').trim().replace(/^@/, '').toLowerCase();
    const incomingInvites: LiveArenaRoom[] = [];
    if (cleanUser) {
      for (const t of rtWaitingByClient.values()) {
        if (t.targetUsername === cleanUser && t.clientId !== clientId) {
          incomingInvites.push({
            roomId: t.roomId || `room-${t.clientId}`,
            code: `@${t.username}`,
            targetUsername: t.targetUsername,
            subjectId: t.subjectId,
            grade: t.grade,
            questionIds: t.questionIds,
            status: 'waiting',
            createdAt: Date.now(),
            updatedAt: Date.now(),
            players: [
              {
                clientId: t.clientId,
                name: t.name,
                username: t.username,
                avatarUrl: t.avatarUrl,
                level: t.level,
                score: 0,
                answeredCount: 0,
                finished: false,
              },
            ],
          });
        }
      }
    }
    const activeId = roomId || rtMatchedByClient.get(clientId);
    if (activeId && rtRooms.has(activeId)) {
      const room = rtRooms.get(activeId)!;
      return { status: room.status, room, incomingInvites };
    }
    const waitingPlayers: WaitingLobbyPlayer[] = Array.from(rtWaitingByClient.values())
      .filter((t) => !t.targetUsername && t.clientId !== clientId)
      .map((t) => ({
        clientId: t.clientId,
        name: t.name,
        username: t.username,
        avatarUrl: t.avatarUrl ?? null,
        grade: t.grade,
        subjectId: t.subjectId,
      }));
    return {
      status: rtWaitingByClient.has(clientId) ? 'waiting' : 'idle',
      queueCount: rtWaitingByClient.size,
      incomingInvites,
      waitingPlayers,
    };
  }

  const q = new URLSearchParams({ clientId });
  if (roomId) q.set('roomId', roomId);
  if (username) q.set('username', username);
  const res = await fetch(`/api/arena/poll?${q.toString()}`);
  if (!res.ok) throw new Error('Polling failed');
  return (await res.json()) as PollResponse;
}

export async function submitLiveArenaAnswer(params: {
  roomId: string;
  clientId: string;
  isCorrect: boolean;
  finished: boolean;
}): Promise<{ room: LiveArenaRoom }> {
  if (isSupabaseConfigured && supabase) {
    const room = rtRooms.get(params.roomId);
    if (!room) throw new Error('Room not found');
    const updated: LiveArenaRoom = {
      ...room,
      updatedAt: Date.now(),
      players: room.players.map((p) =>
        p.clientId === params.clientId
          ? {
              ...p,
              answeredCount: p.answeredCount + 1,
              score: p.score + (params.isCorrect ? 1 : 0),
              finished: p.finished || params.finished,
            }
          : p
      ),
    };
    if (updated.players.length >= 2 && updated.players.every((p) => p.finished)) {
      updated.status = 'finished';
    }
    rtRooms.set(params.roomId, updated);
    if (rtLobbyChannel) {
      await rtLobbyChannel.send({ type: 'broadcast', event: 'room_update', payload: updated });
    }
    return { room: updated };
  }

  const res = await fetch('/api/arena/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Failed to sync answer');
  return (await res.json()) as { room: LiveArenaRoom };
}

export async function leaveLiveArenaQueue(clientId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    rtWaitingByClient.delete(clientId);
    rtMatchedByClient.delete(clientId);
    if (rtLobbyChannel) {
      await rtLobbyChannel.untrack().catch(() => undefined);
    }
    return;
  }

  await fetch('/api/arena/leave', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId }),
  }).catch(() => undefined);
}
