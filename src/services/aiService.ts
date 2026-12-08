import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Chapter, Flashcard, GradeLevel, Subject } from '../types/domain';
import { runLocalSocraticTutor } from './localTutorEngine';

export type AiProvider = 'cogni-socratic' | 'gemini' | 'openai' | 'supabase-edge';

const AI_KEY_STORAGE = 'cognistudy_ai_config_v1';

export interface LocalAiConfig {
  provider: 'gemini' | 'openai';
  apiKey: string;
}

export function getLocalAiConfig(): LocalAiConfig | null {
  try {
    const raw = localStorage.getItem(AI_KEY_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalAiConfig;
      if (parsed.apiKey?.trim()) return parsed;
    }
  } catch {
    // ignore storage read error
  }

  const envGemini = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (envGemini?.trim()) return { provider: 'gemini', apiKey: envGemini.trim() };

  const envOpenAi = import.meta.env.VITE_OPENAI_API_KEY as string | undefined;
  if (envOpenAi?.trim()) return { provider: 'openai', apiKey: envOpenAi.trim() };

  return null;
}

export function saveLocalAiConfig(provider: 'gemini' | 'openai', apiKey: string): void {
  localStorage.setItem(
    AI_KEY_STORAGE,
    JSON.stringify({ provider, apiKey: apiKey.trim() })
  );
}

export function clearLocalAiConfig(): void {
  localStorage.removeItem(AI_KEY_STORAGE);
}

export function getActiveAiProvider(): AiProvider {
  const local = getLocalAiConfig();
  if (local) return local.provider;
  if (isSupabaseConfigured) return 'supabase-edge';
  return 'cogni-socratic';
}

export async function askCogniTutor(params: {
  question: string;
  subject: string;
  chapter: string;
  mode: 'explain' | 'solve' | 'quiz';
  grade?: GradeLevel;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  subjects?: Subject[];
  chapters?: Chapter[];
  flashcards?: Flashcard[];
}): Promise<{
  answer: string;
  provider: AiProvider;
  matchedTopic?: string;
  chapterLink?: string;
}> {
  const local = getLocalAiConfig();
  const gradeLabel = params.grade ? `Class ${params.grade}` : 'Classes 6–10';
  const systemPrompt = [
    `You are CogniTutor, a 1-on-1 Socratic CBSE ${gradeLabel} NCERT teacher.`,
    `Context: Subject = ${params.subject}, Chapter = ${params.chapter}, Mode = ${params.mode}.`,
    'CRITICAL RULES:',
    '- Explain the underlying concept, formula, and CBSE exam trap clearly.',
    '- DO NOT give away the final exact answer to a homework or quiz question!',
    '- Guide the student step-by-step and end with a short guiding question so they solve the final step themselves.',
  ].join('\n');

  if (local?.provider === 'gemini') {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        local.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            ...(params.history ?? []).slice(-6).map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.text }],
            })),
            { role: 'user', parts: [{ text: params.question }] },
          ],
          generationConfig: { temperature: 0.35, maxOutputTokens: 900 },
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errBody.slice(0, 180)}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const answer = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!answer) throw new Error('Gemini returned an empty response.');
    return { answer, provider: 'gemini' };
  }

  if (local?.provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${local.apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.35,
        max_tokens: 900,
        messages: [
          { role: 'system', content: systemPrompt },
          ...(params.history ?? []).slice(-6).map((m) => ({
            role: m.role,
            content: m.text,
          })),
          { role: 'user', content: params.question },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errBody.slice(0, 180)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const answer = data.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error('OpenAI returned an empty response.');
    return { answer, provider: 'openai' };
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke<{
        answer?: string;
        error?: string;
      }>('ai-tutor', {
        body: {
          question: params.question,
          subject: params.subject,
          chapter: params.chapter,
          mode: params.mode,
        },
      });
      if (!error && data?.answer && !data?.error) {
        return { answer: data.answer, provider: 'supabase-edge' };
      }
    } catch {
      // Fall through cleanly to Cogni's built-in Socratic keyword AI
    }
  }

  const socratic = runLocalSocraticTutor({
    question: params.question,
    selectedSubjectName: params.subject,
    mode: params.mode,
    userGrade: params.grade,
    subjects: params.subjects ?? [],
    chapters: params.chapters ?? [],
    flashcards: params.flashcards ?? [],
  });

  return {
    answer: socratic.answer,
    provider: 'cogni-socratic',
    matchedTopic: socratic.matchedTopic,
    chapterLink: socratic.chapterLink,
  };
}
