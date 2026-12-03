// Rules that decide what learners see and how attendance is marked. Run: npm test
const test = require('node:test');
const assert = require('node:assert');
const { stateOf } = require('../lib/live');

const MIN = 60000;
const now = new Date('2026-12-02T10:00:00Z');
const cls = (startOffsetMin, extra = {}) => ({ status: 'SCHEDULED', startsAt: new Date(now.getTime() + startOffsetMin * MIN), durationMin: 60, ...extra });

test('a class opens its waiting room 15 minutes before the start', () => {
  assert.strictEqual(stateOf(cls(30), now), 'scheduled');
  assert.strictEqual(stateOf(cls(15), now), 'waiting');
  assert.strictEqual(stateOf(cls(-10), now), 'waiting');
});

test('a class nobody started is "not held" once its time is over', () => {
  assert.strictEqual(stateOf(cls(-61), now), 'missed');
});

test('started, ended and cancelled classes say so whatever the time', () => {
  assert.strictEqual(stateOf(cls(-200, { status: 'LIVE' }), now), 'live');
  assert.strictEqual(stateOf(cls(30, { status: 'ENDED' }), now), 'ended');
  assert.strictEqual(stateOf(cls(-5, { status: 'CANCELLED' }), now), 'cancelled');
});

test('learners are late 10 minutes after the start, or after the teacher opened the room if that was later', () => {
  const { autoMark } = require('../lib/live');
  const c = cls(0);
  assert.strictEqual(autoMark(c, null), 'ABSENT');
  assert.strictEqual(autoMark(c, { firstJoinAt: new Date(now.getTime() + 9 * MIN) }), 'PRESENT');
  assert.strictEqual(autoMark(c, { firstJoinAt: new Date(now.getTime() + 11 * MIN) }), 'LATE');
  const startedLate = { ...c, startedAt: new Date(now.getTime() + 20 * MIN) };
  assert.strictEqual(autoMark(startedLate, { firstJoinAt: new Date(now.getTime() + 25 * MIN) }), 'PRESENT');
});
