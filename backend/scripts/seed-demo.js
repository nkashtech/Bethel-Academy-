// Demo accounts and a week of live classes, for trying the portals on a local database.
// It refuses to run against anything but a database on this computer, unless given --remote.
// Remove the demo accounts before going live: their password is in the README.
//   npm run db:seed:demo
//   npm run db:seed:demo -- --remote
require('dotenv').config();
const prisma = require('../lib/prisma');
const { hashPassword } = require('../lib/auth');
const { uniqueCode } = require('../lib/live');

const url = process.env.DATABASE_URL || '';
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url) && !process.argv.includes('--remote')) {
  console.error('seed-demo only runs on a local database (127.0.0.1 or localhost). DATABASE_URL points elsewhere; add --remote to seed it anyway.');
  process.exit(1);
}

const PASSWORD = 'Bethel@2026!';
const DAY = 86400000;
const SAST = 2 * 3600000;
// A time today (SAST) plus some days, e.g. at(0, 9, 0) is 09:00 SAST today.
const midnight = Math.floor((Date.now() + SAST) / DAY) * DAY - SAST;
const at = (days, h, m = 0) => new Date(midnight + days * DAY + (h * 60 + m) * 60000);

(async () => {
  const passwordHash = await hashPassword(PASSWORD);
  const accepted = new Date();
  const people = [
    { role: 'ADMIN', name: 'Mrs N. Dube', email: 'admin@bhga.test' },
    { role: 'TEACHER', name: 'Mr D. Mokoena', email: 'mokoena@bhga.test' },
    { role: 'TEACHER', name: 'Ms L. Naidoo', email: 'naidoo@bhga.test' },
    { role: 'PARENT', name: 'Mrs A. Osei', email: 'osei@bhga.test' },
    { role: 'LEARNER', name: 'Thabo Molefe', email: 'thabo@bhga.test', phase: 'igcse', grade: 'Grade 10', guardianEmail: 'molefe@bhga.test' },
    { role: 'LEARNER', name: 'Ama Osei', email: 'ama@bhga.test', phase: 'igcse', grade: 'Grade 10', guardianEmail: 'osei@bhga.test' },
    { role: 'LEARNER', name: 'Kofi Osei', email: 'kofi@bhga.test', phase: 'intermediate', grade: 'Grade 5', guardianEmail: 'osei@bhga.test' },
    { role: 'LEARNER', name: 'Lerato Khumalo', email: 'lerato@bhga.test', phase: 'igcse', grade: 'Grade 10', guardianEmail: 'khumalo@bhga.test' },
  ];
  const users = {};
  for (const p of people) {
    users[p.email.split('@')[0]] = await prisma.user.upsert({
      where: { email: p.email }, create: { ...p, passwordHash, conductAcceptedAt: accepted }, update: { ...p, passwordHash, active: true },
    });
  }
  await prisma.liveClass.deleteMany({ where: { teacherId: { in: [users.mokoena.id, users.naidoo.id] } } });
  const lessons = [
    [users.mokoena, 'Quadratic equations: completing the square', 'Mathematics', '0580', 'igcse', at(0, 8, 0), 60, 'ENDED'],
    [users.naidoo, 'Cell structure and the microscope', 'Biology', '0610', 'igcse', at(0, 10, 0), 60, 'SCHEDULED'],
    [users.mokoena, 'Quadratic equations: the formula', 'Mathematics', '0580', 'igcse', new Date(Date.now() + 10 * 60000), 60, 'SCHEDULED'],
    [users.naidoo, 'Narrative writing: openings that hook', 'English', '0500', 'igcse', at(0, 14, 0), 45, 'SCHEDULED'],
    [users.mokoena, 'Fractions and decimals', 'Mathematics', null, 'intermediate', at(0, 11, 0), 45, 'SCHEDULED'],
    [users.mokoena, 'Simultaneous equations', 'Mathematics', '0580', 'igcse', at(1, 8, 0), 60, 'SCHEDULED'],
    [users.naidoo, 'Waves: reflection and refraction', 'Physics', '0625', 'igcse', at(2, 9, 0), 60, 'SCHEDULED'],
    [users.naidoo, 'Morning devotion and character', 'Christian Studies', null, 'igcse', at(3, 7, 30), 30, 'SCHEDULED'],
    [users.mokoena, 'Linear graphs', 'Mathematics', '0580', 'igcse', at(-2, 8, 0), 60, 'ENDED'],
  ];
  for (const [t, title, subject, syllabusCode, phase, startsAt, durationMin, status] of lessons) {
    const c = await prisma.liveClass.create({
      data: { title, subject, syllabusCode, phase, startsAt, durationMin, status, teacherId: t.id, code: await uniqueCode(), ...(status === 'ENDED' ? { startedAt: startsAt, endedAt: new Date(startsAt.getTime() + durationMin * 60000) } : {}) },
    });
    if (status === 'ENDED') {
      await prisma.liveParticipant.create({ data: { liveClassId: c.id, userId: users.thabo.id, displayName: 'Thabo Molefe', firstJoinAt: startsAt, joinedAt: startsAt, leftAt: c.endedAt, seconds: 3400 } });
      await prisma.liveParticipant.create({ data: { liveClassId: c.id, userId: users.ama.id, displayName: 'Ama Osei', firstJoinAt: new Date(startsAt.getTime() + 14 * 60000), joinedAt: startsAt, leftAt: c.endedAt, seconds: 2600 } });
    }
  }
  // Homework, hand-ins, quizzes and a recording, so every learning page has something to show.
  await prisma.assignment.deleteMany({ where: { teacherId: { in: [users.mokoena.id, users.naidoo.id] } } });
  await prisma.quiz.deleteMany({ where: { teacherId: { in: [users.mokoena.id, users.naidoo.id] } } });
  await prisma.resource.deleteMany({ where: { teacherId: { in: [users.mokoena.id, users.naidoo.id] } } });
  const hw = async (t, title, subject, syllabusCode, dueAt, maxMarks, instructions) => prisma.assignment.create({ data: { teacherId: t.id, title, subject, syllabusCode, phase: 'igcse', dueAt, maxMarks, instructions } });
  const w9 = await hw(users.mokoena, 'Worksheet #09: Quadratics', 'Mathematics', '0580', at(1, 17), 30, 'Complete Q1–Q8 on vertex form, completing the square and turning points. Show all working.');
  const w8 = await hw(users.mokoena, 'Worksheet #08: Simultaneous equations', 'Mathematics', '0580', at(-3, 17), 20, 'Solve the linear and quadratic pairs on the sheet.');
  await hw(users.naidoo, 'Summary draft: Passage B', 'English', '0500', at(4, 16), 15, 'Write a 120-word summary in your own words from the 8 highlighted points.');
  const lab = await hw(users.naidoo, 'Waves lab write-up', 'Physics', '0625', at(-5, 17), 25, 'Write up the ripple-tank practical: method, results table, conclusion.');
  await prisma.submission.create({ data: { assignmentId: w8.id, learnerId: users.ama.id, body: 'Q1 x = 2, y = 3\nQ2 x = -1 or 4 …', submittedAt: at(-4, 19), score: 18, feedback: 'Clear substitution steps; check the sign on the second x-root.', markedAt: at(-2, 9), markedById: users.mokoena.id } });
  await prisma.submission.create({ data: { assignmentId: w8.id, learnerId: users.thabo.id, body: 'Q1 x = 2, y = 3 (by elimination)', submittedAt: at(-3, 16) } });
  await prisma.submission.create({ data: { assignmentId: lab.id, learnerId: users.ama.id, body: 'Method: we set up the ripple tank…', submittedAt: at(-5, 15), score: 22, feedback: 'Good results table. State units in your conclusion.', markedAt: at(-1, 10), markedById: users.naidoo.id } });
  await prisma.submission.create({ data: { assignmentId: w9.id, learnerId: users.lerato.id, body: '(x + 4)² - 11, minimum (-4, -11)', submittedAt: at(0, 7) } });
  const questions = [
    { prompt: 'Write y = x² + 8x + 5 in the form (x + p)² + q.', options: ['(x + 4)² - 11', '(x + 4)² + 5', '(x - 4)² - 11', '(x + 8)² - 11'], correct: 0, marks: 2, explain: 'Halve 8 to get 4: (x + 4)² - 16 + 5 = (x + 4)² - 11.' },
    { prompt: 'What is the minimum point of y = (x + 4)² - 11?', options: ['(4, -11)', '(-4, -11)', '(-4, 11)', '(11, -4)'], correct: 1, marks: 1, explain: 'The square is smallest (0) when x = -4, giving y = -11.' },
    { prompt: 'Solve x² - 5x + 6 = 0.', options: ['x = 2 or 3', 'x = -2 or -3', 'x = 1 or 6', 'x = -1 or 6'], correct: 0, marks: 2, explain: '(x - 2)(x - 3) = 0.' },
  ];
  const practice = await prisma.quiz.create({ data: { teacherId: users.mokoena.id, title: 'Quadratics check-up', subject: 'Mathematics', syllabusCode: '0580', phase: 'igcse', kind: 'PRACTICE', durationMin: 15, questions } });
  await prisma.quiz.create({ data: { teacherId: users.mokoena.id, title: 'Term 4 mock: Paper 2 (short)', subject: 'Mathematics', syllabusCode: '0580', phase: 'igcse', kind: 'MOCK', durationMin: 20, opensAt: at(-1, 8), closesAt: at(5, 20), questions } });
  await prisma.quiz.create({ data: { teacherId: users.naidoo.id, title: 'Physics mock: Waves', subject: 'Physics', syllabusCode: '0625', phase: 'igcse', kind: 'MOCK', durationMin: 30, opensAt: at(3, 11), closesAt: at(3, 12, 30), questions: [{ prompt: 'Waves bend as they pass from deep to shallow water. This is…', options: ['reflection', 'refraction', 'diffraction', 'dispersion'], correct: 1, marks: 1, explain: 'A change of speed changes direction: refraction.' }] } });
  await prisma.quizAttempt.create({ data: { quizId: practice.id, learnerId: users.ama.id, answers: [0, 1, 1], score: 3, total: 5, startedAt: at(-1, 18), finishedAt: at(-1, 18, 10) } });
  const ended = await prisma.liveClass.findFirst({ where: { teacherId: users.mokoena.id, title: 'Linear graphs' } });
  await prisma.resource.create({ data: { kind: 'RECORDING', teacherId: users.mokoena.id, liveClassId: ended?.id, title: 'Linear graphs', subject: 'Mathematics', syllabusCode: '0580', phase: 'igcse', description: 'Gradient, intercepts and sketching y = mx + c.', url: 'https://www.youtube.com/watch?v=MXV65i9g1Xg', chapters: [{ at: '00:00', title: 'Warm-up' }, { at: '03:10', title: 'Gradient from two points' }, { at: '07:45', title: 'Sketching y = mx + c' }] } });
  await prisma.resource.create({ data: { kind: 'STUDY_PACK', teacherId: users.naidoo.id, title: 'Waves: summary notes', subject: 'Physics', syllabusCode: '0625', phase: 'igcse', description: 'Key terms, the wave equation and exam tips.', url: 'https://en.wikipedia.org/wiki/Wave' } });
  await prisma.resource.create({ data: { kind: 'PAST_PAPER', teacherId: users.mokoena.id, title: '0580/42 Oct/Nov 2025', subject: 'Mathematics', syllabusCode: '0580', phase: 'igcse', session: 'Oct/Nov 2025', paper: 'Paper 4 (Extended)', url: 'https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-igcse-mathematics-0580/past-papers/', markScheme: 'Award M1 for a valid completing-the-square step (x + p)² + q.\nAward A1 only for the exact turning point.\nWrite turning points as (x, y).' } });

  console.log(`Demo ready. Every account uses the password ${PASSWORD}:`);
  people.forEach((p) => console.log(`  ${p.role.padEnd(8)} ${p.email}`));
  await prisma.$disconnect();
})().catch((err) => { console.error(err); process.exit(1); });
