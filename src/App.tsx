import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Ban } from 'lucide-react';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AboutLandingPage } from './pages/AboutLandingPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { ArenaPage } from './pages/ArenaPage';
import { AuthPage } from './pages/AuthPage';
import { ChapterWorkspacePage } from './pages/ChapterWorkspacePage';
import { DiagnosePage } from './pages/DiagnosePage';
import { GetStartedPage } from './pages/GetStartedPage';
import { HomePage } from './pages/HomePage';
import { MarketLabPage } from './pages/MarketLabPage';
import { PathwayPage } from './pages/PathwayPage';
import { ParentalReportPage } from './pages/ParentalReportPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProgressPage } from './pages/ProgressPage';
import { SubjectCampaignPage } from './pages/SubjectCampaignPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { TutorPage } from './pages/TutorPage';

const AppRoutes: React.FC = () => {
  const { loading, user, signOut } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Loading cogni...
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<AboutLandingPage />} />
        <Route path="/about" element={<AboutLandingPage />} />
        <Route path="/get-started" element={<GetStartedPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (user.is_blocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
        <div className="max-w-md rounded-3xl border border-rose-500/40 bg-slate-900 p-8 text-center">
          <Ban className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-4 font-display text-2xl font-bold text-white">Account Suspended</h1>
          <p className="mt-2 text-sm text-slate-300">
            {user.blocked_reason || 'This account has been blocked by the cogni owner.'}
          </p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-6 rounded-xl border border-slate-700 bg-slate-950 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/about" element={<AboutLandingPage />} />
      <Route path="/get-started" element={<GetStartedPage />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/admin" element={<AdminDashboardPage />} />
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/diagnose" element={<DiagnosePage />} />
        <Route path="/pathway" element={<PathwayPage />} />
        <Route path="/recovery" element={<Navigate to="/pathway" replace />} />
        <Route path="/subjects" element={<SubjectsPage />} />
        <Route path="/subjects/:subjectSlug" element={<SubjectCampaignPage />} />
        <Route path="/subjects/:subjectSlug/:chapterSlug" element={<ChapterWorkspacePage />} />
        <Route path="/arena" element={<ArenaPage />} />
        <Route path="/market" element={<MarketLabPage />} />
        <Route path="/tutor" element={<TutorPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/parent-report" element={<ParentalReportPage />} />
        <Route path="/parent" element={<Navigate to="/parent-report" replace />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export function App() {
  useEffect(() => {
    const isEditable = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a', 'u'].includes(e.key.toLowerCase())) {
        if (!isEditable(e.target)) {
          e.preventDefault();
        }
      }
    };

    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
