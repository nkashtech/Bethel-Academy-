const Anthropic = require('@anthropic-ai/sdk');
const { betaZodOutputFormat } = require('@anthropic-ai/sdk/helpers/beta/zod');
const { HttpError } = require('../api/middleware/validation');

// Claude drafts lessons in the Lesson Studio when ANTHROPIC_API_KEY is set on the API host. Without it the studio
// uses its own templates, so nothing here is ever called and nothing is billed.
const MODEL = 'claude-opus-5-5';
const enabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

let client;
const getClient = () => (client ||= new Anthropic({ timeout: 120000, maxRetries: 1 }));

const SYSTEM = `You help teachers at Bethel House of God Academy (BHGA), a Christian online school in South Africa teaching Grade R to Grade 10 (CAPS and Cambridge IGCSE pathways), plan live online lessons on its Edubridge platform.
Write for the phase and subject given: age-appropriate, accurate, concrete, and short enough to read on a phone. Use South African English spelling.
Lessons are taught live to a class online: plan moments where learners answer, predict or try something, not long lectures.
Respect the school's Christian ethos; never mock faith, and keep any faith reference gentle and relevant.
Return only what the schema asks for.`;

// One structured request. Server-side fallbacks let the API retry on another model if this one declines.
async function structured(prompt, schema, { maxTokens = 16000 } = {}) {
  if (!enabled()) throw new HttpError(503, 'AI drafting is not set up on this server.');
  let res;
  try {
    res = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(schema) },
      system: SYSTEM,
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

module.exports = { MODEL, enabled, structured };
