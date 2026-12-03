// Who may message whom. Run: npm test
const test = require('node:test');
const assert = require('node:assert');
const { canMessage } = require('../api/routes/messages');

const u = (id, role, extra = {}) => ({ id, role, active: true, email: `${id}@x.test`, ...extra });
const teacher = u(1, 'TEACHER');
const admin = u(2, 'ADMIN');
const mum = u(3, 'PARENT', { email: 'mum@x.test' });
const otherParent = u(4, 'PARENT');
const child = u(5, 'LEARNER', { guardianEmail: 'MUM@x.test' });
const classmate = u(6, 'LEARNER', { guardianEmail: 'someone@x.test' });

test('staff can message anyone, and anyone can message staff', () => {
  for (const p of [admin, mum, child]) {
    assert.ok(canMessage(teacher, p));
    assert.ok(canMessage(p, teacher));
  }
});

test('a parent and their own child can message each other, whatever the email case', () => {
  assert.ok(canMessage(mum, child));
  assert.ok(canMessage(child, mum));
});

test('learners never message other learners or other families', () => {
  assert.ok(!canMessage(child, classmate));
  assert.ok(!canMessage(otherParent, child));
  assert.ok(!canMessage(classmate, mum));
  assert.ok(!canMessage(mum, otherParent));
});

test('nobody messages a switched-off account or themselves', () => {
  assert.ok(!canMessage(teacher, { ...mum, active: false }));
  assert.ok(!canMessage(teacher, teacher));
});
