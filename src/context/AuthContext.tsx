import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  adminDeleteUser,
  authenticateLocalAccount,
  awardUserBonusXp,
  DEMO_STORAGE_KEY,
  fetchDataset,
  getActiveDemoUserId,
  registerLocalAccount,
  setActiveDemoUserId,
  syncGoogleLocalAccount,
  syncLeaderboardProfiles,
  syncUserState,
  updateUserAvatar,
  updateUserGrade,
  updateUserProfile,
  type AppDataset,
} from '../services/dataService';
import {
  decodeGoogleCredentialJwt,
  getGoogleClientId,
} from '../services/googleAuth';
import type { GradeLevel, Profile } from '../types/domain';

const LOCAL_SESSION_KEY = 'cognistudy_v2_local_signed_in';
const ONBOARDING_PREFS_KEY = 'cognistudy_v2_onboarding_prefs';

export interface OnboardingPrefs {
  grade: GradeLevel;
  subjectSlug: string;
  studyFocus: string;
}

export function getOnboardingPrefs(): OnboardingPrefs | null {
  try {
    const raw = localStorage.getItem(ONBOARDING_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as OnboardingPrefs;
      if (['biology', 'physics', 'chemistry'].includes(parsed.subjectSlug)) {
        return { ...parsed, subjectSlug: 'science' };
      }
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveOnboardingPrefs(prefs: OnboardingPrefs): void {
  localStorage.setItem(ONBOARDING_PREFS_KEY, JSON.stringify(prefs));
}

export function clearOnboardingPrefs(): void {
  localStorage.removeItem(ONBOARDING_PREFS_KEY);
}

interface AuthContextValue {
  loading: boolean;
  isDemoMode: boolean;
  user: Profile | null;
  dataset: AppDataset;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  awardXpBonus: (xpGain: number, label: string) => Promise<void>;
  refreshData: () => Promise<void>;
  signInWithGoogle: (grade?: GradeLevel) => Promise<{ error?: string; needsSupabase?: boolean }>;
  completeGoogleGsiLogin: (credential: string, grade?: GradeLevel) => Promise<{ error?: string }>;
  isGoogleAuthEnabled: boolean;
  signInWithEmail: (
    email: string,
    password: string,
    grade?: GradeLevel
  ) => Promise<{ error?: string }>;
  signUpWithEmail: (params: {
    email: string;
    password: string;
    fullName: string;
    username: string;
    section: string;
    grade: GradeLevel;
    avatarUrl?: string;
  }) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  switchGrade: (grade: GradeLevel) => Promise<void>;
  updateAvatar: (avatarUrl: string) => Promise<void>;
  updateProfile: (updates: {
    fullName: string;
    username: string;
    grade: GradeLevel;
    section: string;
    avatarUrl?: string | null;
  }) => Promise<{ error?: string }>;
  switchDemoUser: (userId: string) => Promise<void>;
}

const emptyDataset: AppDataset = {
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
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<Profile | null>(null);
  const [dataset, setDataset] = useState<AppDataset>(emptyDataset);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

const PENDING_LOGIN_GRADE_KEY = 'cognistudy_v2_pending_login_grade';

  const loadForUser = useCallback(async (profile: Profile | null) => {
    if (!profile) {
      setUser(null);
      setDataset(emptyDataset);
      setLoading(false);
      return;
    }
    const pendingRaw = localStorage.getItem(PENDING_LOGIN_GRADE_KEY);
    let activeProfile = profile;
    if (pendingRaw) {
      localStorage.removeItem(PENDING_LOGIN_GRADE_KEY);
      const parsedGrade = Number(pendingRaw) as GradeLevel;
      if ([6, 7, 8, 9, 10].includes(parsedGrade) && parsedGrade !== profile.grade) {
        await updateUserGrade(profile.id, parsedGrade);
        activeProfile = { ...profile, grade: parsedGrade };
      }
    }
    const data = await fetchDataset(activeProfile.id, activeProfile.role === 'admin');
    const latestProfile = data.profiles.find((p) => p.id === activeProfile.id) || activeProfile;
    setUser(latestProfile);
    setDataset(data);
    setLoading(false);
  }, []);

  const refreshData = useCallback(async () => {
    if (!user) return;
    await loadForUser(user);
  }, [loadForUser, user]);

  useEffect(() => {
    let mounted = true;

    async function resolveSupabaseProfile(authUser: {
      id: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    }): Promise<Profile | null> {
      if (!supabase) return null;
      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();
      if (prof) return prof as Profile;

      const meta = authUser.user_metadata || {};
      const emailPrefix = (authUser.email || '').split('@')[0];
      const rawUser = String(meta.username || emailPrefix || `student_${authUser.id.slice(0, 6)}`)
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '');
      const fallbackProfile: Profile = {
        id: authUser.id,
        username: rawUser.length >= 3 ? rawUser : `student_${authUser.id.slice(0, 6)}`,
        full_name: String(meta.full_name || meta.name || emailPrefix || 'cogni Student'),
        avatar_url: (meta.avatar_url as string | undefined) || 'preset:dna',
        role: 'student',
        grade: [6, 7, 8, 9, 10].includes(Number(meta.grade)) ? (Number(meta.grade) as GradeLevel) : 9,
        section: String(meta.section || 'Board Mastery'),
        xp: 0,
        level: 1,
        streak_days: 1,
        is_blocked: false,
        blocked_reason: null,
        last_active_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      const { data: upserted } = await supabase
        .from('profiles')
        .upsert(fallbackProfile, { onConflict: 'id' })
        .select('*')
        .maybeSingle();
      return (upserted as Profile | null) ?? fallbackProfile;
    }

    async function init() {
      if (!isSupabaseConfigured || !supabase) {
        const isSignedInLocally = localStorage.getItem(LOCAL_SESSION_KEY) === 'true';
        const activeId = getActiveDemoUserId();
        if (!isSignedInLocally || !activeId || activeId === 'owner-local') {
          localStorage.removeItem(LOCAL_SESSION_KEY);
          localStorage.removeItem('cognistudy_v2_active_user_v2');
          if (mounted) {
            setUser(null);
            setDataset(emptyDataset);
            setLoading(false);
          }
          return;
        }
        const data = await fetchDataset(activeId, true);
        const found = data.profiles.find((p) => p.id === activeId) || null;
        if (!found) {
          localStorage.removeItem(LOCAL_SESSION_KEY);
          localStorage.removeItem('cognistudy_v2_active_user_v2');
        }
        if (mounted) {
          setUser(found);
          setDataset(found ? data : emptyDataset);
          setLoading(false);
        }
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user) {
        const prof = await resolveSupabaseProfile(session.user);
        if (mounted) await loadForUser(prof);
      } else if (mounted) {
        setLoading(false);
      }
    }

    void init();

    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      const { data: sub } = client.auth.onAuthStateChange(async (_event, session) => {
        if (session?.user) {
          const prof = await resolveSupabaseProfile(session.user);
          await loadForUser(prof);
        } else {
          await loadForUser(null);
        }
      });
      return () => {
        mounted = false;
        sub.subscription.unsubscribe();
      };
    }

    return () => {
      mounted = false;
    };
  }, [loadForUser]);

  // Multi-tab & multi-browser leaderboard sync when running on Vite relay / local storage
  useEffect(() => {
    if (isSupabaseConfigured || !user?.id) return;
    let cancelled = false;
    const currentUserId = user.id;

    const applySyncedProfiles = (synced: Profile[]) => {
      if (cancelled) return;
      const sigOf = (list: Profile[]) =>
        list
          .map(
            (p) =>
              `${p.id}:${p.xp}:${p.level}:${p.grade}:${p.username}:${p.full_name}:${p.avatar_url || ''}:${p.role}:${Boolean(p.is_blocked)}`
          )
          .join('|');
      const nextSig = sigOf(synced);

      setDataset((prev) => {
        if (sigOf(prev.profiles) === nextSig) return prev;
        return { ...prev, profiles: synced };
      });

      const updatedMe = synced.find((p) => p.id === currentUserId);
      if (updatedMe) {
        setUser((prev) => {
          if (!prev || prev.id !== currentUserId) return prev;
          if (sigOf([prev]) === sigOf([updatedMe])) return prev;
          return updatedMe;
        });
      }
    };

    const runSync = async () => {
      const [syncedUser, synced] = await Promise.all([
        syncUserState(currentUserId),
        syncLeaderboardProfiles(currentUserId),
      ]);
      if (cancelled) return;
      if (syncedUser?.deleted) {
        localStorage.removeItem(LOCAL_SESSION_KEY);
        localStorage.removeItem('cognistudy_v2_active_user_v2');
        setUser(null);
        setDataset(emptyDataset);
        showToast('Your account was removed by the cogni owner.');
        return;
      }
      if (synced) applySyncedProfiles(synced);
      if (syncedUser) {
        setDataset((prev) => {
          const prevProgSig = prev.progress
            .map((p) => `${p.chapter_id}:${p.mastery_pct}:${p.concepts_done}:${p.flashcards_mastered}:${p.best_quiz_score}:${p.boss_defeated}`)
            .join('|');
          const nextProgressMap = new Map(prev.progress.map((p) => [`${p.user_id}:${p.chapter_id}`, p]));
          for (const rp of syncedUser.progress || []) {
            nextProgressMap.set(`${currentUserId}:${rp.chapter_id}`, { ...rp, user_id: currentUserId });
          }
          const nextProg = Array.from(nextProgressMap.values());
          const nextProgSig = nextProg
            .map((p) => `${p.chapter_id}:${p.mastery_pct}:${p.concepts_done}:${p.flashcards_mastered}:${p.best_quiz_score}:${p.boss_defeated}`)
            .join('|');
          const nextAttemptsCount = syncedUser.attempts?.length ?? 0;
          const curAttemptsCount = prev.attempts.filter((a) => a.user_id === currentUserId).length;
          const nextBadgesCount = syncedUser.userBadges?.length ?? 0;
          const curBadgesCount = prev.userBadges.filter((b) => b.user_id === currentUserId).length;
          if (
            prevProgSig === nextProgSig &&
            nextAttemptsCount <= curAttemptsCount &&
            nextBadgesCount <= curBadgesCount
          ) {
            return prev;
          }
          const attemptMap = new Map(prev.attempts.map((a) => [a.id, a]));
          for (const ra of syncedUser.attempts || []) {
            if (ra?.id && !attemptMap.has(ra.id)) attemptMap.set(ra.id, { ...ra, user_id: currentUserId });
          }
          const duelMap = new Map(prev.duels.map((d) => [d.id, d]));
          for (const rd of syncedUser.duels || []) {
            if (rd?.id) duelMap.set(rd.id, rd);
          }
          const badgeMap = new Map(prev.userBadges.map((b) => [`${b.user_id}:${b.badge_code}`, b]));
          for (const rb of syncedUser.userBadges || []) {
            if (rb?.badge_code) badgeMap.set(`${currentUserId}:${rb.badge_code}`, { ...rb, user_id: currentUserId });
          }
          return {
            ...prev,
            progress: nextProg,
            attempts: Array.from(attemptMap.values()).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')),
            duels: Array.from(duelMap.values()).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')),
            userBadges: Array.from(badgeMap.values()),
          };
        });
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === DEMO_STORAGE_KEY) {
        void runSync();
      }
    };

    const handleFocus = () => {
      void runSync();
    };

    void runSync();
    const timer = window.setInterval(runSync, 4000);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
    };
  }, [user?.id]);

  const isGoogleAuthEnabled = isSupabaseConfigured || Boolean(getGoogleClientId());

  const signInWithGoogle = async (grade?: GradeLevel) => {
    if (grade) {
      localStorage.setItem(PENDING_LOGIN_GRADE_KEY, String(grade));
    }
    if (!isSupabaseConfigured || !supabase) {
      return { needsSupabase: true };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
      },
    });
    return error ? { error: error.message } : {};
  };

  const completeGoogleGsiLogin = async (credential: string, grade?: GradeLevel) => {
    const decoded = decodeGoogleCredentialJwt(credential);
    if (!decoded) {
      return { error: 'Could not verify Google account response.' };
    }
    const profile = await syncGoogleLocalAccount({
      email: decoded.email,
      name: decoded.name,
      sub: decoded.sub,
      grade: grade ?? 9,
    });
    localStorage.setItem(LOCAL_SESSION_KEY, 'true');
    const data = await fetchDataset(profile.id, true);
    setUser(profile);
    setDataset(data);
    showToast(`Signed in with Google (Class ${profile.grade}), ${profile.full_name}!`);
    return {};
  };

  const signInWithEmail = async (emailOrUser: string, password: string, grade?: GradeLevel) => {
    if (!isSupabaseConfigured || !supabase) {
      const res = await authenticateLocalAccount(emailOrUser, password);
      if (res.error || !res.profile) return { error: res.error || 'Sign in failed.' };
      let signedInProfile = res.profile;
      if (grade && grade !== res.profile.grade) {
        await updateUserGrade(res.profile.id, grade);
        signedInProfile = { ...res.profile, grade };
      }
      localStorage.setItem(LOCAL_SESSION_KEY, 'true');
      const data = await fetchDataset(signedInProfile.id, true);
      setUser(signedInProfile);
      setDataset(data);
      showToast(`Welcome back (Class ${signedInProfile.grade}), ${signedInProfile.full_name}!`);
      return {};
    }
    if (grade) {
      localStorage.setItem(PENDING_LOGIN_GRADE_KEY, String(grade));
    }
    const { error } = await supabase.auth.signInWithPassword({ email: emailOrUser, password });
    return error ? { error: error.message } : {};
  };

  const signUpWithEmail = async (params: {
    email: string;
    password: string;
    fullName: string;
    username: string;
    section: string;
    grade: GradeLevel;
    avatarUrl?: string;
  }) => {
    if (!isSupabaseConfigured || !supabase) {
      const res = await registerLocalAccount(params);
      if (res.error || !res.profile) return { error: res.error || 'Sign up failed.' };
      localStorage.setItem(LOCAL_SESSION_KEY, 'true');
      const data = await fetchDataset(res.profile.id, true);
      setUser(res.profile);
      setDataset(data);
      showToast(`Welcome to cogni (Class ${params.grade}), ${res.profile.full_name}!`);
      return {};
    }
    const { error } = await supabase.auth.signUp({
      email: params.email,
      password: params.password,
      options: {
        data: {
          full_name: params.fullName,
          username: params.username,
          section: params.section,
          grade: params.grade,
          avatar_url: params.avatarUrl || 'preset:dna',
        },
      },
    });
    return error ? { error: error.message } : {};
  };

  const switchGrade = async (grade: GradeLevel) => {
    if (!user) return;
    await updateUserGrade(user.id, grade);
    const updatedUser: Profile = { ...user, grade };
    setUser(updatedUser);
    setDataset((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === user.id ? { ...p, grade } : p)),
    }));
    showToast(`Switched syllabus to Class ${grade} (New NCERT)`);
  };

  const updateAvatar = async (avatarUrl: string) => {
    if (!user) return;
    await updateUserAvatar(user.id, avatarUrl);
    const updatedUser: Profile = { ...user, avatar_url: avatarUrl };
    setUser(updatedUser);
    setDataset((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === user.id ? { ...p, avatar_url: avatarUrl } : p
      ),
    }));
    showToast('Profile picture updated!');
  };

  const updateProfile = async (updates: {
    fullName: string;
    username: string;
    grade: GradeLevel;
    section: string;
    avatarUrl?: string | null;
  }): Promise<{ error?: string }> => {
    if (!user) return { error: 'Not signed in.' };
    const res = await updateUserProfile(user.id, updates);
    if (res.error || !res.profile) return { error: res.error || 'Failed to update profile.' };
    setUser(res.profile);
    setDataset((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === user.id ? res.profile! : p)),
    }));
    showToast(`Profile saved! (Class ${res.profile.grade})`);
    return {};
  };

  const awardXpBonus = async (xpGain: number, label: string) => {
    if (!user || xpGain <= 0) return;
    await awardUserBonusXp(user.id, xpGain);
    await refreshData();
    showToast(`${label}: +${xpGain} XP & +${xpGain} Coins claimed!`);
  };

  const signOut = async () => {
    try {
      if (user?.id) {
        sessionStorage.removeItem(`cognistudy_v2_slide_started_${user.id}`);
        sessionStorage.removeItem(`cognistudy_v2_slide_started_v2_${user.id}`);
      }
    } catch {
      // ignore storage errors
    }
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      setUser(null);
      setDataset(emptyDataset);
    }
  };

  const deleteAccount = async () => {
    const targetId = user?.id;
    if (!targetId) return;
    try {
      sessionStorage.removeItem(`cognistudy_v2_slide_started_${targetId}`);
      sessionStorage.removeItem(`cognistudy_v2_slide_started_v2_${targetId}`);
    } catch {
      // ignore storage errors
    }
    clearOnboardingPrefs();
    localStorage.removeItem(LOCAL_SESSION_KEY);
    if (!isSupabaseConfigured) {
      localStorage.removeItem('cognistudy_v2_active_user_v2');
    }
    await adminDeleteUser(targetId);
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setDataset(emptyDataset);
  };

  const switchDemoUser = async (userId: string) => {
    if (!userId || userId === 'owner-local') return;
    localStorage.setItem(LOCAL_SESSION_KEY, 'true');
    setActiveDemoUserId(userId);
    const data = await fetchDataset(userId, true);
    const found = data.profiles.find((p) => p.id === userId) || null;
    if (!found) {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      setUser(null);
      setDataset(emptyDataset);
      return;
    }
    setUser(found);
    setDataset(data);
    showToast(`Signed in as ${found.full_name}`);
  };

  return (
    <AuthContext.Provider
      value={{
        loading,
        isDemoMode: !isSupabaseConfigured,
        user,
        dataset,
        toastMessage,
        showToast,
        awardXpBonus,
        refreshData,
        signInWithGoogle,
        completeGoogleGsiLogin,
        isGoogleAuthEnabled,
        signInWithEmail,
        signUpWithEmail,
        signOut,
        deleteAccount,
        switchGrade,
        updateAvatar,
        updateProfile,
        switchDemoUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
