import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Download,
  HelpCircle,
  Lock,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CogniLogo } from '../../components/CogniLogo';
import { StudentAvatar } from '../../components/StudentAvatar';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  generateAiChapterBundle,
  generateAiFlashcardsForChapter,
  generateAiMcqBatchForChapter,
} from '../../services/aiContentGenerator';
import { askCogniTutor, getActiveAiProvider } from '../../services/aiService';
import {
  adminCreateAnnouncement,
  adminCreateChapter,
  adminCreateFlashcard,
  adminCreateLocalAccount,
  adminCreateQuestion,
  adminDeleteUser,
  adminToggleAnnouncement,
  adminToggleBlockUser,
  adminToggleChapterPublish,
  adminUpdateUserRole,
  changeOwnerAdminPin,
  claimOwnerAdmin,
  fetchAdminLockStatus,
  loadAdminDataset,
  lockOwnerAdmin,
  resetDemoStore,
  unlockOwnerAdmin,
  type AppDataset,
} from '../../services/dataService';
import { getGoogleClientId, saveGoogleClientId } from '../../services/googleAuth';
import {
  getInstallPrompt,
  isPwaInstalled,
  subscribePwaInstall,
  triggerPwaInstall,
} from '../../services/pwaInstall';
import {
  deleteStudentFeedback,
  fetchAdminTelemetry,
  type TelemetrySnapshot,
} from '../../services/telemetryService';
import {
  GRADE_LEVELS,
  type GradeLevel,
  type QuestionDifficulty,
  type QuestionType,
} from '../../types/domain';

type AdminTab =
  | 'overview'
  | 'visitors'
  | 'active'
  | 'users'
  | 'content'
  | 'questions'
  | 'notifications'
  | 'feedback'
  | 'settings';

type RangeKey = 'today' | '7d' | '30d' | '90d' | 'all';

function formatTraceTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatStudyDuration(sec: number): string {
  if (sec < 60) return `${Math.max(0, Math.round(sec))}s`;
  const mins = sec / 60;
  if (mins < 60) return `${Math.round(mins)} min`;
  return `${(mins / 60).toFixed(1)} h`;
}

