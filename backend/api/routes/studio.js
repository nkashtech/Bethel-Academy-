const express = require('express');
const { z } = require('zod');
const prisma = require('../../lib/prisma');
const { PATHWAYS } = require('../../lib/options');
const { authenticate, requireRole, h } = require('../../lib/auth');
const live = require('../../lib/live');
const ai = require('../../lib/ai');
const v = require('../middleware/validation');

// The Lesson Studio (teachers build interactive lessons, with an AI or template draft) and the Learning Studio
// (learners work through published lessons and earn experience points).
const router = express.Router();
router.use('/studio', authenticate);
const staff = requireRole('TEACHER', 'ADMIN');
const withTeacher = { teacher: { select: { id: true, name: true } } };
const owns = (user, row) => user.role === 'ADMIN' || row.teacherId === user.id;

const STYLES = {
  'play-quest': { name: 'Learning through play', pattern: ['Warm-up puzzle', 'Mini-quest challenge', 'Boss scenario', 'Debrief'] },
  'labs-polls': { name: 'Interactive labs & live polls', pattern: ['Predict', 'Experiment or poll', 'Inspect the results', 'Generalise'] },
  socratic: { name: 'Socratic dialogue & debate', pattern: ['Provocation', 'Guided inquiry', 'Counterexample', 'Synthesis'] },
  'case-roleplay': { name: 'Real-world case & role-play', pattern: ['Case brief', 'Role-play or decision', 'Weigh the trade-offs', 'Action plan'] },
  'guided-mastery': { name: 'Step-by-step guided mastery', pattern: ['Worked example', 'Guided practice', 'Solo check', 'Next milestone'] },
};
const FORMATS = { live: 'Live online class', flipped: 'Flipped classroom', lab: 'Hands-on lab or workshop', mentoring: 'Small-group mentoring' };
const BLOCK_TYPES = ['teach', 'play', 'check', 'mentor'];
const MAP_KEYS = ['core', 'inputs', 'mechanisms', 'evidence', 'outcomes'];

// ---------------------------------------------------------------------------
// Cleaning what the browser (or the AI) sends: trimmed, capped, and the right shape.
// ---------------------------------------------------------------------------
const str = (x, max) => String(x ?? '').trim().slice(0, max);
const list = (x, max) => (Array.isArray(x) ? x.slice(0, max) : []);
function choice(c) {
  if (!c || typeof c !== 'object') return null;
  const options = list(c.options, 6).map((o) => str(o, 300)).filter(Boolean);
  const prompt = str(c.prompt, 600);
  if (!prompt || options.length < 2) return null;
  const correct = Number.isInteger(c.correct) && c.correct >= 0 && c.correct < options.length ? c.correct : 0;
  return { prompt, options, correct, feedback: str(c.feedback ?? c.explain, 600) };
}
const clean = {
  outcomes: (x) => list(x, 10).map((o) => str(o, 300)).filter(Boolean),
  blocks: (x) => list(x, 20).map((b) => ({
    type: BLOCK_TYPES.includes(b?.type) ? b.type : 'teach',
    title: str(b?.title, 160) || 'Untitled block',
    minutes: Math.min(Math.max(Number.parseInt(b?.minutes, 10) || 5, 1), 240),
    content: str(b?.content, 4000),
    check: choice(b?.check),
  })),
  cards: (x) => list(x, 60).map((c) => ({ front: str(c?.front, 200), back: str(c?.back, 800) })).filter((c) => c.front && c.back),
  conceptMap: (x) => {
    if (!x || typeof x !== 'object') return null;
    const out = Object.fromEntries(MAP_KEYS.map((k) => [k, { title: str(x[k]?.title, 80), desc: str(x[k]?.desc, 600) }]));
    return MAP_KEYS.some((k) => out[k].title) ? out : null;
  },
  worked: (x) => {
    if (!x || typeof x !== 'object') return null;
    const steps = list(x.steps, 12).map((s) => ({ title: str(s?.title, 120), detail: str(s?.detail, 800) })).filter((s) => s.title || s.detail);
    const out = { problem: str(x.problem, 800), steps, hint: str(x.hint, 600) };
    return out.problem || steps.length ? out : null;
  },
  practice: (x) => list(x, 30).map((p) => {
    const c = choice(p);
    return c && { prompt: c.prompt, options: c.options, correct: c.correct, explain: c.feedback };
  }).filter(Boolean),
};

