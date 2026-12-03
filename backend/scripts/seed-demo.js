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
  console.log(`Demo ready. Every account uses the password ${PASSWORD}:`);
  people.forEach((p) => console.log(`  ${p.role.padEnd(8)} ${p.email}`));
  await prisma.$disconnect();
})().catch((err) => { console.error(err); process.exit(1); });
