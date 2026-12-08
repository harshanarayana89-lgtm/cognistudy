import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Camera,
  Check,
  FileText,
  Flame,
  LogOut,
  Save,
  SlidersHorizontal,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AvatarPickerModal } from '../components/AvatarPickerModal';
import { PRESET_AVATARS, StudentAvatar } from '../components/StudentAvatar';
import { getOnboardingPrefs, saveOnboardingPrefs, useAuth } from '../context/AuthContext';
import { MOTIVATION_TRACKS, musicEngine, type TrackId } from '../services/musicEngine';
import { voiceEngine, type VoiceRate } from '../services/voiceEngine';
import { computeRank, GRADE_LEVELS, type GradeLevel } from '../types/domain';

const VOICE_RATES: VoiceRate[] = [0.9, 1, 1.15, 1.3];

export const ProfilePage: React.FC = () => {
  const { user, dataset, updateProfile, updateAvatar, signOut, showToast } = useAuth();
  const initialPrefs = getOnboardingPrefs();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [grade, setGrade] = useState<GradeLevel>(user?.grade ?? 9);
  const [section, setSection] = useState(user?.section || 'Board Mastery');
  const [subjectSlug, setSubjectSlug] = useState(initialPrefs?.subjectSlug || 'science');
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  const [soundMuted, setSoundMuted] = useState(() => musicEngine.isMuted());
  const [trackPref, setTrackPref] = useState<'auto' | TrackId>(() => musicEngine.getTrackPreference());
  const [voiceRate, setVoiceRate] = useState<VoiceRate>(() => voiceEngine.getRate());
  const [voicePref, setVoicePref] = useState(() => voiceEngine.getPreferredVoiceName());
  const [englishVoices, setEnglishVoices] = useState<SpeechSynthesisVoice[]>(() =>
    voiceEngine.getEnglishVoices()
  );

  useEffect(() => {
    return voiceEngine.subscribe(() => {
      setVoiceRate(voiceEngine.getRate());
      setVoicePref(voiceEngine.getPreferredVoiceName());
      setEnglishVoices(voiceEngine.getEnglishVoices());
    });
  }, []);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const rank = computeRank(user.xp);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await updateProfile({
      fullName,
      username,
      grade,
      section,
      avatarUrl: user.avatar_url,
    });
    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    saveOnboardingPrefs({
      grade,
      subjectSlug,
      studyFocus: section,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="animate-stage-enter mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-[#262934] bg-[#13151B] px-2.5 py-1 text-xs font-semibold text-zinc-300">
            <User className="h-3.5 w-3.5 text-[#8E9BFF]" /> Student Profile &amp; Settings
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Change your photo, username, Class (6–10), study focus, and audio preferences anytime.
          </p>
        </div>

        <Link
          to="/parent-report"
          className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-[#1C202B]"
        >
          <FileText className="h-4 w-4 text-emerald-400" /> View Parental Report
        </Link>
      </div>

      {/* Top Identity & Picture Banner */}
      <div className="paper-card flex flex-col gap-5 rounded-xl p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setAvatarModalOpen(true)}
            className="group relative shrink-0"
            title="Upload or change profile picture"
          >
            <StudentAvatar name={user.full_name} avatarUrl={user.avatar_url} size="xl" />
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#13151B] bg-[#6D7BFF] text-white shadow group-hover:bg-[#6D7BFF]">
              <Camera className="h-3.5 w-3.5" />
            </span>
          </button>

          <div>
            <h2 className="font-display text-xl font-bold text-zinc-100">{user.full_name}</h2>
            <p className="text-sm text-zinc-400">
              @{user.username} · Class {user.grade} · {user.section}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#1D2136] px-2.5 py-0.5 font-semibold text-[#8E9BFF]">
                <Award className="h-3.5 w-3.5" /> Lvl {rank.level} · {rank.title}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-950/35 px-2.5 py-0.5 font-semibold text-amber-300">
                <Flame className="h-3.5 w-3.5 text-amber-400" /> {user.streak_days}d streak · {user.xp} XP
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAvatarModalOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-[#1C202B]"
        >
          <Camera className="h-4 w-4" /> Change Profile Photo
        </button>
      </div>

      {/* Quick Avatar Badges */}
      <div className="paper-card rounded-xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Quick Switch Scholar Badge
          </span>
          <span className="text-[11px] text-zinc-500">Instant update</span>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {PRESET_AVATARS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => void updateAvatar(preset.id)}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition ${
                user.avatar_url === preset.id
                  ? 'border-[#6D7BFF] bg-[#1D2136] text-zinc-100'
                  : 'border-[#262934] bg-[#181B24]/80 text-zinc-400 hover:border-[#3A4050] hover:text-zinc-100'
              }`}
            >
              <StudentAvatar name={preset.label} avatarUrl={preset.id} size="sm" />
              <span className="text-[10px] font-medium leading-tight text-center">
                {preset.label.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Editable Profile Form */}
      <form
        onSubmit={handleSave}
        className="paper-card space-y-5 rounded-xl p-6"
      >
        <div className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
          <SlidersHorizontal className="h-5 w-5 text-[#8E9BFF]" /> Account &amp; NCERT Syllabus Settings
        </div>

        {error && (
          <div className="rounded-lg border border-rose-800/60 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
              Username (used for Arena invites &amp; login)
            </label>
            <input
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2.5 font-mono text-sm text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
            />
          </div>
        </div>

        {/* Class 6-10 Switcher */}
        <div>
          <label className="mb-2 block text-xs font-semibold text-zinc-300">
            New NCERT Class Level (Classes 6–10)
          </label>
          <div className="grid grid-cols-5 gap-2">
            {GRADE_LEVELS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGrade(g)}
                className={`rounded-lg border py-2.5 text-sm font-bold transition ${
                  grade === g
                    ? 'border-[#6D7BFF] bg-[#6D7BFF] text-white'
                    : 'border-[#262934] bg-[#181B24] text-zinc-400 hover:border-[#3A4050] hover:text-zinc-100'
                }`}
              >
                Class {g}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
              Main Study Goal
            </label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
            >
              <option value="Board Mastery">Board Mastery</option>
              <option value="Concept Builder">Concept Builder</option>
              <option value="Fast Revision">Fast Revision</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
              Priority Subject Focus
            </label>
            <select
              value={subjectSlug}
              onChange={(e) => setSubjectSlug(e.target.value)}
              className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
            >
              {dataset.subjects.map((sub) => (
                <option key={sub.id} value={sub.slug}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Audio & Voice Speed Preferences */}
        <div className="grid gap-4 border-t border-[#262934] pt-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
              <span>Studio Focus Audio</span>
              <button
                type="button"
                onClick={() => {
                  const next = !soundMuted;
                  musicEngine.setMuted(next);
                  setSoundMuted(next);
                  showToast(next ? 'Audio muted.' : 'Studio Focus Audio enabled.');
                }}
                className="inline-flex items-center gap-1 font-bold text-[#8E9BFF] hover:text-[#A3AEFF]"
              >
                {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {soundMuted ? 'Unmute' : 'Mute'}
              </button>
            </div>
            <select
              aria-label="Focus soundtrack preference"
              value={trackPref}
              onChange={(e) => {
                const nextPref = e.target.value as 'auto' | TrackId;
                setTrackPref(nextPref);
                musicEngine.setTrackPreference(nextPref);
                showToast(
                  nextPref === 'auto'
                    ? 'Soundtrack set to Auto by Mode.'
                    : `Selected ${MOTIVATION_TRACKS.find((t) => t.id === nextPref)?.name || nextPref}`
                );
              }}
              className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2.5 text-xs font-medium text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
            >
              <option value="auto">Auto by Study / Boss Mode</option>
              {MOTIVATION_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.vibe})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
              <span>AI Listen Narration Speed &amp; Voice</span>
              <button
                type="button"
                onClick={() =>
                  voiceEngine.speak(
                    'Hi! I am your Cogni tutor. Let us master this chapter together step by step.'
                  )
                }
                className="font-bold text-[#8E9BFF] hover:text-[#A3AEFF]"
              >
                Test Voice
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1 rounded-lg border border-[#262934] bg-[#1A1D26] p-1">
              {VOICE_RATES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    voiceEngine.setRate(r);
                    setVoiceRate(r);
                  }}
                  className={`rounded-md py-1.5 text-xs font-bold transition ${
                    voiceRate === r
                      ? 'bg-[#13151B] text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {r}x
                </button>
              ))}
            </div>
            <select
              aria-label="Tutor voice selection"
              value={voicePref}
              onChange={(e) => {
                voiceEngine.setPreferredVoiceName(e.target.value);
                setVoicePref(e.target.value);
              }}
              className="w-full rounded-lg border border-[#2E3340] bg-[#13151B] px-3 py-2 text-xs font-medium text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
            >
              <option value="auto">
                Auto Best Human Voice ({voiceEngine.getBestVoiceName()})
              </option>
              {englishVoices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            {!voiceEngine.hasNeuralHumanVoice() && (
              <p className="text-[11px] leading-snug text-amber-300">
                Tip: Open in Microsoft Edge or Chrome for free built-in cloud Neural voices, or connect a Gemini/OpenAI key in AI Doubt Solver.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262934] pt-4">
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-800/60 bg-rose-950/40 px-4 py-2.5 text-xs font-semibold text-rose-400 hover:bg-rose-950/70"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6D7BFF] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#5B69F0] disabled:opacity-60"
          >
            {savedNotice ? (
              <>
                <Check className="h-4 w-4" /> Saved Changes
              </>
            ) : (
              <>
                <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Profile'}
              </>
            )}
          </button>
        </div>
      </form>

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