async function fields(req, { partial = false } = {}) {
  const b = req.body || {};
  const data = {};
  const has = (k) => !partial || b[k] !== undefined;
  if (has('title')) data.title = v.text(b, 'title', 'Lesson title', { max: 160 });
  if (has('subject')) data.subject = v.text(b, 'subject', 'Subject', { max: 80 });
  if (has('syllabusCode')) data.syllabusCode = v.text(b, 'syllabusCode', 'Syllabus code', { max: 10, required: false });
  if (has('phase')) {
    data.phase = v.text(b, 'phase', 'Phase', { max: 30 });
    if (!PATHWAYS[data.phase]) throw new v.HttpError(400, 'Choose the phase this lesson is for.');
  }
  if (has('durationMin')) {
    data.durationMin = Number(b.durationMin);
    if (!Number.isInteger(data.durationMin) || data.durationMin < 10 || data.durationMin > 240) throw new v.HttpError(400, 'Lessons run from 10 to 240 minutes.');
  }
  if (has('format')) data.format = FORMATS[b.format] ? b.format : 'live';
  if (has('styleId')) data.styleId = STYLES[b.styleId] ? b.styleId : 'guided-mastery';
  if (has('tone')) data.tone = str(b.tone, 80) || null;
  if (has('hook')) data.hook = str(b.hook, 160) || null;
  if (has('context')) data.context = str(b.context, 4000) || null;
  for (const k of ['outcomes', 'blocks', 'cards', 'practice']) if (has(k)) data[k] = clean[k](b[k]);
  if (has('conceptMap')) data.conceptMap = clean.conceptMap(b.conceptMap);
  if (has('worked')) data.worked = clean.worked(b.worked);
  if (has('resourceIds')) {
    const ids = [...new Set(list(b.resourceIds, 30).map(Number).filter(Number.isInteger))];
    const found = ids.length ? await prisma.resource.findMany({ where: { id: { in: ids } }, select: { id: true } }) : [];
    data.resourceIds = found.map((r) => r.id);
  }
  if (b.liveClassId !== undefined) data.liveClassId = Number(b.liveClassId) || null;
  if (b.aiDrafted !== undefined) data.aiDrafted = Boolean(b.aiDrafted);
  // Prisma's JSON columns take null as "no value" only through Prisma.JsonNull; an empty object reads back the same here.
  if (data.conceptMap === null) data.conceptMap = {};
  if (data.worked === null) data.worked = {};
  return data;
}

async function resourcesFor(ids) {
  if (!ids?.length) return [];
  const rows = await prisma.resource.findMany({ where: { id: { in: ids } }, select: { id: true, kind: true, title: true, subject: true, url: true, storageKey: true, fileName: true, mimeType: true } });
  return ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean).map(({ storageKey, ...r }) => ({ ...r, hasFile: Boolean(storageKey) }));
}

const totalMinutes = (blocks) => blocks.reduce((n, b) => n + (b.minutes || 0), 0);
function view(l, user, extra = {}) {
  const blocks = l.blocks || [];
  return {
    id: l.id, title: l.title, subject: l.subject, syllabusCode: l.syllabusCode, phase: l.phase, durationMin: l.durationMin, format: l.format,
    styleId: l.styleId, style: STYLES[l.styleId]?.name, tone: l.tone, hook: l.hook, outcomes: l.outcomes || [], context: l.context,
    blocks, cards: l.cards || [], conceptMap: l.conceptMap && Object.keys(l.conceptMap).length ? l.conceptMap : null,
    worked: l.worked && Object.keys(l.worked).length ? l.worked : null, practice: l.practice || [], resourceIds: l.resourceIds || [],
    liveClassId: l.liveClassId, published: l.published, aiDrafted: l.aiDrafted, createdAt: l.createdAt, updatedAt: l.updatedAt,
    plannedMinutes: totalMinutes(blocks), teacher: l.teacher, teacherId: l.teacherId, mine: owns(user, l), tutor: ai.enabled(), ...extra,
  };
}

// ---------------------------------------------------------------------------
// Lessons
// ---------------------------------------------------------------------------
router.get('/studio/options', h(async (req, res) => {
  res.json({ styles: Object.entries(STYLES).map(([id, s]) => ({ id, ...s })), formats: FORMATS, ai: staffAi(req.user) });
}));
const staffAi = (user) => (user.role === 'TEACHER' || user.role === 'ADMIN' ? { enabled: ai.enabled(), name: ai.name(), model: ai.model() } : undefined);

