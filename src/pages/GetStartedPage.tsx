import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { CogniLogo } from '../components/CogniLogo';
import { SEED_CHAPTERS, SEED_SUBJECTS } from '../data/seedContent';
import { saveOnboardingPrefs } from '../context/AuthContext';
import { GRADE_LEVELS, type GradeLevel } from '../types/domain';

const STUDY_GOALS = [
  {
    id: 'Board Mastery',
    title: 'Board Mastery (100% Chapters)',
    desc: 'Go step-by-step through every chapter and defeat every Boss.',
  },
  {
    id: 'Concept Builder',
    title: 'Fix Weak Spots First',
    desc: 'Start with a quick Weakness Check and build a Recovery Path.',
  },
  {
    id: 'Fast Revision',
    title: 'Fast Exam Revision',
    desc: 'Rapid Flashcards, Exam Traps, and Timed Mock Sprints.',
  },
];

export const GetStartedPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedGrade, setSelectedGrade] = useState<GradeLevel>(9);
  const [selectedSubject, setSelectedSubject] = useState('science');
  const [selectedGoal, setSelectedGoal] = useState('Board Mastery');

  const handleContinue = () => {
    saveOnboardingPrefs({
      grade: selectedGrade,
      subjectSlug: selectedSubject,
      studyFocus: selectedGoal,
    });
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#0B0C10] px-4 py-8 text-zinc-100">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-zinc-100">
            <ArrowLeft className="h-4 w-4" /> Back to About cogni
          </Link>
          <CogniLogo size="sm" />
        </div>

        <div className="paper-card rounded-xl p-6 sm:p-10 space-y-8">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-1 text-xs font-semibold text-[#8E9BFF]">
              <Sparkles className="h-3.5 w-3.5" /> Step 1 of 2 · Personalize Your 1-on-1 Path
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
              Which Class &amp; subject do you want to master first?
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Full New NCERT coverage for Classes 6–10 — pick your Class, starting subject, and study style.
            </p>
          </div>

          {/* Class 6-10 Picker */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Select Your NCERT Class
            </div>
            <div className="flex flex-wrap gap-2">
              {GRADE_LEVELS.map((g) => {
                const active = selectedGrade === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGrade(g)}
                    className={`rounded-lg border px-4 py-2 text-xs font-bold transition ${
                      active
                        ? 'border-[#6D7BFF] bg-[#6D7BFF] text-white'
                        : 'border-[#262934] bg-[#181B24] text-zinc-300 hover:border-[#3A4050]'
                    }`}
                  >
                    Class {g}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subject Picker */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SEED_SUBJECTS.filter((sub) =>
              SEED_CHAPTERS.some(
                (c) => c.subject_id === sub.id && c.grade === selectedGrade && c.is_published
              )
            ).map((sub) => {
              const active = selectedSubject === sub.slug;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedSubject(sub.slug)}
                  className={`rounded-xl border p-4 text-left transition ${
                    active
                      ? 'border-[#6D7BFF] bg-[#1D2136] text-zinc-100'
                      : 'border-[#262934] bg-[#13151B] text-zinc-300 hover:border-[#3A4050]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold">{sub.name}</span>
                    {active && <CheckCircle2 className="h-4 w-4 text-[#8E9BFF]" />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-zinc-400">{sub.description}</p>
                </button>
              );
            })}
          </div>

          {/* Study Style Picker */}
          <div className="space-y-3">
            <h2 className="font-display text-base font-bold text-zinc-100">
              How should cogni coach you?
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {STUDY_GOALS.map((g) => {
                const active = selectedGoal === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGoal(g.id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      active
                        ? 'border-[#6D7BFF] bg-[#1D2136] text-zinc-100'
                        : 'border-[#262934] bg-[#13151B] text-zinc-300 hover:border-[#3A4050]'
                    }`}
                  >
                    <div className="text-xs font-bold">{g.title}</div>
                    <p className="mt-1 text-[11px] text-zinc-400">{g.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262934] pt-5">
            <Link to="/login" className="text-xs font-semibold text-zinc-400 hover:text-zinc-100">
              Skip to Sign In →
            </Link>
            <button
              type="button"
              onClick={handleContinue}
              className="inline-flex items-center gap-2 rounded-lg bg-[#6D7BFF] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#5B69F0]"
            >
              Continue to Login <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
