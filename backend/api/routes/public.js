const express = require('express');
const multer = require('multer');
const prisma = require('../../lib/prisma');
const { layout, rows, notify, esc } = require('../../lib/email');
const {
  PATHWAYS,
  GRADES,
  GRADE_TO_PATHWAY,
  CURRICULA,
  APPLICATION_CURRICULA,
  START_DATES,
  TIMES,
  GENDERS,
  RELATIONSHIPS,
  ACADEMIC_YEARS,
  DOCUMENT_TYPES,
  BANKING,
} = require('../../lib/options');
const { MAX_FILE_BYTES, uploadDocument, verifyUploadToken } = require('../../lib/storage');
const v = require('../middleware/validation');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
});

// Bots fill the hidden "website" field. Pretend it worked and save nothing.
const isBot = (req) => typeof req.body?.website === 'string' && req.body.website.trim() !== '';

const DAY = 86400000;
const RECENT_MS = 10 * 60000;

// A double click sends the same form twice, sometimes at the same moment. The second request waits for the first
// and gets its answer (fresh: false, so no second set of emails); one a little later finds the saved copy.
const inflight = new Map();
async function once(key, save) {
  const running = inflight.get(key);
  if (running) return { ...(await running), fresh: false };
  const job = save();
  inflight.set(key, job);
  job.catch(() => {}).finally(() => setTimeout(() => inflight.delete(key), 15000).unref?.());
  return job;
}
const recent = () => ({ gte: new Date(Date.now() - RECENT_MS) });

function formatRelationship(rel, other) {
  if (!rel) return null;
  return rel === 'Other' && other ? `Other (${other})` : rel;
}

router.post('/enquiries', async (req, res, next) => {
  try {
    if (isBot(req)) return res.status(201).json({ ok: true });
    const b = req.body;
    const data = {
      parentName: v.text(b, 'parentName', 'Parent / Guardian Full Name', { max: 120 }),
      email: v.email(b),
      phone: v.phone(b, 'phone', 'WhatsApp / Phone Number'),
      grade: v.oneOf(b, 'grade', "Learner's Target Grade", GRADES),
      curriculum: v.oneOf(b, 'curriculum', 'Current Curriculum', CURRICULA),
    };
    const { saved, fresh } = await once(`enquiry:${data.email}:${data.grade}`, async () => {
      const same = await prisma.enquiry.findFirst({ where: { ...data, createdAt: recent() }, orderBy: { id: 'desc' } });
      return same ? { saved: same, fresh: false } : { saved: await prisma.enquiry.create({ data }), fresh: true };
    });
    res.status(201).json({ ok: true, id: saved.id });
    if (!fresh) return;

    notify(
      {
        subject: `New admission enquiry: ${data.parentName} (${data.grade})`,
        replyTo: data.email,
        html: layout('New admission enquiry', rows([
          ['Parent / Guardian', data.parentName], ['Email', data.email], ['WhatsApp / Phone', data.phone],
          ['Target grade', data.grade], ['Current curriculum', data.curriculum],
        ])),
      },
      {
        to: data.email,
        subject: 'We received your enquiry | Bethel House of God Academy',
        html: layout(`Thank you, ${data.parentName}`, `<p>Thank you for your interest in Bethel House of God Academy. Our admissions coordinator will get in touch with you shortly about ${esc(data.grade)}.</p>`),
      },
    );
  } catch (err) { next(err); }
});

// Uploads a single supporting document to Cloudflare R2 and returns a signed token to attach on submit.
router.post('/applications/upload', upload.single('file'), async (req, res, next) => {
  try {
    const docType = v.oneOf(req.body, 'docType', 'Document category', Object.keys(DOCUMENT_TYPES));
    if (!req.file) throw new v.HttpError(400, 'Please choose a file to upload.');

    const uploaded = await uploadDocument({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      originalName: req.file.originalname,
      docType,
    });
    res.status(201).json({ ok: true, file: uploaded });
  } catch (err) { next(err); }
});

