// MySQL only, kept for the record: it ran once (December 2026) on the old MySQL database, whose earlier-form tables
// were not carried over to Postgres. See "Moving from MySQL" in the README.
// Brings applications from the earlier registration form (November 2026) into the full application record.
//
// That form kept its answers as JSON in Application.details and its files as blobs in RegistrationDocument; neither
// is part of this schema, so the admissions inbox could not show them. This copies the answers into the real
// columns (only where they are still empty) and moves each stored file to R2 as an ApplicationDocument. Nothing is
// deleted. Safe to run again: done applications and files are skipped.
//


require('dotenv').config();
const prisma = require('../lib/prisma');
const { putObject, sanitizeFilename } = require('../lib/storage');
const { DOCUMENT_TYPES } = require('../lib/options');

const APPLY = process.argv.includes('--apply');

const str = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const yes = (v) => (typeof v === 'string' ? v.trim().toLowerCase() === 'yes' : v === true);
const docTypeFor = (kind) => Object.entries(DOCUMENT_TYPES).find(([, spec]) => spec.label === kind)?.[0] || 'other';

// The new columns from the old answers. Strings only replace empty values, so nothing already on the record changes.
function answers(d, row) {
  const s = d.student || {};
  const p = d.previous || {};
  const g1 = d.guardian1 || {};
  const g2 = d.guardian2 && typeof d.guardian2 === 'object' ? d.guardian2 : null;
  const e = d.emergency || {};
  const m = d.medical || {};
  const decl = d.declaration || {};
  const fill = (key, value) => (value && !row[key] ? { [key]: value } : {});
  const signedAt = decl.signedAt && !Number.isNaN(new Date(decl.signedAt).getTime()) ? new Date(decl.signedAt) : null;
  return {
    formVersion: 'registration-v1',
    ...fill('academicYear', str(d.academicYear, 20)),
    ...fill('targetGrade', str(d.targetGrade, 30)),
    ...fill('preferredName', str(s.preferredName, 80)),
    ...fill('gender', str(s.gender, 20)),
    ...fill('nationality', str(s.nationality, 80)),
    ...fill('studentIdNumber', str(s.idNumber, 50)),
    ...fill('homeLanguages', str(s.homeLanguage, 120)),
    ...fill('currentCurriculum', str(s.curriculum, 40)),
    ...fill('citySuburbPostal', str(s.city, 160)),
    ...fill('previousSchoolName', str(p.school, 160)),
    ...fill('previousSchoolLocation', str(p.location, 160)),
    ...fill('lastGradeCompleted', str(p.lastGrade, 80)),
    ...fill('reasonForLeaving', str(p.reason, 400)),
    ...(str(g1.relationship, 40) ? { guardian1Relationship: str(g1.relationship, 40) } : {}),
    ...fill('guardian1IdNumber', str(g1.idNumber, 50)),
    ...fill('guardian1Occupation', str(g1.occupation, 160)),
    ...fill('guardian1WorkPhone', str(g1.workPhone, 30)),
    ...fill('guardian1Address', str(g1.address, 250)),
    ...(g2 && str(g2.name, 120) ? {
      hasGuardian2: true,
      guardian2Name: str(g2.name, 120),
      guardian2Relationship: str(g2.relationship, 40),
      guardian2IdNumber: str(g2.idNumber, 50),
      guardian2Occupation: str(g2.occupation, 160),
      guardian2Phone: str(g2.mobile || g2.phone, 30),
      guardian2WorkPhone: str(g2.workPhone, 30),
      guardian2Email: str(g2.email, 160),
      guardian2Address: str(g2.address, 250),
    } : {}),
    ...fill('emergencyName', str(e.name, 120)),
    ...fill('emergencyRelationship', str(e.relationship, 80)),
    ...fill('emergencyPhone', str(e.phone, 30)),
    ...fill('emergencyAltPhone', str(e.altPhone, 30)),
    hasAllergies: yes(m.allergies?.answer),
    allergiesDetails: str(m.allergies?.details, 1000),
    hasChronicConditions: yes(m.chronic?.answer),
    chronicConditionsDetails: str(m.chronic?.details, 1000),
    hasSupportNeeds: yes(m.support?.answer),
    supportNeedsDetails: str(m.support?.details, 1000),
    ...fill('doctorNamePhone', str(m.doctor, 180)),
    ...fill('medicalAidDetails', str(m.medicalAid, 180)),
    declarationAccepted: decl.agreed === true,
    ...fill('guardian1Signature', str(decl.signature, 120)),
    ...(signedAt && !row.signedAt ? { signedAt } : {}),
  };
}

async function exists(sql) {
  return Number((await prisma.$queryRawUnsafe(sql))[0].n) > 0;
}

async function main() {
  const hasDetails = await exists("SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Application' AND COLUMN_NAME = 'details'");
  const hasDocs = await exists("SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'RegistrationDocument'");
  if (!hasDetails && !hasDocs) { console.log('Nothing from the earlier form in this database.'); return; }
  console.log(APPLY ? 'Importing…' : 'Preview only. Run with --apply to import.');

  if (hasDetails) {
    const raw = await prisma.$queryRawUnsafe('SELECT id, details FROM Application WHERE details IS NOT NULL AND JSON_VALID(details) ORDER BY id');
    for (const { id, details } of raw) {
      const row = await prisma.application.findUnique({ where: { id } });
      if (!row) continue;
      if (row.formVersion === 'registration-v1') { console.log(`  application ${id}: already imported`); continue; }
      const d = typeof details === 'string' ? JSON.parse(details) : details;
      const data = answers(d, row);
      console.log(`  application ${id} (${row.referenceCode || '#' + id}): ${Object.keys(data).length - 1} fields${APPLY ? '' : ' would be'} filled`);
      if (APPLY) await prisma.application.update({ where: { id }, data });
    }
  }

  if (hasDocs) {
    const docs = await prisma.$queryRawUnsafe('SELECT id, applicationId, kind, fileName, mimeType, size, createdAt FROM RegistrationDocument ORDER BY id');
    for (const doc of docs) {
      const name = sanitizeFilename(doc.fileName || `document-${doc.id}`);
      const storageKey = `bhga-applications/earlier-form/${doc.applicationId}/${doc.id}-${name}`;
      if (await prisma.applicationDocument.findFirst({ where: { storageKey } })) { console.log(`  file ${doc.id}: already imported`); continue; }
      if (!(await prisma.application.findUnique({ where: { id: doc.applicationId }, select: { id: true } }))) { console.log(`  file ${doc.id}: its application ${doc.applicationId} no longer exists, skipped`); continue; }
      const docType = docTypeFor(doc.kind);
      console.log(`  file ${doc.id} → application ${doc.applicationId}: ${docType}, ${doc.mimeType}, ${doc.size} bytes`);
      if (!APPLY) continue;
      // One blob at a time, so a large file never sits in memory alongside the others.
      const [{ data }] = await prisma.$queryRawUnsafe('SELECT data FROM RegistrationDocument WHERE id = ?', doc.id);
      await putObject({ storageKey, buffer: Buffer.from(data), mimeType: doc.mimeType, originalName: name });
      await prisma.applicationDocument.create({
        data: { applicationId: doc.applicationId, docType, originalName: name, mimeType: String(doc.mimeType).slice(0, 100), sizeBytes: Number(doc.size) || data.length, storageKey, uploadedAt: doc.createdAt },
      });
    }
  }
  console.log(APPLY ? 'Done.' : 'Nothing was changed.');
}

if (require.main === module) {
  main().catch((err) => { console.error(err.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
}
module.exports = { answers, docTypeFor };