export const AdminDashboardPage: React.FC = () => {
  const { user, isDemoMode, dataset: authDataset, toastMessage, refreshData: authRefreshData, showToast } =
    useAuth();
  const [standaloneDataset, setStandaloneDataset] = useState<AppDataset>({
    subjects: [],
    chapters: [],
    flashcards: [],
    questions: [],
    profiles: [],
    progress: [],
    attempts: [],
    duels: [],
    badges: [],
    userBadges: [],
    announcements: [],
  });
  const dataset = user ? authDataset : standaloneDataset;
  const refreshData = useCallback(async () => {
    if (user) {
      await authRefreshData();
    } else {
      const nextData = await loadAdminDataset();
      setStandaloneDataset(nextData);
    }
  }, [authRefreshData, user]);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [rangeKey, setRangeKey] = useState<RangeKey>('30d');
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    visitors: [],
    sessions: [],
    events: [],
    feedback: [],
  });
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [expandedUserSubjects, setExpandedUserSubjects] = useState<Record<string, boolean>>({});
  const [expandedContentSubjects, setExpandedContentSubjects] = useState<Record<string, boolean>>({});

  // Server-verified owner-only gate state
  const [adminStatusLoading, setAdminStatusLoading] = useState(true);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [serverReachable, setServerReachable] = useState<boolean>(true);
  const [ownerEmailInput, setOwnerEmailInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [nextPinInput, setNextPinInput] = useState('');
  const [adminDownloadOpen, setAdminDownloadOpen] = useState(false);
  const [installPromptReady, setInstallPromptReady] = useState<boolean>(() =>
    Boolean(getInstallPrompt())
  );
  const [adminInstallHint, setAdminInstallHint] = useState<string | null>(null);

  // Users management state
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccUser, setNewAccUser] = useState('');
  const [newAccSec, setNewAccSec] = useState('Board Mastery');
  const [newAccGrade, setNewAccGrade] = useState<GradeLevel>(9);

  // Content authoring state
  const [showAuthorDrawer, setShowAuthorDrawer] = useState(false);
  const [contentGradeFilter, setContentGradeFilter] = useState<GradeLevel>(9);
  const [newChSubject, setNewChSubject] = useState(dataset.subjects[0]?.id || 'sub-math');
  const [newChGrade, setNewChGrade] = useState<GradeLevel>(9);
  const [newChNum, setNewChNum] = useState(4);
  const [newChTitle, setNewChTitle] = useState('');
  const [newChConcept, setNewChConcept] = useState('');

  const [qChapterId, setQChapterId] = useState(dataset.chapters[0]?.id || 'ch-g9-math-1');
  const [qPrompt, setQPrompt] = useState('');
  const [qOpts, setQOpts] = useState<[string, string, string, string]>(['', '', '', '']);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExplanation, setQExplanation] = useState('');
  const [qDiff, setQDiff] = useState<QuestionDifficulty>('medium');
  const [qType, setQType] = useState<QuestionType>('mcq');
  const [qStarterCode, setQStarterCode] = useState('');
  const [qAcceptedAnswer, setQAcceptedAnswer] = useState('');

  const [fcChapterId, setFcChapterId] = useState(dataset.chapters[0]?.id || 'ch-g9-math-1');
  const [fcFront, setFcFront] = useState('');
  const [fcBack, setFcBack] = useState('');
  const [fcTag, setFcTag] = useState('Formula');
  const [aiContentBusy, setAiContentBusy] = useState(false);

  // Notifications state
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  // Settings / Diagnostics state
  const [aiTestResult, setAiTestResult] = useState<string | null>(null);
  const [aiTesting, setAiTesting] = useState(false);
  const [googleClientIdInput, setGoogleClientIdInput] = useState(() => getGoogleClientId());

  const checkAdminGate = useCallback(async () => {
    setAdminStatusLoading(true);
    const status = await fetchAdminLockStatus();
    setAdminConfigured(status.configured);
    setServerReachable(status.serverReachable);
    setPinUnlocked(status.unlocked);
    setAdminStatusLoading(false);
  }, []);

  const loadTelemetry = useCallback(async () => {
    if (!pinUnlocked) return;
    const snap = await fetchAdminTelemetry();
    setTelemetry(snap);
  }, [pinUnlocked]);

  useEffect(() => {
    document.title = 'Admin Console · cogni';
    const manifestLink = document.querySelector('link[rel="manifest"]');
    const prevHref = manifestLink?.getAttribute('href') || '/manifest.webmanifest';
    manifestLink?.setAttribute('href', '/admin-manifest.webmanifest');
    setInstallPromptReady(Boolean(getInstallPrompt()));
    const unsub = subscribePwaInstall(() => {
      setInstallPromptReady(Boolean(getInstallPrompt()));
    });
    void checkAdminGate();
    return () => {
      unsub();
      manifestLink?.setAttribute('href', prevHref);
    };
  }, [checkAdminGate]);

  useEffect(() => {
    if (!pinUnlocked) return;
    void loadTelemetry();
    void refreshData();
    const timer = window.setInterval(() => {
      void loadTelemetry();
      void refreshData();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadTelemetry, pinUnlocked, refreshData]);

  const nowMs = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const sevenDaysAgoMs = nowMs - 7 * 86400_000;

  const sessionByUser = useMemo(() => {
    return new Map(telemetry.sessions.map((s) => [s.userId, s]));
  }, [telemetry.sessions]);

  const activeNowSessions = useMemo(() => {
    const tenMinAgo = nowMs - 10 * 60_000;
    return telemetry.sessions
      .filter((s) => (Date.parse(s.lastSeenAt) || 0) >= tenMinAgo)
      .sort((a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt));
  }, [nowMs, telemetry.sessions]);

  const trackedUsers = useMemo(() => {
    const students = dataset.profiles.filter((p) => p.role === 'student');
    return students.length > 0 ? students : dataset.profiles;
  }, [dataset.profiles]);

  const profileById = useMemo(() => {
    return new Map(dataset.profiles.map((p) => [p.id, p]));
  }, [dataset.profiles]);

  const questionEvents = useMemo(
    () => telemetry.events.filter((e) => e.kind === 'question_asked'),
    [telemetry.events]
  );

  const noteOpenEvents = useMemo(
    () => telemetry.events.filter((e) => e.kind === 'note_open'),
    [telemetry.events]
  );

  const flashcardEvents = useMemo(
    () => telemetry.events.filter((e) => e.kind === 'flashcard_open'),
    [telemetry.events]
  );

  const overviewStats = useMemo(() => {
    const notesToday = noteOpenEvents.filter((e) => (Date.parse(e.createdAt) || 0) >= todayMs).length;
    const flashcardsToday = flashcardEvents.filter((e) => (Date.parse(e.createdAt) || 0) >= todayMs).length;
    const quizzesToday = dataset.attempts.filter((a) => (Date.parse(a.created_at) || 0) >= todayMs).length;
    const questionsToday = questionEvents.filter((e) => (Date.parse(e.createdAt) || 0) >= todayMs).length;
    const activeWeek = trackedUsers.filter(
      (p) => (Date.parse(sessionByUser.get(p.id)?.lastSeenAt || p.last_active_at) || 0) >= sevenDaysAgoMs
    ).length;

    const chartDays: { label: string; count: number }[] = [];
    for (let offset = 13; offset >= 0; offset--) {
      const day = new Date(todayMs - offset * 86400_000);
      const dayStart = day.getTime();
      const dayEnd = dayStart + 86400_000;
      const activityCount =
        telemetry.events.filter((e) => {
          const ts = Date.parse(e.createdAt) || 0;
          return ts >= dayStart && ts < dayEnd;
        }).length +
        dataset.attempts.filter((a) => {
          const ts = Date.parse(a.created_at) || 0;
          return ts >= dayStart && ts < dayEnd;
        }).length;
      chartDays.push({
        label: String(day.getDate()),
        count: activityCount,
      });
    }

    return {
      notesToday,
      flashcardsToday,
      quizzesToday,
      questionsToday,
      activeWeek,
      questionsAllTime: questionEvents.length,
      chartDays,
    };
  }, [
    dataset.attempts,
    flashcardEvents,
    noteOpenEvents,
    questionEvents,
    sessionByUser,
    sevenDaysAgoMs,
    telemetry.events,
    todayMs,
    trackedUsers,
  ]);

  const visitorAnalytics = useMemo(() => {
    const cutoff =
      rangeKey === 'today'
        ? todayMs
        : rangeKey === '7d'
        ? nowMs - 7 * 86400_000
        : rangeKey === '30d'
        ? nowMs - 30 * 86400_000
        : rangeKey === '90d'
        ? nowMs - 90 * 86400_000
        : 0;

    const scopedVisitors = telemetry.visitors.filter(
      (v) => (Date.parse(v.lastSeenAt) || 0) >= cutoff
    );
    const totalVisitors = scopedVisitors.length;
    const pageViews = scopedVisitors.reduce((s, v) => s + (v.pageViews || 1), 0);
    const openedSignIn = scopedVisitors.filter((v) => v.openedSignIn).length;
    const clickedGoogle = scopedVisitors.filter((v) => v.clickedGoogle).length;
    const createdAccount = scopedVisitors.filter((v) => v.createdAccount).length;
    const pickedClassSubject = scopedVisitors.filter((v) => v.pickedClassSubject).length;
    const completedActivity = scopedVisitors.filter((v) => v.completedActivity).length;
    const didntSignUp = Math.max(0, totalVisitors - Math.max(createdAccount, trackedUsers.length));

    const sourceMap = new Map<string, { source: string; visitors: number; accounts: number; active: number }>();
    for (const v of scopedVisitors) {
      const key = v.source || 'direct';
      const entry = sourceMap.get(key) ?? { source: key, visitors: 0, accounts: 0, active: 0 };
      entry.visitors += 1;
      if (v.createdAccount) entry.accounts += 1;
      if (v.completedActivity) entry.active += 1;
      sourceMap.set(key, entry);
    }
    const sources = Array.from(sourceMap.values()).sort((a, b) => b.visitors - a.visitors);

    const daysCount = rangeKey === 'today' ? 1 : rangeKey === '7d' ? 7 : 14;
    const series = [];
    for (let offset = daysCount - 1; offset >= 0; offset--) {
      const day = new Date(todayMs - offset * 86400_000);
      const start = day.getTime();
      const end = start + 86400_000;
      const dayVisitors = telemetry.visitors.filter((v) => {
        const ts = Date.parse(v.firstSeenAt) || 0;
        return ts >= start && ts < end;
      });
      series.push({
        label: day.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
        visitors: dayVisitors.length,
        openedSignIn: dayVisitors.filter((v) => v.openedSignIn).length,
        accounts: dayVisitors.filter((v) => v.createdAccount).length,
        quizzes: dataset.attempts.filter((a) => {
          const ts = Date.parse(a.created_at) || 0;
          return ts >= start && ts < end;
        }).length,
      });
    }

    return {
      totalVisitors,
      pageViews,
      accounts: Math.max(createdAccount, trackedUsers.length),
      didntSignUp,
      activeLearners: completedActivity,
      funnel: [
        { label: 'Visited landing page', count: totalVisitors, prev: totalVisitors },
        { label: 'Opened sign-in', count: openedSignIn, prev: totalVisitors },
        { label: 'Clicked Google / Login', count: clickedGoogle, prev: openedSignIn },
        { label: 'Created an account', count: createdAccount, prev: Math.max(clickedGoogle, openedSignIn) },
        { label: 'Picked class & subject', count: pickedClassSubject, prev: createdAccount },
        { label: 'Completed quiz / chapter', count: completedActivity, prev: pickedClassSubject },
      ],
      sources,
      series,
    };
  }, [dataset.attempts, nowMs, rangeKey, telemetry.visitors, todayMs, trackedUsers.length]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trackedUsers.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.section.toLowerCase().includes(q)
    );
  }, [search, trackedUsers]);

  const selectedProfile = useMemo(
    () => trackedUsers.find((p) => p.id === selectedUserId) || null,
    [selectedUserId, trackedUsers]
  );

  // Strict server-verified Owner-Only lock screen (Obsidian Graphite)
  if (!pinUnlocked) {
    const handleOwnerAuth = async (e: React.FormEvent) => {
      e.preventDefault();
      setPinError(null);
      const email = ownerEmailInput.trim();
      const pin = pinInput.trim();
      if (!email || pin.length < 4) {
        setPinError('Enter your owner email and passcode (min 4 characters).');
        return;
      }
      setUnlockBusy(true);
      const res = adminConfigured
        ? await unlockOwnerAdmin(email, pin)
        : await claimOwnerAdmin(email, pin);
      setUnlockBusy(false);

      if (res.error || !res.ok) {
        setPinError(res.error || 'Access denied.');
        return;
      }
      setAdminConfigured(true);
      setPinUnlocked(true);
      setPinInput('');
      void refreshData();
      showToast(adminConfigured ? 'Owner Admin Console unlocked.' : 'Owner Admin Console locked to your account.');
    };

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0C10] px-4 text-zinc-100">
        <div className="w-full max-w-md rounded-xl border border-[#262934] bg-[#13151B] p-8">
          <div className="flex items-center justify-between">
            <CogniLogo size="sm" subtitle="Owner Admin" />
            <Link to="/" className="text-xs font-semibold text-[#8E9BFF] hover:text-[#A3AEFF]">
              ← Student App
            </Link>
          </div>

          <div className="mt-6 flex items-center gap-2">
            <Lock className="h-5 w-5 text-[#8E9BFF]" />
            <h1 className="font-display text-xl font-bold text-zinc-100">
              {adminStatusLoading
                ? 'Verifying Admin Lock...'
                : !serverReachable
                ? 'Admin Server Required'
                : adminConfigured
                ? 'Owner Admin Login'
                : 'Claim Owner Admin Console'}
            </h1>
          </div>

          {adminStatusLoading ? (
            <p className="mt-2 text-xs text-zinc-400">Checking server security lock...</p>
          ) : !serverReachable ? (
            <div className="mt-4 space-y-4">
              <p className="text-xs leading-relaxed text-zinc-400">
                Owner verification requires the live backend endpoint (<code className="text-zinc-300">/api/arena/admin/status</code>) so students cannot bypass the lock locally.
              </p>
              <button
                type="button"
                onClick={() => void checkAdminGate()}
                className="w-full rounded-lg bg-[#6D7BFF] py-2.5 text-sm font-semibold text-white hover:bg-[#5B69F0]"
              >
                Retry Verification
              </button>
            </div>
          ) : (
            <>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                {adminConfigured
                  ? 'Private owner-only console. Enter your verified owner email and admin passcode.'
                  : 'First-time setup: enter your cogni owner email and choose a private passcode to bind this console exclusively to you.'}
              </p>
              <form onSubmit={(e) => void handleOwnerAuth(e)} className="mt-5 space-y-3">
                <input
                  type="email"
                  required
                  autoFocus
                  value={ownerEmailInput}
                  onChange={(e) => setOwnerEmailInput(e.target.value)}
                  placeholder="Owner Email"
                  className="w-full rounded-lg border border-[#2E3340] bg-[#181B24] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#6D7BFF] focus:outline-none"
                />
                <input
                  type="password"
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder={adminConfigured ? 'Owner Admin Passcode' : 'Create Admin Passcode (min 4 chars)'}
                  className="w-full rounded-lg border border-[#2E3340] bg-[#181B24] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#6D7BFF] focus:outline-none"
                />
                {pinError && (
                  <div className="rounded-lg border border-rose-800/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
                    {pinError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={unlockBusy}
                  className="w-full rounded-lg bg-[#6D7BFF] py-2.5 text-sm font-semibold text-white hover:bg-[#5B69F0] disabled:opacity-60"
                >
                  {unlockBusy
                    ? 'Verifying...'
                    : adminConfigured
                    ? 'Unlock Admin Console'
                    : 'Bind Owner & Open Console'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!isDemoMode && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
        <div className="max-w-md rounded-3xl border border-indigo-500/30 bg-slate-900/90 p-8 text-center">
          <Lock className="mx-auto h-9 w-9 text-cyan-400" />
          <h1 className="mt-4 font-display text-2xl font-bold text-white">Sign In as Admin</h1>
          <p className="mt-2 text-xs text-slate-400">
            Sign in with your admin account to view the cogni Admin Console.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-flex rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-5 py-2.5 text-xs font-bold text-white"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  if (!isDemoMode && user && user.role !== 'admin') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
        <div className="max-w-lg rounded-3xl border border-indigo-500/30 bg-slate-900/90 p-8 text-center">
          <ShieldAlert className="mx-auto h-9 w-9 text-cyan-400" />
          <h1 className="mt-4 font-display text-2xl font-bold text-white">Owner Admin Required</h1>
          <p className="mt-2 text-xs text-slate-400">
            Signed in as <span className="text-slate-200">@{user.username}</span> ({user.role}).
            Admin access requires role = admin.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Student App
          </Link>
        </div>
      </div>
    );
  }

  const handleExportUsersCsv = () => {
    const header = 'Name,Username,Class,Section,XP,Level,Streak,LastActive\n';
    const rows = trackedUsers
      .map((p) =>
        [
          `"${p.full_name.replace(/"/g, '""')}"`,
          `@${p.username}`,
          `Class ${p.grade}`,
          `"${p.section}"`,
          p.xp,
          p.level,
          p.streak_days,
          p.last_active_at,
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cogni-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ dataset, telemetry }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cogni-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim()) return;
    await adminCreateLocalAccount(
      newAccName.trim(),
      newAccUser.trim() || newAccName.trim(),
      newAccSec,
      newAccGrade
    );
    setNewAccName('');
    setNewAccUser('');
    setShowAddUser(false);
    await refreshData();
    showToast('Student account added.');
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    await adminCreateAnnouncement(annTitle.trim(), annBody.trim());
    setAnnTitle('');
    setAnnBody('');
    await refreshData();
    showToast('Announcement broadcasted to all students!');
  };

  const handleAiGenerateChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChTitle.trim() || aiContentBusy) return;
    setAiContentBusy(true);
    try {
      const subName = dataset.subjects.find((s) => s.id === newChSubject)?.name || 'NCERT Subject';
      const { bundle, provider } = await generateAiChapterBundle({
        subjectName: subName,
        grade: newChGrade,
        title: newChTitle.trim(),
        notesOrPrompt: newChConcept.trim(),
      });
      const createdId = await adminCreateChapter({
        subject_id: newChSubject,
        grade: newChGrade,
        chapter_number: newChNum,
        title: newChTitle.trim(),
        summary: bundle.summary,
        boss_name: bundle.boss_name,
        boss_title: bundle.boss_title,
        concept_title: bundle.concept_title,
        concept_summary: bundle.concept_summary,
        exam_trap: bundle.exam_trap,
      });
      if (createdId) {
        for (const fc of bundle.flashcards) await adminCreateFlashcard({ chapter_id: createdId, ...fc });
        for (const q of bundle.questions) await adminCreateQuestion({ chapter_id: createdId, ...q });
      }
      setNewChTitle('');
      setNewChConcept('');
      await refreshData();
      showToast(`${provider}: Published Ch ${newChNum} with flashcards & MCQs!`);
    } finally {
      setAiContentBusy(false);
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const isInteractive = qType === 'fill_blank' || qType === 'code_fix';
    if (!qPrompt.trim()) return;
    if (!isInteractive && qOpts.some((o) => !o.trim())) return;
    if (isInteractive && !qAcceptedAnswer.trim()) return;

    await adminCreateQuestion({
      chapter_id: qChapterId,
      prompt: qPrompt.trim(),
      options: isInteractive
        ? [qAcceptedAnswer.trim(), 'Option B', 'Option C', 'Option D']
        : (qOpts.map((o) => o.trim()) as [string, string, string, string]),
      correct_index: isInteractive ? 0 : qCorrect,
      explanation: qExplanation.trim() || 'Refer to NCERT chapter notes.',
      difficulty: qDiff,
      question_type: qType,
      is_boss_question: !isInteractive,
      starter_code: qType === 'code_fix' ? qStarterCode : undefined,
      accepted_answers: isInteractive ? [qAcceptedAnswer.trim()] : undefined,
    });
    setQPrompt('');
    setQOpts(['', '', '', '']);
    setQStarterCode('');
    setQAcceptedAnswer('');
    setQExplanation('');
    await refreshData();
    showToast('Question added to bank!');
  };

  const handleAddFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fcFront.trim() || !fcBack.trim()) return;
    await adminCreateFlashcard({
      chapter_id: fcChapterId,
      front: fcFront.trim(),
      back: fcBack.trim(),
      tag: fcTag.trim() || 'Key Idea',
    });
    setFcFront('');
    setFcBack('');
    await refreshData();
    showToast('Flashcard saved!');
  };

  const handleAiBoostChapter = async (chapterId: string) => {
    const ch = dataset.chapters.find((c) => c.id === chapterId);
    if (!ch || aiContentBusy) return;
    setAiContentBusy(true);
    try {
      const qs = generateAiMcqBatchForChapter({
        chapter: ch,
        existingQuestions: dataset.questions.filter((q) => q.chapter_id === ch.id),
        allChapters: dataset.chapters,
        allFlashcards: dataset.flashcards,
        subjects: dataset.subjects,
      });
      for (const q of qs) await adminCreateQuestion(q);
      const fcs = generateAiFlashcardsForChapter({
        chapter: ch,
        existingFlashcards: dataset.flashcards.filter((f) => f.chapter_id === ch.id),
      });
      for (const fc of fcs) await adminCreateFlashcard(fc);
      await refreshData();
      showToast(`Added ${qs.length} MCQs and ${fcs.length} flashcards to ${ch.title}.`);
    } finally {
      setAiContentBusy(false);
    }
  };

  const handleTestAi = async () => {
    setAiTesting(true);
    setAiTestResult(null);
    try {
      const res = await askCogniTutor({
        question: 'factor theorem',
        subject: 'Mathematics',
        chapter: 'Polynomials',
        mode: 'explain',
        subjects: dataset.subjects,
        chapters: dataset.chapters,
        flashcards: dataset.flashcards,
      });
      setAiTestResult(`SUCCESS (${res.provider}): ${res.answer}`);
    } catch (err) {
      setAiTestResult(`FAILED: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setAiTesting(false);
    }
  };

  const navTabs: {
    key: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { key: 'overview', label: 'Overview', icon: Sparkles },
    { key: 'visitors', label: 'Visitors', icon: Activity },
    { key: 'active', label: 'Active now', icon: Activity, badge: activeNowSessions.length },
    { key: 'users', label: 'Users', icon: Users, badge: trackedUsers.length },
    { key: 'content', label: 'Notes & Content', icon: BookOpen },
    { key: 'questions', label: 'Questions', icon: HelpCircle, badge: questionEvents.length },
    { key: 'notifications', label: 'Notifications', icon: Bell },
    { key: 'feedback', label: 'Feedback', icon: MessageSquare, badge: telemetry.feedback.length },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  const openUserDetail = (uid: string) => {
    setSelectedUserId(uid);
    setTab('users');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-indigo-400/40 bg-slate-900/95 px-4 py-3 text-sm font-medium text-white shadow-2xl shadow-indigo-950/60 backdrop-blur">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Cogni Cosmic Glass Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <CogniLogo size="sm" subtitle="Admin Console" />
            <span className="rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200">
              ADMIN
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAdminInstallHint(null);
                setAdminDownloadOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2E3556] bg-[#1D2136] px-3 py-1.5 text-xs font-semibold text-[#8E9BFF] hover:bg-[#252B46]"
            >
              <Download className="h-3.5 w-3.5" /> Download Admin
            </button>
            <button
              type="button"
              onClick={() => {
                void refreshData();
                void loadTelemetry();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-indigo-500/40 hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5 text-cyan-400" /> Refresh
            </button>
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-indigo-500/40 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-indigo-300" /> Student App
            </a>
            <button
              type="button"
              onClick={() => {
                void lockOwnerAdmin().then(() => setPinUnlocked(false));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" /> Lock
            </button>
          </div>
        </div>

        {/* Horizontal Tab Navigation styled like Cogni */}
        <div className="mx-auto max-w-[1600px] overflow-x-auto px-4 pb-3 pt-1 sm:px-8">
          <nav className="flex min-w-max items-center gap-1.5">
            {navTabs.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTab(item.key);
                    if (item.key !== 'users') setSelectedUserId(null);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-500 to-cyan-500 text-white shadow-lg shadow-indigo-500/20'
                      : 'border border-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isActive ? 'bg-slate-950/30 text-white' : 'bg-slate-800 text-cyan-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-7 sm:px-8">
        {/* 1. OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
              {[
                { label: 'Active now', value: activeNowSessions.length, accent: 'text-emerald-400' },
                { label: 'Users', value: trackedUsers.length, accent: 'text-indigo-300' },
                { label: 'Notes opened today', value: overviewStats.notesToday, accent: 'text-cyan-300' },
                { label: 'Flashcards today', value: overviewStats.flashcardsToday, accent: 'text-violet-300' },
                { label: 'Quizzes taken', value: dataset.attempts.length, accent: 'text-amber-300' },
                { label: 'Questions today', value: overviewStats.questionsToday, accent: 'text-cyan-300' },
                { label: 'Active this week', value: overviewStats.activeWeek, accent: 'text-emerald-300' },
                { label: 'Questions, all time', value: overviewStats.questionsAllTime, accent: 'text-white' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-800 bg-slate-900/85 px-5 py-4"
                >
                  <div className={`font-display text-2xl font-bold tabular-nums sm:text-3xl ${stat.accent}`}>
                    {stat.value}
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-400">{stat.label}</div>
                </div>
              ))}
            </div>

            <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
              <div className="font-display text-sm font-bold text-white">
                Activity &amp; AI questions, last 14 days
              </div>
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overviewStats.chartDays}>
                    <CartesianGrid stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(99, 102, 241, 0.12)' }}
                      contentStyle={{
                        backgroundColor: '#020617',
                        borderColor: '#334155',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Bar dataKey="count" name="Events" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* 2. VISITORS */}
        {tab === 'visitors' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { k: 'today', label: 'Today' },
                  { k: '7d', label: '7 days' },
                  { k: '30d', label: '30 days' },
                  { k: '90d', label: '90 days' },
                  { k: 'all', label: 'All time' },
                ] as { k: RangeKey; label: string }[]
              ).map((r) => (
                <button
                  key={r.k}
                  type="button"
                  onClick={() => setRangeKey(r.k)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    rangeKey === r.k
                      ? 'bg-indigo-500 text-white'
                      : 'border border-slate-800 bg-slate-900/80 text-slate-400 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-5">
              {[
                { label: 'Visitors', value: visitorAnalytics.totalVisitors },
                { label: 'Page views', value: visitorAnalytics.pageViews },
                { label: 'Accounts', value: visitorAnalytics.accounts },
                { label: "Didn't sign up", value: visitorAnalytics.didntSignUp },
                { label: 'Completed activity', value: visitorAnalytics.activeLearners },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-slate-800 bg-slate-900/85 px-5 py-4">
                  <div className="font-display text-2xl font-bold tabular-nums text-white">{s.value}</div>
                  <div className="mt-1 text-xs font-medium text-slate-400">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display text-sm font-bold text-white">Traffic</span>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-cyan-400" /> Visitors
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-indigo-400" /> Opened sign-in
                    </span>
                  </div>
                </div>
                <div className="mt-4 h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={visitorAnalytics.series}>
                      <CartesianGrid stroke="#1e293b" vertical={false} />
                      <XAxis dataKey="label" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '10px', fontSize: '11px' }} />
                      <Line type="monotone" dataKey="visitors" stroke="#22d3ee" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="openedSignIn" stroke="#818cf8" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display text-sm font-bold text-white">Sign-ups and quizzes</span>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" /> Accounts
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-indigo-400" /> Quizzes
                    </span>
                  </div>
                </div>
                <div className="mt-4 h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={visitorAnalytics.series}>
                      <CartesianGrid stroke="#1e293b" vertical={false} />
                      <XAxis dataKey="label" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '10px', fontSize: '11px' }} />
                      <Line type="monotone" dataKey="accounts" stroke="#34d399" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="quizzes" stroke="#818cf8" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
              <div className="font-display text-base font-bold text-white">Funnel</div>
              <div className="mt-4 space-y-3">
                {visitorAnalytics.funnel.map((step, idx) => {
                  const topVal = Math.max(1, visitorAnalytics.funnel[0].count);
                  const barPct = Math.round((step.count / topVal) * 100);
                  const prevPct =
                    idx > 0 && step.prev > 0 ? Math.min(100, Math.round((step.count / step.prev) * 100)) : null;
                  return (
                    <div key={step.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">{step.label}</span>
                        <span className="tabular-nums text-slate-400">
                          <strong className="text-white">{step.count}</strong>
                          {prevPct !== null ? ` · ${prevPct}% of previous` : ''}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-[11px] text-slate-500">
                Visitors are counted per browser ID plus ?src= / utm_source tags.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
              <div className="font-display text-base font-bold text-white">Where they came from</div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2.5 font-semibold">Source</th>
                      <th className="py-2.5 font-semibold">Visitors</th>
                      <th className="py-2.5 font-semibold">Accounts</th>
                      <th className="py-2.5 font-semibold">Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {visitorAnalytics.sources.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-4 text-slate-500">
                          No visitor traffic recorded in this range yet.
                        </td>
                      </tr>
                    ) : (
                      visitorAnalytics.sources.map((src) => (
                        <tr key={src.source}>
                          <td className="py-2.5 font-medium text-slate-200">{src.source}</td>
                          <td className="py-2.5 tabular-nums text-slate-300">{src.visitors}</td>
                          <td className="py-2.5 tabular-nums text-slate-300">{src.accounts}</td>
                          <td className="py-2.5 tabular-nums text-emerald-300">{src.active}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 3. ACTIVE NOW */}
        {tab === 'active' && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
            <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
              Active now{' '}
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-300">
                {activeNowSessions.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Students seen in the last 10 minutes, with the last page or chapter each one opened.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 font-semibold">Who</th>
                    <th className="py-2.5 font-semibold">Last seen</th>
                    <th className="py-2.5 font-semibold">Last opened</th>
                    <th className="py-2.5 font-semibold">Where</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {activeNowSessions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-5 text-slate-500">
                        No students active in the last 10 minutes.
                      </td>
                    </tr>
                  ) : (
                    activeNowSessions.map((sess) => {
                      const prof = profileById.get(sess.userId);
                      return (
                        <tr key={sess.userId} className="hover:bg-slate-950/50">
                          <td className="py-3 font-semibold">
                            <button
                              type="button"
                              onClick={() => openUserDetail(sess.userId)}
                              className="inline-flex items-center gap-2.5 text-cyan-300 hover:text-cyan-200 hover:underline"
                            >
                              <StudentAvatar
                                name={sess.name}
                                avatarUrl={prof?.avatar_url}
                                size="sm"
                              />
                              <span>{sess.name}</span>
                            </button>
                          </td>
                          <td className="py-3 text-slate-300">{formatTraceTime(sess.lastSeenAt)}</td>
                          <td className="py-3 text-slate-200">{sess.lastOpened}</td>
                          <td className="py-3 font-mono text-[11px] text-slate-400">{sess.where}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. USERS & USER DETAIL VIEW */}
        {tab === 'users' && selectedProfile && (
          (() => {
            const prof = selectedProfile;
            const sess = sessionByUser.get(prof.id);
            const userProg = dataset.progress.filter((p) => p.user_id === prof.id);
            const userAtt = dataset.attempts.filter((a) => a.user_id === prof.id);
            const userQs = questionEvents.filter(
              (e) => e.userId === prof.id || e.username === prof.username
            );
            const userNoteOpens = noteOpenEvents.filter((e) => e.userId === prof.id);
            const userFcOpens = flashcardEvents.filter((e) => e.userId === prof.id);
            const totalStudySec =
              (sess?.studySec ?? 0) + userAtt.reduce((s, a) => s + (a.duration_sec || 0), 0);
            const explainersDone = userProg.filter((p) => p.concepts_done).length;
            const cardsMastered = userProg.reduce((s, p) => s + p.flashcards_mastered, 0);
            const bossesDone = userProg.filter((p) => p.boss_defeated).length;

            const gradeSubjects = dataset.subjects.filter((sub) =>
              dataset.chapters.some((c) => c.grade === prof.grade && c.subject_id === sub.id)
            );

            return (
              <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <StudentAvatar name={prof.full_name} avatarUrl={prof.avatar_url} size="md" />
                    <div>
                      <h1 className="font-display text-2xl font-bold text-white">
                        {prof.full_name}
                      </h1>
                      <div className="mt-1 text-xs text-slate-400">
                        @{prof.username} · Class {prof.grade} · {prof.section} · joined{' '}
                        {formatTraceTime(prof.created_at)} · last seen{' '}
                        {formatTraceTime(sess?.lastSeenAt || prof.last_active_at)} ·{' '}
                        {sess?.signIns ?? 1} sign-ins
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const nextBlocked = !prof.is_blocked;
                        const res = await adminToggleBlockUser(
                          prof.id,
                          nextBlocked,
                          nextBlocked ? 'Blocked by Admin' : undefined
                        );
                        if (res.error) {
                          showToast(res.error);
                          return;
                        }
                        await Promise.all([refreshData(), loadTelemetry()]);
                        showToast(nextBlocked ? `Banned @${prof.username}.` : `Unbanned @${prof.username}.`);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-slate-800"
                    >
                      {prof.is_blocked ? 'Unban' : 'Ban'}
                    </button>
                    {confirmDeleteId === prof.id ? (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await adminDeleteUser(prof.id);
                          setConfirmDeleteId(null);
                          if (res.error) {
                            showToast(res.error);
                            return;
                          }
                          setSelectedUserId(null);
                          await Promise.all([refreshData(), loadTelemetry()]);
                          showToast(`Deleted @${prof.username}.`);
                        }}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(prof.id)}
                        className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/50"
                      >
                        Delete
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedUserId(null)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200 hover:underline"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Back to users
                    </button>
                  </div>
                </div>

                {/* 7 Metric Boxes matching Trace layout in cogni palette */}
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Time studied', value: formatStudyDuration(totalStudySec), color: 'text-cyan-300' },
                    { label: 'Questions asked', value: userQs.length, color: 'text-indigo-300' },
                    { label: 'Explainers ticked done', value: explainersDone, color: 'text-emerald-300' },
                    { label: 'Flashcards mastered', value: cardsMastered, color: 'text-violet-300' },
                    { label: 'Bosses defeated', value: bossesDone, color: 'text-rose-300' },
                    { label: 'Total XP', value: `${prof.xp}`, color: 'text-indigo-300' },
                    { label: 'Tests taken', value: userAtt.length, color: 'text-amber-300' },
                  ].map((card) => (
                    <div
                      key={card.label}
                      className="rounded-2xl border border-slate-800/90 bg-slate-950/75 px-4 py-3.5"
                    >
                      <div className={`font-display text-2xl font-bold tabular-nums ${card.color}`}>
                        {card.value}
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-slate-400">{card.label}</div>
                    </div>
                  ))}
                </div>

                {/* Expandable Subject Breakdown */}
                <div className="mt-5 space-y-2.5">
                  {gradeSubjects.map((sub) => {
                    const subChs = dataset.chapters.filter(
                      (c) => c.grade === prof.grade && c.subject_id === sub.id
                    );
                    const subChSet = new Set(subChs.map((c) => c.id));
                    const subNotes = userNoteOpens.filter(
                      (e) => e.subjectId === sub.id || (e.chapterId && subChSet.has(e.chapterId))
                    ).length;
                    const subFcs = userFcOpens.filter(
                      (e) => e.subjectId === sub.id || (e.chapterId && subChSet.has(e.chapterId))
                    ).length;
                    const subAtts = userAtt.filter(
                      (a) => a.subject_id === sub.id || (a.chapter_id && subChSet.has(a.chapter_id))
                    );
                    const subQs = userQs.filter(
                      (q) => q.subjectId === sub.id || q.subjectName === sub.name
                    ).length;
                    const subSec = subAtts.reduce((s, a) => s + (a.duration_sec || 0), 0);
                    const isExpanded = Boolean(expandedUserSubjects[sub.id]);

                    return (
                      <div
                        key={sub.id}
                        className="rounded-2xl border border-slate-800/90 bg-slate-950/70"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedUserSubjects((prev) => ({
                              ...prev,
                              [sub.id]: !prev[sub.id],
                            }))
                          }
                          className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-left text-xs hover:bg-slate-900/50"
                        >
                          <div className="flex flex-wrap items-center gap-3">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-indigo-300" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-slate-400" />
                            )}
                            <span className="font-display text-sm font-bold text-white">{sub.name}</span>
                            <span className="text-slate-400">
                              {formatStudyDuration(subSec)} studied · {subNotes} notes opens ·{' '}
                              {subFcs} card opens · {subAtts.length} quizzes · {subQs} questions
                            </span>
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="border-t border-slate-800/80 px-4 py-3">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="text-slate-400">
                                  <th className="py-1.5 font-semibold">Chapter</th>
                                  <th className="py-1.5 font-semibold">Notes</th>
                                  <th className="py-1.5 font-semibold">Cards</th>
                                  <th className="py-1.5 font-semibold">Best Quiz</th>
                                  <th className="py-1.5 font-semibold">Mastery</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/60">
                                {subChs.map((ch) => {
                                  const cp = userProg.find((p) => p.chapter_id === ch.id);
                                  const chNotes = userNoteOpens.filter(
                                    (e) => e.chapterId === ch.id
                                  ).length;
                                  const chFcs = userFcOpens.filter(
                                    (e) => e.chapterId === ch.id
                                  ).length;
                                  return (
                                    <tr key={ch.id}>
                                      <td className="py-2 text-slate-200">
                                        {ch.chapter_number}. {ch.title}
                                      </td>
                                      <td className="py-2 text-slate-400">{chNotes}</td>
                                      <td className="py-2 text-slate-400">{chFcs}</td>
                                      <td className="py-2 text-slate-300">
                                        {cp ? `${cp.best_quiz_score}%` : '—'}
                                      </td>
                                      <td className="py-2 font-semibold text-emerald-300">
                                        {cp ? `${cp.mastery_pct}%` : '0%'}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Questions Asked Table */}
                <div className="mt-6">
                  <div className="font-display text-sm font-bold text-white">Questions asked</div>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 font-semibold">When</th>
                          <th className="py-2 font-semibold">Chapter</th>
                          <th className="py-2 font-semibold">Where</th>
                          <th className="py-2 font-semibold">Question</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {userQs.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-4 text-slate-500">
                              No questions asked in AI Doubt Solver yet.
                            </td>
                          </tr>
                        ) : (
                          userQs.map((q) => (
                            <tr key={q.id}>
                              <td className="whitespace-nowrap py-2.5 pr-4 text-slate-400">
                                {formatTraceTime(q.createdAt)}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-4 text-slate-200">
                                {q.chapterTitle || 'General'}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-4 text-cyan-300">
                                {q.where || 'AI Doubt Solver'}
                              </td>
                              <td className="py-2.5 text-slate-200">{q.detail}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()
        )}

        {tab === 'users' && !selectedProfile && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
                Users{' '}
                <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                  {filteredUsers.length}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, @username, section..."
                  className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAddUser((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-indigo-500/50"
                >
                  <Plus className="h-3.5 w-3.5 text-cyan-400" /> Add User
                </button>
                <button
                  type="button"
                  onClick={handleExportUsersCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-indigo-500/50"
                >
                  <Download className="h-3.5 w-3.5 text-indigo-300" /> Export CSV
                </button>
              </div>
            </div>

            {showAddUser && (
              <form
                onSubmit={(e) => void handleAddUser(e)}
                className="mt-4 grid gap-2 rounded-2xl border border-slate-800 bg-slate-950/80 p-4 sm:grid-cols-5"
              >
                <input
                  required
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  placeholder="Full name"
                  className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <input
                  value={newAccUser}
                  onChange={(e) => setNewAccUser(e.target.value)}
                  placeholder="@username"
                  className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <select
                  value={newAccGrade}
                  onChange={(e) => setNewAccGrade(Number(e.target.value) as GradeLevel)}
                  className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      Class {g}
                    </option>
                  ))}
                </select>
                <input
                  value={newAccSec}
                  onChange={(e) => setNewAccSec(e.target.value)}
                  placeholder="Section"
                  className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-400"
                >
                  Create
                </button>
              </form>
            )}

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 font-semibold">Name</th>
                    <th className="py-2.5 font-semibold">Class &amp; Section</th>
                    <th className="py-2.5 font-semibold">Username</th>
                    <th className="py-2.5 font-semibold">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredUsers.map((prof) => {
                    const isBlocked = Boolean(prof.is_blocked);
                    return (
                      <tr key={prof.id} className="hover:bg-slate-950/50">
                        <td className="py-3 font-semibold">
                          <button
                            type="button"
                            onClick={() => openUserDetail(prof.id)}
                            className="inline-flex items-center gap-2.5 text-cyan-300 hover:text-cyan-200 hover:underline"
                          >
                            <StudentAvatar
                              name={prof.full_name}
                              avatarUrl={prof.avatar_url}
                              size="sm"
                            />
                            <span>{prof.full_name}</span>
                          </button>
                        </td>
                        <td className="py-3 text-slate-300">
                          Class {prof.grade} · {prof.section}
                        </td>
                        <td className="py-3 font-mono text-indigo-300">@{prof.username}</td>
                        <td className="py-3">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className={isBlocked ? 'font-semibold text-rose-400' : 'font-semibold text-emerald-400'}>
                              {isBlocked ? 'Banned' : `Active · ${prof.xp} XP`}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                void adminUpdateUserRole(
                                  prof.id,
                                  prof.role === 'admin' ? 'student' : 'admin'
                                ).then(refreshData);
                              }}
                              className="text-slate-400 hover:text-white"
                            >
                              {prof.role === 'admin' ? 'Make Student' : 'Make Admin'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const nextBlocked = !isBlocked;
                                const res = await adminToggleBlockUser(
                                  prof.id,
                                  nextBlocked,
                                  nextBlocked ? 'Blocked by Admin' : undefined
                                );
                                if (res.error) {
                                  showToast(res.error);
                                  return;
                                }
                                await Promise.all([refreshData(), loadTelemetry()]);
                                showToast(nextBlocked ? `Banned @${prof.username}.` : `Unbanned @${prof.username}.`);
                              }}
                              className="text-slate-400 hover:text-white"
                            >
                              {isBlocked ? 'Unban' : 'Ban'}
                            </button>
                            {confirmDeleteId === prof.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await adminDeleteUser(prof.id);
                                  setConfirmDeleteId(null);
                                  if (res.error) {
                                    showToast(res.error);
                                    return;
                                  }
                                  await Promise.all([refreshData(), loadTelemetry()]);
                                  showToast(`Deleted @${prof.username}.`);
                                }}
                                className="font-bold text-rose-400"
                              >
                                Confirm Delete
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(prof.id)}
                                className="text-rose-400/80 hover:text-rose-300"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. NOTES & CONTENT */}
        {tab === 'content' && (
          <div className="space-y-4">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Notes, Flashcards and Quizzes
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    How much each subject is used. Open a subject to inspect chapters or author content.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={contentGradeFilter}
                    onChange={(e) => setContentGradeFilter(Number(e.target.value) as GradeLevel)}
                    className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {GRADE_LEVELS.map((g) => (
                      <option key={g} value={g}>
                        Class {g}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowAuthorDrawer((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Chapter / Question / Card
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {dataset.subjects.map((sub) => {
                  const subChs = dataset.chapters
                    .filter((c) => c.grade === contentGradeFilter && c.subject_id === sub.id)
                    .sort((a, b) => a.chapter_number - b.chapter_number);
                  if (subChs.length === 0) return null;
                  const subChSet = new Set(subChs.map((c) => c.id));
                  const opens = noteOpenEvents.filter(
                    (e) => e.subjectId === sub.id || (e.chapterId && subChSet.has(e.chapterId))
                  ).length;
                  const cards = flashcardEvents.filter(
                    (e) => e.subjectId === sub.id || (e.chapterId && subChSet.has(e.chapterId))
                  ).length;
                  const qsAsked = questionEvents.filter(
                    (e) => e.subjectId === sub.id || e.subjectName === sub.name
                  ).length;
                  const attCount = dataset.attempts.filter(
                    (a) => a.chapter_id && subChSet.has(a.chapter_id)
                  ).length;
                  const expanded = Boolean(expandedContentSubjects[sub.id]);

                  return (
                    <div key={sub.id} className="rounded-2xl border border-slate-800/90 bg-slate-950/70">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedContentSubjects((p) => ({ ...p, [sub.id]: !p[sub.id] }))
                        }
                        className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-left text-xs hover:bg-slate-900/50"
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          {expanded ? (
                            <ChevronDown className="h-4 w-4 text-cyan-400" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-slate-400" />
                          )}
                          <span className="font-display text-sm font-bold text-white">{sub.name}</span>
                          <span className="text-slate-400">
                            {opens} notes opens · {cards} card opens · {attCount} quizzes · {qsAsked} questions
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-indigo-300">
                          {subChs.length} chapters
                        </span>
                      </button>

                      {expanded && (
                        <div className="border-t border-slate-800/80 px-4 py-3">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="text-slate-400">
                                <th className="py-1.5 font-semibold">Chapter</th>
                                <th className="py-1.5 font-semibold">Notes opens</th>
                                <th className="py-1.5 font-semibold">Cards</th>
                                <th className="py-1.5 font-semibold">Bank Qs</th>
                                <th className="py-1.5 font-semibold">Status &amp; Tools</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/60">
                              {subChs.map((ch) => {
                                const chOpens = noteOpenEvents.filter((e) => e.chapterId === ch.id).length;
                                const chCards = dataset.flashcards.filter((f) => f.chapter_id === ch.id).length;
                                const chQs = dataset.questions.filter((q) => q.chapter_id === ch.id).length;
                                return (
                                  <tr key={ch.id}>
                                    <td className="py-2 text-slate-200">
                                      {ch.chapter_number}. {ch.title}
                                    </td>
                                    <td className="py-2 text-slate-400">{chOpens}</td>
                                    <td className="py-2 text-slate-400">{chCards}</td>
                                    <td className="py-2 text-slate-400">{chQs}</td>
                                    <td className="py-2">
                                      <div className="flex flex-wrap items-center gap-3">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void adminToggleChapterPublish(ch.id, !ch.is_published).then(refreshData)
                                          }
                                          className={ch.is_published ? 'font-semibold text-emerald-400' : 'text-slate-500'}
                                        >
                                          {ch.is_published ? 'Published' : 'Hidden'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={aiContentBusy}
                                          onClick={() => void handleAiBoostChapter(ch.id)}
                                          className="text-cyan-300 hover:text-cyan-200 disabled:opacity-50"
                                        >
                                          + AI Boost
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {showAuthorDrawer && (
              <div className="grid gap-4 lg:grid-cols-3">
                <form
                  onSubmit={(e) => void handleAiGenerateChapter(e)}
                  className="space-y-3 rounded-3xl border border-slate-800 bg-slate-900/85 p-5"
                >
                  <div className="font-display text-sm font-bold text-white">AI Generate New Chapter</div>
                  <select
                    value={newChSubject}
                    onChange={(e) => setNewChSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {dataset.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newChGrade}
                      onChange={(e) => setNewChGrade(Number(e.target.value) as GradeLevel)}
                      className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      {GRADE_LEVELS.map((g) => (
                        <option key={g} value={g}>
                          Class {g}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={newChNum}
                      onChange={(e) => setNewChNum(Number(e.target.value))}
                      className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <input
                    required
                    value={newChTitle}
                    onChange={(e) => setNewChTitle(e.target.value)}
                    placeholder="Chapter title"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    value={newChConcept}
                    onChange={(e) => setNewChConcept(e.target.value)}
                    placeholder="Optional NCERT notes / prompt"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={aiContentBusy}
                    className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {aiContentBusy ? 'Generating...' : 'Generate Chapter Bundle'}
                  </button>
                </form>

                <form
                  onSubmit={(e) => void handleAddQuestion(e)}
                  className="space-y-2.5 rounded-3xl border border-slate-800 bg-slate-900/85 p-5"
                >
                  <div className="font-display text-sm font-bold text-white">
                    Add Question (MCQ / Blank / Code Fix)
                  </div>
                  <select
                    value={qChapterId}
                    onChange={(e) => setQChapterId(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {dataset.chapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        Class {c.grade} · {c.chapter_number}. {c.title}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={qType}
                      onChange={(e) => setQType(e.target.value as QuestionType)}
                      className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      <option value="mcq">MCQ</option>
                      <option value="assertion">Assertion–Reason</option>
                      <option value="true_false">True / False</option>
                      <option value="fill_blank">Fill in Blank</option>
                      <option value="code_fix">Code Fix</option>
                    </select>
                    <select
                      value={qDiff}
                      onChange={(e) => setQDiff(e.target.value as QuestionDifficulty)}
                      className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <input
                    required
                    value={qPrompt}
                    onChange={(e) => setQPrompt(e.target.value)}
                    placeholder="Question prompt"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  {qType === 'fill_blank' || qType === 'code_fix' ? (
                    <>
                      {qType === 'code_fix' && (
                        <textarea
                          rows={2}
                          value={qStarterCode}
                          onChange={(e) => setQStarterCode(e.target.value)}
                          placeholder="Starter broken code"
                          className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                        />
                      )}
                      <textarea
                        rows={2}
                        required
                        value={qAcceptedAnswer}
                        onChange={(e) => setQAcceptedAnswer(e.target.value)}
                        placeholder={qType === 'code_fix' ? 'Accepted fixed code' : 'Accepted exact answer'}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                      />
                    </>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      {qOpts.map((opt, idx) => (
                        <input
                          key={idx}
                          required
                          value={opt}
                          onChange={(e) => {
                            const next = [...qOpts] as [string, string, string, string];
                            next[idx] = e.target.value;
                            setQOpts(next);
                          }}
                          placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                          className="rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                        />
                      ))}
                      <select
                        value={qCorrect}
                        onChange={(e) => setQCorrect(Number(e.target.value))}
                        className="col-span-2 rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      >
                        {[0, 1, 2, 3].map((ci) => (
                          <option key={ci} value={ci}>
                            Correct: Option {String.fromCharCode(65 + ci)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <input
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    placeholder="Explanation"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Save Question
                  </button>
                </form>

                <form
                  onSubmit={(e) => void handleAddFlashcard(e)}
                  className="space-y-2.5 rounded-3xl border border-slate-800 bg-slate-900/85 p-5"
                >
                  <div className="font-display text-sm font-bold text-white">Add Flashcard</div>
                  <select
                    value={fcChapterId}
                    onChange={(e) => setFcChapterId(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {dataset.chapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        Class {c.grade} · {c.chapter_number}. {c.title}
                      </option>
                    ))}
                  </select>
                  <input
                    value={fcTag}
                    onChange={(e) => setFcTag(e.target.value)}
                    placeholder="Tag (Formula / Concept / Exam Trap)"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    required
                    value={fcFront}
                    onChange={(e) => setFcFront(e.target.value)}
                    placeholder="Front question"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    required
                    value={fcBack}
                    onChange={(e) => setFcBack(e.target.value)}
                    placeholder="Concise answer"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-indigo-500 py-2.5 text-xs font-bold text-white hover:bg-indigo-400"
                  >
                    Save Flashcard
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* 6. QUESTIONS LOG */}
        {tab === 'questions' && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
            <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
              Latest questions{' '}
              <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                {questionEvents.length}
              </span>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 font-semibold">When</th>
                    <th className="py-2.5 font-semibold">Who</th>
                    <th className="py-2.5 font-semibold">Chapter</th>
                    <th className="py-2.5 font-semibold">Where</th>
                    <th className="py-2.5 font-semibold">Question</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {questionEvents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-5 text-slate-500">
                        No AI Doubt Solver questions asked yet.
                      </td>
                    </tr>
                  ) : (
                    questionEvents.map((q) => (
                      <tr key={q.id} className="hover:bg-slate-950/50">
                        <td className="whitespace-nowrap py-3 pr-4 text-slate-400">
                          {formatTraceTime(q.createdAt)}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 font-semibold">
                          {q.userId ? (
                            <button
                              type="button"
                              onClick={() => openUserDetail(q.userId!)}
                              className="text-cyan-300 hover:underline"
                            >
                              {q.userName || q.username || 'Student'}
                            </button>
                          ) : (
                            <span className="text-slate-200">{q.userName || 'Student'}</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 text-slate-200">
                          {q.chapterTitle || 'General'}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 text-indigo-300">
                          {q.where || 'AI Doubt Solver'}
                        </td>
                        <td className="py-3 text-slate-200">{q.detail}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. NOTIFICATIONS */}
        {tab === 'notifications' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleCreateAnnouncement(e)}
              className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6"
            >
              <div className="font-display text-lg font-bold text-white">Live notification</div>
              <p className="mt-0.5 text-xs text-slate-400">
                Broadcasts an announcement banner to everyone inside cogni.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Title, e.g. Class 9 Python Challenge Live"
                  className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <input
                  required
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Message details..."
                  className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="mt-3 w-full rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 py-2.5 text-xs font-bold text-white hover:opacity-95"
              >
                Send to everyone
              </button>
            </form>

            <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
              <div className="flex items-center gap-2 font-display text-base font-bold text-white">
                Notifications{' '}
                <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                  {dataset.announcements.length}
                </span>
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 font-semibold">Sent</th>
                      <th className="py-2 font-semibold">Title</th>
                      <th className="py-2 font-semibold">Message</th>
                      <th className="py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {dataset.announcements.map((a) => (
                      <tr key={a.id}>
                        <td className="whitespace-nowrap py-3 pr-4 text-slate-400">
                          {formatTraceTime(a.created_at)}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-white">{a.title}</td>
                        <td className="py-3 pr-4 text-slate-300">{a.body}</td>
                        <td className="py-3">
                          <button
                            type="button"
                            onClick={() =>
                              void adminToggleAnnouncement(a.id, !a.is_active).then(refreshData)
                            }
                            className={`text-xs font-semibold ${
                              a.is_active ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {a.is_active ? 'Active (Hide)' : 'Hidden (Activate)'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 8. FEEDBACK */}
        {tab === 'feedback' && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
            <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
              Feedback{' '}
              <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                {telemetry.feedback.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              What students typed into the sidebar Send Feedback dialog, newest first.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 font-semibold">When</th>
                    <th className="py-2 font-semibold">Name</th>
                    <th className="py-2 font-semibold">Where</th>
                    <th className="py-2 font-semibold">Feedback</th>
                    <th className="py-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {telemetry.feedback.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-5 text-slate-500">
                        No feedback messages submitted yet.
                      </td>
                    </tr>
                  ) : (
                    telemetry.feedback.map((fb) => (
                      <tr key={fb.id}>
                        <td className="whitespace-nowrap py-3 pr-4 text-slate-400">
                          {formatTraceTime(fb.createdAt)}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 font-semibold text-cyan-300">
                          {fb.name}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 font-mono text-[11px] text-slate-400">
                          {fb.where}
                        </td>
                        <td className="py-3 pr-4 text-slate-200">{fb.message}</td>
                        <td className="py-3">
                          <button
                            type="button"
                            onClick={() => {
                              void deleteStudentFeedback(fb.id).then(loadTelemetry);
                            }}
                            className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 9. SETTINGS / DIAGNOSTICS */}
        {tab === 'settings' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
              <div className="font-display text-base font-bold text-white">
                Owner Console Security &amp; Access
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                Guest &ldquo;Student Workspace&rdquo; accounts are permanently disabled—every student must sign in or create an account to use cogni. This Admin Console operates standalone under your server-verified owner session without creating any student row.
              </p>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-300">
                Owner-only authentication active · Session auto-locks on browser close or Lock click.
              </div>
            </div>

            <div className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900/85 p-6">
              <div className="font-display text-base font-bold text-white">
                Auth, AI &amp; Backup Diagnostics
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={googleClientIdInput}
                  onChange={(e) => setGoogleClientIdInput(e.target.value)}
                  placeholder="Google OAuth Client ID"
                  className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    saveGoogleClientId(googleClientIdInput.trim());
                    showToast('Google Client ID updated.');
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Save Google ID
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>
                  AI Provider: <strong className="text-cyan-300">{getActiveAiProvider()}</strong>
                </span>
                <span>·</span>
                <span>
                  Backend:{' '}
                  <strong className="text-indigo-300">
                    {isSupabaseConfigured ? 'Supabase' : 'Netlify / Local Multi-Sync'}
                  </strong>
                </span>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await changeOwnerAdminPin(nextPinInput.trim());
                  if (res.error) {
                    showToast(res.error);
                  } else {
                    setNextPinInput('');
                    showToast('Owner Admin passcode updated.');
                  }
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  type="password"
                  value={nextPinInput}
                  onChange={(e) => setNextPinInput(e.target.value)}
                  placeholder="New Owner Passcode (min 4 chars)"
                  className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Update Passcode
                </button>
              </form>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={aiTesting}
                  onClick={() => void handleTestAi()}
                  className="rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {aiTesting ? 'Testing AI...' : 'Test Live AI'}
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  Export Full JSON
                </button>
                {isDemoMode && (
                  <button
                    type="button"
                    onClick={() => {
                      resetDemoStore();
                      void refreshData();
                      showToast('Local workspace reset.');
                    }}
                    className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-950/50"
                  >
                    Reset Local Data
                  </button>
                )}
              </div>
              {aiTestResult && (
                <div className="max-h-28 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">
                  {aiTestResult}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {adminDownloadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-[#262934] bg-[#13151B] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-zinc-100">
                <Download className="h-4 w-4 text-[#8E9BFF]" /> Download Admin-Only App
              </h3>
              <button
                type="button"
                onClick={() => setAdminDownloadOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-[#1C202B] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Install a standalone <strong className="text-zinc-200">cogni Admin</strong> app scoped exclusively to <code className="text-[#8E9BFF]">/admin</code>—kept completely separate from the student app and locked behind your Owner Email + Passcode.
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={async () => {
                  if (isPwaInstalled()) {
                    setAdminInstallHint(
                      'cogni Admin is already running in standalone mode! To add another shortcut, use the browser Install icon or download the HTML launcher below.'
                    );
                    return;
                  }
                  const outcome = await triggerPwaInstall();
                  if (outcome === 'accepted') {
                    setAdminDownloadOpen(false);
                    showToast('Installing standalone cogni Admin app...');
                  } else if (outcome === 'dismissed') {
                    setAdminInstallHint('Install cancelled — click anytime to install cogni Admin.');
                  } else {
                    setAdminInstallHint(
                      'In Chrome/Edge, click the Install icon in the address bar (or Menu → Cast, save, and share → Install page as app) while on /admin to install cogni Admin Only, or use the 1-click launcher file below.'
                    );
                  }
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[#2E3556] bg-[#1D2136] p-3.5 text-left transition hover:bg-[#242A44]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#6D7BFF] text-white">
                  <Smartphone className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-zinc-100">
                    Install cogni Admin Standalone App
                  </div>
                  <div className="text-[11px] text-zinc-300">
                    {installPromptReady
                      ? 'Ready for 1-click Admin-only install (scope: /admin)'
                      : 'Install dedicated /admin window on Desktop or Mobile'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  const adminUrl = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/admin`;
                  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="refresh" content="0; url=${adminUrl}" />
  <title>cogni Admin Console</title>
  <style>body{margin:0;background:#0B0C10;color:#F4F4F5;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh}a{color:#8E9BFF}</style>
</head>
<body>
  <p>Opening <a href="${adminUrl}">cogni Owner Admin Console</a>...</p>
  <script>window.location.replace(${JSON.stringify(adminUrl)});</script>
</body>
</html>`;
                  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'cogni-admin-only.html';
                  a.click();
                  URL.revokeObjectURL(url);
                  showToast('Downloaded cogni-admin-only.html launcher.');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[#262934] bg-[#181B24] p-3.5 text-left transition hover:bg-[#1C202B]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#2E3340] bg-[#13151B] text-[#8E9BFF]">
                  <Download className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-zinc-100">
                    Download Admin-Only Launcher File
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Saves cogni-admin-only.html (double-click to open /admin directly)
                  </div>
                </div>
              </button>

              {adminInstallHint && (
                <div className="rounded-lg border border-[#2E3556] bg-[#181B24] px-3 py-2 text-[11px] leading-relaxed text-zinc-300">
                  {adminInstallHint}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
