import { env } from './env';

export class LlmMeter {
  inTok = 0;
  outTok = 0;
  calls = 0;
  get cost() {
    return (this.inTok * env.PRICE_IN + this.outTok * env.PRICE_OUT) / 1_000_000;
  }
}

function parseJson<T>(text: string): T {
  let t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a >= 0 && b > a) t = t.slice(a, b + 1);
  return JSON.parse(t) as T;
}

async function gemini(system: string, user: string, meter: LlmMeter): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
    }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error('Gemini error: ' + JSON.stringify(j).slice(0, 300));
  meter.inTok += j.usageMetadata?.promptTokenCount || 0;
  meter.outTok += (j.usageMetadata?.candidatesTokenCount || 0) + (j.usageMetadata?.thoughtsTokenCount || 0);
  return (j.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
}

async function anthropic(system: string, user: string, meter: LlmMeter): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: env.ANTHROPIC_MODEL, max_tokens: 4000, temperature: 0.2, system, messages: [{ role: 'user', content: user }] }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error('Anthropic error: ' + JSON.stringify(j).slice(0, 300));
  meter.inTok += j.usage?.input_tokens || 0;
  meter.outTok += j.usage?.output_tokens || 0;
  return (j.content || []).map((c: any) => c.text || '').join('');
}

export async function llmJson<T>(system: string, user: string, meter: LlmMeter): Promise<T> {
  meter.calls++;
  const fn = env.LLM_PROVIDER === 'anthropic' ? anthropic : gemini;
  let lastErr: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      return parseJson<T>(await fn(system, user + (i ? '\n\nReturn ONLY valid JSON.' : ''), meter));
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}
