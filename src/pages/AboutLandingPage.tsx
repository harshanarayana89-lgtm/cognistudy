import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  Compass,
  Flame,
  Layers,
  Shield,
  Sparkles,
  Sword,
  TrendingUp,
} from 'lucide-react';
import { CogniLogo } from '../components/CogniLogo';
import { trackVisitorStep } from '../services/telemetryService';

export const AboutLandingPage: React.FC = () => {
  useEffect(() => {
    trackVisitorStep('landing_view');
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0C10] text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#262934] bg-[#13151B]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/">
            <CogniLogo size="md" subtitle="Classes 6–10 · New NCERT" />
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-semibold text-zinc-400 md:flex">
            <a href="#about" className="hover:text-zinc-100">
              About Us
            </a>
            <a href="#how-it-works" className="hover:text-zinc-100">
              How It Works
            </a>
            <a href="#subjects" className="hover:text-zinc-100">
              Subjects
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-lg border border-[#262934] bg-[#13151B] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#1C202B]"
            >
              Sign In
            </Link>
            <Link
              to="/get-started"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D7BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B69F0]"
            >
              Get Started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-md border border-[#262934] bg-[#13151B] px-3 py-1 text-xs font-semibold text-zinc-300">
            <Sparkles className="h-3.5 w-3.5 text-[#8E9BFF]" /> Built for CBSE Classes 6–10 · New NCERT · 1-on-1 AI
          </div>

          <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-zinc-100 sm:text-6xl">
            An AI tutor that learns{' '}
            <span className="text-[#8E9BFF]">how you think</span>{' '}
            — and turns mastery into a game.
          </h1>

          <p className="mt-5 text-base leading-relaxed text-zinc-400 sm:text-lg">
            Instead of dumping random notes or spoiling answers, <strong className="text-zinc-100">cogni</strong>{' '}
            spots exactly where you are lacking, teaches the concept 1-on-1, and guides you through
            Explainers, Flashcards, Practice, and Boss Battles until you hit <strong className="text-emerald-400">100% mastery</strong>.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/get-started"
              className="inline-flex items-center gap-2 rounded-lg bg-[#6D7BFF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#5B69F0]"
            >
              Get Started Free <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-[#2E3340] bg-[#13151B] px-6 py-3 text-sm font-semibold text-zinc-200 hover:bg-[#1C202B]"
            >
              I Already Have an Account
            </Link>
          </div>
        </div>
      </section>

      {/* About Us Section */}
      <section id="about" className="border-t border-[#262934] bg-[#13151B] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-[#8E9BFF]">About Us</div>
            <h2 className="mt-2 font-display text-3xl font-bold text-zinc-100">
              Why we built cogni
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              Most study apps throw 50-minute videos or static PDFs at students and leave them stuck
              when they get a question wrong. <strong className="text-zinc-100">cogni</strong> works like a personal 1-on-1 tutor:
              it tracks your speed and mistakes, explains concepts step-by-step without giving away
              the final answer, and rewards every breakthrough with XP, Boss wins, and Market coins.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#262934] bg-[#0B0C10] p-5">
              <Brain className="h-6 w-6 text-[#8E9BFF]" />
              <h3 className="mt-3 font-display text-base font-bold text-zinc-100">
                Learns Your Patterns
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Notices if you rush traps under 4s or struggle on specific formats, and builds a Recovery Path.
              </p>
            </div>
            <div className="rounded-xl border border-[#262934] bg-[#0B0C10] p-5">
              <Bot className="h-6 w-6 text-sky-400" />
              <h3 className="mt-3 font-display text-base font-bold text-zinc-100">
                Socratic Keyword AI
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Type any topic keyword — cogni teaches the rule and method without spoiling your answer.
              </p>
            </div>
            <div className="rounded-xl border border-[#262934] bg-[#0B0C10] p-5">
              <Sword className="h-6 w-6 text-rose-400" />
              <h3 className="mt-3 font-display text-base font-bold text-zinc-100">
                Boss Battles &amp; Retries
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Missed questions become targeted Comeback Runs until you defeat the Chapter Boss at 100%.
              </p>
            </div>
            <div className="rounded-xl border border-[#262934] bg-[#0B0C10] p-5">
              <TrendingUp className="h-6 w-6 text-emerald-400" />
              <h3 className="mt-3 font-display text-base font-bold text-zinc-100">
                Market &amp; Focus Beats
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Turn study XP into Study Coins in the Market Lab while listening to built-in focus beats.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-[#8E9BFF]">
            The 4-Step Loop
          </div>
          <h2 className="mt-2 font-display text-3xl font-bold text-zinc-100">
            Pick a Subject. Leave 100% Mastered.
          </h2>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-4">
          {[
            {
              step: '1',
              title: '5-Scene Explainer',
              desc: 'Hook → Core Concept → Formula → Real-Life Analogy → CBSE Exam Trap.',
              icon: BookOpen,
            },
            {
              step: '2',
              title: 'Active Flashcards',
              desc: 'Flip rapid recall cards and lock formulas into memory (+15 XP each).',
              icon: Layers,
            },
            {
              step: '3',
              title: 'Practice + Hints',
              desc: 'Use Socratic hints if stuck, and retry only the questions you missed.',
              icon: Shield,
            },
            {
              step: '4',
              title: 'Chapter Boss Battle',
              desc: 'Beat the Boss with 3 Hearts to hit 100% Mastery and unlock the next node.',
              icon: Flame,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="paper-card rounded-xl p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D2136] text-xs font-bold text-[#8E9BFF]">
                    {item.step}
                  </span>
                  <Icon className="h-5 w-5 text-zinc-500" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-zinc-100">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Subjects Strip */}
      <section id="subjects" className="border-t border-[#262934] bg-[#13151B] py-14">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          <h2 className="font-display text-2xl font-bold text-zinc-100">
            Full New NCERT Coverage Across Classes 6, 7, 8, 9 &amp; 10
          </h2>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {[
              'Mathematics',
              'Science (Phy · Chem · Bio)',
              'Social Science',
              'English',
              'AI & IT (Class 9)',
              'Employability Skills',
            ].map((sub) => (
              <span
                key={sub}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#0B0C10] px-3.5 py-2 text-xs font-semibold text-zinc-200"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> {sub}
              </span>
            ))}
          </div>

          <div className="mt-8">
            <Link
              to="/get-started"
              className="inline-flex items-center gap-2 rounded-lg bg-[#6D7BFF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#5B69F0]"
            >
              <Compass className="h-4 w-4" /> Start Your First Subject Now
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#262934] bg-[#0B0C10] py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-zinc-400 sm:px-6">
          <CogniLogo size="sm" />
          <div className="flex items-center gap-4">
            <Link to="/get-started" className="hover:text-zinc-100">
              Get Started
            </Link>
            <Link to="/login" className="hover:text-zinc-100">
              Sign In
            </Link>
            <a
              href="/admin"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-100"
            >
              Owner Admin ↗
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
