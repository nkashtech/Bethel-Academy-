// Adds a portal account from the command line. Use it for the first admin, who then adds everyone else in the Admin portal.
//   npm run create-user -- --role ADMIN --name "Mrs N. Dube" --email admin@example.com --password "a-long-password"
require('dotenv').config();
const prisma = require('../lib/prisma');
const { hashPassword } = require('../lib/auth');

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };

(async () => {
  const role = (arg('role') || 'ADMIN').toUpperCase();
  const name = arg('name');
  const email = (arg('email') || '').toLowerCase();
  const password = arg('password') || '';
  if (!['ADMIN', 'TEACHER', 'LEARNER', 'PARENT'].includes(role) || !name || !email.includes('@') || password.length < 8) {
    console.error('Usage: npm run create-user -- --role ADMIN|TEACHER --name "Full name" --email someone@example.com --password "at least 8 characters"');
    process.exit(1);
  }
  const user = await prisma.user.upsert({
    where: { email },
    create: { role, name, email, passwordHash: await hashPassword(password), conductAcceptedAt: new Date() },
    update: { role, name, passwordHash: await hashPassword(password), active: true, tokenVersion: { increment: 1 } },
  });
  console.log(`${user.role} account ready: ${user.email} (id ${user.id}). Sign in at /login.`);
  await prisma.$disconnect();
})().catch((err) => { console.error(err.message); process.exit(1); });
