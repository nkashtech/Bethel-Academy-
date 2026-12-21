// How homework, quizzes and the gradebook add up. Run: npm test
const test = require('node:test');
const assert = require('node:assert');
const { band, weighted, scoresFor, homeworkState, questions, takeAnswer, toMark, autoScore } = require('../api/routes/learning');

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

test('quizzes mix multiple-choice and written questions', () => {
  const qs = questions([
    { prompt: '2 + 2?', options: ['3', '4', ''], correct: 1, marks: 2 },
    { type: 'written', prompt: 'Solve 2x + 3 = 11, showing your working.', marks: 4, answer: 'x = 4' },
  ]);
  assert.deepStrictEqual(qs.map((x) => x.type), ['choice', 'written']);
  assert.deepStrictEqual(qs[0].options, ['3', '4']);
  assert.strictEqual(qs[1].answer, 'x = 4');
  assert.throws(() => questions([{ type: 'written', prompt: 'Too many', marks: 51 }]), /1 to 50/);
  assert.throws(() => questions([{ type: 'written', prompt: 'Paper', marks: 80, paper: true }]), /Attach the question paper/);
  assert.throws(() => questions([{ type: 'written', prompt: 'Paper', marks: 80, paper: true, file: { storageKey: 'edubridge/submissions/x.pdf' } }]), /attach the question file again/i);
  const paper = questions([{ type: 'written', prompt: 'Answer all questions.', marks: 120, paper: true, file: { storageKey: 'edubridge/homework/2026/p.pdf', fileName: 'p.pdf', mimeType: 'application/pdf', name: 'p.pdf' } }]);
  assert.strictEqual(paper[0].paper, true);
  assert.throws(() => questions([{ type: 'written', prompt: 'A', marks: 5, paper: true, file: { storageKey: 'edubridge/homework/a.pdf' } }, { prompt: 'B', options: ['1', '2'], correct: 0 }]), /on its own/);
});

test('written answers wait for the teacher before they count', () => {
  const qs = questions([{ prompt: '2 + 2?', options: ['3', '4'], correct: 1, marks: 2 }, { type: 'written', prompt: 'Explain.', marks: 4 }]);
  const answers = [takeAnswer(qs[0], 1), takeAnswer(qs[1], { text: '  because  ' })];
  assert.deepStrictEqual(answers, [1, { text: 'because', files: [] }]);
  assert.strictEqual(takeAnswer(qs[0], 7), null);
  assert.strictEqual(takeAnswer(qs[1], { text: '   ' }), null);
  assert.strictEqual(autoScore(qs, answers), 2);
  const attempt = { learnerId: 1, score: 2, total: 6, finishedAt: now, answers };
  assert.strictEqual(toMark(qs, attempt), true);
  assert.deepStrictEqual(scoresFor(learner, [], [{ id: 3, questions: qs, attempts: [attempt] }], now).cells, { q3: 'to mark' });
  const marked = { ...attempt, score: 5, answers: [1, { text: 'because', files: [], awarded: 3 }] };
  assert.strictEqual(toMark(qs, marked), false);
  assert.strictEqual(scoresFor(learner, [], [{ id: 3, questions: qs, attempts: [marked] }], now).tests, 83);
  // A written question left blank needs no marking.
  assert.strictEqual(toMark(qs, { ...attempt, answers: [1, null] }), false);
});