router.post('/applications', async (req, res, next) => {
  try {
    if (isBot(req)) return res.status(201).json({ ok: true, referenceCode: 'BHGA-RECEIVED' });
    const b = req.body;
    const now = Date.now();

    // Enrollment header
    const academicYear = v.oneOf(b, 'academicYear', 'Academic Year', ACADEMIC_YEARS);
    const startDate = v.oneOf(b, 'startDate', 'Intended Start Date', START_DATES);
    const targetGrade = v.oneOf(b, 'targetGrade', 'Target Grade', GRADES);
    const derivedPathway = GRADE_TO_PATHWAY[targetGrade];
    const requestedPathway = v.text(b, 'pathway', 'Fee Tier / Phase', { max: 30, required: false });
    if (requestedPathway && requestedPathway !== derivedPathway) {
      throw new v.HttpError(400, `The selected fee tier does not match ${targetGrade}.`);
    }
    const pathway = derivedPathway;

    // Section 1: Student information
    const studentName = v.text(b, 'studentName', 'Student Full Legal Name & Surname', { max: 120 });
    const preferredName = v.text(b, 'preferredName', 'Preferred Name', { max: 80, required: false });
    const studentDob = v.date(b, 'studentDob', 'Student Date of Birth', { min: new Date('1995-01-01'), max: new Date(now) });
    const gender = v.oneOf(b, 'gender', 'Gender', GENDERS);
    const nationality = v.text(b, 'nationality', 'Nationality / Citizenship', { max: 80 });
    const studentIdNumber = v.text(b, 'studentIdNumber', 'Student ID / Birth Certificate Number', { max: 50 });
    const homeLanguages = v.text(b, 'homeLanguages', 'Home Language(s)', { max: 120 });
    const currentCurriculum = v.oneOf(b, 'currentCurriculum', 'Current Curriculum', APPLICATION_CURRICULA);
    const address = v.text(b, 'address', 'Physical / Residential Address', { max: 250 });
    const citySuburbPostal = v.text(b, 'citySuburbPostal', 'City / Suburb & Postal Code', { max: 160 });

    // Section 2: Previous schooling (optional for Grade R first-time entrants, captured when provided)
    const isGradeR = targetGrade === 'Grade R';
    const previousSchoolName = v.text(b, 'previousSchoolName', 'Name of Previous School', { max: 160, required: !isGradeR });
    const previousSchoolLocation = v.text(b, 'previousSchoolLocation', 'City / Country of Previous School', { max: 160, required: false });
    const lastGradeCompleted = v.text(b, 'lastGradeCompleted', 'Last Grade / Phase Completed', { max: 80, required: !isGradeR });
    const reasonForLeaving = v.text(b, 'reasonForLeaving', 'Reason for Leaving', { max: 400, required: false });
    const previousSchooling = [previousSchoolName, lastGradeCompleted, currentCurriculum].filter(Boolean).join(' · ').slice(0, 200) || currentCurriculum;

    // Section 3: Parent / Legal Guardian 1 (Primary Account Holder)
    const parentName = v.text(b, 'parentName', 'Parent / Guardian 1 Full Name & Surname', { max: 120 });
    const guardian1Relationship = v.oneOf(b, 'guardian1Relationship', 'Guardian 1 Relationship', RELATIONSHIPS);
    const guardian1RelationshipOther = v.text(b, 'guardian1RelationshipOther', 'Guardian 1 Relationship (Other)', {
      max: 60,
      required: guardian1Relationship === 'Other',
    });
    const guardian1IdNumber = v.text(b, 'guardian1IdNumber', 'Guardian 1 ID / Passport Number', { max: 50 });
    const guardian1Occupation = v.text(b, 'guardian1Occupation', 'Guardian 1 Occupation & Employer', { max: 160 });
    const phone = v.phone(b, 'phone', 'Guardian 1 Mobile / WhatsApp Number');
    const guardian1WorkPhone = v.phone(b, 'guardian1WorkPhone', 'Guardian 1 Work Phone Number', { required: false });
    const email = v.email(b, 'email', 'Guardian 1 Email Address');
    const guardian1Address = v.text(b, 'guardian1Address', 'Guardian 1 Residential Address', { max: 250, required: false });

    // Section 3: Parent / Legal Guardian 2 (Optional)
    const hasGuardian2 = v.bool(b, 'hasGuardian2', 'Second Parent / Guardian');
    let guardian2 = {
      hasGuardian2,
      guardian2Name: null,
      guardian2Relationship: null,
      guardian2RelationshipOther: null,
      guardian2IdNumber: null,
      guardian2Occupation: null,
      guardian2Phone: null,
      guardian2WorkPhone: null,
      guardian2Email: null,
      guardian2Address: null,
    };
    if (hasGuardian2) {
      const g2Rel = v.oneOf(b, 'guardian2Relationship', 'Guardian 2 Relationship', RELATIONSHIPS);
      guardian2 = {
        hasGuardian2: true,
        guardian2Name: v.text(b, 'guardian2Name', 'Parent / Guardian 2 Full Name & Surname', { max: 120 }),
        guardian2Relationship: g2Rel,
        guardian2RelationshipOther: v.text(b, 'guardian2RelationshipOther', 'Guardian 2 Relationship (Other)', {
          max: 60,
          required: g2Rel === 'Other',
        }),
        guardian2IdNumber: v.text(b, 'guardian2IdNumber', 'Guardian 2 ID / Passport Number', { max: 50 }),
        guardian2Occupation: v.text(b, 'guardian2Occupation', 'Guardian 2 Occupation & Employer', { max: 160, required: false }),
        guardian2Phone: v.phone(b, 'guardian2Phone', 'Guardian 2 Mobile / WhatsApp Number'),
        guardian2WorkPhone: v.phone(b, 'guardian2WorkPhone', 'Guardian 2 Work Phone Number', { required: false }),
        guardian2Email: v.email(b, 'guardian2Email', 'Guardian 2 Email Address', { required: false }),
        guardian2Address: v.text(b, 'guardian2Address', 'Guardian 2 Residential Address', { max: 250, required: false }),
      };
    }

    // Section 4: Emergency contact
    const emergencyName = v.text(b, 'emergencyName', 'Emergency Contact Full Name', { max: 120 });
    const emergencyRelationship = v.text(b, 'emergencyRelationship', 'Emergency Contact Relationship', { max: 80 });
    const emergencyPhone = v.phone(b, 'emergencyPhone', 'Emergency Contact Primary Phone');
    const emergencyAltPhone = v.phone(b, 'emergencyAltPhone', 'Emergency Contact Alternative Phone', { required: false });

    // Section 5: Medical & health information
    const hasAllergies = v.bool(b, 'hasAllergies', 'Allergies');
    const allergiesDetails = v.text(b, 'allergiesDetails', 'Allergies Details', { max: 1000, required: hasAllergies });
    const hasChronicConditions = v.bool(b, 'hasChronicConditions', 'Chronic Medical Conditions');
    const chronicConditionsDetails = v.text(b, 'chronicConditionsDetails', 'Chronic Medical Conditions Details', { max: 1000, required: hasChronicConditions });
    const hasSupportNeeds = v.bool(b, 'hasSupportNeeds', 'Support Needs');
    const supportNeedsDetails = v.text(b, 'supportNeedsDetails', 'Learning / Behavioral / Physical Support Details', { max: 1000, required: hasSupportNeeds });
    const doctorNamePhone = v.text(b, 'doctorNamePhone', 'Family Doctor / Clinic Name & Phone', { max: 180, required: false });
    const medicalAidDetails = v.text(b, 'medicalAidDetails', 'Medical Aid / Insurance Provider & Policy #', { max: 180, required: false });

    // Section 6 & 8: Policies, declarations & electronic signature
    const feePolicyAccepted = v.bool(b, 'feePolicyAccepted', 'Tuition & 4-day onboarding payment policy', { mustBeTrue: true });
    const declarationAccepted = v.bool(b, 'declarationAccepted', 'Declaration & Code of Conduct', { mustBeTrue: true });
    const medicalConsentAccepted = v.bool(b, 'medicalConsentAccepted', 'Emergency medical treatment authorization', { mustBeTrue: true });
    const guardian1Signature = v.text(b, 'guardian1Signature', 'Parent / Guardian 1 Electronic Signature', { max: 120 });
    const guardian2Signature = v.text(b, 'guardian2Signature', 'Parent / Guardian 2 Electronic Signature', { max: 120, required: false });
    const comments = v.text(b, 'comments', 'Additional Comments', { max: 2000, required: false });

    // Section 7: Supporting documents validation
    const rawDocs = Array.isArray(b.documents) ? b.documents : [];
    const seenKeys = new Set();
    const countsByType = {};
    const verifiedDocs = [];

    for (const doc of rawDocs) {
      if (!doc || !DOCUMENT_TYPES[doc.docType]) {
        throw new v.HttpError(400, 'An attached supporting document has an unrecognized category.');
      }
      if (!verifyUploadToken(doc)) {
        throw new v.HttpError(400, 'An uploaded document token could not be verified. Please re-upload the document.');
      }
      if (seenKeys.has(doc.storageKey)) continue;
      seenKeys.add(doc.storageKey);

      countsByType[doc.docType] = (countsByType[doc.docType] || 0) + 1;
      const spec = DOCUMENT_TYPES[doc.docType];
      if (countsByType[doc.docType] > spec.maxFiles) {
        throw new v.HttpError(400, `Too many files attached for "${spec.label}".`);
      }

      verifiedDocs.push({
        docType: doc.docType,
        originalName: String(doc.originalName).slice(0, 255),
        mimeType: String(doc.mimeType).slice(0, 100),
        sizeBytes: Number(doc.sizeBytes) || 0,
        storageKey: String(doc.storageKey).slice(0, 300),
      });
    }

    for (const [key, spec] of Object.entries(DOCUMENT_TYPES)) {
      if (spec.required && !countsByType[key]) {
        throw new v.HttpError(400, `Please upload the compulsory document: ${spec.label}.`);
      }
    }

    const signedAt = new Date();

    // The same family sending the same learner's form twice (a double click) gets the first one's reference.
    const { saved, fresh } = await once(`application:${email}:${studentName.toLowerCase()}:${targetGrade}`, async () => {
      const same = await prisma.application.findFirst({ where: { email, studentName, targetGrade, createdAt: recent() }, include: { documents: true }, orderBy: { id: 'desc' } });
      if (same) return { saved: same, fresh: false };
      if (verifiedDocs.length) {
        const existing = await prisma.applicationDocument.findFirst({
          where: { storageKey: { in: verifiedDocs.map((d) => d.storageKey) } },
          select: { id: true },
        });
        if (existing) {
          throw new v.HttpError(400, 'One or more uploaded documents are already attached to another application. Please re-upload.');
        }
      }

      const created = await prisma.$transaction(async (tx) => {
        const created = await tx.application.create({
          data: {
            academicYear,
            startDate,
            targetGrade,
            pathway,
            studentName,
            preferredName,
            studentDob,
            gender,
            nationality,
            studentIdNumber,
            homeLanguages,
            currentCurriculum,
            address,
            citySuburbPostal,
            previousSchooling,
            previousSchoolName,
            previousSchoolLocation,
            lastGradeCompleted,
            reasonForLeaving,
            parentName,
            guardian1Relationship,
            guardian1RelationshipOther,
            guardian1IdNumber,
            guardian1Occupation,
            phone,
            guardian1WorkPhone,
            email,
            guardian1Address,
            ...guardian2,
            emergencyName,
            emergencyRelationship,
            emergencyPhone,
            emergencyAltPhone,
            hasAllergies,
            allergiesDetails,
            hasChronicConditions,
            chronicConditionsDetails,
            hasSupportNeeds,
            supportNeedsDetails,
            doctorNamePhone,
            medicalAidDetails,
            feePolicyAccepted,
            declarationAccepted,
            medicalConsentAccepted,
            guardian1Signature,
            guardian2Signature,
            signedAt,
            comments,
            documents: verifiedDocs.length ? { create: verifiedDocs } : undefined,
          },
          include: { documents: true },
        });

        const year = signedAt.getUTCFullYear();
        const referenceCode = `BHGA-${year}-${String(created.id).padStart(4, '0')}`;
        return tx.application.update({
          where: { id: created.id },
          data: { referenceCode },
          include: { documents: true },
        });
      });
      return { saved: created, fresh: true };
    });

    res.status(201).json({
      ok: true,
      id: saved.id,
      referenceCode: saved.referenceCode,
      documentsUploaded: saved.documents.length,
    });
    if (!fresh) return;

    const uploadedDocLabels = Object.entries(DOCUMENT_TYPES)
      .filter(([k]) => countsByType[k] > 0)
      .map(([, spec]) => spec.label);
    const pendingDocLabels = Object.entries(DOCUMENT_TYPES)
      .filter(([k]) => !countsByType[k])
      .map(([, spec]) => spec.label);

    const summary = rows([
      ['Reference Number', saved.referenceCode],
      ['Academic Year', academicYear],
      ['Target Grade & Phase', `${targetGrade} — ${PATHWAYS[pathway]}`],
      ['Intended Start Date', startDate],
      ['Student Full Name', preferredName ? `${studentName} (Preferred: ${preferredName})` : studentName],
      ['Date of Birth / Gender', `${studentDob.toISOString().slice(0, 10)} · ${gender}`],
      ['Nationality / ID No.', `${nationality} · ${studentIdNumber}`],
      ['Home Language(s)', homeLanguages],
      ['Current Curriculum', currentCurriculum],
      ['Residential Address', `${address}, ${citySuburbPostal}`],
      ['Previous Schooling', [previousSchoolName, previousSchoolLocation, lastGradeCompleted].filter(Boolean).join(' · ') || 'None specified'],
      ['Reason for Leaving', reasonForLeaving],
      ['Guardian 1 (Primary)', `${parentName} (${formatRelationship(guardian1Relationship, guardian1RelationshipOther)})`],
      ['Guardian 1 Contact', `${email} · ${phone}${guardian1WorkPhone ? ` · Work: ${guardian1WorkPhone}` : ''}`],
      ['Guardian 1 ID / Occupation', `${guardian1IdNumber} · ${guardian1Occupation}`],
      ['Guardian 2', hasGuardian2 ? `${guardian2.guardian2Name} (${formatRelationship(guardian2.guardian2Relationship, guardian2.guardian2RelationshipOther)}) · ${guardian2.guardian2Phone}` : null],
      ['Emergency Contact', `${emergencyName} (${emergencyRelationship}) · ${emergencyPhone}${emergencyAltPhone ? ` / ${emergencyAltPhone}` : ''}`],
      ['Allergies', hasAllergies ? `Yes: ${allergiesDetails}` : 'No'],
      ['Chronic Conditions', hasChronicConditions ? `Yes: ${chronicConditionsDetails}` : 'No'],
      ['Support Needs', hasSupportNeeds ? `Yes: ${supportNeedsDetails}` : 'No'],
      ['Doctor / Medical Aid', [doctorNamePhone, medicalAidDetails].filter(Boolean).join(' · ') || null],
      ['Supporting Documents Uploaded', `${verifiedDocs.length} file(s): ${uploadedDocLabels.join('; ')}`],
      ['Pending Documents (if any)', pendingDocLabels.length ? pendingDocLabels.join('; ') : 'All checklist items uploaded'],
      ['Signed By', `${guardian1Signature}${guardian2Signature ? ` & ${guardian2Signature}` : ''} on ${signedAt.toISOString().slice(0, 10)}`],
      ['Additional Comments', comments],
    ]);

    const bankingBox = `
      <div style="margin-top:18px;padding:16px 18px;border-radius:12px;background:#FBF6EA;border:1px solid #E2BC6E">
        <div style="font-weight:700;color:#14304A;margin-bottom:6px">Official Banking Details (R1,000 Registration Fee &amp; Tuition)</div>
        <div style="font-size:14px;line-height:1.6">
          <b>Account Holder:</b> ${esc(BANKING.accountHolder)}<br>
          <b>Bank:</b> ${esc(BANKING.bankName)} · <b>Account No:</b> ${esc(BANKING.accountNumber)} · <b>Branch Code:</b> ${esc(BANKING.branchCode)} · <b>Type:</b> ${esc(BANKING.accountType)}<br>
          <b>Payment Reference:</b> ${esc(studentName)} ${esc(targetGrade)} (or ${esc(saved.referenceCode)})<br>
          If you have not uploaded your Proof of Payment yet, please email it to <a href="mailto:${esc(BANKING.popEmail)}">${esc(BANKING.popEmail)}</a>.
        </div>
      </div>`;

    notify(
      {
        subject: `New enrollment application ${saved.referenceCode}: ${studentName} (${targetGrade})`,
        replyTo: email,
        html: layout(
          `New enrollment application (${saved.referenceCode})`,
          `<p>A complete online registration form has been submitted. Sign in to the <b>Admissions Inbox (/admin)</b> to inspect the full record and download the ${verifiedDocs.length} uploaded document(s).</p>${summary}`,
        ),
      },
      {
        to: email,
        subject: `Application Received (${saved.referenceCode}) | Bethel House of God Academy`,
        html: layout(
          `Application received — ${saved.referenceCode}`,
          `<p>Dear ${esc(parentName)},</p>
           <p>Thank you for applying to Bethel House of God Academy for <b>${esc(studentName)}</b> (${esc(targetGrade)}, ${esc(academicYear)}). Your online application has been securely received and our admissions team will review your submission and contact you shortly.</p>
           ${bankingBox}
           <p style="margin-top:18px"><b>Summary of your submission:</b></p>
           ${summary}`,
        ),
      },
    );
  } catch (err) { next(err); }
});

