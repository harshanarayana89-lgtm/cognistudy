import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Bot, CheckCircle2, KeyRound, Send, Sparkles, Square, Trash2, Volume2 } from 'lucide-react';
import { getOnboardingPrefs, useAuth } from '../context/AuthContext';
import {
  askCogniTutor,
  clearLocalAiConfig,
  getActiveAiProvider,
  getLocalAiConfig,
  saveLocalAiConfig,
} from '../services/aiService';
import { analyzeStudentPattern } from '../services/patternEngine';
import { trackStudyEvent } from '../services/telemetryService';
import { voiceEngine } from '../services/voiceEngine';

interface ChatMsg {
  role: 'user' | 'assistant' | 'error';
  text: string;
  chapterLink?: string;
  matchedTopic?: string;
}

export const TutorPage: React.FC = () => {
  const { user, dataset, showToast } = useAuth();
  const [searchParams] = useSearchParams();

  const pattern = useMemo(
    () =>
      user
        ? analyzeStudentPattern({
            userId: user.id,
            subjects: dataset.subjects,
            chapters: dataset.chapters,
            questions: dataset.questions,
          })
        : null,
    [dataset.chapters, dataset.questions, dataset.subjects, user]
  );

  const preferredSubjectName = useMemo(() => {
    const paramSub = searchParams.get('subject');
    if (paramSub) return paramSub;
    const prefSlug = getOnboardingPrefs()?.subjectSlug;
    const prefSub = dataset.subjects.find((s) => s.slug === prefSlug)?.name;
    if (prefSub) return prefSub;
    const missedQId = pattern?.missedQuestionIds[0];
    if (missedQId) {
      const missedChId = dataset.questions.find((q) => q.id === missedQId)?.chapter_id;
      const missedSubId = dataset.chapters.find((c) => c.id === missedChId)?.subject_id;
      const missedSubName = dataset.subjects.find((s) => s.id === missedSubId)?.name;
      if (missedSubName) return missedSubName;
    }
    return dataset.subjects[0]?.name || 'Mathematics';
  }, [dataset.chapters, dataset.questions, dataset.subjects, pattern?.missedQuestionIds, searchParams]);

  const [subject, setSubject] = useState(preferredSubjectName);
  const [chapter, setChapter] = useState(searchParams.get('chapter') || '');
  const [mode, setMode] = useState<'explain' | 'solve' | 'quiz'>('explain');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [speakingMsgIdx, setSpeakingMsgIdx] = useState<number | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = voiceEngine.subscribe(() => {
      if (!voiceEngine.isSpeaking()) setSpeakingMsgIdx(null);
    });
    return () => {
      unsub();
      voiceEngine.stop();
    };
  }, []);

  const [providerStatus, setProviderStatus] = useState(getActiveAiProvider);
  const [showKeySetup, setShowKeySetup] = useState(false);
  const [keyProvider, setKeyProvider] = useState<'gemini' | 'openai'>(
    () => getLocalAiConfig()?.provider || 'gemini'
  );
  const [apiKeyInput, setApiKeyInput] = useState('');

  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    {
      role: 'assistant',
      text:
        pattern && pattern.totalAnswered > 0
          ? `Welcome back! Pattern read (${pattern.learningStyle}): ${pattern.aiInsight}\n\nType any Class ${user?.grade ?? 9} topic keyword or paste a question — I will explain the concept and method without spoiling the exact answer.`
          : `I am CogniTutor, your 1-on-1 CBSE Class ${user?.grade ?? 9} NCERT coach. Type any topic keyword or paste a question — I will explain the concept, show you the method, and guide you without spoiling the exact answer!`,
    },
  ]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const matchingChapter = useMemo(() => {
    const sub = dataset.subjects.find((s) => s.name === subject);
    const grade = user?.grade ?? 9;
    const chList = dataset.chapters.filter(
      (c) => c.grade === grade && (!sub || c.subject_id === sub.id)
    );
    if (!chapter) return chList[0];
    return chList.find((c) => c.title === chapter) || chList[0];
  }, [chapter, dataset.chapters, dataset.subjects, subject, user?.grade]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    saveLocalAiConfig(keyProvider, apiKeyInput.trim());
    setApiKeyInput('');
    setProviderStatus(getActiveAiProvider());
    setShowKeySetup(false);
    showToast(`External AI connected (${keyProvider.toUpperCase()})!`);
  };

  const handleClearKey = () => {
    clearLocalAiConfig();
    setProviderStatus(getActiveAiProvider());
    setShowKeySetup(false);
    showToast('Switched back to Built-in Cogni Socratic AI.');
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;

    const historyForModel = messages.filter(
      (m): m is { role: 'user' | 'assistant'; text: string } => m.role !== 'error'
    );

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);
    trackStudyEvent({
      kind: 'question_asked',
      userId: user?.id,
      userName: user?.full_name,
      username: user?.username,
      subjectId: matchingChapter?.subject_id,
      subjectName: subject,
      chapterId: matchingChapter?.id,
      chapterTitle: matchingChapter?.title || chapter || 'General',
      where: 'AI Doubt Solver',
      detail: q,
    });

    try {
      const res = await askCogniTutor({
        question: q,
        subject,
        chapter: matchingChapter?.title || chapter || 'General',
        mode,
        grade: user?.grade ?? 9,
        history: historyForModel,
        subjects: dataset.subjects,
        chapters: dataset.chapters,
        flashcards: dataset.flashcards,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          chapterLink: res.chapterLink,
          matchedTopic: res.matchedTopic,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to reach AI provider.';
      setMessages((prev) => [
        ...prev,
        { role: 'error', text: `External AI request failed: ${msg}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const quickKeywords = useMemo(() => {
    const s = subject.toLowerCase();
    if (s.includes('science')) {
      return [
        'pollination vs fertilisation',
        'xylem & phloem',
        'osmosis & plasmolysis',
        'tendon vs ligament',
        'latent heat',
        'displacement vs distance',
      ];
    }
    if (s.includes('math')) {
      return [
        'factor theorem',
        'x + 1/x rationalise',
        'linear pair parallel lines',
        'quadratic discriminant',
        'rational vs irrational',
      ];
    }
    if (s.includes('english')) {
      return [
        'a vs an sound rule',
        'few vs little',
        'subject-verb concord',
        'reported speech questions',
        'passive voice',
      ];
    }
    if (s.includes('social')) {
      return [
        'three estates & bastille',
        'indian standard meridian',
        'monsoon & western disturbances',
        'democracy & elections',
      ];
    }
    if (s.includes('ai')) {
      return [
        '4ws problem scoping',
        'python range loop',
        'neural network layers',
        'libreoffice calc $a$1',
      ];
    }
    return [
      '7 cs of communication',
      'ram vs rom',
      'cc vs bcc email',
      '3rs green skills',
    ];
  }, [subject]);

  const providerLabel =
    providerStatus === 'gemini'
      ? 'Live: Gemini 2.5 Flash (Socratic)'
      : providerStatus === 'openai'
      ? 'Live: OpenAI GPT-4o-mini (Socratic)'
      : providerStatus === 'supabase-edge'
      ? 'Live: Supabase Edge AI'
      : 'Built-in: Cogni Socratic AI (Ready)';

  return (
    <div className="animate-stage-enter mx-auto max-w-4xl space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
              CogniTutor · 1-on-1 Socratic AI
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-800/60 bg-emerald-950/35 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              {providerLabel}
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Enter topic keywords or paste a doubt — Cogni explains the concept and method without spoiling the exact answer.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowKeySetup(!showKeySetup)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#13151B] px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-[#1C202B]"
          >
            <KeyRound className="h-3.5 w-3.5 text-amber-400" />
            Optional LLM Key
          </button>

          <select
            aria-label="Select subject"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setChapter('');
            }}
            className="rounded-lg border border-[#262934] bg-[#13151B] px-3 py-2 text-xs font-medium text-zinc-100"
          >
            {dataset.subjects.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Select tutor mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as 'explain' | 'solve' | 'quiz')}
            className="rounded-lg border border-[#262934] bg-[#13151B] px-3 py-2 text-xs font-medium text-[#8E9BFF]"
          >
            <option value="explain">Explain Topic</option>
            <option value="solve">Guide Without Answer</option>
            <option value="quiz">Concept Check</option>
          </select>
        </div>
      </div>

      {/* Optional External AI Key Card */}
      {showKeySetup && (
        <form
          onSubmit={handleSaveKey}
          className="space-y-3 rounded-xl border border-amber-800/60 bg-amber-950/35 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-amber-100">
                Optional: Upgrade with Gemini or OpenAI Key
              </div>
              <p className="text-xs text-amber-200/80">
                Cogni&apos;s built-in Socratic keyword AI already works offline with zero setup. Add a personal API key only if you want freeform LLM replies too.
              </p>
            </div>
            {getLocalAiConfig() && (
              <button
                type="button"
                onClick={handleClearKey}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-800/60 bg-[#13151B] px-2.5 py-1 text-xs text-rose-400 hover:bg-rose-950/50"
              >
                <Trash2 className="h-3 w-3" /> Use Built-in AI
              </button>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              aria-label="AI Provider"
              value={keyProvider}
              onChange={(e) => setKeyProvider(e.target.value as 'gemini' | 'openai')}
              className="rounded-lg border border-[#2E3340] bg-[#13151B] px-3 py-2 text-xs font-semibold text-zinc-100"
            >
              <option value="gemini">Google Gemini (gemini-2.5-flash)</option>
              <option value="openai">OpenAI (gpt-4o-mini)</option>
            </select>
            <input
              type="password"
              required
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                keyProvider === 'gemini' ? 'Paste AIza... Gemini API Key' : 'Paste sk-... OpenAI API Key'
              }
              className="flex-1 rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2 text-xs text-zinc-100 focus:border-[#6D7BFF] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#6D7BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B69F0]"
            >
              Save &amp; Connect
            </button>
          </div>
        </form>
      )}

      {/* Quick Keyword Chips */}
      <div className="flex flex-wrap gap-1.5">
        {quickKeywords.map((kw) => (
          <button
            key={kw}
            type="button"
            onClick={() => setInput(kw)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#13151B] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-[#1C202B] hover:text-zinc-100"
          >
            <Sparkles className="h-3 w-3 text-[#8E9BFF]" /> {kw}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="paper-card flex h-[460px] flex-col rounded-xl">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] whitespace-pre-line rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#6D7BFF] text-white'
                    : msg.role === 'error'
                    ? 'border border-rose-800/60 bg-rose-950/40 text-rose-200'
                    : 'border border-[#262934] bg-[#181B24] text-zinc-200'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[#8E9BFF]">
                      <Bot className="h-3.5 w-3.5" /> CogniTutor
                    </span>
                    {voiceEngine.isSupported() && (
                      <button
                        type="button"
                        onClick={() => {
                          if (speakingMsgIdx === idx) {
                            voiceEngine.stop();
                            setSpeakingMsgIdx(null);
                          } else {
                            setSpeakingMsgIdx(idx);
                            voiceEngine.speak(msg.text, () => setSpeakingMsgIdx(null));
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#262934] bg-[#13151B] px-2 py-0.5 text-[10px] font-semibold text-zinc-300 hover:bg-[#1F2330]"
                      >
                        {speakingMsgIdx === idx ? (
                          <>
                            <Square className="h-2.5 w-2.5 fill-current text-rose-400" /> Stop
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3 w-3 text-[#8E9BFF]" /> Listen
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
                {msg.role === 'error' && (
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-rose-400">
                    <AlertCircle className="h-3.5 w-3.5" /> Notice
                  </div>
                )}
                <div>{msg.text}</div>
                {msg.chapterLink && (
                  <Link
                    to={msg.chapterLink}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#2E3556] bg-[#1D2136] px-3 py-1.5 text-xs font-semibold text-[#8E9BFF] hover:bg-[#252B46]"
                  >
                    Open Chapter Loop <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            </div>
          ))}
          {loading && <div className="text-xs text-zinc-400">Thinking through the concept...</div>}
          <div ref={chatBottomRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-[#262934] bg-[#181B24]/80 p-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Enter keywords or a question (e.g. xylem, factor theorem, x + 1/x)..."
            className="flex-1 rounded-lg border border-[#2E3340] bg-[#13151B] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#6D7BFF] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D7BFF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5B69F0] disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};
