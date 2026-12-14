// How homework, quizzes and the gradebook add up. Run: npm test
const test = require('node:test');
const assert = require('node:assert');
const { band, weighted, scoresFor, homeworkState } = require('../api/routes/learning');

const now = new Date('2026-12-14T10:00:00Z');
const past = new Date('2026-12-10T15:00:00Z');
const future = new Date('2026-12-20T15:00:00Z');
const learner = { id: 1, createdAt: new Date('2026-11-01T00:00:00Z') };

test('homework is due, overdue, handed in, late or marked', () => {
  assert.strictEqual(homeworkState({ dueAt: future }, null, now), 'due');
  assert.strictEqual(homeworkState({ dueAt: past }, null, now), 'overdue');
  assert.strictEqual(homeworkState({ dueAt: future }, { submittedAt: now }, now), 'submitted');
  assert.strictEqual(homeworkState({ dueAt: past }, { submittedAt: now }, now), 'late');
  assert.strictEqual(homeworkState({ dueAt: past }, { submittedAt: now, markedAt: now }, now), 'marked');
});

test('the term mark is 40% homework and 60% tests, or whichever there is', () => {
  assert.strictEqual(weighted(80, 90), 86);
  assert.strictEqual(weighted(null, 70), 70);
  assert.strictEqual(weighted(65, null), 65);
  assert.strictEqual(weighted(null, null), null);
  assert.strictEqual(band(91), 'A*');
  assert.strictEqual(band(80), 'A');
  assert.strictEqual(band(39), 'U');
  assert.strictEqual(band(null), null);
});

test('missing homework past its due date counts as zero; unmarked or not-yet-due homework does not count', () => {
  const assignments = [
    { id: 1, dueAt: past, maxMarks: 20, submissions: [{ learnerId: 1, score: 18, markedAt: now, submittedAt: past }] },
    { id: 2, dueAt: past, maxMarks: 20, submissions: [] },
    { id: 3, dueAt: past, maxMarks: 20, submissions: [{ learnerId: 1, submittedAt: past }] },
    { id: 4, dueAt: future, maxMarks: 20, submissions: [] },
  ];
  const quizzes = [{ id: 9, attempts: [{ learnerId: 1, score: 7, total: 10, finishedAt: now }] }];
  const s = scoresFor(learner, assignments, quizzes, now);
  assert.strictEqual(s.homework, 45);
  assert.strictEqual(s.missing, 1);
  assert.strictEqual(s.tests, 70);
  assert.strictEqual(s.overall, 60);
  assert.deepStrictEqual(s.cells, { a1: 18, a2: 'missing', a3: 'to mark', q9: 7 });
});

test('homework due before a learner joined is not held against them', () => {
  const late = { id: 1, createdAt: new Date('2026-12-12T00:00:00Z') };
  const s = scoresFor(late, [{ id: 2, dueAt: past, maxMarks: 20, submissions: [] }], [], now);
  assert.strictEqual(s.homework, null);
  assert.strictEqual(s.missing, 0);
});
