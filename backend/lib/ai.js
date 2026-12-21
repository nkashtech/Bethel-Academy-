const Anthropic = require('@anthropic-ai/sdk');
const { z } = require('zod');
const { betaZodOutputFormat } = require('@anthropic-ai/sdk/helpers/beta/zod');
const { HttpError } = require('../api/middleware/validation');

// The AI behind the Lesson Studio drafts and the learners' AI tutor. Two providers, chosen by the keys on the API host:
// - ANTHROPIC_API_KEY: Claude (paid per use).
// - otherwise GEMINI_API_KEY: Google Gemini, free from Google AI Studio (aistudio.google.com, no card needed). The same
//   key as Bethel Music and Bethel Books. On Google's free tier Google may use what is sent to improve its products.
// With neither, the studio uses its own templates and the tutor is off: nothing is sent anywhere and nothing is billed.
const CLAUDE_MODEL = 'claude-opus-5-5';
const provider = () => (process.env.ANTHROPIC_API_KEY ? 'claude' : process.env.GEMINI_API_KEY ? 'gemini' : null);
const enabled = () => Boolean(provider());
const name = () => ({ claude: 'Claude', gemini: 'Gemini' })[provider()] || null;
const model = () => (provider() === 'claude' ? CLAUDE_MODEL : provider() === 'gemini' ? geminiModels()[0] : null);

const SYSTEM = `You help teachers at Bethel House of God Academy (BHGA), a Christian online school in South Africa teaching Grade R to Grade 10 (CAPS and Cambridge IGCSE pathways), plan live online lessons on its Edubridge platform.
Write for the phase and subject given: age-appropriate, accurate, concrete, and short enough to read on a phone. Use South African English spelling.
Lessons are taught live to a class online: plan moments where learners answer, predict or try something, not long lectures.
Respect the school's Christian ethos; never mock faith, and keep any faith reference gentle and relevant.
Return only what the schema asks for.`;

// ---------------------------------------------------------------------------
// Claude
// ---------------------------------------------------------------------------
let client;
const getClient = () => (client ||= new Anthropic({ timeout: 120000, maxRetries: 1 }));

async function claude(prompt, schema, { maxTokens, system }) {
  let res;
  try {
    res = await getClient().beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(schema) },
      system,
      messages: [{ role: 'user', content: prompt }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI is busy right now. Please try again in a minute.');
    if (err instanceof Anthropic.AuthenticationError) throw new HttpError(503, 'The AI key on the server is not valid. Ask the administrator to check ANTHROPIC_API_KEY.');
    if (err instanceof Anthropic.APIConnectionError) throw new HttpError(503, 'Could not reach the AI service. Please try again.');
    if (err instanceof Anthropic.APIError) throw new HttpError(502, 'The AI could not draft this. Please try again.');
    throw err;
  }
  if (res.stop_reason === 'refusal') throw new HttpError(422, 'The AI declined to draft this. Try rewording the outcomes.');
  if (res.stop_reason === 'max_tokens' || !res.parsed_output) throw new HttpError(502, 'The AI draft was incomplete. Please try again.');
  return res.parsed_output;
}

