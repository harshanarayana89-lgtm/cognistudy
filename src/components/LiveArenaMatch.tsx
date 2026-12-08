import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Radio,
  RotateCcw,
  Swords,
  Trophy,
  WifiOff,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  leaveLiveArenaQueue,
  pollLiveArena,
  submitLiveArenaAnswer,
  type LiveArenaRoom,
} from '../services/liveArenaClient';
import { musicEngine } from '../services/musicEngine';
import type { Profile, Question } from '../types/domain';
import { StudentAvatar } from './StudentAvatar';

const PER_QUESTION_MS = 5000;

interface LiveArenaMatchProps {
  user: Profile;
  clientId: string;
  subjectName: string;
  initialStatus: 'waiting' | 'matched';
  initialRoom?: LiveArenaRoom;
  initialQueueCount?: number;
  allQuestions: Question[];
  onFinishMatch: (result: {
    score: number;
    total: number;
    xpEarned: number;
    durationSec: number;
    opponentName: string;
    won: boolean;
  }) => Promise<void>;
  onExit: () => void;
}

export const LiveArenaMatch: React.FC<LiveArenaMatchProps> = ({
  user,
  clientId,
  subjectName,
  initialStatus,
  initialRoom,
  initialQueueCount = 1,
  allQuestions,
  onFinishMatch,
  onExit,
}) => {
  const [phase, setPhase] = useState<'connecting' | 'vs_splash' | 'playing' | 'results'>(
    initialStatus === 'matched' ? 'vs_splash' : 'connecting'
  );
  const [room, setRoom] = useState<LiveArenaRoom | undefined>(initialRoom);
  const [queueCount, setQueueCount] = useState(initialQueueCount);
  const [waitSec, setWaitSec] = useState(0);
  const [relayError, setRelayError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Gameplay state
  const [qIdx, setQIdx] = useState(0);
  const [msLeft, setMsLeft] = useState(PER_QUESTION_MS);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [myScore, setMyScore] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [recorded, setRecorded] = useState(false);
  const matchStartRef = useRef(Date.now());
  const lastTickSecRef = useRef<number>(5);

  const questionMap = useMemo(
    () => new Map(allQuestions.map((q) => [q.id, q])),
    [allQuestions]
  );

  const matchQuestions = useMemo(() => {
    const ids = room?.questionIds ?? [];
    const resolved = ids
      .map((id) => questionMap.get(id))
      .filter((q): q is Question => Boolean(q));
    return resolved.length > 0 ? resolved : allQuestions.slice(0, 4);
  }, [allQuestions, questionMap, room?.questionIds]);

  const opponent = room?.players.find((p) => p.clientId !== clientId) || null;

  // Poll live matchmaking server during connecting, gameplay, and results
  useEffect(() => {
    let active = true;
    const interval = window.setInterval(async () => {
      try {
        const res = await pollLiveArena(clientId, room?.roomId);
        if (!active) return;
        setRelayError(null);
        if (typeof res.queueCount === 'number') setQueueCount(res.queueCount);
        if (res.room) {
          setRoom(res.room);
          if (res.room.status === 'matched' && phase === 'connecting') {
            setPhase('vs_splash');
          }
        }
      } catch {
        if (active) setRelayError('Live matchmaking server unreachable — retry or check network.');
      }
    }, 900);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [clientId, phase, room?.roomId]);

  // Clean up matchmaking ticket if unmounted while still waiting
  useEffect(() => {
    return () => {
      void leaveLiveArenaQueue(clientId);
      musicEngine.playScene('idle');
    };
  }, [clientId]);

  // Connecting wait timer
  useEffect(() => {
    if (phase !== 'connecting') return;
    const t = window.setInterval(() => setWaitSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  // 2-second VS splash before Q1 starts
  useEffect(() => {
    if (phase !== 'vs_splash') return;
    musicEngine.playScene('boss');
    const t = window.setTimeout(() => {
      matchStartRef.current = Date.now();
      setMsLeft(PER_QUESTION_MS);
      setPhase('playing');
    }, 2000);
    return () => window.clearTimeout(t);
  }, [phase]);

  // Strict 5.0-second per-question countdown
  useEffect(() => {
    if (phase !== 'playing') return;
    if (selectedOpt !== null || timedOut) return;

    const startedAt = Date.now();
    lastTickSecRef.current = 5;
    const tick = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, PER_QUESTION_MS - elapsed);
      setMsLeft(remaining);
      const secCeil = Math.ceil(remaining / 1000);
      if (secCeil <= 2 && secCeil >= 1 && secCeil < lastTickSecRef.current) {
        lastTickSecRef.current = secCeil;
        musicEngine.playSfx('tick');
      }
      if (remaining === 0) {
        window.clearInterval(tick);
        handleLockAnswer(-1, true);
      }
    }, 80);

    return () => window.clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, qIdx, selectedOpt, timedOut]);

  const handleLockAnswer = (optIdx: number, isTimeout = false) => {
    if (selectedOpt !== null || timedOut) return;
    const currentQ = matchQuestions[qIdx];
    const isCorrect = !isTimeout && optIdx === currentQ.correct_index;
    musicEngine.playSfx(isCorrect ? 'correct' : 'wrong');
    const nextScore = myScore + (isCorrect ? 1 : 0);
    const nextXp = xpEarned + (isCorrect ? 25 : 0);
    const isLast = qIdx + 1 >= matchQuestions.length;

    if (isTimeout) setTimedOut(true);
    else setSelectedOpt(optIdx);
    setMyScore(nextScore);
    setXpEarned(nextXp);

    if (room?.roomId) {
      void submitLiveArenaAnswer({
        roomId: room.roomId,
        clientId,
        isCorrect,
        finished: isLast,
      })
        .then((res) => setRoom(res.room))
        .catch(() => undefined);
    }

    window.setTimeout(() => {
      if (isLast) {
        setPhase('results');
        const total = matchQuestions.length;
        const durationSec = Math.max(1, Math.round((Date.now() - matchStartRef.current) / 1000));
        const oppScore = opponent?.score ?? 0;
        const won = nextScore > oppScore;
        musicEngine.playScene(won ? 'victory' : 'idle');
        if (!recorded) {
          setRecorded(true);
          void onFinishMatch({
            score: nextScore,
            total,
            xpEarned: nextXp + (won ? 50 : 25),
            durationSec,
            opponentName: opponent?.name || 'Classmate',
            won,
          });
        }
      } else {
        setQIdx((i) => i + 1);
        setSelectedOpt(null);
        setTimedOut(false);
        setMsLeft(PER_QUESTION_MS);
      }
    }, 1100);
  };

  const handleCancel = async () => {
    await leaveLiveArenaQueue(clientId);
    onExit();
  };

  // 1. CONNECTING SCREEN
  if (phase === 'connecting') {
    return (
      <div className="paper-card mx-auto max-w-2xl space-y-6 rounded-xl p-6 text-center sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-md border border-[#2E3556] bg-[#1D2136] px-3 py-1 text-xs font-bold text-[#8E9BFF]">
          <Radio className="h-3.5 w-3.5 animate-pulse" />
          Live Student Matchmaking · Class {user.grade} {subjectName}
        </div>

        {/* Dual Avatar Radar Connection */}
        <div className="flex items-center justify-center gap-6 py-4 sm:gap-10">
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <span className="absolute -inset-2 animate-ping rounded-full bg-[#6D7BFF]/20" />
              <StudentAvatar name={user.full_name} avatarUrl={user.avatar_url} size="xl" />
            </div>
            <div className="text-sm font-bold text-zinc-100">{user.full_name}</div>
            <span className="rounded-md bg-[#1D2136] px-2.5 py-0.5 text-[11px] font-semibold text-[#8E9BFF]">
              You · Lvl {user.level}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <Loader2 className="h-7 w-7 animate-spin text-rose-400" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              {waitSec}s
            </span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-[#2E3340] bg-[#181B24] text-zinc-500">
              <Swords className="h-8 w-8 animate-pulse text-rose-500" />
            </div>
            <div className="text-sm font-bold text-zinc-300">Finding Opponent...</div>
            <span className="rounded-md bg-[#1A1D26] px-2.5 py-0.5 text-[11px] text-zinc-400">
              {queueCount} real student(s) in queue
            </span>
          </div>
        </div>

        <p className="mx-auto max-w-md text-xs leading-relaxed text-zinc-400">
          {room?.targetUsername ? (
            <>
              Connecting to <span className="font-bold text-amber-400">@{room.targetUsername}</span>!
              Tell them to open <span className="font-semibold text-[#8E9BFF]">/arena</span> and enter{' '}
              <span className="font-bold text-zinc-100">@{user.username}</span> (or tap Accept).
            </>
          ) : (
            <>
              Waiting for another real student on the site (or a 2nd phone / browser tab on{' '}
              <span className="font-semibold text-[#8E9BFF]">/arena</span>) in Class {user.grade}{' '}
              <span className="font-semibold text-zinc-100">{subjectName}</span>. Each question gives{' '}
              <span className="font-bold text-rose-400">5 seconds</span> to answer!
            </>
          )}
        </p>

        <div className="mx-auto flex max-w-sm items-center justify-between gap-2 rounded-xl border border-amber-800/60 bg-amber-950/35 px-4 py-3 text-xs">
          <div className="text-left">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Your Arena Username
            </div>
            <div className="font-mono text-base font-extrabold text-zinc-100">
              @{user.username}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(user.username);
              setCopiedCode(true);
              window.setTimeout(() => setCopiedCode(false), 2000);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            <Copy className="h-3.5 w-3.5" /> {copiedCode ? 'Copied!' : 'Copy @Username'}
          </button>
        </div>

        {relayError && (
          <div className="inline-flex items-center gap-2 rounded-lg border border-rose-800/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
            <WifiOff className="h-3.5 w-3.5" /> {relayError}
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={() => void handleCancel()}
            className="rounded-lg border border-[#262934] bg-[#13151B] px-5 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-[#1C202B]"
          >
            Cancel &amp; Back to Lobby
          </button>
        </div>
      </div>
    );
  }

  // 2. OPPONENT FOUND VS SPLASH
  if (phase === 'vs_splash' && opponent) {
    return (
      <div className="paper-card mx-auto max-w-2xl space-y-6 rounded-xl border-rose-800/60 p-8 text-center">
        <div className="inline-flex items-center gap-1.5 rounded-md bg-emerald-950/35 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
          <Zap className="h-3.5 w-3.5" /> Opponent Connected! Get Ready (5s / Q)
        </div>

        <div className="flex items-center justify-center gap-6 sm:gap-12">
          <div className="flex flex-col items-center gap-2">
            <StudentAvatar name={user.full_name} avatarUrl={user.avatar_url} size="xl" />
            <div className="font-display text-base font-bold text-zinc-100">{user.full_name}</div>
            <div className="text-xs text-[#8E9BFF]">@{user.username}</div>
          </div>

          <div className="font-display text-3xl font-black text-rose-400">VS</div>

          <div className="flex flex-col items-center gap-2">
            <StudentAvatar name={opponent.name} avatarUrl={opponent.avatarUrl} size="xl" />
            <div className="font-display text-base font-bold text-zinc-100">{opponent.name}</div>
            <div className="text-xs text-rose-400">@{opponent.username}</div>
          </div>
        </div>
      </div>
    );
  }

  // 3. RESULTS SCREEN
  if (phase === 'results') {
    const oppScore = opponent?.score ?? 0;
    const myWon = myScore > oppScore;
    const isTie = myScore === oppScore;

    return (
      <div className="paper-card mx-auto max-w-2xl space-y-6 rounded-xl p-6 text-center sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-md border border-amber-800/60 bg-amber-950/35 px-3 py-1 text-xs font-bold text-amber-300">
          <Trophy className="h-4 w-4 text-amber-400" />
          {myWon ? 'VICTORY!' : isTie ? 'NECK-AND-NECK DRAW!' : 'GOOD FIGHT!'}
        </div>

        <h2 className="font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
          {myWon
            ? `You defeated ${opponent?.name || 'your opponent'}!`
            : isTie
            ? `Tied ${myScore} – ${oppScore} with ${opponent?.name || 'opponent'}`
            : `${opponent?.name || 'Opponent'} took this round!`}
        </h2>

        <div className="grid grid-cols-2 gap-4 rounded-xl border border-[#262934] bg-[#181B24] p-5">
          <div className="flex flex-col items-center gap-2 border-r border-[#262934] pr-2">
            <StudentAvatar name={user.full_name} avatarUrl={user.avatar_url} size="lg" />
            <div className="text-xs font-semibold text-[#8E9BFF]">{user.full_name} (You)</div>
            <div className="font-display text-3xl font-extrabold text-zinc-100">
              {myScore} / {matchQuestions.length}
            </div>
          </div>
          <div className="flex flex-col items-center gap-2 pl-2">
            <StudentAvatar
              name={opponent?.name || 'Opponent'}
              avatarUrl={opponent?.avatarUrl}
              size="lg"
            />
            <div className="text-xs font-semibold text-rose-400">
              {opponent?.name || 'Opponent'}
              {opponent && !opponent.finished ? ' (finishing...)' : ''}
            </div>
            <div className="font-display text-3xl font-extrabold text-zinc-100">
              {oppScore} / {matchQuestions.length}
            </div>
          </div>
        </div>

        <div className="text-sm font-semibold text-emerald-400">
          Earned +{xpEarned + (myWon ? 50 : 25)} XP toward Class {user.grade} Rank!
        </div>

        <button
          type="button"
          onClick={() => void handleCancel()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#6D7BFF] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#5B69F0]"
        >
          <RotateCcw className="h-4 w-4" /> Back to Arena Lobby
        </button>
      </div>
    );
  }

  // 4. LIVE 5-SECOND QUESTION RACE
  const q = matchQuestions[qIdx];
  const secFloat = (msLeft / 1000).toFixed(1);
  const timerPct = Math.round((msLeft / PER_QUESTION_MS) * 100);
  const answered = selectedOpt !== null || timedOut;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Live VS Scoreboard + 5s Timer Header */}
      <div className="paper-card space-y-3 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <StudentAvatar name={user.full_name} avatarUrl={user.avatar_url} size="md" />
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-zinc-100">{user.full_name}</div>
              <div className="text-xs font-extrabold text-[#8E9BFF]">Score: {myScore}</div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Q {qIdx + 1} / {matchQuestions.length}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-3 py-0.5 font-mono text-sm font-black ${
                msLeft <= 1500
                  ? 'animate-pulse border-rose-700/70 bg-rose-950/40 text-rose-400'
                  : msLeft <= 2800
                  ? 'border-amber-700/70 bg-amber-950/35 text-amber-300'
                  : 'border-emerald-700/70 bg-emerald-950/35 text-emerald-300'
              }`}
            >
              <Clock className="h-3.5 w-3.5" /> {secFloat}s
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-2.5 text-right">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-zinc-100">
                {opponent?.name || 'Opponent'}
              </div>
              <div className="text-xs font-extrabold text-rose-400">
                Score: {opponent?.score ?? 0}
              </div>
              <div className="mt-1 flex justify-end gap-1" title="Opponent live progress">
                {matchQuestions.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 w-3 rounded-full transition-colors ${
                      i < (opponent?.answeredCount ?? 0) ? 'bg-rose-600' : 'bg-[#262934]'
                    }`}
                  />
                ))}
              </div>
            </div>
            <StudentAvatar
              name={opponent?.name || 'Opponent'}
              avatarUrl={opponent?.avatarUrl}
              size="md"
            />
          </div>
        </div>

        {/* 5-Second Progress Bar */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#262934]">
          <div
            className={`h-full transition-all duration-75 ${
              msLeft <= 1500
                ? 'bg-rose-600'
                : msLeft <= 2800
                ? 'bg-amber-500'
                : 'bg-emerald-600'
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div className="paper-card space-y-5 rounded-xl p-6">
        <h3 className="font-display text-lg font-bold text-zinc-100 sm:text-xl">{q.prompt}</h3>

        <div className="space-y-2.5">
          {q.options.map((opt, idx) => {
            const isCorrectOpt = idx === q.correct_index;
            const isChosen = selectedOpt === idx;

            let style =
              'border-[#262934] bg-[#13151B] text-zinc-200 hover:border-[#6D7BFF]/60 hover:bg-[#1D2136]/60';
            if (answered) {
              if (isCorrectOpt) {
                style = 'border-emerald-500 bg-emerald-950/35 text-emerald-100';
              } else if (isChosen) {
                style = 'border-rose-500 bg-rose-950/40 text-rose-100';
              } else {
                style = 'border-[#262934] bg-[#181B24] text-zinc-500';
              }
            }

            return (
              <button
                key={`${q.id}-${idx}`}
                type="button"
                disabled={answered}
                onClick={() => handleLockAnswer(idx)}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${style}`}
              >
                <span>{opt}</span>
                {answered && isCorrectOpt && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                )}
                {answered && isChosen && !isCorrectOpt && (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                )}
              </button>
            );
          })}
        </div>

        {timedOut && (
          <div className="rounded-lg border border-rose-800/60 bg-rose-950/40 px-4 py-2 text-xs font-semibold text-rose-300">
            Time’s up (5s)! Moving to next question...
          </div>
        )}
      </div>
    </div>
  );
};
