# Bethel House of God Academy website

The public website and the **Edubridge** learning portals with **live classes** for **Bethel House of God Academy (BHGA)**, *Real Christian Values, Real life Education*. Built from `docs/website-structure.txt` (the "Bethel House of God Academy Website Structure" document) with the same stack and layout as NkashHeaven-HR:

- **frontend/**: React 18, Vite, Tailwind CSS, React Router
- **backend/**: Node/Express, Prisma, Postgres (Supabase), Brevo for email

## Pages

| Page | Path |
|---|---|
| Home (hero, welcome, BHGA Advantage, learning pathways, 4 steps, enquiry form) | `/` |
| About Us (vision, mission, statement of faith, academic structure) | `/about` |
| Academics & Programs (Grade R – 10: four phases and the IGCSE streams) | `/academics` |
| Private Candidate & Exam Guide (how board exams work, the three exam stages) | `/exam-guide` |
| Tuition & Fees | `/fees` |
| Edubridge E-Learning | `/edubridge` |
| Admissions & Contact (application form, contact details, Zoom consultation booking) | `/admissions` |
| Admissions inbox for staff | `/admin` |
| Live and upcoming classes, portal picker | `/live` |
| Sign in, register, reset password | `/login`, `/register`, `/forgot-password` |
| Join a class by code or magic link | `/join`, `/join/<code>` |
| Edubridge portals (Learner, Teacher, Parent, Admin) | `/portal` |
| Live classroom | `/portal/room/<id>` |
| Recordings, study packs, past papers | `/portal/recordings`, `/portal/study-packs`, `/portal/past-papers` |
| Homework, marking queue, gradebook | `/portal/homework`, `/portal/marking`, `/portal/gradebook` |
| Mock exams and practice quizzes | `/portal/quizzes` |
| Learner progress | `/portal/progress` |
| Learning Studio (learners) and Lesson Studio (teachers) | `/portal/studio`, `/portal/lesson-studio` |

The header carries the crest, name, motto, the six menu links and the **Enroll Now** and **Book a Free Consultation** buttons. The footer carries the mandatory legal disclaimer on every page.

## Change the wording, fees or contact details

All text, fees, subjects and contact details live in one file: `frontend/src/content/site.js`. **Replace the placeholder phone number** (`phone` and `whatsapp`) before going live.

The photos are free Unsplash placeholders, listed under `photos` in the same file. Swap them for the school's own photos by putting the files in `frontend/public/photos/` and changing each entry to `'/photos/your-file.jpg'`.

The crest (`frontend/public/crest.png`), favicon and app icons were cut from the supplied logo (`docs/bhga-logo.jpg`).

Brand colours are in `frontend/tailwind.config.js`: Royal Blue `#2B5B84`, Warm Gold `#D4A853`, Soft White `#F9F9FB`. Headings use Cormorant Garamond (elegant serif, to match the crest), body text uses Inter.

## Run locally

Prerequisites: Node 18+ and Postgres 15+ (`brew install postgresql@17`).

```bash
cd backend
cp .env.example .env        # then set ADMIN_API_KEY (openssl rand -hex 24)
npm install
npm run db:local            # leave running: a private Postgres on port 5442
```

In a second terminal:

```bash
cd backend
npx prisma migrate deploy
npm run dev                 # API on http://localhost:3021
```

In a third terminal:

```bash
cd frontend
npm install
npm run dev                 # website on http://localhost:3020 (proxies /api to :3021)
```

## Forms

| Form | Where | API |
|---|---|---|
| Admission enquiry | Home page | `POST /api/enquiries` |
| Enrollment application | `/admissions#apply` | `POST /api/applications` |
| 15-minute Zoom consultation | `/admissions#consultation` | `POST /api/consultations` |

Each submission is saved, emailed to `ADMISSIONS_EMAIL`, and confirmed to the parent by email. Without `BREVO_API_KEY` the emails print to the API console instead. Forms are rate-limited and have a hidden spam trap.

The enrollment application is a six-step form (student, history and health, guardians, fees, documents, declaration). Parents upload the birth certificate, guardians' IDs and passport photos (compulsory) and up to four other documents: PDF, JPG, PNG or WebP, 4 MB each, checked by their contents and not only their names. Files go to Cloudflare R2 (`AWS_*` variables in `.env.example`) and are opened only through links that expire after five minutes. Each application gets a reference such as `BHGA-2026-0012`.

**Admissions inbox.** School admins see every application (with its documents), enquiry and consultation under *Admissions* in the admin portal (`/portal/admissions`), with a count of new ones on the menu and dashboard. They can search, filter by status, and mark each one New, Contacted, Enrolled or Closed. The same inbox is at `/admin` with the shared `ADMIN_API_KEY`.

**From application to Edubridge.** When the school accepts a family, an admin opens the application under *Admissions* and presses **Enrol**: it creates the learner's account (grade and track from the application, plus the learner's own email) and links it to the parent account for the primary guardian, creating that too unless the family already has one (for an older sibling, say). The application is marked Enrolled. Both get a **Welcome to Edubridge** email with a link to choose their password; it works once, for 7 days. The admin also sees the links, to send by WhatsApp or SMS if an email doesn't arrive, and can send a fresh one from the person's profile.

Teachers and admins are added under *People* the same way: name and email, and they get the invitation (a password can still be set by hand under "Set a password myself instead"). Families can also register themselves at `/register`.

**Telling parents.** Whenever an admin puts a parent's email on a learner (adding or editing them under *People*), the parent is emailed: an invitation if they have no account yet or never signed in (the account is created for them), or a notice that the learner is now in their account. A learner's profile has *Invite the parent* for one who has no account. When a learner registers themselves, the parent they name is emailed a link to create their own account. If an email could not be sent, the admin sees that, with the link to share.

**The admin portal.** The dashboard shows the whole school: accounts and who is still waiting to join, the admissions pipeline by stage and grade, attendance by phase over 30 days and the learners below 75%, each teacher's classes and unpublished registers, this week's classes, and a *Needs attention* list linking to each task. Under *People*, each person opens into a profile: a learner's attendance class by class, parent and application; a parent's children and how each is doing; a teacher's classes and registers; with actions to send an invitation or password link, message, edit, or switch the account off.

**Applications from earlier forms.** Applications sent before this form say which form they came from, and the inbox shows "Not asked on the earlier form" rather than a "No" the parent never gave. Applications from the November 2026 registration form kept their answers in an old `details` column and their files in a `RegistrationDocument` table; `npm run import:earlier-applications` (preview) and `-- --apply` copy them into the record and move the files to R2. It only fills empty fields, deletes nothing, and skips what it has already done. It has been run on the production database.

## Edubridge portals and live classes

Built from the *BHGA Learning Platform – HTML Prompt Pack* (requirements W1–W4, L1–L3, L10, T1–T3, T6, G1, A1, A2, A5, C1–C3), with live video done the way NkashHeaven-HR does calls.

| Portal | What it does |
|---|---|
| Learner | Today's classes with Join, attendance rate, coming week, recent marks; weekly timetable filtered by subject and day; settings (language, low-data mode, captions) |
| Teacher | Classes today, next session with a pre-class checklist and the class code, registers to publish; lesson planner (one lesson or a weekly series); attendance register: Present / Late / Absent, *Mark all present*, CSV, *Publish to Parent portal* |
| Parent | Switch between children; published attendance per class, late arrivals, upcoming classes |
| Admin | Counts of learners and staff, live now, attendance; master timetable (add slots for any educator); people directory (add teachers, admins, families; switch accounts off) |

Everyone signs in at `/login` with a role picker. Learners and parents can register themselves (with consent to the code of conduct and privacy terms); a learner gives their guardian's email, which links them to the parent's account. Teachers and admins are added by an admin. Every portal has EN/FR and light/dark, and times are SAST with the viewer's own time beside them when it differs.

**Timetable.** Week or month view (the choice is remembered). Every class shows its six-character code, which copies the join link when clicked, and a **Join** button: before the waiting room opens it leads to the class page with the start time and a microphone check. Teachers get **Start class** on their own classes. The Join page (`/join`) sits inside the portal when signed in and lists the coming week's classes with their codes.

**Learning.** Teachers add work for a phase and the learners of that phase see it:

- *Recordings*: upload the `.webm` the live room saved (or MP4/MP3, up to 2 GB), or paste a link (unlisted YouTube plays inside the page). Chapter markers jump to that point. From the lesson planner, **Recording** on a past class prefills the form, and learners find it from **Recording** on that class in the timetable.
- *Study packs* and *past papers*: PDF or pictures (up to 20 MB), or a link. Past papers carry the exam session, paper/variant and mark-scheme notes and/or a mark-scheme file.
- *Homework*: title, phase, due time (SAST), total marks, instructions and an optional worksheet. Learners write their working and/or attach a scan or photo, confirm it is their own work, and can change it until it is marked. Late hand-ins are flagged.
- *Marking queue*: every hand-in waiting for a mark, oldest first, with a count on the menu. Marks and feedback show at once to the learner and their parent.
- *Mock exams and quizzes*: multiple-choice questions marked automatically, with explanations shown afterwards, and written questions where learners type their working and attach photos of it, which the teacher marks (a mark and a comment; the model answer shows once marked). Any question can carry a picture or PDF. A *question paper* is set on its own: learners open the paper when they start, answer on paper, and attach a photo or scan of each answer sheet; the teacher marks the script out of its total. A mock exam is timed (the clock starts when the learner presses Start and hands in for them when time is up), can be sat once, and can open and close at set times; a practice quiz can be taken any number of times. Teachers see each learner's score, how many got each question right (the average mark for written ones) and a *to mark* count; work waiting for marking does not count in the gradebook until it is marked.
- *Gradebook*: per phase and subject, 40% homework and 60% quizzes and mocks, with a band (A* to U), attendance, and every individual mark; homework not handed in by its due date counts as 0. **Export CSV** downloads it for Excel.
- *Progress*: a learner's attendance, homework, quiz results and term mark by subject, and teachers' feedback. Learners see their own, parents each child's (from the dashboard or *Progress*), staff any learner's from the gradebook.

**Lesson Studio and Learning Studio.** Teachers build an interactive lesson in four steps: outcomes (title, subject, phase, length, format, outcomes, background), a teaching style (learning through play, labs and polls, Socratic, case and role-play, guided mastery) with a tone and challenge hook, materials (attach their recordings, study packs and past papers, upload a PDF, or record a voice note or video in the browser), and the lesson itself: timed blocks (teaching, play challenge, concept check, coaching) with questions, a pacing bar, flash cards, a concept map, a worked example and practice questions. Each block can be made more playful, given a 5-minute challenge, simplified, or turned into a coaching moment. There is a learner preview, Markdown export, print, and a co-pilot for questions. When AI is on, a new lesson opens with **Let the AI build this lesson for you?**: the teacher gives the topic, subject, phase and length, and the AI writes the outcomes and the whole lesson and saves it as a draft to check. Work is never lost: every change is kept in the browser at once (a closed tab, a wrong click or a laptop switching off brings it back next time), and a draft lesson with a title, subject and phase saves itself to the school a few seconds after the last change. A published lesson waits for **Save**, so learners never see a half-made change. **Publish** shows the lesson to learners of that phase in their Learning Studio, where they also find 12 visual explorers (map, cause and effect, spectrum, leaf layers, timeline, polygons, logic gates, resource balance, EN/FR word roots, states of matter, rhythm grid, ethics dilemma) and a pendulum lab bench. Learners earn experience points (once per activity) and levels.

*AI.* Drafting (**Draft with AI**, **Suggest outcomes**, the block buttons, the co-pilot) and the AI tutor use the provider whose key is on the API host (`backend/lib/ai.js`): `ANTHROPIC_API_KEY` for Claude (`claude-opus-5-5`, billed to that Anthropic account), otherwise `GEMINI_API_KEY` for Google Gemini, the free key from Google AI Studio that Bethel Music and Bethel Books also use (Flash first, then Flash-Lite when Google is busy; `GEMINI_MODEL` picks another). On Google's free tier Google may use what is sent to improve its products, and a daily allowance applies. A full lesson draft takes about 20 to 70 seconds, so the API host must allow requests that long (on Vercel, a function duration of at least 90 seconds). With neither key everything still works from templates built from the teacher's outcomes, the tutor is hidden, and nothing is sent to an AI service.

*AI tutor.* On a published lesson, learners can ask the tutor to teach it one part at a time (it explains, gives an example and asks a question before moving on), explain a part again, quiz them, or answer their questions, by typing or speaking (Chrome and Edge), with answers read aloud if they like. It works from the teacher's lesson, stays on it, hints before giving answers to the lesson's questions, and tells a learner who sounds hurt, unsafe or very upset to speak to a trusted adult or their teacher. Every question and answer is saved (`TutorMessage`): the lesson's teacher sees them on the lesson in the Lesson Studio, with worrying messages flagged in red at the top. Each person can ask 60 questions an hour.

Files are stored in Cloudflare R2 under `edubridge/` and opened through links that expire after 10 minutes. PDFs and pictures up to 4 MB pass through the API; bigger ones (up to 20 MB) and recordings go from the browser straight to R2 (the API then checks what arrived), so **the bucket needs a CORS rule** allowing `PUT` (and `GET`) from the website's addresses with the `Content-Type` header. Without it those uploads fail with "The upload could not reach storage". The bucket is shared with other projects, so add this rule in Cloudflare (R2 → the bucket → Settings → CORS policy) alongside any rules already there, rather than replacing them:

```json
[{ "AllowedOrigins": ["https://www.bhg-academy.com", "https://bhg-academy.com"], "AllowedMethods": ["PUT", "GET"], "AllowedHeaders": ["Content-Type"], "MaxAgeSeconds": 3600 }]
```

**Messages** (`/portal/messages`, every portal): one-to-one conversations with an unread badge on the menu, "seen" ticks, deleting your own messages, and a *Message teacher* button on the parent dashboard. For safeguarding, teachers and the office can message anyone; learners can message teachers, the office and their own parent; parents can message staff and their own children. Learners never message other learners or other families. Admins see a *Safeguarding* tab with every conversation a learner is in (read-only, deleted messages included). Messages are fetched every few seconds, like the live room.

**The live room.** The teacher starts the class; learners can wait from 15 minutes before. The teacher's browser connects to each learner directly (WebRTC). Learners never connect to each other: they see and hear the teacher, and hear a classmate only when the teacher lets them speak (the teacher's browser mixes that voice in). Only the teacher sees a learner's camera.

- Teacher: camera, screen share, whiteboard, live captions (Chrome/Edge speech recognition, saved as the transcript), record (saved to the teacher's computer as .webm), raised-hands queue with *Let speak*, mute or unmute one or all, remove, live polls with a right answer, moderated chat (pause it, delete messages), end class → register.
- Learner: raise hand, private question to the teacher, polls, captions, low-data mode (sound only), camera to the teacher only, mic only once allowed to speak. Keyboard: M mic, V camera, H hand, C chat.
- Attendance takes itself: present when a learner arrives by 10 minutes after the start (or after the teacher opened the room, if later), late after that, absent if never. The teacher can change any mark. Publishing shows the register to parents and, the first time, emails guardians of absent learners.

The API runs on Vercel, which keeps no connections open, so browsers poll the room every 1–2 seconds for connection details, chat, hands, polls and captions (`backend/api/routes/room.js`, `frontend/src/live/engine.js`). Because the teacher sends one copy of the picture to each learner, a class is capped at 40 learners and video bitrates are kept modest; larger classes would need an SFU such as Cloudflare Realtime.

How it holds up with a full class (tested in Chrome with 30 learners and a fake camera and microphone):

- **Camera:** the copies shrink as the class grows (`videoLimits` in `engine.js`). Above 10 learners each copy is 480×270 at up to 15 frames a second. With 30 learners everyone got 12–14 frames a second, and the teacher's browser used about one CPU core and 5.3 Mbit/s of upload. Without the limits the picture fell to 1–3 frames a second.
- **Whiteboard:** it isn't sent as video. Each pen stroke goes to learners over a WebRTC data channel and their browser draws it, so there is nothing to encode, the writing stays sharp on any screen, and it shows in low-data mode too. Learners who join late or reload get the whole board. With 30 learners and the teacher writing nonstop, the teacher's browser used under one core.
- **Screen share:** it is still video, so for bigger classes it drops to fewer frames and a smaller width (768 px and 2 frames a second above 20 learners). Slides read fine; moving content won't.
- **Rate limits:** the portal and live-room limit counts per signed-in person, and the sign-in limit counts per account. A whole class on one school Wi-Fi, or behind one mobile network, is never blocked.

**TURN relay.** Across mobile data and strict home routers browsers can't reach each other directly. Set `CLOUDFLARE_TURN_KEY_ID` and `CLOUDFLARE_TURN_API_TOKEN` (the same Cloudflare key as NkashHeaven-HR), or `TURN_URLS` with `TURN_SECRET` for your own coturn. Cameras and microphones only open over HTTPS (or on localhost).

**Set up.** Add `JWT_SECRET` (`openssl rand -hex 32`) and the Cloudflare TURN variables to the API host, run `npx prisma migrate deploy`, then create the first admin, who adds everyone else under *People*:

```bash
cd backend
npm run create-user -- --role ADMIN --name "Full name" --email admin@example.com --password "a-long-password"
```

**Try it locally.** `npm run db:seed:demo` loads demo accounts and a week of classes into the local database (it refuses any other). Every demo account shares one password, set in `backend/scripts/seed-demo.js` (the script prints the accounts when it runs): `admin@bhga.test`, `mokoena@bhga.test` and `naidoo@bhga.test` (teachers), `osei@bhga.test` (parent of Ama and Kofi), `thabo@bhga.test`, `ama@bhga.test`. Sign in as a teacher in one browser and a learner in another (or a private window), open the class starting soon, and join it with its code.

## Host it

You need a server with Docker, a domain and HTTPS. The API serves the built website, so it's one container on port 3021 behind an HTTPS proxy (Caddy, Nginx, or your host's load balancer).

```bash
cp .env.production.example .env.production   # fill in your domain, admin key and Brevo key
```

```bash
export POSTGRES_PASSWORD=choose-a-strong-password
```

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

### The database (Supabase)

The live database is Postgres on Supabase, in the project shared with Gabon Tourism (schema `gabon`) and Bethel Books (`public`). The school's tables are in their own schema, `bethel_academy`, so add `schema=bethel_academy` to both addresses. On the API host set two addresses from Supabase (Project → Connect → ORMs → Prisma):

- `DATABASE_URL`: the pooled one, port 6543, ending `?pgbouncer=true&connection_limit=1` (serverless functions open many short connections).
- `DIRECT_URL`: the direct one, port 5432, used by `npx prisma migrate deploy`.

Free Supabase projects pause after a week with no activity (school holidays): open the dashboard and press **Restore** if the site says it cannot reach the database.

**Moving from MySQL (done once, December 2026).** The site ran on MySQL (Aiven) until Aiven ended its free plan. The old migrations are kept in `backend/prisma/migrations_mysql_archive`; Postgres starts from `migrations/0_init`. `backend/scripts/copy-mysql-to-postgres.js` copied every table: with `MYSQL_URL` (the old database) and `DIRECT_URL` (the new, empty one after `prisma migrate deploy`) it shows what it would copy, and with `--apply` it copies, keeps the ids, and sets each id counter to carry on. `import-earlier-applications.js` reads tables only the old MySQL database had, so it no longer runs.

### Website and API on separate hosts (how bhg-academy.com runs)

The website is on Vercel (root directory `frontend/`) at https://www.bhg-academy.com, and the API is hosted on its own. To connect them:

1. **API host:** set `CLIENT_URL=https://www.bhg-academy.com,https://bhg-academy.com` along with the other backend variables (including `JWT_SECRET` and the Cloudflare TURN key for live classes). Only these sites may send forms, and emails load the crest from the first one. Then run `npx prisma migrate deploy`.
2. **Vercel (website project):** under Settings → Environment Variables, set `VITE_API_URL` to the API address **including `/api`**, for example `https://api.bhg-academy.com/api`. Then redeploy; Vite only reads the variable at build time.
3. **Check:** `https://<api-host>/api/health` returns `{"ok":true}`, and the enquiry form on the website shows its success message.