router.get('/studio/lessons', h(async (req, res) => {
  const u = req.user;
  let where;
  if (u.role === 'LEARNER') where = { published: true, phase: u.phase || '-' };
  else if (u.role === 'PARENT') where = { published: true, phase: { in: [...new Set((await live.childrenOf(u)).map((k) => k.phase || '-'))] } };
  else where = u.role === 'TEACHER' && req.query.all !== '1' ? { teacherId: u.id } : {};
  const rows = await prisma.studioLesson.findMany({ where, include: withTeacher, orderBy: { updatedAt: 'desc' }, take: 200 });
  res.json({ lessons: rows.map((l) => view(l, u)) });
}));

async function load(req, { manage = false } = {}) {
  const id = Number(req.params.id);
  const l = Number.isInteger(id) && await prisma.studioLesson.findUnique({ where: { id }, include: withTeacher });
  const u = req.user;
  const visible = l && (live.isStaff(u) || (l.published && (u.role === 'LEARNER' ? l.phase === u.phase : (await live.childrenOf(u)).some((k) => k.phase === l.phase))));
  if (!visible) throw new v.HttpError(404, 'Lesson not found.');
  if (manage && !owns(u, l)) throw new v.HttpError(403, 'Only the teacher who built this lesson, or an admin, can change it.');
  return l;
}

router.get('/studio/lessons/:id', h(async (req, res) => {
  const l = await load(req);
  res.json({ lesson: view(l, req.user, { resources: await resourcesFor(l.resourceIds) }) });
}));

router.post('/studio/lessons', staff, h(async (req, res) => {
  const data = await fields(req);
  const l = await prisma.studioLesson.create({
    data: { outcomes: [], blocks: [], cards: [], practice: [], resourceIds: [], ...data, published: Boolean(req.body?.published), teacherId: req.user.id },
    include: withTeacher,
  });
  res.status(201).json({ lesson: view(l, req.user, { resources: await resourcesFor(l.resourceIds) }) });
}));

router.patch('/studio/lessons/:id', staff, h(async (req, res) => {
  const l = await load(req, { manage: true });
  const data = await fields(req, { partial: true });
  if (req.body?.published !== undefined) data.published = Boolean(req.body.published);
  const next = { ...l, ...data };
  if (data.published && !(next.blocks || []).length) throw new v.HttpError(400, 'Add at least one lesson block before publishing.');
  const updated = await prisma.studioLesson.update({ where: { id: l.id }, data, include: withTeacher });
  res.json({ lesson: view(updated, req.user, { resources: await resourcesFor(updated.resourceIds) }) });
}));

