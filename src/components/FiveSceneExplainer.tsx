import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Lightbulb,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { musicEngine } from '../services/musicEngine';
import { voiceEngine, type VoiceRate } from '../services/voiceEngine';
import type { ConceptNote } from '../types/domain';
import { ScienceDiagram } from './ScienceDiagram';

const VOICE_RATES: VoiceRate[] = [0.9, 1, 1.15, 1.3];

interface FiveSceneExplainerProps {
  notes: ConceptNote[];
  chapterTitle: string;
  subjectName?: string;
  conceptsDone: boolean;
  onMarkDone: () => Promise<void>;
  onNextStage: () => void;
}

export const FiveSceneExplainer: React.FC<FiveSceneExplainerProps> = ({
  notes,
  chapterTitle,
  subjectName,
  conceptsDone,
  onMarkDone,
  onNextStage,
}) => {
  const [noteIdx, setNoteIdx] = useState(0);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [viewAll, setViewAll] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(() => voiceEngine.isSpeaking());
  const [voiceRate, setVoiceRate] = useState<VoiceRate>(() => voiceEngine.getRate());
  const [voiceName, setVoiceName] = useState(() => voiceEngine.getBestVoiceName());
  const [hasNeuralVoice, setHasNeuralVoice] = useState(() => voiceEngine.hasNeuralHumanVoice());
  const [autoAdvanceVoice, setAutoAdvanceVoice] = useState(true);

  useEffect(() => {
    const unsub = voiceEngine.subscribe(() => {
      setIsSpeaking(voiceEngine.isSpeaking());
      setVoiceRate(voiceEngine.getRate());
      setVoiceName(voiceEngine.getBestVoiceName());
      setHasNeuralVoice(voiceEngine.hasNeuralHumanVoice());
    });
    return () => {
      unsub();
      voiceEngine.stop();
    };
  }, []);

  useEffect(() => {
    voiceEngine.stop();
  }, [chapterTitle]);

  if (notes.length === 0) {
    return (
      <div className="paper-card rounded-xl p-8 text-center text-sm text-zinc-400">
        No concept scenes added yet. Admins can add concepts in Content &amp; Quizzes.
      </div>
    );
  }

  const handleGoNextStage = async () => {
    if (!conceptsDone) {
      await onMarkDone();
    }
    onNextStage();
  };

  const current = notes[noteIdx] || notes[0];

  const scenes = [
    {
      label: '1. Wait Why?',
      icon: Sparkles,
      accent: 'border-[#262934] bg-[#181B24] text-zinc-100',
      badge: 'border-[#2E3556] bg-[#1D2136] text-[#8E9BFF]',
      heading: `Wait—Why "${current.title}" Matters (No Cap)`,
      body:
        current.hook ||
        `Zero textbook yapping: in ${chapterTitle}, "${current.title}" is the exact thing examiners love sneaking into tricky MCQs.`,
      bullets: [] as string[],
    },
    {
      label: '2. The Tea',
      icon: BookOpen,
      accent: 'border-[#262934] bg-[#181B24] text-zinc-100',
      badge: 'border-sky-800/60 bg-sky-950/60 text-sky-300',
      heading: 'The Real Concept (Skipped the Boring Fluff)',
      body: current.summary,
      bullets: current.key_points,
    },
    {
      label:
        subjectName === 'Mathematics' || subjectName === 'Physics' || subjectName === 'Science'
          ? '3. Cheat Code'
          : '3. Key Rule',
      icon: Calculator,
      accent: 'border-emerald-800/50 bg-emerald-950/20 text-zinc-100',
      badge: 'border-emerald-800/60 bg-emerald-950/60 text-emerald-300',
      heading:
        subjectName === 'Mathematics' || subjectName === 'Physics' || subjectName === 'Science'
          ? 'Cheat Code — Screenshot This in Your Brain'
          : 'The Golden Rule (Lowkey Required)',
      body:
        current.formula_or_rule ||
        current.key_points[0] ||
        `Lock in the exact NCERT terms, key differences, and textbook examples in ${current.title}.`,
      bullets: [] as string[],
    },
    {
      label: '4. Brain Visual',
      icon: Lightbulb,
      accent: 'border-violet-800/50 bg-violet-950/20 text-zinc-100',
      badge: 'border-violet-800/60 bg-violet-950/60 text-violet-300',
      heading: 'Think of It Like This (Lowkey Genius)',
      body:
        current.analogy ||
        `Picture "${current.title}" in real life: connect cause to effect and anchor the main keyword (${current.key_points[0] || current.summary}) so it sticks effortlessly.`,
      bullets: [] as string[],
    },
    {
      label: '5. Don’t Get Cooked',
      icon: AlertTriangle,
      accent: 'border-amber-800/50 bg-amber-950/20 text-zinc-100',
      badge: 'border-amber-800/60 bg-amber-950/60 text-amber-300',
      heading: 'Examiner Bait — Do NOT Get Cooked Here',
      body: current.exam_trap,
      bullets: current.key_points.slice(0, 2),
    },
  ];

  const activeScene = scenes[sceneIdx];
  const SceneIcon = activeScene.icon;

  const speakCurrentScene = useCallback(
    (targetIdx = sceneIdx) => {
      const target = scenes[targetIdx];
      if (!target) return;
      const script = [
        target.heading,
        target.body,
        ...target.bullets,
      ]
        .filter(Boolean)
        .join('. ');

      voiceEngine.speak(script, () => {
        if (autoAdvanceVoice && targetIdx < 4) {
          const next = targetIdx + 1;
          setSceneIdx(next);
          speakCurrentScene(next);
        }
      });
    },
    [autoAdvanceVoice, sceneIdx, scenes]
  );

  const handleToggleListen = () => {
    if (isSpeaking) {
      voiceEngine.stop();
    } else {
      speakCurrentScene(sceneIdx);
    }
  };

  const handleSelectScene = useCallback(
    (idx: number) => {
      musicEngine.playSfx('click');
      const wasSpeaking = voiceEngine.isSpeaking();
      voiceEngine.stop();
      setSceneIdx(idx);
      if (wasSpeaking) {
        speakCurrentScene(idx);
      }
    },
    [speakCurrentScene]
  );

  useEffect(() => {
    if (viewAll) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' && sceneIdx < 4) {
        handleSelectScene(sceneIdx + 1);
      } else if (e.key === 'ArrowLeft' && sceneIdx > 0) {
        handleSelectScene(sceneIdx - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectScene, sceneIdx, viewAll]);

  return (
    <div className="animate-stage-enter space-y-5">
      {/* Mode & Topic Switcher */}
      <div className="paper-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            {notes.length} NCERT Topics in Chapter
          </span>
          <button
            type="button"
            onClick={() => {
              voiceEngine.stop();
              setViewAll(!viewAll);
            }}
            className="shrink-0 whitespace-nowrap rounded-lg border border-[#262934] bg-[#181B24] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#383E4E] hover:bg-[#1E222E]"
          >
            {viewAll ? 'Switch to 5-Scene Player' : 'View Full Sheet'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {notes.map((n, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                voiceEngine.stop();
                setNoteIdx(idx);
                setSceneIdx(0);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                noteIdx === idx
                  ? 'bg-[#6D7BFF] font-semibold text-white'
                  : 'border border-[#262934] bg-[#181B24] text-zinc-300 hover:border-[#383E4E] hover:text-white'
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  noteIdx === idx ? 'bg-white/20 text-white' : 'bg-[#262934] text-zinc-400'
                }`}
              >
                {idx + 1}
              </span>
              <span className="max-w-[220px] truncate">{n.title}</span>
            </button>
          ))}
        </div>
      </div>

      {!viewAll ? (
        <div className="paper-card rounded-xl p-5 space-y-5 sm:p-6">
          {/* Top 5-Scene Progress Strip + Step Pills */}
          <div className="space-y-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#262934]">
              <div
                className="h-full rounded-full bg-[#6D7BFF] transition-all duration-300"
                style={{ width: `${((sceneIdx + 1) / scenes.length) * 100}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#262934] bg-[#0F1117] p-1 sm:grid-cols-5">
              {scenes.map((sc, idx) => (
                <button
                  key={sc.label}
                  type="button"
                  onClick={() => handleSelectScene(idx)}
                  className={`rounded-md px-2.5 py-1.5 text-center text-[11px] font-semibold transition ${
                    sceneIdx === idx
                      ? 'bg-[#6D7BFF] text-white'
                      : idx < sceneIdx
                      ? 'text-emerald-400 hover:bg-[#181B24]'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          {/* Active Scene Stage */}
          <div
            key={`${noteIdx}-${sceneIdx}`}
            className={`animate-stage-enter min-h-[235px] rounded-xl border p-5 space-y-4 sm:p-6 ${activeScene.accent}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${activeScene.badge}`}
              >
                <SceneIcon className="h-3.5 w-3.5" />
                <span>{activeScene.label}</span>
              </div>

              {/* Fast Smooth Voice Listen Bar */}
              {voiceEngine.isSupported() && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleListen}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      isSpeaking
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-[#6D7BFF] text-white hover:bg-[#5B69F0]'
                    }`}
                  >
                    {isSpeaking ? (
                      <>
                        <span className="flex h-3 items-end gap-0.5">
                          <span className="h-3 w-0.5 rounded-full bg-white animate-eq-1" />
                          <span className="h-3 w-0.5 rounded-full bg-white animate-eq-2" />
                          <span className="h-3 w-0.5 rounded-full bg-white animate-eq-3" />
                        </span>
                        <Square className="h-2.5 w-2.5 fill-current" /> Stop Listening
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" /> Listen ({voiceRate}x)
                      </>
                    )}
                  </button>

                  <div className="flex items-center rounded-lg border border-[#262934] bg-[#13151B] p-0.5">
                    {VOICE_RATES.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => {
                          const wasSpeaking = voiceEngine.isSpeaking();
                          voiceEngine.setRate(rate);
                          setVoiceRate(rate);
                          if (wasSpeaking) {
                            speakCurrentScene(sceneIdx);
                          }
                        }}
                        className={`rounded-md px-2 py-1 text-[10px] font-bold transition ${
                          voiceRate === rate
                            ? 'bg-[#6D7BFF] text-white'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setAutoAdvanceVoice((prev) => !prev)}
                    title="Automatically advance & read next scene"
                    className={`rounded-lg border px-2.5 py-1 text-[10px] font-semibold transition ${
                      autoAdvanceVoice
                        ? 'border-emerald-800/60 bg-emerald-950/60 text-emerald-300'
                        : 'border-[#262934] bg-[#13151B] text-zinc-400'
                    }`}
                  >
                    {autoAdvanceVoice ? 'Auto-Next On' : 'Auto-Next Off'}
                  </button>

                  <span
                    title={
                      hasNeuralVoice
                        ? `Neural Human Voice: ${voiceName}`
                        : 'Open in Edge or Chrome for free built-in cloud Neural voices'
                    }
                    className="hidden sm:inline-flex items-center rounded-lg border border-[#262934] bg-[#13151B] px-2 py-1 text-[10px] font-medium text-zinc-400"
                  >
                    {voiceName}
                  </span>
                </div>
              )}
            </div>

            <h3 className="font-display text-xl font-bold tracking-tight text-zinc-100 sm:text-2xl">
              {activeScene.heading}
            </h3>

            <p className="text-[15px] leading-relaxed text-zinc-300 sm:text-base">
              {activeScene.body}
            </p>

            {activeScene.bullets.length > 0 && (
              <ul className="grid gap-2 pt-1 text-sm">
                {activeScene.bullets.map((pt, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 rounded-lg border border-[#262934] bg-[#13151B] px-3.5 py-2.5 text-zinc-200"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#262934] text-[10px] font-bold text-zinc-300">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{pt}</span>
                  </li>
                ))}
              </ul>
            )}

            {sceneIdx === 1 && (
              <ScienceDiagram
                subjectName={subjectName}
                chapterTitle={chapterTitle}
                topicTitle={current.title}
              />
            )}
          </div>

          {/* Scene Navigation */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={sceneIdx === 0}
              onClick={() => handleSelectScene(Math.max(0, sceneIdx - 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#181B24] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#202430] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Prev Scene
            </button>

            <span className="text-xs font-medium text-zinc-400">
              Scene {sceneIdx + 1} of 5 · {current.title}
            </span>

            {sceneIdx < 4 ? (
              <button
                type="button"
                onClick={() => handleSelectScene(Math.min(4, sceneIdx + 1))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D7BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B69F0]"
              >
                Next Scene <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  voiceEngine.stop();
                  if (noteIdx + 1 < notes.length) {
                    setNoteIdx((n) => n + 1);
                    setSceneIdx(0);
                  } else {
                    void handleGoNextStage();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {noteIdx + 1 < notes.length ? 'Next Topic →' : 'Go to Flashcards →'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {notes.map((note, idx) => (
            <div
              key={idx}
              className="paper-card space-y-4 rounded-xl p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-zinc-100">{note.title}</h2>
                  <p className="mt-1 text-sm text-zinc-400">{note.summary}</p>
                </div>
                {voiceEngine.isSupported() && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeaking) {
                        voiceEngine.stop();
                      } else {
                        voiceEngine.speak(
                          [
                            note.title,
                            note.summary,
                            ...note.key_points,
                            note.formula_or_rule ? `Key formula: ${note.formula_or_rule}` : '',
                            `Exam trap: ${note.exam_trap}`,
                          ]
                            .filter(Boolean)
                            .join('. ')
                        );
                      }
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#262934] bg-[#181B24] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-[#202430]"
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="h-3 w-3 fill-current" /> Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" /> Listen ({voiceRate}x)
                      </>
                    )}
                  </button>
                )}
              </div>
              <ul className="space-y-2 text-sm text-zinc-300">
                {note.key_points.map((pt, pIdx) => (
                  <li key={pIdx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6D7BFF]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              <ScienceDiagram
                subjectName={subjectName}
                chapterTitle={chapterTitle}
                topicTitle={note.title}
              />
              {note.formula_or_rule && (
                <div className="rounded-lg border border-emerald-800/60 bg-emerald-950/35 px-4 py-3 text-sm font-semibold text-emerald-200">
                  Key Formula / Rule: <span className="font-mono">{note.formula_or_rule}</span>
                </div>
              )}
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-800/60 bg-amber-950/35 px-4 py-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <span className="font-bold uppercase tracking-wider">CBSE Exam Trap: </span>
                  {note.exam_trap}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Completion Bar */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
        <div className="text-sm font-medium text-zinc-300">
          {conceptsDone
            ? 'Topics locked in! Time to speedrun Flashcards or Practice Quiz.'
            : 'Cooked all scenes? Claim +40 XP aura.'}
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            disabled={conceptsDone}
            onClick={() => void onMarkDone()}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {conceptsDone ? 'Locked In' : 'Locked In! Claim +40 XP'}
          </button>
          <button
            type="button"
            onClick={() => void handleGoNextStage()}
            className="rounded-lg border border-[#262934] bg-[#181B24] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-[#202430]"
          >
            Next: Flashcards →
          </button>
        </div>
      </div>
    </div>
  );
};