// ---------------------------------------------------------------------------
// Gemini (as in Bethel Music's backend/lib/gemini.js)
// ---------------------------------------------------------------------------
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
// The first model that answers is used; GEMINI_MODEL picks another one. Flash first: lessons need the bigger model, and
// Flash-Lite stands in when Flash is busy. Google retires old models for new keys, so the "-latest" names come first.
const geminiModels = () => [...new Set([process.env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'].filter(Boolean))];

// JSON Schema (from zod) → the schema Gemini expects.
function toGeminiSchema(s) {
  if (!s || typeof s !== 'object') return s;
  const out = {};
  let src = s;
  const alts = s.anyOf || s.oneOf;
  if (alts) {
    if (alts.some((a) => a.type === 'null')) out.nullable = true;
    src = alts.find((a) => a.type !== 'null') || {};
  }
  let type = src.type;
  if (Array.isArray(type)) {
    if (type.includes('null')) out.nullable = true;
    type = type.find((t) => t !== 'null');
  }
  if (type) out.type = String(type).toUpperCase();
  if (src.enum) out.enum = src.enum;
  if (src.description) out.description = src.description;
  if (src.items) out.items = toGeminiSchema(src.items);
  if (src.properties) {
    out.properties = Object.fromEntries(Object.entries(src.properties).map(([k, v]) => [k, toGeminiSchema(v)]));
    if (src.required) out.required = src.required;
    out.propertyOrdering = Object.keys(src.properties);
  }
  return out;
}

async function geminiCall(model, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${GEMINI_BASE}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data?.error?.message || `Gemini answered ${r.status}`), { status: r.status });
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw Object.assign(new Error('Gemini took too long.'), { status: 504 });
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// The JSON object in a reply (it may come wrapped in ```json fences or a sentence).
function parseJson(text) {
  try { return JSON.parse(text); } catch { /* look for the object */ }
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(text.slice(a, b + 1)); } catch { /* fall through */ } }
  return null;
}

async function gemini(prompt, schema, { system, timeoutMs }) {
  const responseSchema = toGeminiSchema(z.toJSONSchema(schema));
  const started = Date.now();
  let lastErr = null;
  for (const m of geminiModels()) {
    const left = timeoutMs - (Date.now() - started);
    if (left < 8000) break;
    try {
      const data = await geminiCall(m, {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, responseMimeType: 'application/json', responseSchema },
      }, Math.min(left, 50000)); // a model that hangs leaves time for the next one
      const cand = data?.candidates?.[0];
      if (data?.promptFeedback?.blockReason || cand?.finishReason === 'SAFETY' || cand?.finishReason === 'PROHIBITED_CONTENT') {
        throw new HttpError(422, 'The AI declined to answer this. Try rewording it.');
      }
      const parsed = parseJson((cand?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join(''));
      if (parsed) {
        // The routes clean every field anyway, so a reply that is slightly off the schema is still used.
        const checked = schema.safeParse(parsed);
        return checked.success ? checked.data : parsed;
      }
      lastErr = Object.assign(new Error(cand?.finishReason === 'MAX_TOKENS' ? 'The AI draft was incomplete.' : 'Gemini gave an unreadable answer.'), { status: 502 });
    } catch (e) {
      if (e instanceof HttpError) throw e;
      lastErr = e;
      console.warn('gemini', m, e.status, String(e.message).slice(0, 160));
      if (e.status === 401 || e.status === 403 || (e.status === 400 && /API key/i.test(e.message))) throw new HttpError(503, 'The Gemini key was not accepted. Ask the administrator to check GEMINI_API_KEY.');
      if (e.status === 400 || e.status === 429) break; // a bad request or the free allowance is used up: another model won't help
      // missing (404), busy (5xx), slow (504) or unreadable: try the next model
    }
  }
  if (lastErr?.status === 429) throw new HttpError(429, 'The free AI allowance is used up for now. Please try again in a minute (or tomorrow).');
  if (lastErr?.status === 504) throw new HttpError(504, 'The AI took too long. Please try again.');
  if (lastErr?.status === 503) throw new HttpError(503, 'Google’s AI is very busy right now. Please try again in a minute.');
  console.error('gemini failed', lastErr?.status, lastErr?.message);
  throw new HttpError(502, 'The AI could not answer. Please try again.');
}

// One structured request: the answer matches the zod schema (or is close enough for the routes to clean).
async function structured(prompt, schema, { maxTokens = 16000, system = SYSTEM, timeoutMs = 85000 } = {}) {
  const p = provider();
  if (p === 'claude') return claude(prompt, schema, { maxTokens, system });
  if (p === 'gemini') return gemini(prompt, schema, { system, timeoutMs }); // no output cap: Gemini counts its thinking in it
  throw new HttpError(503, 'AI is not set up on this server.');
}

module.exports = { enabled, provider, name, model, structured, toGeminiSchema };
