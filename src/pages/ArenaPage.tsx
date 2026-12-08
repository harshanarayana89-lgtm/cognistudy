import React, { useEffect, useMemo, useState } from 'react';
import {
  AtSign,
  Camera,
  Clock,
  Crown,
  Flame,
  Play,
  Radio,
  Sparkles,
  Timer,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { AvatarPickerModal } from '../components/AvatarPickerModal';
import { LiveArenaMatch } from '../components/LiveArenaMatch';
import { QuizEngine, type QuizResult } from '../components/QuizEngine';
import { StudentAvatar } from '../components/StudentAvatar';
import { useAuth } from '../context/AuthContext';
import { recordQuizAttempt } from '../services/dataService';
import {
  acceptLiveRoomInvite,
  challengeByUsername,
  joinLiveArenaQueue,
  pollLiveArena,
  type LiveArenaRoom,
  type WaitingLobbyPlayer,
} from '../services/liveArenaClient';
import { musicEngine } from '../services/musicEngine';
import { selectFreshQuestionSlice } from '../services/patternEngine';
import type { Question } from '../types/domain';

export const ArenaPage: React.FC = () => {
  const { user, dataset, refreshData, showToast, updateAvatar } = useAuth();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [activeMockQuestions, setActiveMockQuestions] = useState<Question[] | null>(null);
  const [duelSubjectId, setDuelSubjectId] = useState<string>(
    dataset.subjects[1]?.id || dataset.subjects[0]?.id || 'sub-sci'
  );
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [standingsScope, setStandingsScope] = useState<'class' | 'all'>('class');

  // Real-time 5-second student matchmaking state
  const [liveSession, setLiveSession] = useState<{
    clientId: string;
    subjectId: string;
    status: 'waiting' | 'matched';
    room?: LiveArenaRoom;
    queueCount?: number;
  } | null>(null);
  const [friendUsernameInput, setFriendUsernameInput] = useState('');
  const [incomingInvites, setIncomingInvites] = useState<LiveArenaRoom[]>([]);
  const [waitingPlayers, setWaitingPlayers] = useState<WaitingLobbyPlayer[]>([]);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [searchingLive, setSearchingLive] = useState(false);

  // Poll incoming live challenges & real waiting lobby players while in lobby
  useEffect(() => {
    if (!user?.username || liveSession || activeMockQuestions) return;
    let active = true;
    const pollInvites = async () => {
      try {
        const res = await pollLiveArena(`lobby-${user.id}`, undefined, user.username);
        if (!active) return;
        if (res.incomingInvites) setIncomingInvites(res.incomingInvites);
        if (res.waitingPlayers) setWaitingPlayers(res.waitingPlayers);
      } catch {
        // ignore background poll failures
      }
    };
    void pollInvites();
    const timer = window.setInterval(pollInvites, 2500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [activeMockQuestions, liveSession, user?.id, user?.username]);

  if (!user) return null;

  const realStudents = useMemo(() => {
    const base = dataset.profiles.filter(
      (p) => !p.is_blocked && (p.role === 'student' || p.id === user.id)
    );
    const scoped =
      standingsScope === 'class' ? base.filter((p) => p.grade === user.grade) : base;
    return scoped.sort((a, b) => b.xp - a.xp);
  }, [dataset.profiles, standingsScope, user.grade, user.id]);

  const gradeChapters = useMemo(
    () => dataset.chapters.filter((c) => c.grade === user.grade && c.is_published),
    [dataset.chapters, user.grade]
  );

  const gradeSubjects = useMemo(
    () => dataset.subjects.filter((sub) => gradeChapters.some((c) => c.subject_id === sub.id)),
    [dataset.subjects, gradeChapters]
  );

  const pickSubjectQuestionIds = (subjectId: string): string[] => {
    const subChapters = new Set(
      gradeChapters.filter((c) => c.subject_id === subjectId).map((c) => c.id)
    );
    const pool = dataset.questions.filter(
      (q) =>
        subChapters.has(q.chapter_id) &&
        q.question_type !== 'fill_blank' &&
        q.question_type !== 'code_fix' &&
        q.question_type !== 'true_false'
    );
    const mcqAll = dataset.questions.filter(
      (q) =>
        q.question_type !== 'fill_blank' &&
        q.question_type !== 'code_fix' &&
        q.question_type !== 'true_false'
    );
    const fallbackPool = pool.length >= 4 ? pool : mcqAll;
    return selectFreshQuestionSlice(
      fallbackPool,
      user.id,
      4,
      `duel-${subjectId}-${Date.now()}`
    ).map((q) => q.id);
  };

  const makeLiveClientId = () =>
    `${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const handleFindLiveMatch = async (overrideSubjectId?: string) => {
    const targetSubId = overrideSubjectId || duelSubjectId;
    setDuelSubjectId(targetSubId);
    setMatchError(null);
    setSearchingLive(true);
    musicEngine.playSfx('click');
    const clientId = makeLiveClientId();
    const questionIds = pickSubjectQuestionIds(targetSubId);
    try {
      const res = await joinLiveArenaQueue({
        clientId,
        name: user.full_name,
        username: user.username,
        avatarUrl: user.avatar_url,
        grade: user.grade,
        level: user.level,
        subjectId: targetSubId,
        questionIds,
      });
      setActiveMockQuestions(null);
      setLiveSession({
        clientId,
        subjectId: targetSubId,
        status: res.status === 'matched' ? 'matched' : 'waiting',
        room: res.room,
        queueCount: res.queueCount ?? 1,
      });
    } catch (err) {
      setMatchError(
        err instanceof Error
          ? err.message
          : 'Live matchmaking relay unavailable on this host.'
      );
    } finally {
      setSearchingLive(false);
    }
  };

  const handleChallengeFriendUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTarget = friendUsernameInput.trim().replace(/^@/, '').toLowerCase();
    if (!cleanTarget) return;
    setMatchError(null);
    setSearchingLive(true);
    musicEngine.playSfx('click');
    const clientId = makeLiveClientId();
    const questionIds = pickSubjectQuestionIds(duelSubjectId);
    try {
      const res = await challengeByUsername({
        clientId,
        name: user.full_name,
        username: user.username,
        avatarUrl: user.avatar_url,
        grade: user.grade,
        level: user.level,
        subjectId: duelSubjectId,
        questionIds,
        targetUsername: cleanTarget,
      });
      setFriendUsernameInput('');
      setActiveMockQuestions(null);
      setLiveSession({
        clientId,
        subjectId: res.room?.subjectId || duelSubjectId,
        status: res.status === 'matched' ? 'matched' : 'waiting',
        room: res.room,
        queueCount: res.status === 'matched' ? 2 : 1,
      });
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Could not connect to friend username.');
    } finally {
      setSearchingLive(false);
    }
  };

  const handleAcceptLiveInvite = async (inviteRoom: LiveArenaRoom) => {
    setMatchError(null);
    setSearchingLive(true);
    musicEngine.playSfx('click');
    const clientId = makeLiveClientId();
    try {
      const res = await acceptLiveRoomInvite({
        roomId: inviteRoom.roomId,
        clientId,
        name: user.full_name,
        username: user.username,
        avatarUrl: user.avatar_url,
        level: user.level,
      });
      setActiveMockQuestions(null);
      setLiveSession({
        clientId,
        subjectId: res.room?.subjectId || duelSubjectId,
        status: 'matched',
        room: res.room,
        queueCount: 2,
      });
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Challenge expired.');
    } finally {
      setSearchingLive(false);
    }
  };

  const startMockTest = () => {
    musicEngine.playSfx('click');
    const chapterIds =
      selectedSubjectId === 'all'
        ? new Set(gradeChapters.map((c) => c.id))
        : new Set(
            gradeChapters
              .filter((c) => c.subject_id === selectedSubjectId)
              .map((c) => c.id)
          );
    const pool = dataset.questions.filter(
      (q) =>
        chapterIds.has(q.chapter_id) &&
        q.question_type !== 'fill_blank' &&
        q.question_type !== 'code_fix' &&
        q.question_type !== 'true_false'
    );
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 8);
    setLiveSession(null);
    setActiveMockQuestions(shuffled);
  };

  const handleMockComplete = async (res: QuizResult) => {
    await recordQuizAttempt({
      userId: user.id,
      chapterId: null,
      subjectId: selectedSubjectId === 'all' ? null : selectedSubjectId,
      mode: 'mock',
      score: res.score,
      total: res.total,
      xpEarned: res.xpEarned,
      durationSec: res.durationSec,
    });
    await refreshData();
    showToast(`Mock Test recorded! +${res.xpEarned} XP`);
  };

  const handleLiveMatchFinish = async (result: {
    score: number;
    total: number;
    xpEarned: number;
    durationSec: number;
    opponentName: string;
    won: boolean;
  }) => {
    if (!liveSession) return;
    await recordQuizAttempt({
      userId: user.id,
      chapterId: null,
      subjectId: liveSession.subjectId,
      mode: 'duel',
      score: result.score,
      total: result.total,
      xpEarned: result.xpEarned,
      durationSec: result.durationSec,
    });
    await refreshData();
    showToast(
      result.won
        ? `Live 5s Duel Won vs ${result.opponentName}! +${result.xpEarned} XP`
        : `Live 5s Duel Complete! +${result.xpEarned} XP`
    );
  };

  const subjectById = new Map(dataset.subjects.map((s) => [s.id, s]));

  return (
    <div className="animate-stage-enter space-y-6">
      {/* Header Banner */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5 sm:p-6">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-rose-800/60 bg-rose-950/40 px-2.5 py-1 text-[11px] font-bold text-rose-400">
            <Radio className="h-3 w-3 animate-pulse" /> Real-Time Student Arena · Zero Bots
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
            Live 5s Speed Duels &amp; CBSE Mocks
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Challenge real Class {user.grade} students head-to-head with 5 seconds per question, or run a solo timed sprint.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAvatarModalOpen(true)}
          className="inline-flex items-center gap-3 rounded-xl border border-[#262934] bg-[#181B24] px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-[#1F2330]"
        >
          <StudentAvatar name={user.full_name} avatarUrl={user.avatar_url} size="sm" />
          <div className="text-left">
            <div className="font-bold text-zinc-100">{user.full_name}</div>
            <div className="inline-flex items-center gap-1 text-[11px] text-[#8E9BFF]">
              <Camera className="h-3 w-3" /> Change Profile Photo
            </div>
          </div>
        </button>
      </div>

      {/* Live 5s Match Flow */}
      {liveSession && (
        <LiveArenaMatch
          user={user}
          clientId={liveSession.clientId}
          subjectName={subjectById.get(liveSession.subjectId)?.name || 'Science'}
          initialStatus={liveSession.status}
          initialRoom={liveSession.room}
          initialQueueCount={liveSession.queueCount}
          allQuestions={dataset.questions}
          onFinishMatch={handleLiveMatchFinish}
          onExit={() => setLiveSession(null)}
        />
      )}

      {/* Active Timed Mock Runner */}
      {activeMockQuestions && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-zinc-100">
              Timed CBSE Mock Test
            </h2>
            <button
              type="button"
              onClick={() => setActiveMockQuestions(null)}
              className="rounded-lg border border-[#262934] bg-[#13151B] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-[#1C202B]"
            >
              Exit Mock Test
            </button>
          </div>
          <QuizEngine
            questions={activeMockQuestions}
            mode="mock"
            title={`Timed CBSE Class ${user.grade} Mock`}
            timeLimitSec={300}
            onComplete={handleMockComplete}
          />
        </div>
      )}

      {/* Lobby */}
      {!liveSession && !activeMockQuestions && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Real-Time 5-Second Student Matchmaking */}
            <div className="paper-card space-y-5 rounded-xl p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl border border-rose-800/60 bg-rose-950/40 p-2.5 text-rose-400">
                    <Radio className="h-5 w-5 animate-pulse" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-zinc-100">
                      Live 1v1 Battle (5s / Q)
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Identical NCERT questions · Winner gets +50 bonus XP
                    </p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 rounded-md border border-rose-800/60 bg-rose-950/40 px-2.5 py-1 text-[11px] font-bold text-rose-400">
                  <Timer className="h-3.5 w-3.5" /> 5.0s timer
                </div>
              </div>

              {/* Interactive Subject Selector Pills */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-zinc-400">
                  <span>Pick Battle Subject (Class {user.grade})</span>
                  <span className="text-[11px] font-semibold text-rose-400">4 Rapid Questions</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {gradeSubjects.map((sub) => {
                    const active = duelSubjectId === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          musicEngine.playSfx('click');
                          setDuelSubjectId(sub.id);
                        }}
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                          active
                            ? 'border-rose-600 bg-rose-950/40 text-rose-200'
                            : 'border-[#262934] bg-[#13151B] text-zinc-300 hover:bg-[#1C202B]'
                        }`}
                      >
                        {sub.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {matchError && (
                <div className="rounded-lg border border-rose-800/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
                  {matchError}
                </div>
              )}

              {incomingInvites.length > 0 && (
                <div className="space-y-2 rounded-xl border border-emerald-800/60 bg-emerald-950/35 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    Incoming Live Challenge for @{user.username}!
                  </div>
                  {incomingInvites.map((inv) => {
                    const sender = inv.players[0];
                    const subName = subjectById.get(inv.subjectId)?.name || 'Quiz';
                    return (
                      <div key={inv.roomId} className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <StudentAvatar name={sender.name} avatarUrl={sender.avatarUrl} size="sm" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-zinc-100">
                              {sender.name} (@{sender.username})
                            </div>
                            <div className="text-[11px] text-emerald-400">{subName} · 5s / Q</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleAcceptLiveInvite(inv)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <Zap className="h-3.5 w-3.5" /> Accept
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                disabled={searchingLive}
                onClick={() => void handleFindLiveMatch()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
              >
                <Radio className="h-4 w-4" /> Find Real Opponent Now ({subjectById.get(duelSubjectId)?.name || 'Quiz'})
              </button>

              {/* Challenge / Join Friend by @Username */}
              <form
                onSubmit={handleChallengeFriendUsername}
                className="space-y-2 border-t border-[#262934] pt-3.5"
              >
                <label className="block text-[11px] font-semibold text-zinc-400">
                  Direct Invite by Friend&apos;s @Username (yours:{' '}
                  <span className="font-mono text-zinc-100">@{user.username}</span>)
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <AtSign className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                    <input
                      value={friendUsernameInput}
                      onChange={(e) => setFriendUsernameInput(e.target.value)}
                      placeholder="Enter friend’s @username..."
                      className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] py-2 pl-8 pr-3 text-xs text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!friendUsernameInput.trim() || searchingLive}
                    className="shrink-0 rounded-lg bg-[#6D7BFF] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#5B69F0] disabled:opacity-50"
                  >
                    Challenge / Join
                  </button>
                </div>
              </form>
            </div>

            {/* Solo Timed CBSE Mock Test */}
            <div className="paper-card flex flex-col justify-between space-y-5 rounded-xl p-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl border border-[#2E3556] bg-[#1D2136] p-2.5 text-[#8E9BFF]">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-zinc-100">Timed Mock Sprint</h2>
                      <p className="text-xs text-zinc-400">
                        Solo Class {user.grade} New NCERT exam check · 5-minute clock
                      </p>
                    </div>
                  </div>
                  <span className="rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-1 text-[11px] font-bold text-[#8E9BFF]">
                    8 Questions
                  </span>
                </div>

                <div>
                  <div className="mb-2 text-xs font-medium text-zinc-400">Choose Mock Scope</div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => {
                        musicEngine.playSfx('click');
                        setSelectedSubjectId('all');
                      }}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                        selectedSubjectId === 'all'
                          ? 'border-[#6D7BFF] bg-[#1D2136] text-indigo-200'
                          : 'border-[#262934] bg-[#13151B] text-zinc-300 hover:bg-[#1C202B]'
                      }`}
                    >
                      All Subjects Mix
                    </button>
                    {gradeSubjects.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          musicEngine.playSfx('click');
                          setSelectedSubjectId(sub.id);
                        }}
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                          selectedSubjectId === sub.id
                            ? 'border-[#6D7BFF] bg-[#1D2136] text-indigo-200'
                            : 'border-[#262934] bg-[#13151B] text-zinc-300 hover:bg-[#1C202B]'
                        }`}
                      >
                        {sub.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#262934] bg-[#181B24] p-3 text-center text-xs">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">Combo Bonus</div>
                    <div className="mt-0.5 flex items-center justify-center gap-1 font-bold text-amber-400">
                      <Flame className="h-3.5 w-3.5 text-amber-400" /> Up to 2x XP
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">Mistakes</div>
                    <div className="mt-0.5 font-bold text-[#8E9BFF]">Auto-Tracked</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">Keyboard</div>
                    <div className="mt-0.5 font-bold text-emerald-400">Keys 1–4</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startMockTest}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#6D7BFF] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#5B69F0]"
                >
                  <Play className="h-4 w-4 fill-current" /> Start Timed Mock Test
                </button>
              </div>
            </div>
          </div>

          {/* Live Online Queue + Real Standings (Zero Dummy Opponents) */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Real-Time Waiting Students */}
            <div className="paper-card rounded-xl p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
                  <Users className="h-5 w-5 text-[#8E9BFF]" /> Real Students Searching Live
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-0.5 text-[11px] font-bold text-[#8E9BFF]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#6D7BFF] animate-ping" />
                  {waitingPlayers.length} online
                </span>
              </div>

              <div className="mt-4">
                {waitingPlayers.length === 0 ? (
                  <div className="space-y-2 rounded-xl border border-dashed border-[#2E3340] bg-[#181B24] p-6 text-center">
                    <Sparkles className="mx-auto h-6 w-6 text-zinc-500" />
                    <div className="text-sm font-semibold text-zinc-200">
                      No other students in queue right now
                    </div>
                    <p className="mx-auto max-w-sm text-xs leading-relaxed text-zinc-400">
                      Only real active players appear here (no bots or fake students). Start{' '}
                      <span className="font-semibold text-rose-400">Find Real Opponent Now</span> or
                      share <span className="font-mono text-zinc-100">@{user.username}</span> with a
                      classmate!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {waitingPlayers.map((wp) => {
                      const subName = subjectById.get(wp.subjectId)?.name || 'Science';
                      return (
                        <div
                          key={wp.clientId}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#262934] bg-[#181B24] p-3.5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <StudentAvatar name={wp.name} avatarUrl={wp.avatarUrl} size="sm" />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-bold text-zinc-100">{wp.name}</div>
                              <div className="text-xs text-[#8E9BFF]">
                                @{wp.username} · Class {wp.grade} · {subName}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleFindLiveMatch(wp.subjectId)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                          >
                            <Zap className="h-3.5 w-3.5" /> Battle Now
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Real Standings */}
            <div className="paper-card rounded-xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
                  <Trophy className="h-5 w-5 text-amber-500" /> Standings
                </h2>
                <div className="inline-flex rounded-lg border border-[#262934] bg-[#1A1D26] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setStandingsScope('class')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      standingsScope === 'class'
                        ? 'bg-[#13151B] text-zinc-100'
                        : 'text-zinc-400'
                    }`}
                  >
                    Class {user.grade}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStandingsScope('all')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      standingsScope === 'all'
                        ? 'bg-[#13151B] text-zinc-100'
                        : 'text-zinc-400'
                    }`}
                  >
                    All Classes
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {realStudents.map((s, idx) => (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                      s.id === user.id
                        ? 'border-[#2E3556] bg-[#1D2136]'
                        : 'border-[#262934] bg-[#181B24]/70'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#262934] text-xs font-bold text-zinc-200">
                        {idx === 0 ? <Crown className="h-3.5 w-3.5 text-amber-400" /> : idx + 1}
                      </span>
                      <StudentAvatar name={s.full_name} avatarUrl={s.avatar_url} size="sm" />
                      <div>
                        <div className="text-sm font-semibold text-zinc-100">
                          {s.full_name}{' '}
                          {s.id === user.id && (
                            <span className="text-xs font-bold text-[#8E9BFF]">(You)</span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400">
                          @{s.username} · Class {s.grade} · {s.section}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-[#8E9BFF]">{s.xp} XP</div>
                      <div className="text-[11px] text-zinc-400">Level {s.level}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {avatarModalOpen && (
        <AvatarPickerModal
          currentName={user.full_name}
          currentAvatar={user.avatar_url}
          onSave={updateAvatar}
          onClose={() => setAvatarModalOpen(false)}
        />
      )}
    </div>
  );
};