router.post('/consultations', async (req, res, next) => {
  try {
    if (isBot(req)) return res.status(201).json({ ok: true });
    const b = req.body;
    const now = Date.now();
    const data = {
      name: v.text(b, 'name', 'Your Name', { max: 120 }),
      email: v.email(b),
      phone: v.phone(b, 'phone', 'Phone / WhatsApp'),
      preferredDate: v.date(b, 'preferredDate', 'Preferred Date', { min: new Date(now - DAY), max: new Date(now + 180 * DAY) }),
      preferredTime: v.oneOf(b, 'preferredTime', 'Preferred Time', TIMES),
      topic: v.text(b, 'topic', 'Topic', { max: 1000, required: false }),
    };
    const day = data.preferredDate.getUTCDay();
    if (day === 0 || day === 6) throw new v.HttpError(400, 'Consultations run Monday to Friday. Please choose a weekday.');
    const { saved, fresh } = await once(`consultation:${data.email}`, async () => {
      const same = await prisma.consultation.findFirst({ where: { email: data.email, preferredDate: data.preferredDate, preferredTime: data.preferredTime, createdAt: recent() }, orderBy: { id: 'desc' } });
      return same ? { saved: same, fresh: false } : { saved: await prisma.consultation.create({ data }), fresh: true };
    });
    res.status(201).json({ ok: true, id: saved.id });
    if (!fresh) return;

    const when = `${data.preferredDate.toISOString().slice(0, 10)}, ${data.preferredTime}`;
    notify(
      {
        subject: `Zoom consultation request: ${data.name} (${when})`,
        replyTo: data.email,
        html: layout('New consultation request', rows([['Name', data.name], ['Email', data.email], ['Phone / WhatsApp', data.phone], ['Preferred', when], ['Topic', data.topic]])),
      },
      {
        to: data.email,
        subject: 'Your consultation request | Bethel House of God Academy',
        html: layout('Consultation requested', `<p>Dear ${esc(data.name)},</p><p>Thank you for booking a 15-minute Zoom consultation for <b>${esc(when)}</b> (SAST). We'll email you the Zoom link and confirm the time within one working day.</p>`),
      },
    );
  } catch (err) { next(err); }
});

module.exports = router;
