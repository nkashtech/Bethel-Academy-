// Every word on the website, taken from "Bethel House of God Academy Website Structure.docx" (copy in docs/).
// BHGA teaches Grade R to Grade 10; Grade 10 is Year 1 of the two-year IGCSE course.
// Change wording, fees or contact details here and every page picks it up.

export const school = {
  name: 'Bethel House of God Academy',
  short: 'BHGA',
  motto: 'Real Christian Values, Real life Education',
  email: 'bethelhouseofgodacademy@gmail.com',
  // The first number is the main line and also opens WhatsApp chats.
  phones: ['+27 79 117 5723', '+27 81 749 8920', '+27 83 780 5538'],
  whatsapp: '27791175723',
  officeHours: 'Monday – Friday, 08:00 – 16:00 (SAST)',
  registrationFee: 'R1,000',
}

// Turns '+27 79 117 5723' into 'tel:+27791175723'.
export const telHref = (n) => `tel:${n.replace(/\s/g, '')}`

export const nav = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About Us' },
  { to: '/academics', label: 'Academics & Programs' },
  { to: '/exam-guide', label: 'Private Candidate & Exam Guide' },
  { to: '/fees', label: 'Tuition & Fees' },
  { to: '/admissions', label: 'Admissions & Contact' },
]

export const disclaimer =
  'Bethel House of God Academy (BHGA) is an independent online learning platform and tuition provider. We provide curriculum alignment, virtual instruction, and academic support for the Cambridge International syllabus. Bethel House of God Academy is not an accredited Cambridge International School and does not directly award examination board certificates. Students complete their tuition online with us and register as Private Candidates at accredited open Cambridge examination centres (such as British Council South Africa or approved local open centres) to sit their final external board examinations.'

