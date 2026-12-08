import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Layers, Shield, Sword } from 'lucide-react';
import { getSubjectIcon, SUBJECT_STYLE_MAP } from '../components/SubjectTheme';
import { useAuth } from '../context/AuthContext';

export const SubjectsPage: React.FC = () => {
  const { user, dataset } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSlug = searchParams.get('subject') || 'all';
  const [selectedSlug, setSelectedSlug] = useState(initialSlug);

  if (!user) return null;

  const userProgress = useMemo(
    () => dataset.progress.filter((p) => p.user_id === user.id),
    [dataset.progress, user.id]
  );

  const gradeSubjects = useMemo(
    () =>
      dataset.subjects.filter((sub) =>
        dataset.chapters.some(
          (c) =>
            c.subject_id === sub.id &&
            c.grade === user.grade &&
            (c.is_published || user.role === 'admin')
        )
      ),
    [dataset.chapters, dataset.subjects, user.grade, user.role]
  );

  const visibleSubjects = useMemo(
    () =>
      selectedSlug === 'all'
        ? gradeSubjects
        : gradeSubjects.filter((s) => s.slug === selectedSlug),
    [gradeSubjects, selectedSlug]
  );

  const handleFilter = (slug: string) => {
    setSelectedSlug(slug);
    if (slug === 'all') setSearchParams({});
    else setSearchParams({ subject: slug });
  };

  return (
    <div className="animate-stage-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center rounded-md border border-[#262934] bg-[#13151B] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Curriculum Explorer
          </span>
          <h1 className="mt-2 font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
            CBSE Class {user.grade} New NCERT Map
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Pick a chapter to follow its 4-stage loop: Concepts → Flashcards → Practice → Boss Battle.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1 rounded-lg border border-[#262934] bg-[#1A1D26] p-1">
          <button
            onClick={() => handleFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              selectedSlug === 'all'
                ? 'bg-[#13151B] text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            All Subjects
          </button>
          {gradeSubjects.map((sub) => (
            <button
              key={sub.id}
              onClick={() => handleFilter(sub.slug)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                selectedSlug === sub.slug
                  ? 'bg-[#13151B] text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {sub.name}
            </button>
          ))}
        </div>
      </div>

      {/* Subject Sections */}
      <div className="space-y-8">
        {visibleSubjects.map((sub) => {
          const style = SUBJECT_STYLE_MAP[sub.accent_color];
          const Icon = getSubjectIcon(sub.icon);
          const chapters = dataset.chapters
            .filter(
              (c) =>
                c.subject_id === sub.id &&
                c.grade === user.grade &&
                (c.is_published || user.role === 'admin')
            )
            .sort((a, b) => a.chapter_number - b.chapter_number);

          return (
            <section key={sub.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`inline-flex rounded-lg border p-2 ${style.badge}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-bold text-zinc-100">{sub.name}</h2>
                    <p className="text-xs text-zinc-400">{sub.description}</p>
                  </div>
                </div>
                <Link
                  to={`/subjects/${sub.slug}`}
                  className="rounded-lg border border-[#262934] bg-[#13151B] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#181B24]"
                >
                  Open {sub.name} Trail →
                </Link>
              </div>

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {chapters.map((ch) => {
                  const prog = userProgress.find((p) => p.chapter_id === ch.id);
                  const mastery = prog?.mastery_pct ?? 0;
                  const qCount = dataset.questions.filter((q) => q.chapter_id === ch.id).length;
                  const fcCount = dataset.flashcards.filter((f) => f.chapter_id === ch.id).length;

                  return (
                    <Link
                      key={ch.id}
                      to={`/subjects/${sub.slug}/${ch.slug}`}
                      className="paper-card paper-card-hover group flex flex-col justify-between rounded-xl p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#1A1D26] px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-zinc-300">
                            Chapter {ch.chapter_number}
                          </span>
                          {prog?.boss_defeated ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-800/60 bg-emerald-950/35 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> Boss Defeated
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#1A1D26] px-2 py-0.5 text-[11px] font-medium text-zinc-400">
                              <Sword className="h-3 w-3 text-rose-400" /> {ch.boss_name}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-3 font-display text-lg font-bold text-zinc-100 group-hover:text-[#8E9BFF]">
                          {ch.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                          {ch.summary}
                        </p>
                      </div>

                      <div className="mt-5 space-y-3 border-t border-[#262934] pt-4">
                        <div className="flex items-center justify-between text-[11px] text-zinc-400">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="h-3.5 w-3.5" /> {ch.concept_notes.length}{' '}
                            {ch.concept_notes.length === 1 ? 'Topic' : 'Topics'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Layers className="h-3.5 w-3.5" /> {fcCount}{' '}
                            {fcCount === 1 ? 'Card' : 'Cards'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Shield className="h-3.5 w-3.5" /> {Math.max(qCount, 20)} MCQs
                          </span>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-zinc-400">Mastery</span>
                            <span className={mastery >= 80 ? 'text-emerald-400' : 'text-[#8E9BFF]'}>
                              {mastery}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1A1D26]">
                            <div
                              className={`h-full rounded-full transition-all ${
                                mastery >= 80 ? 'bg-emerald-600' : 'bg-[#6D7BFF]'
                              }`}
                              style={{ width: `${mastery}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end text-xs font-semibold text-[#8E9BFF] transition-transform group-hover:translate-x-0.5">
                          Open Chapter Loop <ArrowRight className="ml-1 h-3.5 w-3.5" />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
