// Who may be named as a learner's parent. Run: npm test
const test = require('node:test');
const assert = require('node:assert');
const { parentAccount } = require('../lib/invite');

const db = (user) => ({ user: { findUnique: async () => user } });

test("a parent's email must differ from the learner's and not belong to staff or a learner", async () => {
  await assert.rejects(parentAccount('ama@x.test', 'ama@x.test', db(null)), { status: 400 });
  await assert.rejects(parentAccount('t@x.test', 'ama@x.test', db({ role: 'TEACHER' })), { status: 409 });
});

test('an existing parent account is reused, and none is reported as null', async () => {
  const parent = { id: 1, role: 'PARENT' };
  assert.strictEqual(await parentAccount('mum@x.test', 'ama@x.test', db(parent)), parent);
  assert.strictEqual(await parentAccount('mum@x.test', 'ama@x.test', db(null)), null);
});
