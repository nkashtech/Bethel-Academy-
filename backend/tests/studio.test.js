// The studios: what a lesson may contain, the template draft, and experience levels. Run: npm test
const test = require('node:test');
const assert = require('node:assert');
const { clean, templateLesson, templateRefine, levelOf } = require('../api/routes/studio');

test('lesson blocks are trimmed, capped and given a known type', () => {
  const [b] = clean.blocks([{ type: 'nonsense', title: '  Hook  ', minutes: '900', content: 'x', check: { prompt: 'Q?', options: ['a', '', 'b'], correct: 5 } }]);
  assert.strictEqual(b.type, 'teach');
  assert.strictEqual(b.title, 'Hook');
  assert.strictEqual(b.minutes, 240);
  assert.deepStrictEqual(b.check.options, ['a', 'b']);
  assert.strictEqual(b.check.correct, 0);
  assert.strictEqual(clean.blocks([{ check: { prompt: 'Q?', options: ['only one'] } }])[0].check, null);
});

test('flash cards need both sides; practice needs a question and two answers', () => {
  assert.deepStrictEqual(clean.cards([{ front: 'Term', back: '' }, { front: 'Term', back: 'Meaning' }]), [{ front: 'Term', back: 'Meaning' }]);
  assert.strictEqual(clean.practice([{ prompt: 'Q', options: ['a'] }]).length, 0);
  assert.strictEqual(clean.practice([{ prompt: 'Q', options: ['a', 'b'], correct: 1, explain: 'because' }])[0].explain, 'because');
});

test('the template follows the teaching style and fills the lesson length', () => {
  const d = templateLesson({ title: 'Quadratics', styleId: 'play-quest', durationMin: 60, outcomes: ['Complete the square', 'Find turning points'] });
  assert.strictEqual(d.blocks.length, 4);
  assert.strictEqual(d.blocks.reduce((n, b) => n + b.minutes, 0), 60);
  assert.match(d.blocks[0].title, /Warm-up puzzle/);
  assert.ok(d.blocks.some((b) => b.check));
  assert.strictEqual(d.cards.length, 2);
});

test('refining a block changes it the way the teacher asked', () => {
  const block = { type: 'teach', title: 'Practice', minutes: 10, content: 'Do Q1-3.' };
  assert.strictEqual(templateRefine(block, 'challenge').minutes, 15);
  assert.strictEqual(templateRefine(block, 'play').type, 'play');
  assert.strictEqual(templateRefine(block, 'mentor').type, 'mentor');
});

test('levels rise with experience points', () => {
  assert.strictEqual(levelOf(0), 1);
  assert.strictEqual(levelOf(49), 1);
  assert.strictEqual(levelOf(50), 2);
  assert.strictEqual(levelOf(1500), 7);
});
