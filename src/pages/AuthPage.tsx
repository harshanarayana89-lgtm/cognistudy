import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { CogniLogo } from '../components/CogniLogo';
import { getOnboardingPrefs, useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { getGoogleClientId, loadGoogleIdentityScript } from '../services/googleAuth';
import { trackUserHeartbeat, trackVisitorStep } from '../services/telemetryService';
import { PRESET_AVATARS, StudentAvatar } from '../components/StudentAvatar';
import { GRADE_LEVELS, type GradeLevel } from '../types/domain';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    signInWithGoogle,
    completeGoogleGsiLogin,
    signInWithEmail,
    signUpWithEmail,
    isDemoMode,
  } = useAuth();

  const prefs = getOnboardingPrefs();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [grade, setGrade] = useState<GradeLevel>(prefs?.grade || 9);
  const [section, setSection] = useState(prefs?.studyFocus || 'Board Mastery');
  const [avatarUrl, setAvatarUrl] = useState<string>('preset:dna');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const googleClientId = getGoogleClientId();
  const gsiContainerRef = useRef<HTMLDivElement | null>(null);
  const gradeRef = useRef<GradeLevel>(grade);
  gradeRef.current = grade;

  const destinationAfterLogin = prefs?.subjectSlug
    ? `/subjects/${prefs.subjectSlug}`
    : '/';

  useEffect(() => {
    trackVisitorStep('opened_signin');
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured || !googleClientId || !gsiContainerRef.current) return;
    let cancelled = false;
    void loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !gsiContainerRef.current) return;
        const g = (
          window as unknown as {
            google?: {
              accounts?: {
                id?: {
                  initialize: (cfg: {
                    client_id: string;
                    callback: (res: { credential?: string }) => void;
                  }) => void;
                  renderButton: (
                    el: HTMLElement,
                    opts: { theme: string; size: string; width: number }
                  ) => void;
                };
              };
            };
          }
        ).google;
        if (!g?.accounts?.id) return;
        g.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response) => {
            if (!response.credential) {
              setError('Google Sign-In did not return a valid credential.');
              return;
            }
            trackVisitorStep('clicked_google');
            const res = await completeGoogleGsiLogin(response.credential, gradeRef.current);
            if (res.error) setError(res.error);
            else {
              trackVisitorStep('created_account');
              navigate(destinationAfterLogin);
            }
          },
        });
        gsiContainerRef.current.innerHTML = '';
        g.accounts.id.renderButton(gsiContainerRef.current, {
          theme: 'outline',
          size: 'large',
          width: 340,
        });
      })
      .catch(() => {
        // Ignore offline/CSP load failure cleanly
      });
    return () => {
      cancelled = true;
    };
  }, [completeGoogleGsiLogin, destinationAfterLogin, googleClientId, navigate]);

  const handleGoogleSignIn = async () => {
    setError(null);
    trackVisitorStep('clicked_google');
    const res = await signInWithGoogle(grade);
    if (res.error) {
      setError(res.error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    if (mode === 'signin') {
      const res = await signInWithEmail(email, password, grade);
      if (res.error) setError(res.error);
      else {
        trackUserHeartbeat({
          userId: email.trim().toLowerCase(),
          name: email.trim(),
          username: email.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || 'student',
          lastOpened: 'Signed in',
          where: '/login',
          incrementSignIn: true,
        });
        navigate(destinationAfterLogin);
      }
    } else {
      const res = await signUpWithEmail({
        email,
        password,
        fullName,
        username,
        section,
        grade,
        avatarUrl,
      });
      if (res.error) setError(res.error);
      else {
        trackVisitorStep('created_account');
        trackVisitorStep('picked_class_subject');
        navigate(destinationAfterLogin);
      }
    }
    setSubmitting(false);
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#0B0C10] px-4 py-10 text-zinc-100">
      <div className="mx-auto mb-6 flex w-full max-w-4xl items-center justify-between">
        <Link
          to="/get-started"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <div className="flex items-center gap-4">
          <Link to="/" className="text-xs font-semibold text-zinc-400 hover:text-zinc-100">
            About cogni
          </Link>
        </div>
      </div>

      <div className="paper-card mx-auto grid w-full max-w-4xl gap-8 rounded-xl p-6 sm:p-10 lg:grid-cols-2">
        <div className="flex flex-col justify-between space-y-6">
          <div>
            <CogniLogo size="lg" />
            <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-zinc-100">
              Sign in to start your 1-on-1 session.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              {prefs?.subjectSlug
                ? `Your Class ${prefs.grade || 9} path (${prefs.subjectSlug.toUpperCase()} · ${prefs.studyFocus}) is ready right after you sign in.`
                : 'Your Class 6–10 XP, Boss Battles, Learning Patterns, and Study Coins are protected by your password.'}
            </p>
          </div>

          <ul className="space-y-3 text-sm text-zinc-300">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              {isSupabaseConfigured || googleClientId
                ? 'Password-protected accounts & Google Sign-In'
                : 'Password-protected student accounts'}
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              Socratic AI Doubt Solver &amp; 5-Scene Explainers
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              Adaptive Recovery Paths until 100% Mastered
            </li>
          </ul>
        </div>

        <div className="space-y-4 rounded-xl border border-[#262934] bg-[#181B24]/80 p-6">
          {/* Live Google Sign-In when configured via Supabase or Google OAuth Client ID */}
          {isSupabaseConfigured ? (
            <>
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="flex w-full items-center justify-center gap-3 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Continue with Google
              </button>
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#262934]" />
                <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  or
                </span>
                <div className="flex-grow border-t border-[#262934]" />
              </div>
            </>
          ) : googleClientId ? (
            <>
              <div ref={gsiContainerRef} className="flex min-h-[44px] justify-center" />
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#262934]" />
                <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  or
                </span>
                <div className="flex-grow border-t border-[#262934]" />
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-emerald-800/60 bg-emerald-950/35 px-3.5 py-2 text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span className="font-medium text-emerald-200">
                Password-Protected Student Account
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="flex rounded-lg border border-[#262934] bg-[#1A1D26] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
                  mode === 'signin' ? 'bg-[#13151B] text-zinc-100' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
                  mode === 'signup' ? 'bg-[#13151B] text-zinc-100' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="rounded-lg border border-[#262934] bg-[#13151B] p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-300">
                  Choose Your Grade (New NCERT)
                </label>
                <span className="text-[11px] font-bold text-[#8E9BFF]">Class {grade}</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {GRADE_LEVELS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGrade(g)}
                    className={`rounded-md border py-1.5 text-xs font-bold transition ${
                      grade === g
                        ? 'border-[#6D7BFF] bg-[#6D7BFF] text-white'
                        : 'border-[#262934] bg-[#181B24] text-zinc-300 hover:border-[#3A4050]'
                    }`}
                  >
                    Class {g}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'signup' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-300">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2 text-sm text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">Username</label>
                    <input
                      required
                      minLength={3}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="aarav_09"
                      className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2 text-sm text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      Study Focus
                    </label>
                    <select
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                      className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3 py-2 text-sm text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
                    >
                      <option value="Board Mastery">Board Mastery</option>
                      <option value="Concept Builder">Concept Builder</option>
                      <option value="Fast Revision">Fast Revision</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Pick Your Profile Picture / Badge
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_AVATARS.slice(0, 6).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setAvatarUrl(preset.id)}
                        className={`rounded-full p-0.5 transition ${
                          avatarUrl === preset.id
                            ? 'ring-2 ring-[#6D7BFF] ring-offset-2 ring-offset-white'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        title={preset.label}
                      >
                        <StudentAvatar name={preset.label} avatarUrl={preset.id} size="sm" />
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">
                {mode === 'signin' && isDemoMode ? 'Email or Username' : 'Email'}
              </label>
              <input
                type={mode === 'signin' && isDemoMode ? 'text' : 'email'}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  mode === 'signin' && isDemoMode
                    ? 'you@example.com or aarav_09'
                    : 'you@example.com'
                }
                className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2 text-sm text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] py-2 pl-9 pr-10 text-sm text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2 text-zinc-500 hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-800/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              disabled={submitting}
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#6D7BFF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5B69F0] disabled:opacity-60"
            >
              {submitting
                ? 'Verifying...'
                : mode === 'signin'
                ? 'Sign In'
                : 'Create Account & Start'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
