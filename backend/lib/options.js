// The choices the website offers. Keep in step with frontend/src/content/site.js.
const PATHWAYS = {
  foundation: 'Grade R – Grade 3 (Foundation Phase – R2,800/month)',
  intermediate: 'Grade 4 – Grade 6 (Intermediate Phase – R3,000/month)',
  'lower-secondary': 'Grade 7 – Grade 9 (Lower Secondary Phase – R3,300/month)',
  igcse: 'Grade 10 (IGCSE Year 1 / Upper Secondary – R3,900/month)',
};

const GRADES = ['Grade R', ...Array.from({ length: 10 }, (_, i) => `Grade ${i + 1}`)];

const GRADE_TO_PATHWAY = {
  'Grade R': 'foundation',
  'Grade 1': 'foundation',
  'Grade 2': 'foundation',
  'Grade 3': 'foundation',
  'Grade 4': 'intermediate',
  'Grade 5': 'intermediate',
  'Grade 6': 'intermediate',
  'Grade 7': 'lower-secondary',
  'Grade 8': 'lower-secondary',
  'Grade 9': 'lower-secondary',
  'Grade 10': 'igcse',
};

const CURRICULA = ['CAPS', 'IEB', 'Cambridge', 'Home Education'];
const APPLICATION_CURRICULA = ['CAPS', 'IEB', 'Cambridge', 'Home Ed', 'Home Education'];
const START_DATES = ['Immediate', 'Next Term', 'Next Academic Year'];
const TIMES = ['Morning (08:00 – 12:00)', 'Afternoon (12:00 – 16:00)'];
const GENDERS = ['Male', 'Female'];
const RELATIONSHIPS = ['Mother', 'Father', 'Guardian', 'Other'];

const ACADEMIC_YEARS = ['2026 / 2027', '2027 / 2028', '2028 / 2029'];

const DOCUMENT_TYPES = {
  birth_certificate: {
    label: "Certified copy of Student's Birth Certificate / ID",
    required: true,
    maxFiles: 2,
  },
  parent_ids: {
    label: "Certified copies of Parents' / Guardians' IDs or Passports",
    required: true,
    maxFiles: 3,
  },
  passport_photo: {
    label: 'Two (2) recent passport-sized photographs of the student',
    required: true,
    maxFiles: 2,
  },
  immunization_card: {
    label: 'Immunization / Clinic Card',
    required: false,
    maxFiles: 2,
  },
  report_card: {
    label: 'Most recent School Report Card / Academic Transcript',
    required: false,
    maxFiles: 3,
  },
  transfer_card: {
    label: 'Transfer Card / Clearance Certificate from previous school',
    required: false,
    maxFiles: 2,
  },
  proof_of_payment: {
    label: 'Proof of Payment for R1,000 Registration Fee & Tuition',
    required: false,
    maxFiles: 2,
  },
};

const BANKING = {
  accountHolder: 'BETHEL HOUSE OF GOD ACADEMY (PTY) LTD',
  bankName: 'Nedbank',
  accountNumber: '1238205909',
  branchCode: '198765',
  accountType: 'CA',
  // Proof of payment goes to the admissions inbox (bhga.co.za has no mail server).
  popEmail: process.env.ADMISSIONS_EMAIL || 'bethelhouseofgodacademy@gmail.com',
};

module.exports = {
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
};
