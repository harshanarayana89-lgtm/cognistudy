import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Flame, Volume2, VolumeX, Zap } from 'lucide-react';
import { musicEngine } from '../services/musicEngine';
import type { Profile } from '../types/domain';
import { StudentAvatar } from './StudentAvatar';

interface SlideToStartGateProps {
  user: Profile;
  onUnlock: () => void;
}

export const SlideToStartGate: React.FC<SlideToStartGateProps> = ({ user, onUnlock }) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const maxTravelRef = useRef(260);

  const [dragPx, setDragPx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);

  const THUMB_SIZE = 56;
  const PADDING = 6;

  const completeUnlock = () => {
    if (unlocked) return;
    setUnlocked(true);
    setDragging(false);
    setDragPx(maxTravelRef.current);
    musicEngine.playSfx('victory');
    window.setTimeout(() => setFadingOut(true), 240);
    window.setTimeout(() => onUnlock(), 620);
  };

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (unlocked) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        measureMaxTravel();
        completeUnlock();
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [unlocked]);

  const measureMaxTravel = () => {
    const el = trackRef.current;
    if (!el) return 260;
    const travel = Math.max(120, el.clientWidth - THUMB_SIZE - PADDING * 2);
    maxTravelRef.current = travel;
    return travel;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (unlocked) return;
    const maxTravel = measureMaxTravel();
    draggingRef.current = true;
    setDragging(true);
    startXRef.current = e.clientX - dragPx;
    e.currentTarget.setPointerCapture(e.pointerId);
    musicEngine.playSfx('click');
    if (maxTravel <= 0) completeUnlock();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current || unlocked) return;
    const maxTravel = maxTravelRef.current;
    const next = Math.max(0, Math.min(maxTravel, e.clientX - startXRef.current));
    setDragPx(next);
    if (next >= maxTravel * 0.84) {
      draggingRef.current = false;
      completeUnlock();
    }
  };

  const handlePointerUp = () => {
    if (!draggingRef.current || unlocked) return;
    draggingRef.current = false;
    setDragging(false);
    if (dragPx >= maxTravelRef.current * 0.84) {
      completeUnlock();
    } else {
      setDragPx(0);
    }
  };

  const toggleVideoSound = () => {
    const nextMuted = !videoMuted;
    setVideoMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted) void videoRef.current.play().catch(() => undefined);
    }
  };

  const progressPct = maxTravelRef.current > 0 ? Math.min(1, dragPx / maxTravelRef.current) : 0;

  return (
    <div
      className={`fixed inset-0 z-50 h-[100dvh] w-screen overflow-hidden bg-slate-950 transition-all duration-400 ${
        fadingOut ? 'pointer-events-none scale-105 opacity-0' : 'opacity-100'
      }`}
    >
      {/* Full-Screen Intro Animation Video */}
      <video
        ref={videoRef}
        src={`${import.meta.env.BASE_URL}cogni-intro.mp4`}
        autoPlay
        muted={videoMuted}
        loop
        playsInline
        preload="auto"
        className="absolute inset-0 h-full w-full object-cover"
      />

      {/* Top & Bottom Contrast Gradients so HUD + Slider stay sharp over the video */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-slate-950/85 via-slate-950/40 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-slate-950 via-slate-950/85 to-transparent" />

      {/* Top Student HUD + Audio Toggle */}
      <div className="relative z-10 flex w-full items-center justify-between gap-3 px-4 pt-4 sm:px-8 sm:pt-6">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-700/60 bg-slate-950/70 px-3.5 py-2 backdrop-blur-md">
          <StudentAvatar name={user.full_name} avatarUrl={user.avatar_url} size="sm" />
          <div>
            <div className="text-xs font-bold text-white sm:text-sm">
              {user.full_name} <span className="text-slate-400">· Class {user.grade}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-orange-300">
                <Flame className="h-3 w-3" /> {user.streak_days}d Streak
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-cyan-300">
                <Zap className="h-3 w-3" /> {user.xp} XP · Lvl {user.level}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleVideoSound}
          title={videoMuted ? 'Unmute intro audio' : 'Mute intro audio'}
          aria-label={videoMuted ? 'Unmute intro animation sound' : 'Mute intro animation sound'}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-950/75 px-3.5 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:border-cyan-400 hover:text-white"
        >
          {videoMuted ? (
            <VolumeX className="h-4 w-4 text-slate-400" />
          ) : (
            <Volume2 className="h-4 w-4 text-cyan-300" />
          )}
          <span>{videoMuted ? 'Sound Off' : 'Sound On'}</span>
        </button>
      </div>

      {/* Bottom Floating Full-Width Slide-to-Start Rail */}
      <div className="absolute inset-x-0 bottom-6 z-10 mx-auto w-full max-w-lg px-4 text-center sm:bottom-10">
        <div
          ref={trackRef}
          className="relative flex h-[68px] w-full items-center overflow-hidden rounded-full border border-cyan-400/45 bg-slate-950/85 p-1.5 shadow-2xl shadow-cyan-950/60 backdrop-blur-md"
        >
          <div
            className={`pointer-events-none absolute inset-y-1.5 left-1.5 rounded-full bg-gradient-to-r from-indigo-500/45 via-cyan-500/45 to-emerald-500/55 ${
              dragging ? '' : 'transition-all duration-300'
            }`}
            style={{
              width: unlocked ? 'calc(100% - 12px)' : `${THUMB_SIZE + dragPx}px`,
            }}
          />

          <div
            className="pointer-events-none flex w-full items-center justify-center pl-10 text-xs font-bold uppercase tracking-wider sm:text-sm"
            style={{ opacity: Math.max(0, 1 - progressPct * 1.45) }}
          >
            <span className="animate-shimmer-text">
              {unlocked ? 'Command Center Unlocked!' : 'Slide to Start Studying →'}
            </span>
          </div>

          <button
            type="button"
            aria-label="Slide to start studying"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === ' ') {
                e.preventDefault();
                measureMaxTravel();
                completeUnlock();
              }
            }}
            style={{
              width: `${THUMB_SIZE}px`,
              height: `${THUMB_SIZE}px`,
              transform: `translateX(${dragPx}px)`,
            }}
            className={`relative z-10 flex shrink-0 cursor-grab touch-none items-center justify-center rounded-full shadow-lg active:cursor-grabbing focus:outline-none focus:ring-2 focus:ring-cyan-400 ${
              dragging ? '' : 'transition-transform duration-300 ease-out'
            } ${
              unlocked
                ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/40'
                : 'bg-gradient-to-br from-indigo-500 to-cyan-400 text-slate-950 shadow-indigo-500/40'
            }`}
          >
            {unlocked ? (
              <Check className="h-6 w-6 stroke-[3]" />
            ) : (
              <ArrowRight className="h-6 w-6 stroke-[2.5]" />
            )}
          </button>
        </div>

        <p className="mt-2.5 text-[11px] font-medium text-slate-300/90 drop-shadow">
          Slide right (or press Enter) to enter Class {user.grade}
        </p>
      </div>
    </div>
  );
};
