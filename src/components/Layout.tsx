import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Bot,
  ChevronRight,
  Compass,
  Download,
  FileText,
  Flame,
  Home,
  LogOut,
  Menu,
  MessageSquarePlus,
  Music,
  Pause,
  Play,
  SkipForward,
  Smartphone,
  Sparkles,
  Stethoscope,
  Swords,
  Trash2,
  TrendingUp,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MOTIVATION_TRACKS, musicEngine } from '../services/musicEngine';
import {
  getInstallPrompt,
  isPwaInstalled,
  subscribePwaInstall,
  triggerPwaInstall,
} from '../services/pwaInstall';
import { submitStudentFeedback, trackUserHeartbeat } from '../services/telemetryService';
import { computeRank } from '../types/domain';
import { CogniLogo } from './CogniLogo';
import { SlideToStartGate } from './SlideToStartGate';
import { StudentAvatar } from './StudentAvatar';

const getSlideSessionKey = (userId: string) => `cognistudy_v2_slide_started_v2_${userId}`;

export const Layout: React.FC = () => {
  const { user, toastMessage, showToast, signOut, deleteAccount } = useAuth();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [installPromptReady, setInstallPromptReady] = useState<boolean>(() =>
    Boolean(getInstallPrompt())
  );
  const [installHintText, setInstallHintText] = useState<string | null>(null);
  const [slideStarted, setSlideStarted] = useState<boolean>(() => {
    if (!user?.id) return false;
    try {
      return sessionStorage.getItem(getSlideSessionKey(user.id)) === '1';
    } catch {
      return false;
    }
  });
  const [soundMuted, setSoundMuted] = useState(() => musicEngine.isMuted());
  const [musicPlaying, setMusicPlaying] = useState(() => musicEngine.isPlaying());
  const [activeTrackId, setActiveTrackId] = useState(() => musicEngine.getTrack());
  const [trackPref, setTrackPref] = useState(() => musicEngine.getTrackPreference());
  const [musicVol, setMusicVol] = useState(() => musicEngine.getVolume());

  const userGrade = user?.grade ?? 9;

  useEffect(() => {
    setInstallPromptReady(Boolean(getInstallPrompt()));
    return subscribePwaInstall(() => {
      setInstallPromptReady(Boolean(getInstallPrompt()));
    });
  }, []);

  useEffect(() => {
    return musicEngine.subscribe(() => {
      setSoundMuted(musicEngine.isMuted());
      setMusicPlaying(musicEngine.isPlaying());
      setActiveTrackId(musicEngine.getTrack());
      setTrackPref(musicEngine.getTrackPreference());
      setMusicVol(musicEngine.getVolume());
    });
  }, []);

  useEffect(() => {
    document.title = `cogni · Class ${userGrade} · 1-on-1 NCERT Tutor`;
  }, [userGrade]);

  useEffect(() => {
    if (!user?.id) return;
    try {
      setSlideStarted(sessionStorage.getItem(getSlideSessionKey(user.id)) === '1');
    } catch {
      setSlideStarted(false);
    }
  }, [user?.id]);

  // Live student heartbeat for Admin "Active now" & study time tracking
  useEffect(() => {
    if (!user?.id) return;
    const pathLabel =
      location.pathname === '/'
        ? 'Command Center'
        : location.pathname.startsWith('/subjects/')
        ? 'Studying Chapter'
        : location.pathname.replace(/^\//, '').replace(/-/g, ' ');
    trackUserHeartbeat({
      userId: user.id,
      name: user.full_name,
      username: user.username,
      lastOpened: pathLabel,
      where: location.pathname,
      studySecDelta: 0,
    });
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        trackUserHeartbeat({
          userId: user.id,
          name: user.full_name,
          username: user.username,
          lastOpened: pathLabel,
          where: location.pathname,
          studySecDelta: 30,
        });
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [location.pathname, user?.full_name, user?.id, user?.username]);

  if (!user) return null;

  const handleUnlockSession = () => {
    try {
      sessionStorage.setItem(getSlideSessionKey(user.id), '1');
    } catch {
      // ignore
    }
    setSlideStarted(true);
  };

  const rank = computeRank(user.xp);

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/subjects', label: 'Subjects & Chapters', icon: BookOpen },
    { to: '/diagnose', label: 'Weakness Check', icon: Stethoscope },
    { to: '/pathway', label: 'Recovery Path', icon: Compass },
    { to: '/arena', label: 'Arena & Duels', icon: Swords },
    { to: '/market', label: 'Money Bank', icon: TrendingUp },
    { to: '/tutor', label: 'AI Doubt Solver', icon: Bot },
    { to: '/progress', label: 'Progress', icon: BarChart3 },
    { to: '/parent-report', label: 'Parent Report', icon: FileText },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  const sidebarContent = (
    <div className="flex min-h-full flex-col justify-between gap-4 p-4">
      <div className="space-y-4">
        <div className="px-1 pt-0.5">
          <CogniLogo size="md" subtitle={`Class ${userGrade}`} />
        </div>

        {/* Student Profile Summary */}
        <Link
          to="/profile"
          onClick={() => setMobileNavOpen(false)}
          className="group block rounded-xl border border-[#262934] bg-[#181B24] p-3 transition hover:border-[#383E4E] hover:bg-[#1C202B]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <StudentAvatar name={user.full_name} avatarUrl={user.avatar_url} size="sm" />
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-zinc-100">
                  {user.full_name}
                </div>
                <div className="truncate text-[11px] text-zinc-400">
                  @{user.username} · Class {userGrade}
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-hover:translate-x-0.5" />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-zinc-300">
              Lvl {rank.level} · {rank.title}
            </span>
            <span className="font-bold tabular-nums text-[#8E9BFF]">{user.xp} XP</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#262934]">
            <div
              className="h-full rounded-full bg-[#6D7BFF] transition-all duration-500"
              style={{ width: `${rank.progressPct}%` }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
              <Flame className="h-3.5 w-3.5" /> {user.streak_days}d streak
            </span>
            <span className="inline-flex items-center gap-1 text-zinc-400">
              <Zap className="h-3 w-3 text-[#8E9BFF]" /> {rank.nextLevelXp - rank.currentLevelXp} to Lvl{' '}
              {rank.level + 1}
            </span>
          </div>
        </Link>

        {/* Primary Navigation */}
        <nav className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#6D7BFF] font-semibold text-white'
                      : 'text-zinc-400 hover:bg-[#1B1E28] hover:text-zinc-100'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-zinc-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Audio Controls & Account Actions */}
      <div className="space-y-2.5 border-t border-[#262934] pt-3.5">
        <div className="space-y-2 rounded-xl border border-[#262934] bg-[#181B24] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {musicPlaying && !soundMuted ? (
                <span className="flex h-6 w-6 shrink-0 items-end justify-center gap-0.5 rounded-md bg-[#1D2136] p-1">
                  <span className="h-3 w-0.5 rounded-full bg-[#8E9BFF] animate-eq-1" />
                  <span className="h-3 w-0.5 rounded-full bg-[#6D7BFF] animate-eq-2" />
                  <span className="h-3 w-0.5 rounded-full bg-[#8E9BFF] animate-eq-3" />
                </span>
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#262934] text-zinc-400">
                  <Music className="h-3 w-3" />
                </span>
              )}
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold text-zinc-100">
                  {soundMuted
                    ? 'Audio Muted'
                    : (MOTIVATION_TRACKS.find((t) => t.id === activeTrackId) || MOTIVATION_TRACKS[0]).shortName}
                </div>
                <div className="text-[10px] text-zinc-400">
                  {soundMuted
                    ? 'Unmute for SFX & focus'
                    : musicPlaying
                    ? trackPref === 'auto'
                      ? 'Auto Vibe · Playing'
                      : 'Pinned · Playing'
                    : 'Focus audio paused'}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => musicEngine.togglePlayer()}
                title={musicPlaying ? 'Pause music' : 'Play music'}
                aria-label={musicPlaying ? 'Pause study music' : 'Play study music'}
                className={`flex h-7 w-7 items-center justify-center rounded-md border transition ${
                  musicPlaying && !soundMuted
                    ? 'border-[#6D7BFF] bg-[#6D7BFF] text-white'
                    : 'border-[#2E3340] bg-[#13151B] text-zinc-300 hover:bg-[#222632]'
                }`}
              >
                {musicPlaying && !soundMuted ? (
                  <Pause className="h-3 w-3 fill-current" />
                ) : (
                  <Play className="h-3 w-3 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={() => musicEngine.cycleTrack()}
                title="Switch study soundtrack"
                aria-label="Next study track"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[#2E3340] bg-[#13151B] text-zinc-400 hover:bg-[#222632] hover:text-white"
              >
                <SkipForward className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => musicEngine.setMuted(!soundMuted)}
                title={soundMuted ? 'Unmute audio' : 'Mute all audio'}
                aria-label={soundMuted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[#2E3340] bg-[#13151B] text-zinc-400 hover:bg-[#222632] hover:text-white"
              >
                {soundMuted ? (
                  <VolumeX className="h-3 w-3 text-rose-400" />
                ) : (
                  <Volume2 className="h-3 w-3 text-[#8E9BFF]" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Select Study Vibe"
              value={trackPref}
              onChange={(e) =>
                musicEngine.setTrackPreference(
                  e.target.value as 'auto' | (typeof MOTIVATION_TRACKS)[number]['id']
                )
              }
              className="min-w-0 flex-1 rounded-md border border-[#2E3340] bg-[#13151B] px-2 py-1 text-[10px] font-medium text-zinc-200 focus:border-[#6D7BFF] focus:outline-none"
            >
              <option value="auto">Auto Vibe by Mode</option>
              {MOTIVATION_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortName}
                </option>
              ))}
            </select>
            <input
              type="range"
              aria-label="Music volume"
              min={0.05}
              max={0.85}
              step={0.05}
              value={musicVol}
              onChange={(e) => musicEngine.setVolume(Number(e.target.value))}
              className="w-14 accent-[#6D7BFF]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#262934] bg-[#181B24] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-[#202430] hover:text-white"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-zinc-400" /> Feedback
          </button>

          <button
            type="button"
            onClick={() => {
              setInstallHintText(null);
              setDownloadModalOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#2E3556] bg-[#1D2136] px-2.5 py-1.5 text-xs font-semibold text-[#8E9BFF] transition hover:bg-[#242A44]"
          >
            <Download className="h-3.5 w-3.5" /> Download
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => void signOut()}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#262934] bg-[#181B24] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-[#202430] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5 text-zinc-400" /> Sign Out
          </button>

          <button
            type="button"
            onClick={() => setDeleteConfirmOpen(true)}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-rose-900/60 bg-rose-950/40 px-2.5 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-950/70"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>
    </div>
  );

  const handleInstallCogniApp = async () => {
    if (isPwaInstalled()) {
      setDownloadModalOpen(false);
      showToast('cogni is already installed on this device!');
      return;
    }
    const outcome = await triggerPwaInstall();
    if (outcome === 'accepted') {
      setDownloadModalOpen(false);
      showToast('Installing cogni app...');
      return;
    }
    if (outcome === 'dismissed') {
      setInstallHintText('Install cancelled — click Install cogni App anytime to try again.');
      return;
    }
    setInstallHintText(
      'Click the Install icon in your Chrome/Edge address bar (or browser menu → Cast, save, and share → Install page as app). If you are in an embedded preview pane, open http://localhost:5173 in Chrome/Edge first.'
    );
  };

  const handleConfirmDeleteAccount = async () => {
    if (deletingAccount) return;
    setDeletingAccount(true);
    try {
      await deleteAccount();
    } finally {
      setDeletingAccount(false);
      setDeleteConfirmOpen(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim() || feedbackSending) return;
    setFeedbackSending(true);
    await submitStudentFeedback({
      userId: user.id,
      name: user.full_name,
      username: user.username,
      where: location.pathname,
      message: feedbackText.trim(),
    });
    setFeedbackText('');
    setFeedbackSending(false);
    setFeedbackOpen(false);
    showToast('Feedback sent! Thank you for helping improve cogni.');
  };

  return (
    <div className="min-h-screen bg-[#0B0C10] text-zinc-100">
      {!slideStarted && <SlideToStartGate user={user} onUnlock={handleUnlockSession} />}

      {toastMessage && (
        <div className="animate-stage-enter fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[#2E3556] bg-[#181B24] px-4 py-3 text-sm font-medium text-white shadow-2xl">
          <Sparkles className="h-4 w-4 shrink-0 text-[#8E9BFF]" />
          <span>{toastMessage}</span>
        </div>
      )}

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#262934] bg-[#13151B]/95 px-4 py-2.5 backdrop-blur-sm lg:hidden print:hidden">
        <CogniLogo size="sm" />
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-800/60 bg-amber-950/50 px-2 py-1 text-[11px] font-semibold text-amber-300">
            <Flame className="h-3 w-3" /> {user.streak_days}d
          </span>
          <span className="rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-1 text-xs font-bold tabular-nums text-[#8E9BFF]">
            {user.xp} XP
          </span>
          <button
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label="Toggle menu"
            className="rounded-lg border border-[#262934] bg-[#181B24] p-1.5 text-zinc-300 hover:bg-[#222632]"
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Slide-Out Sidebar Drawer & Backdrop */}
      <div
        onClick={() => setMobileNavOpen(false)}
        aria-hidden={!mobileNavOpen}
        className={`fixed inset-0 z-40 bg-black/70 backdrop-blur-xs transition-opacity duration-200 lg:hidden print:hidden ${
          mobileNavOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />
      <div
        className={`fixed inset-y-0 left-0 z-50 h-full w-72 overflow-y-auto border-r border-[#262934] bg-[#13151B] transition-transform duration-250 ease-out lg:hidden print:hidden ${
          mobileNavOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-end px-4 pt-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg border border-[#262934] p-1.5 text-zinc-400 hover:bg-[#1C202B] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {sidebarContent}
      </div>

      <div className="flex min-h-screen w-full">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-[#262934] bg-[#13151B] lg:block print:hidden">
          {sidebarContent}
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto w-full max-w-5xl">
            <Outlet />
          </div>
        </main>
      </div>

      {feedbackOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-[#262934] bg-[#13151B] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-zinc-100">Send Feedback</h3>
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-[#1C202B] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Report an issue, request a chapter feature, or tell us what works great.
            </p>
            <form onSubmit={(e) => void handleFeedbackSubmit(e)} className="mt-4 space-y-3">
              <textarea
                rows={4}
                required
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="Write your feedback here..."
                className="w-full rounded-lg border border-[#2E3340] bg-[#0B0C10] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#6D7BFF] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFeedbackOpen(false)}
                  className="rounded-lg border border-[#262934] bg-[#181B24] px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-[#202430]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={feedbackSending || !feedbackText.trim()}
                  className="rounded-lg bg-[#6D7BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B69F0] disabled:opacity-50"
                >
                  {feedbackSending ? 'Sending...' : 'Submit Feedback'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {downloadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-[#262934] bg-[#13151B] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-zinc-100">
                <Download className="h-4 w-4 text-[#8E9BFF]" /> Download cogni
              </h3>
              <button
                type="button"
                onClick={() => setDownloadModalOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-[#1C202B] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Install cogni directly on your Desktop or Home Screen for fast standalone access.
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => void handleInstallCogniApp()}
                className="flex w-full items-center gap-3 rounded-xl border border-[#2E3556] bg-[#1D2136] p-3.5 text-left transition hover:bg-[#242A44]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#6D7BFF] text-white">
                  <Smartphone className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-zinc-100">Install cogni App</div>
                  <div className="text-[11px] text-zinc-300">
                    {installPromptReady
                      ? 'Ready for 1-click desktop & mobile install'
                      : 'Add cogni to your Desktop or Home Screen'}
                  </div>
                </div>
              </button>

              {installHintText && (
                <div className="rounded-lg border border-[#2E3556] bg-[#181B24] px-3 py-2 text-[11px] text-zinc-300">
                  {installHintText}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-[#262934] bg-[#13151B] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-zinc-100">
                <Trash2 className="h-4 w-4 text-rose-400" /> Delete Account Permanently?
              </h3>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteConfirmOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-[#1C202B] hover:text-white disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              This will permanently remove{' '}
              <span className="font-semibold text-zinc-100">
                {user.full_name} (@{user.username})
              </span>
              , along with your XP ({user.xp} XP), streaks, chapter mastery, quiz history, badges, and leaderboard entry. This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteConfirmOpen(false)}
                className="rounded-lg border border-[#262934] bg-[#181B24] px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-[#202430] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => void handleConfirmDeleteAccount()}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {deletingAccount ? 'Deleting...' : 'Delete Account Forever'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