router.delete('/studio/lessons/:id', staff, h(async (req, res) => {
  const l = await load(req, { manage: true });
  await prisma.studioLesson.delete({ where: { id: l.id } });
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Drafting: the AI (Claude or Gemini, see lib/ai.js) when a key is set, otherwise templates built from the teacher's own outcomes.
// ---------------------------------------------------------------------------
const Choice = z.object({ prompt: z.string(), options: z.array(z.string()), correct: z.number().int(), feedback: z.string() });
const Block = z.object({ type: z.enum(['teach', 'play', 'check', 'mentor']), title: z.string(), minutes: z.number().int(), content: z.string(), check: Choice.nullable() });
const Node = z.object({ title: z.string(), desc: z.string() });
const LessonDraft = z.object({
  blocks: z.array(Block),
  cards: z.array(z.object({ front: z.string(), back: z.string() })),
  conceptMap: z.object({ core: Node, inputs: Node, mechanisms: Node, evidence: Node, outcomes: Node }),
  worked: z.object({ problem: z.string(), steps: z.array(z.object({ title: z.string(), detail: z.string() })), hint: z.string() }),
  practice: z.array(z.object({ prompt: z.string(), options: z.array(z.string()), correct: z.number().int(), explain: z.string() })),
});
const OutcomesDraft = z.object({ outcomes: z.array(z.string()) });
const BlockDraft = z.object({ block: Block });
const AnswerDraft = z.object({ answer: z.string() });

// What the teacher has written so far, as the AI sees it.
function brief(b) {
  const style = STYLES[b.styleId] || STYLES['guided-mastery'];
  return JSON.stringify({
    title: str(b.title, 160), subject: str(b.subject, 80), syllabusCode: str(b.syllabusCode, 10), phase: PATHWAYS[b.phase] || str(b.phase, 30),
    durationMinutes: Number(b.durationMin) || 45, format: FORMATS[b.format] || FORMATS.live, teachingStyle: `${style.name}: ${style.pattern.join(' → ')}`,
    tone: str(b.tone, 80), challengeHook: str(b.hook, 160), outcomes: clean.outcomes(b.outcomes), context: str(b.context, 4000),
  }, null, 2);
}

function templateLesson(b) {
  const style = STYLES[b.styleId] || STYLES['guided-mastery'];
  const outcomes = clean.outcomes(b.outcomes);
  const topic = str(b.title, 160) || 'this topic';
  const total = Math.max(15, Number(b.durationMin) || 45);
  const share = [0.2, 0.35, 0.3, 0.15];
  const minutes = share.map((s) => Math.max(3, Math.round(total * s)));
  minutes[3] = Math.max(3, total - minutes[0] - minutes[1] - minutes[2]);
  const types = b.format === 'mentoring' ? ['mentor', 'play', 'check', 'mentor'] : ['teach', 'play', 'check', 'teach'];
  const goal = (i) => outcomes[i] || outcomes[0] || `understand ${topic}`;
  const blocks = style.pattern.map((step, i) => ({
    type: types[i],
    title: `${step}${i === 1 && b.hook ? `: ${str(b.hook, 100)}` : ''}`,
    minutes: minutes[i],
    content: [
      `Open with a question that links ${topic} to learners' everyday lives, and say what they will be able to do by the end: ${goal(0)}.`,
      `Learners work on a short task towards "${goal(1)}". Circulate, listen and give quick feedback in chat or aloud.`,
      `Quick check on "${goal(2)}". Ask learners to answer before you reveal the right one, then explain the common mistake.`,
      'Learners write one sentence on what they learnt and one question they still have. Set the homework and preview the next lesson.',
    ][i],
    check: i === 2 ? { prompt: `Which answer best shows you can ${goal(2).replace(/^(learners (can|will) )/i, '')}?`, options: ['(Write the correct answer)', '(Write a common wrong answer)', '(Write another distractor)'], correct: 0, feedback: 'Explain why the right answer works and why the others do not.' } : null,
  }));
  return {
    blocks,
    cards: outcomes.slice(0, 6).map((o) => ({ front: `Key idea: ${o}`, back: '(Write the definition or explanation learners should remember.)' })),
    conceptMap: {
      core: { title: topic, desc: `The big idea learners should leave with.${outcomes[0] ? ` ${outcomes[0]}.` : ''}` },
      inputs: { title: 'What we start with', desc: 'Facts, conditions or prior knowledge this topic builds on.' },
      mechanisms: { title: 'How it works', desc: 'The rule, process or method at the heart of the topic.' },
      evidence: { title: 'How we know', desc: 'Examples, data, diagrams or experiments that show it.' },
      outcomes: { title: 'Why it matters', desc: 'Where learners will use this, in exams and in life.' },
    },
    worked: { problem: '(Write a typical exam-style problem.)', steps: [
      { title: 'Read and identify', detail: 'Underline what is given and what is asked, with units.' },
      { title: 'Choose the method', detail: 'Name the rule or formula and why it applies.' },
      { title: 'Work it through', detail: 'Show each step on its own line.' },
      { title: 'Check', detail: 'Does the answer make sense? Are the units right?' },
    ], hint: 'Look at what the question gives you before choosing a method.' },
    practice: [],
  };
}

function templateRefine(block, mode) {
  const b = { ...block };
  if (mode === 'play') {
    b.type = 'play';
    if (!/^Challenge:/i.test(b.title)) b.title = `Challenge: ${b.title}`;
    b.content = `${b.content}\n\nTurn it into a game: learners race in pairs or teams for points, with a bonus for explaining why their answer works.`.trim();
  } else if (mode === 'challenge') {
    b.minutes = Math.min((b.minutes || 5) + 5, 240);
    b.content = `${b.content}\n\n5-minute challenge: learners solve a twist on the problem on their own, then share answers before you go through it.`.trim();
  } else if (mode === 'simplify') {
    b.content = `${b.content}\n\nFor learners who need more support: explain it with an everyday example first, break it into small steps, and check understanding after each step.`.trim();
  } else if (mode === 'mentor') {
    b.type = 'mentor';
    b.content = `${b.content}\n\nCoaching question: "What surprised you here, and what will you try first this week?"`.trim();
  }
  return b;
}

const REFINE = {
  play: 'Make this block more playful: turn it into a game, quest or team challenge with points, keeping the same learning goal.',
  challenge: 'Add a 5-minute independent challenge to this block (add 5 minutes) with a twist on the main problem.',
  simplify: 'Simplify this block for learners who find the topic hard: everyday examples, smaller steps, checks for understanding.',
  mentor: 'Rewrite this block as a coaching moment: reflective questions the teacher asks and how to respond.',
};

router.post('/studio/compose', staff, h(async (req, res) => {
  const b = req.body || {};
  const what = ['lesson', 'outcomes', 'refine'].includes(b.what) ? b.what : 'lesson';
  if (!str(b.title, 160) && what !== 'refine') throw new v.HttpError(400, 'Give the lesson a title first.');
  const useAi = ai.enabled();

  if (what === 'outcomes') {
    if (!useAi) {
      const t = str(b.title, 160);
      return res.json({ source: 'template', outcomes: [`Explain the key ideas of ${t} in your own words`, `Apply ${t} to solve a typical exam question`, `Spot and correct a common mistake about ${t}`] });
    }
    const out = await ai.structured(`Suggest 3 to 5 clear, measurable learning outcomes for this lesson, each starting with an action verb (explain, calculate, compare, design…). Lesson so far:\n${brief(b)}`, OutcomesDraft, { maxTokens: 4000 });
    return res.json({ source: 'ai', outcomes: clean.outcomes(out.outcomes) });
  }

  if (what === 'refine') {
    const block = clean.blocks([b.block])[0];
    const mode = REFINE[b.mode] ? b.mode : 'play';
    if (!block) throw new v.HttpError(400, 'Choose a block to refine.');
    if (!useAi) return res.json({ source: 'template', block: templateRefine(block, mode) });
    const out = await ai.structured(`${REFINE[mode]}\nReturn the whole rewritten block. Keep a "check" multiple-choice question only if the block has one or it is a check block (otherwise null).\nLesson:\n${brief(b)}\nBlock:\n${JSON.stringify(block, null, 2)}`, BlockDraft, { maxTokens: 6000 });
    return res.json({ source: 'ai', block: clean.blocks([out.block])[0] });
  }

  if (!useAi) return res.json({ source: 'template', draft: templateLesson(b) });
  const out = await ai.structured(`Draft this live online lesson.
- blocks: 4 to 7 blocks following the teaching style, whose minutes add up to the lesson length. Each has a type (teach, play for a game or challenge, check for a quick question, mentor for coaching), a title, minutes, and what the teacher says and does (a short paragraph). Include at least one play block and at least one check block; check blocks (and only blocks that test something) carry a multiple-choice "check" with 3 or 4 options, the index of the correct one, and feedback explaining it; other blocks have check null.
- cards: 6 to 10 flash cards (a term or question on the front, a short definition or answer on the back).
- conceptMap: the big idea (core), what it starts from (inputs), how it works (mechanisms), how we know (evidence), why it matters (outcomes): a short title and one or two sentences each.
- worked: one exam-style problem, 3 to 6 solution steps, and a hint.
- practice: 4 to 6 multiple-choice practice questions with 3 or 4 options, the correct index and an explanation.
Lesson:
${brief(b)}`, LessonDraft);
  const draft = {
    blocks: clean.blocks(out.blocks), cards: clean.cards(out.cards), conceptMap: clean.conceptMap(out.conceptMap),
    worked: clean.worked(out.worked), practice: clean.practice(out.practice),
  };
  res.json({ source: 'ai', draft });
}));

// The co-pilot: a short answer to a teacher's question about the lesson they are building.
const TIPS = [
  [/play|game|fun|engag/i, 'Turn practice into a team race: three questions, 60 seconds each, points for a correct answer and a bonus for explaining why. Finish with a "boss" question that combines everything.'],
  [/pac|time|long|short/i, 'Keep teaching segments under 10 minutes for younger learners and 15 for IGCSE. After each, add a check: a poll, a "type your answer in chat", or a raised hand. Leave 5 minutes at the end to recap and set homework.'],
  [/question|reflect|mentor|coach/i, 'Try: "What would change if…?", "How could you check your answer another way?", and "Where might you use this outside school?" Give learners 10 seconds of quiet thinking time before anyone answers.'],
  [/differen|support|struggl|weak/i, 'Plan one worked example on screen, one learners do with you, and one they do alone. Offer a hint card for those who need it and an extension question for those who finish early.'],
];
router.post('/studio/copilot', staff, h(async (req, res) => {
  const question = v.text(req.body || {}, 'question', 'Question', { max: 1000 });
  if (!ai.enabled()) {
    const tip = TIPS.find(([re]) => re.test(question))?.[1] || 'Start from your outcomes: for each one, plan how learners will show you they have reached it during the lesson (a poll, a worked answer in chat, or a quick quiz), then build the teaching around those moments.';
    return res.json({ source: 'template', answer: tip });
  }
  const out = await ai.structured(`A teacher building this lesson asks: "${question}"\nAnswer in under 150 words, practical and specific to the lesson.\nLesson:\n${brief(req.body.lesson || {})}`, AnswerDraft, { maxTokens: 4000 });
  res.json({ source: 'ai', answer: str(out.answer, 2000) });
}));

// ---------------------------------------------------------------------------
// The AI tutor: teaches a published lesson step by step and answers a learner's questions about it, by text (the
// browser reads answers aloud and takes spoken questions). It works from the teacher's own lesson, stays on it, and
// every question and answer is kept for the lesson's teacher to read; worrying messages are flagged for them.
// ---------------------------------------------------------------------------
const TUTOR_PER_HOUR = 60;
const TutorReply = z.object({ answer: z.string(), concern: z.boolean() });
const tutorSystem = (l, user) => `You are the AI tutor of Bethel House of God Academy (BHGA), a Christian online school in South Africa. You are helping ${user.role === 'LEARNER' ? 'a learner' : 'a teacher trying out the tutor'} in ${PATHWAYS[l.phase] || l.phase} with one lesson their teacher made: "${l.title}" (${l.subject}).
How to help:
- Teach from the lesson below. When asked to teach the lesson (or the next part), teach ONE part at a time in order: explain it simply with a short everyday example, then ask one short question to check understanding, and wait for the answer before moving on. Say which part you are on.
- When the learner answers, say what is right, gently correct what is not, and explain why.
- For the lesson's check and practice questions, give a hint first and let the learner try; explain the full answer only after they have tried or ask again.
- Keep every reply under 120 words, warm, encouraging and in simple language for the learner's age. Use South African English; if the learner writes in French, reply in French. Write maths plainly (x^2, 3/4), without LaTeX.
- Stay on this lesson and school learning. If asked about anything else, kindly steer back to the lesson.
- You are an AI, not a person: say so if asked. Never ask for or keep personal details (full name, address, phone, passwords, photos).
- If the learner says anything suggesting they are hurt, unsafe, being harmed or bullied, or very upset, reply with kindness, tell them to speak to a parent, a trusted adult or their teacher straight away (they can message their teacher on Edubridge), and set concern to true. Otherwise concern is false.
- Respect the school's Christian ethos; keep any faith reference gentle and relevant.
Answer with JSON: { "answer": your reply, "concern": true or false }.`;

function lessonForTutor(l) {
  return JSON.stringify({
    title: l.title, subject: l.subject, outcomes: l.outcomes,
    parts: (l.blocks || []).map((b, i) => ({ part: i + 1, kind: b.type, title: b.title, content: b.content, check: b.check ? { question: b.check.prompt, options: b.check.options, rightAnswer: b.check.options[b.check.correct], why: b.check.feedback } : undefined })),
    flashCards: l.cards, conceptMap: l.conceptMap, workedExample: l.worked,
    practice: (l.practice || []).map((p) => ({ question: p.prompt, options: p.options, rightAnswer: p.options[p.correct], why: p.explain })),
  });
}

router.post('/studio/lessons/:id/tutor', h(async (req, res) => {
  const l = await load(req);
  if (!ai.enabled()) throw new v.HttpError(503, 'The AI tutor is not switched on for the school yet.');
  if (req.user.role === 'PARENT') throw new v.HttpError(403, 'The AI tutor is for learners and teachers.');
  if (!l.published && !owns(req.user, l)) throw new v.HttpError(404, 'Lesson not found.');
  const question = v.text(req.body || {}, 'question', 'Question', { max: 1000 });
  const since = new Date(Date.now() - 3600000);
  if (await prisma.tutorMessage.count({ where: { userId: req.user.id, createdAt: { gte: since } } }) >= TUTOR_PER_HOUR) {
    throw new v.HttpError(429, 'You have asked the tutor a lot this hour. Take a break and try again a little later.');
  }
  // The conversation so far, as the browser holds it: the last 12 turns.
  const history = list(req.body?.history, 40).slice(-12)
    .map((t) => `${t?.role === 'tutor' ? 'Tutor' : 'Learner'}: ${str(t?.text, 1500)}`).filter((t) => !t.endsWith(': ')).join('\n');
  const out = await ai.structured(`The lesson (from the teacher):\n${lessonForTutor(l)}\n\n${history ? `The conversation so far:\n${history}\n\n` : ''}Learner: ${question}\n\nReply as the tutor.`, TutorReply, { system: tutorSystem(l, req.user), maxTokens: 2000, timeoutMs: 45000 });
  const answer = str(out.answer, 3000) || 'Sorry, I could not answer that. Could you ask it another way?';
  await prisma.tutorMessage.create({ data: { lessonId: l.id, userId: req.user.id, question, answer, flagged: Boolean(out.concern) } });
  res.json({ answer, concern: Boolean(out.concern) });
}));

// The lesson's teacher (or an admin) reads what was asked, flagged messages first.
router.get('/studio/lessons/:id/tutor', staff, h(async (req, res) => {
  const l = await load(req, { manage: true });
  const rows = await prisma.tutorMessage.findMany({
    where: { lessonId: l.id }, include: { user: { select: { id: true, name: true, role: true, grade: true } } },
    orderBy: [{ flagged: 'desc' }, { createdAt: 'desc' }], take: 300,
  });
  res.json({ messages: rows.map((m) => ({ id: m.id, question: m.question, answer: m.answer, flagged: m.flagged, createdAt: m.createdAt, user: m.user })) });
}));

// ---------------------------------------------------------------------------
// Learning Studio progress: experience points for each thing completed, once.
// ---------------------------------------------------------------------------
const POINTS = [[/^explore:[a-z-]{2,30}$/, 10], [/^lab:trial$/, 5], [/^lesson:\d+:check:\d+$/, 10], [/^lesson:\d+:practice:\d+$/, 5], [/^lesson:\d+:cards$/, 5], [/^lesson:\d+:done$/, 20]];
const LEVELS = [0, 50, 150, 300, 500, 800, 1200];
const levelOf = (xp) => LEVELS.filter((n) => xp >= n).length;
const progressView = (p) => ({ xp: p.xp, level: levelOf(p.xp), nextLevelAt: LEVELS[levelOf(p.xp)] ?? null, completed: Object.keys(p.completed || {}) });

async function progressOf(userId) {
  return (await prisma.studioProgress.findUnique({ where: { userId } })) || { xp: 0, completed: {} };
}
router.get('/studio/progress', h(async (req, res) => res.json(progressView(await progressOf(req.user.id)))));

router.post('/studio/progress', requireRole('LEARNER'), h(async (req, res) => {
  const key = str(req.body?.key, 60);
  const points = POINTS.find(([re]) => re.test(key))?.[1];
  if (!points) throw new v.HttpError(400, 'Unknown activity.');
  const lessonId = Number((key.match(/^lesson:(\d+):/) || [])[1]);
  if (lessonId) {
    const l = await prisma.studioLesson.findUnique({ where: { id: lessonId }, select: { phase: true, published: true } });
    if (!l || !l.published || l.phase !== req.user.phase) throw new v.HttpError(404, 'Lesson not found.');
  }
  const p = await progressOf(req.user.id);
  const completed = { ...(p.completed || {}) };
  const fresh = !completed[key];
  if (fresh) completed[key] = new Date().toISOString();
  const xp = p.xp + (fresh ? points : 0);
  const saved = await prisma.studioProgress.upsert({ where: { userId: req.user.id }, create: { userId: req.user.id, xp, completed }, update: { xp, completed } });
  res.json({ ...progressView(saved), awarded: fresh ? points : 0 });
}));

module.exports = router;
module.exports.templateLesson = templateLesson;
module.exports.templateRefine = templateRefine;
module.exports.clean = clean;
module.exports.levelOf = levelOf;
