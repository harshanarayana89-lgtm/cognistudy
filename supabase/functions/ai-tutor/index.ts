// Supabase Edge Function: CBSE Class 9 AI Doubt Solver
// Deploy with: supabase functions deploy ai-tutor
// Set secret:  supabase secrets set GEMINI_API_KEY=your_key  (or OPENAI_API_KEY=your_key)

// @ts-expect-error Deno global in Supabase Edge Runtime
const getEnv = (key: string): string | undefined => Deno.env.get(key);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface TutorRequest {
  question?: string;
  subject?: string;
  chapter?: string;
  mode?: 'explain' | 'solve' | 'quiz';
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  let body: TutorRequest;
  try {
    body = (await req.json()) as TutorRequest;
  } catch {
    return Response.json({ error: 'Invalid JSON payload' }, { status: 400, headers: corsHeaders });
  }

  const question = body.question?.trim();
  if (!question) {
    return Response.json({ error: 'Question is required' }, { status: 400, headers: corsHeaders });
  }

  const subject = body.subject || 'CBSE Class 9';
  const chapter = body.chapter || 'General Syllabus';
  const mode = body.mode || 'explain';

  const systemPrompt = [
    'You are CogniTutor, an encouraging, ultra-clear CBSE Class 9 NCERT tutor.',
    `Context: Subject = ${subject}, Chapter = ${chapter}, Mode = ${mode}.`,
    'Rules:',
    '- Stick strictly to NCERT Class 9 level concepts and terminology.',
    '- Use crisp headings, bullet points, and step-by-step math/science reasoning.',
    '- End with one quick check-your-understanding tip or common CBSE exam trap.',
  ].join('\n');

  const geminiKey = getEnv('GEMINI_API_KEY');
  const openaiKey = getEnv('OPENAI_API_KEY');

  try {
    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: question }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 900 },
          }),
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        return Response.json(
          { error: `Gemini API error (${res.status}): ${errText.slice(0, 200)}` },
          { status: 502, headers: corsHeaders }
        );
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const answer =
        data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ||
        'No response generated.';
      return Response.json({ answer, provider: 'gemini' }, { headers: corsHeaders });
    }

    if (openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.4,
          max_tokens: 900,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: question },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        return Response.json(
          { error: `OpenAI API error (${res.status}): ${errText.slice(0, 200)}` },
          { status: 502, headers: corsHeaders }
        );
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const answer = data.choices?.[0]?.message?.content || 'No response generated.';
      return Response.json({ answer, provider: 'openai' }, { headers: corsHeaders });
    }

    return Response.json(
      { error: 'AI_KEY_MISSING' },
      { status: 503, headers: corsHeaders }
    );
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Unexpected server error' },
      { status: 500, headers: corsHeaders }
    );
  }
}

// @ts-expect-error Deno.serve entrypoint in Supabase Edge Runtime
Deno.serve(handler);