// Free Unsplash photos used as placeholders until the school has its own. Swap the ids for your own files in /public.
const u = (id, w = 640, h = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&h=${h}&q=70`
export const photos = {
  girlLaptop: u('photo-1758525861793-f278aacf6bb5'),
  girlStudy: u('photo-1758525861725-e0fcc0c1301c'),
  boysBackpacks: u('photo-1548102245-c79dbcfa9f92'),
  boyUniform: u('photo-1773238582974-9c0aea55e842'),
  girlSmile: u('photo-1617056239820-8ce90ba48193'),
  girlsTablet: u('photo-1744973149455-adf9278070da'),
  teenGirl: u('photo-1744973055670-e8ebb6261541'),
  graduates: u('photo-1594750852563-5ed8e0421d40', 1200, 900),
  graduateKid: u('photo-1627679673481-470c02807cc0'),
  boyWriting: u('photo-1529390079861-591de354faf5'),
  studentReading: u('photo-1769000066260-f990ccd0ec80'),
}

export const home = {
  hero: {
    headline: 'Real Christian Values, Real Life Education',
    sub: 'Empowering Grade R to Grade 10 learners across South Africa through high-quality, faith-based Cambridge online tuition on our interactive Edubridge platform.',
  },
  welcome:
    'At Bethel House of God Academy, we nurture the whole child—academically, spiritually, and morally. We provide a safe, respectful, and inclusive virtual learning environment that builds a strong foundation for life-long learning. Our structured online tuition program supports home education families by offering rigorous, Cambridge-aligned academic instruction delivered by dedicated educators.',
  advantages: [
    { icon: 'ShieldCheck', title: 'Safe & Inclusive Environment', text: 'We provide a respectful online campus where learners grow in confidence, critical thinking, and Christian leadership under the guidance of passionate educators.' },
    { icon: 'MonitorPlay', title: 'Powered by Edubridge E-Learning', text: 'Our students access interactive live virtual classes, on-demand lesson recordings, digital study packs, and comprehensive revision resources anytime, anywhere.', link: '/edubridge' },
    { icon: 'Globe2', title: 'Global Cambridge Framework', text: 'We prepare learners for internationally recognized Cambridge qualifications, paving the way for smooth progression into upper high school and eventual university entrance.' },
    { icon: 'ClipboardCheck', title: '100% Exam-Based (No Continuous SBA Stress)', text: 'Because Cambridge private candidate pathways are evaluated through final external board examinations, families avoid the administrative burden and continuous portfolio marking costs of traditional distance schools.' },
  ],
  steps: [
    { title: 'Enroll with BHGA', text: 'Register your child for online tuition and receive immediate access to the Edubridge E-Learning platform, live classes, and study packs.' },
    { title: 'Learn & Master Content', text: 'Participate in interactive daily virtual lessons, complete internal progress assessments, and work through past-paper drills guided by subject teachers.' },
    { title: 'Progress Through Stages', text: 'Build core subject mastery from Grade R through Grade 10 without continuous portfolio or continuous SBA stress.' },
    { title: 'Prepare for Board Exams', text: 'When reaching external board exam stages (such as Primary Checkpoint, Lower Secondary Checkpoint, or IGCSE in Grade 11), register directly as a Private Candidate at an accredited host centre near you (such as British Council SA or local approved open centres).' },
  ],
}

// One list drives the home cards, the fee table, the academics page and the application form.
export const pathways = [
  {
    id: 'foundation', grades: 'Grade R – Grade 3', short: 'Grade R – 3', phase: 'Foundation Phase', fee: 'R2,800', photo: 'boysBackpacks',
    summary: 'Building strong foundational literacy, numeracy, and core inquiry in a supportive, engaging digital classroom.',
    intro: 'Our early learning program provides a structured, gentle introduction to online education, focusing on reading confidence, numerical comprehension, and creative curiosity.',
    lists: [
      { label: 'Core Focus Areas', items: ['Foundation English', 'Early Mathematics', 'Environmental Science', 'ICT', 'Global Perspectives', 'Creative Arts', 'Personal Development'] },
    ],
    format: { label: 'Learning Format', text: 'Live daily virtual classes, guided interactive exercises, and teacher-assessed unit reviews.' },
  },
  {
    id: 'intermediate', grades: 'Grade 4 – Grade 6', short: 'Grade 4 – 6', phase: 'Intermediate Phase', stage: 'Primary Stage', fee: 'R3,000', photo: 'girlStudy',
    summary: 'Consolidating core concepts in English, Mathematics, Science, and Humanities to prepare learners for upper primary benchmarks.',
    intro: 'During the primary years, learners transition from basic literacy to conceptual understanding across core subjects.',
    lists: [
      { label: 'Core Subjects', items: ['English Language', 'Mathematics', 'Sciences', 'ICT', 'Global Perspectives', 'Computing', 'Art & Design', 'Physical Education'] },
    ],
    format: { label: 'Learning Format', text: 'Structured weekly schedules on the Edubridge platform, live teacher instruction, and diagnostic unit checks.' },
  },
  {
    id: 'lower-secondary', grades: 'Grade 7 – Grade 9', short: 'Grade 7 – 9', phase: 'Lower Secondary Phase', fee: 'R3,300', photo: 'boyWriting',
    summary: 'Developing advanced analytical skills across languages, mathematics, sciences, and electives as learners transition into high school.',
    intro: 'This stage bridges primary education with high school specialization, building analytical reasoning, scientific inquiry, and structured essay-writing skills.',
    lists: [
      { label: 'Core Subjects', items: ['Advanced English', 'Mathematics', 'Sciences', 'Global Perspectives', 'History', 'Geography', 'Afrikaans', 'Computing', 'Art & Design', 'Physical Education'] },
    ],
    format: { label: 'Goal', text: 'Building academic confidence and subject readiness for IGCSE selection.' },
  },
  {
    id: 'igcse', grades: 'Grade 10', short: 'IGCSE Grade 10', phase: 'IGCSE Phase', stage: 'IGCSE Foundation Year / Upper Secondary', feeLabel: 'IGCSE (Grade 10)', feePhase: 'IGCSE Year 1 (Up to 8 Subjects)', formPhase: 'Senior Phase Year 1', fee: 'R3,900', photo: 'teenGirl',
    summary: 'Comprehensive Year-1 tuition covering core compulsory subjects and specialized streams (Sciences, Commercials, Humanities) to prepare learners for IGCSE board examinations in Grade 11.',
    intro: 'Grade 10 marks Year 1 of the 2-year Cambridge IGCSE linear course. At BHGA, Grade 10 learners cover core syllabus theory across their selected subject package to prepare for board exams written at the end of Grade 11.',
    lists: [
      { label: 'Compulsory Core Subjects', items: ['English Language (Compulsory)', 'Mathematics (Compulsory)'] },
    ],
    streams: [
      { name: 'Sciences', items: ['Physics', 'Chemistry', 'Biology'] },
      { name: 'Commercials', items: ['Accounting', 'Business Studies', 'Economics'] },
      { name: 'Humanities & IT', items: ['Geography', 'Computer Science'] },
    ],
  },
]

export const about = {
  title: 'About Bethel House of God Academy',
  subtitle: 'Building a Solid Foundation for Academic Excellence & Christian Leadership',
  vision: 'Our vision is to provide a platform for academic excellence, spiritual profundity, skills development and sound character development. We aim to produce children who will bring a positive impact to the society.',
  mission: 'Our Mission is to provide high quality education and childcare in a safe, respectful and inclusive environment that builds a foundation for life-long learning.',
  faithLead: 'We believe in the role of the Holy Spirit in raising Christian leaders in these last days.',
  faith: 'At Bethel House of God Academy, our Christian foundation informs everything we do. We instill values of integrity, respect, diligence, and service in our learners, ensuring that academic growth goes hand in hand with moral and spiritual maturity.',
  values: ['Integrity', 'Respect', 'Diligence', 'Service'],
  structureLead: 'The success of any educational institution depends on the strength of its leadership, governance, and the dedicated team occupying key operational roles.',
  structure: 'Bethel House of God Academy is built on a solid organizational structure that supports continuous growth, academic integrity, and student care. We employ competent, highly qualified teaching and administrative staff who share our commitment to excellence.',
  departments: [
    { icon: 'Blocks', name: 'Foundation Phase Specialists', scope: 'Grade R – Grade 3', text: 'Nurturing early literacy, numeracy, and developmental foundations.' },
    { icon: 'FlaskConical', name: 'Mathematics & Sciences Faculty', text: 'Delivering rigorous, conceptual instruction in Mathematics, Physics, Chemistry, and Biology.' },
    { icon: 'Languages', name: 'Languages Department', text: 'Fostering communication excellence in English and Afrikaans.' },
    { icon: 'Calculator', name: 'Commercials Department', text: 'Guiding high school learners through Accounting, Business Studies, and Economics.' },
    { icon: 'Landmark', name: 'Humanities Faculty', text: 'Educating learners in Geography, History, Global Perspectives, and Physical Education.' },
  ],
}

export const examGuide = {
  title: 'Understanding the Private Candidate Pathway',
  subtitle: 'Transparent Guidance on How Cambridge Board Exams & Qualifications Work',
  platform: [
    'Bethel House of God Academy operates as an independent online tuition and learning support platform. We provide complete daily academic delivery, virtual live teaching, Edubridge platform access, past-paper drills, and progress tracking.',
    'We do not charge high administrative board affiliation surcharges. Instead, our model allows parents to pay purely for quality teaching, while board examination registration is completed independently when the learner is ready.',
  ],
  steps: [
    { icon: 'Laptop', title: 'Tuition at BHGA', text: 'Learners complete their daily learning, live classes, and revision online with Bethel House of God Academy.' },
    { icon: 'MapPin', title: 'Selecting an Exam Centre', text: 'When reaching board exam stages (Primary Checkpoint in Grade 6, Lower Secondary Checkpoint in Grade 9, or IGCSE in Grade 11), parents register their child as a Private Candidate at an accredited open Cambridge examination centre (such as British Council South Africa or approved local open centres).' },
    { icon: 'PenLine', title: 'Sitting Examinations', text: 'The student physically sits for their external board papers during the official May/June or October/November examination series.' },
    { icon: 'Award', title: 'Receiving UK Qualifications', text: 'Cambridge International issues official hardcopy certificates directly to the examination centre for collection.' },
  ],
  // The three board exam stages named in "Selecting an Exam Centre".
  stages: [
    { exam: 'Primary Checkpoint', grade: 'Grade 6', after: 'End of the Intermediate Phase' },
    { exam: 'Lower Secondary Checkpoint', grade: 'Grade 9', after: 'End of the Lower Secondary Phase' },
    { exam: 'Cambridge IGCSE', grade: 'Grade 11', after: 'After IGCSE Year 1 with BHGA in Grade 10' },
  ],
}

export const fees = {
  title: 'Transparent Tuition & Fee Structure',
  subtitle: 'Quality International Online Education Made Accessible',
  registration: 'Once-off non-refundable administrative onboarding fee per learner',
  includes: [
    'Access to live daily virtual classes led by qualified educators.',
    '24/7 access to the Edubridge E-Learning platform (recorded lessons, study notes, and exercises).',
    'Comprehensive subject coverage across core, language, science, commercial, and humanities streams.',
    'Regular internal progress checks, mock examination papers, and tutor feedback.',
    'Parent support and academic progress tracking.',
  ],
  examNote: 'Monthly tuition fees cover all online instruction, platform access, learning materials, and internal academic support provided by Bethel House of God Academy. Official external Cambridge Board Examination fees (written at Checkpoint or IGCSE level) are separate and are paid directly by parents to the accredited exam host venue (e.g., British Council South Africa) at the time of exam entry.',
}

export const edubridge = {
  title: 'Edubridge E-Learning Infrastructure',
  subtitle: 'Innovative, Interactive Virtual Learning for Every Student',
  features: [
    { icon: 'Video', title: 'Live Virtual Classrooms', text: 'Interactive daily video lectures with real-time teacher-student interaction.' },
    { icon: 'Library', title: '24/7 On-Demand Video Library', text: 'Every live class is recorded and stored so students can revisit complex concepts during revision.' },
    { icon: 'BookOpenText', title: 'Digital Workbooks & Study Packs', text: 'Downloadable notes, exercise sets, and textbook guides aligned with syllabus codes.' },
    { icon: 'Archive', title: 'Past Paper Vault', text: 'Access to official past exam papers, specimen papers, and marking schemes for exam drills.' },
    { icon: 'LayoutDashboard', title: 'Parent & Learner Dashboard', text: 'Clear visibility into attendance records, submission deadlines, and assessment scores.' },
  ],
}

export const curricula = ['CAPS', 'IEB', 'Cambridge', 'Home Education']
export const applicationCurricula = ['CAPS', 'IEB', 'Cambridge', 'Home Ed']
export const gradeOptions = ['Grade R', ...Array.from({ length: 10 }, (_, i) => `Grade ${i + 1}`)]
export const startOptions = ['Immediate', 'Next Term', 'Next Academic Year']
export const academicYears = ['2026 / 2027', '2027 / 2028', '2028 / 2029']
export const genders = ['Male', 'Female']
export const relationships = ['Mother', 'Father', 'Guardian', 'Other']

export const gradeToPathway = {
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
}

export const bankingDetails = {
  accountHolder: 'BETHEL HOUSE OF GOD ACADEMY (PTY) LTD',
  bankName: 'Nedbank',
  accountNumber: '1238205909',
  branchCode: '198765',
  accountType: 'CA',
  paymentReferenceHint: 'Student Full Name + Grade',
  // The school's admissions inbox (bhga.co.za has no mail server).
  popEmail: 'bethelhouseofgodacademy@gmail.com',
}

export const paymentPolicy = {
  title: 'Strict 4-Day Grace Period & Automatic Onboarding Lock',
  body: "Monthly tuition fees cover live daily virtual classes, 24/7 Edubridge E-Learning platform access, digital study packs, and internal academic support. Timely fee payment is essential to maintaining uninterrupted learning access. Only a maximum of 4 days of delay after the payment due date can be tolerated. If school fee payment falls behind schedule beyond this 4-day window, the child's onboarding and platform access will automatically be blocked until outstanding fees are settled and verified.",
  externalExamsNote: 'External Cambridge Board Examination fees (Checkpoint / IGCSE) are separate and paid directly by parents to an accredited open examination host centre (e.g., British Council South Africa) at the time of exam registration.',
}

export const applicationDocuments = [
  {
    key: 'birth_certificate',
    label: "Certified copy of Student's Birth Certificate / ID",
    hint: 'PDF, JPG, or PNG (up to 2 files for front & back, max 4 MB each)',
    required: true,
    maxFiles: 2,
  },
  {
    key: 'parent_ids',
    label: "Certified copies of Parents' / Guardians' IDs or Passports",
    hint: 'PDF, JPG, or PNG (up to 3 files for Guardian 1 & Guardian 2, max 4 MB each)',
    required: true,
    maxFiles: 3,
  },
  {
    key: 'passport_photo',
    label: 'Two (2) recent passport-sized photographs of the student',
    hint: 'Upload up to 2 clear portrait photos (JPG, PNG, or PDF, max 4 MB each)',
    required: true,
    maxFiles: 2,
  },
  {
    key: 'immunization_card',
    label: 'Immunization / Clinic Card',
    hint: 'Optional at submission — up to 2 files (PDF, JPG, or PNG, max 4 MB each)',
    required: false,
    maxFiles: 2,
  },
  {
    key: 'report_card',
    label: 'Most recent School Report Card / Academic Transcript',
    hint: 'Optional for Grade R or first-time entrants (up to 3 files, max 4 MB each)',
    required: false,
    maxFiles: 3,
  },
  {
    key: 'transfer_card',
    label: 'Transfer Card / Clearance Certificate from previous school',
    hint: 'Optional at submission if still awaiting clearance (up to 2 files, max 4 MB each)',
    required: false,
    maxFiles: 2,
  },
  {
    key: 'proof_of_payment',
    label: 'Proof of Payment for R1,000 Registration Fee & Tuition',
    hint: 'Optional at submission — upload now if paid, or email it to us later (up to 2 files)',
    required: false,
    maxFiles: 2,
  },
]

export const declarationText =
  'I/We, the undersigned parent(s) or legal guardian(s) of the above-named student, hereby declare that all information provided in this registration form is true, accurate, and complete. I/We agree to abide by the rules, code of conduct, Christian values, and financial policies of Bethel House of God Academy (BHGA)—including the strict 4-day payment delay limit and automatic onboarding block should school fees fall behind schedule. In the event of a medical emergency where I/we cannot be reached immediately, I/we authorize the academy authorities to seek necessary emergency medical treatment for my/our child.'

// Answers taken from the Website Structure document, for the home page FAQ.
export const faqs = [
  { q: 'Is Bethel House of God Academy an accredited Cambridge school?', a: 'No. BHGA is an independent online learning platform and tuition provider. We provide curriculum alignment, virtual instruction and academic support for the Cambridge International syllabus. Learners register as Private Candidates at accredited open Cambridge examination centres (such as British Council South Africa) to write their final board examinations.' },
  { q: 'Are Cambridge exam fees included in the monthly tuition?', a: 'No. Monthly tuition covers all online instruction, platform access, learning materials and internal academic support. Official Cambridge board examination fees (Checkpoint or IGCSE level) are paid directly by parents to the accredited exam host venue at the time of exam entry.' },
  { q: 'Where and when does my child write board exams?', a: 'At each board exam stage (Primary Checkpoint in Grade 6, Lower Secondary Checkpoint in Grade 9, or IGCSE in Grade 11), parents register their child as a Private Candidate at an accredited open Cambridge centre near them. Learners sit their papers in person during the official May/June or October/November examination series, and Cambridge sends the certificates to the centre for collection.' },
  { q: 'Which grades do you teach?', a: 'Grade R to Grade 10. Grade 10 is Year 1 of the two-year Cambridge IGCSE course: learners cover the core syllabus theory with us and write their IGCSE board exams at the end of Grade 11.' },
  { q: 'What does tuition include?', a: 'Live daily virtual classes with qualified educators, 24/7 access to the Edubridge E-Learning platform (recordings, notes and exercises), full subject coverage, regular progress checks and mock exams, and parent support with progress tracking.' },
  { q: 'Is there a registration fee?', a: 'Yes, a once-off, non-refundable R1,000 administrative onboarding fee per learner.' },
]

export const subjects = ['English', 'Mathematics', 'Sciences', 'Physics', 'Chemistry', 'Biology', 'Global Perspectives', 'ICT', 'Computing', 'Afrikaans', 'History', 'Geography', 'Art & Design', 'Physical Education', 'Accounting', 'Business Studies', 'Economics', 'Computer Science']
