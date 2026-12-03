const test = require('node:test');
const assert = require('node:assert');
const { answers, docTypeFor } = require('../scripts/import-earlier-applications');

const empty = { academicYear: '', targetGrade: '', gender: '', guardian1Relationship: 'Parent', signedAt: null };
const details = {
  form: 'registration-v1', targetGrade: 'Grade 8', academicYear: '2027',
  student: { gender: 'Male', idNumber: '1207070000000', homeLanguage: 'isiZulu', city: 'Durban 4001' },
  guardian1: { relationship: 'Father' },
  guardian2: { name: 'Second Parent', relationship: 'Mother', mobile: '+27 84 700 0000' },
  emergency: { name: 'Uncle', relationship: 'Uncle', phone: '+27 83 700 0000' },
  medical: { allergies: { answer: 'Yes', details: 'Peanuts' }, chronic: { answer: 'No' }, support: { answer: 'no' } },
  declaration: { agreed: true, signature: 'Parent', signedAt: '2026-11-26T10:00:00.000Z' },
};

test('copies the earlier answers into the empty fields', () => {
  const d = answers(details, empty);
  assert.equal(d.formVersion, 'registration-v1');
  assert.equal(d.targetGrade, 'Grade 8');
  assert.equal(d.homeLanguages, 'isiZulu');
  assert.equal(d.guardian1Relationship, 'Father');
  assert.equal(d.hasAllergies, true);
  assert.equal(d.allergiesDetails, 'Peanuts');
  assert.equal(d.hasChronicConditions, false);
  assert.equal(d.hasSupportNeeds, false);
  assert.equal(d.declarationAccepted, true);
  assert.equal(d.signedAt.toISOString(), '2026-11-26T10:00:00.000Z');
});

test('brings in a second guardian only when there is one', () => {
  assert.equal(answers(details, empty).guardian2Name, 'Second Parent');
  assert.equal(answers({ ...details, guardian2: null }, empty).hasGuardian2, undefined);
});

test('never overwrites what the record already has', () => {
  const d = answers(details, { ...empty, targetGrade: 'Grade 9', gender: 'Female', signedAt: new Date('2026-01-01') });
  assert.equal(d.targetGrade, undefined);
  assert.equal(d.gender, undefined);
  assert.equal(d.signedAt, undefined);
});

test('a missing or odd answer is treated as not given', () => {
  const d = answers({ medical: {}, declaration: { signedAt: 'not a date' } }, empty);
  assert.equal(d.hasAllergies, false);
  assert.equal(d.declarationAccepted, false);
  assert.equal(d.signedAt, undefined);
});

test('file kinds map to the new document types, anything else to "other"', () => {
  assert.equal(docTypeFor("Certified copy of Student's Birth Certificate / ID"), 'birth_certificate');
  assert.equal(docTypeFor('Proof of Payment for R1,000 Registration Fee & Tuition'), 'proof_of_payment');
  assert.equal(docTypeFor('Other supporting document'), 'other');
});
