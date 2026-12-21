-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('NEW', 'CONTACTED', 'ENROLLED', 'CLOSED');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('LEARNER', 'TEACHER', 'PARENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "ClassStatus" AS ENUM ('SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'LATE', 'ABSENT');

-- CreateEnum
CREATE TYPE "ResourceKind" AS ENUM ('RECORDING', 'STUDY_PACK', 'PAST_PAPER');

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" SERIAL NOT NULL,
    "parentName" VARCHAR(120) NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "grade" VARCHAR(20) NOT NULL,
    "curriculum" VARCHAR(60) NOT NULL,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Application" (
    "id" SERIAL NOT NULL,
    "referenceCode" VARCHAR(32),
    "formVersion" VARCHAR(20) NOT NULL DEFAULT 'full',
    "academicYear" VARCHAR(20) NOT NULL DEFAULT '2026 / 2027',
    "startDate" VARCHAR(30) NOT NULL,
    "targetGrade" VARCHAR(30) NOT NULL DEFAULT '',
    "pathway" VARCHAR(30) NOT NULL,
    "studentName" VARCHAR(120) NOT NULL,
    "preferredName" VARCHAR(80),
    "studentDob" DATE NOT NULL,
    "gender" VARCHAR(20) NOT NULL DEFAULT '',
    "nationality" VARCHAR(80) NOT NULL DEFAULT '',
    "studentIdNumber" VARCHAR(50) NOT NULL DEFAULT '',
    "homeLanguages" VARCHAR(120) NOT NULL DEFAULT '',
    "currentCurriculum" VARCHAR(40) NOT NULL DEFAULT '',
    "address" VARCHAR(250) NOT NULL,
    "citySuburbPostal" VARCHAR(160) NOT NULL DEFAULT '',
    "previousSchooling" VARCHAR(200) NOT NULL,
    "previousSchoolName" VARCHAR(160),
    "previousSchoolLocation" VARCHAR(160),
    "lastGradeCompleted" VARCHAR(80),
    "reasonForLeaving" VARCHAR(400),
    "parentName" VARCHAR(120) NOT NULL,
    "guardian1Relationship" VARCHAR(40) NOT NULL DEFAULT 'Parent',
    "guardian1RelationshipOther" VARCHAR(60),
    "guardian1IdNumber" VARCHAR(50) NOT NULL DEFAULT '',
    "guardian1Occupation" VARCHAR(160) NOT NULL DEFAULT '',
    "phone" VARCHAR(30) NOT NULL,
    "guardian1WorkPhone" VARCHAR(30),
    "email" VARCHAR(160) NOT NULL,
    "guardian1Address" VARCHAR(250),
    "hasGuardian2" BOOLEAN NOT NULL DEFAULT false,
    "guardian2Name" VARCHAR(120),
    "guardian2Relationship" VARCHAR(40),
    "guardian2RelationshipOther" VARCHAR(60),
    "guardian2IdNumber" VARCHAR(50),
    "guardian2Occupation" VARCHAR(160),
    "guardian2Phone" VARCHAR(30),
    "guardian2WorkPhone" VARCHAR(30),
    "guardian2Email" VARCHAR(160),
    "guardian2Address" VARCHAR(250),
    "emergencyName" VARCHAR(120) NOT NULL DEFAULT '',
    "emergencyRelationship" VARCHAR(80) NOT NULL DEFAULT '',
    "emergencyPhone" VARCHAR(30) NOT NULL DEFAULT '',
    "emergencyAltPhone" VARCHAR(30),
    "hasAllergies" BOOLEAN NOT NULL DEFAULT false,
    "allergiesDetails" TEXT,
    "hasChronicConditions" BOOLEAN NOT NULL DEFAULT false,
    "chronicConditionsDetails" TEXT,
    "hasSupportNeeds" BOOLEAN NOT NULL DEFAULT false,
    "supportNeedsDetails" TEXT,
    "doctorNamePhone" VARCHAR(180),
    "medicalAidDetails" VARCHAR(180),
    "feePolicyAccepted" BOOLEAN NOT NULL DEFAULT false,
    "declarationAccepted" BOOLEAN NOT NULL DEFAULT false,
    "medicalConsentAccepted" BOOLEAN NOT NULL DEFAULT false,
    "guardian1Signature" VARCHAR(120) NOT NULL DEFAULT '',
    "guardian2Signature" VARCHAR(120),
    "signedAt" TIMESTAMP(3),
    "comments" TEXT,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enrolledAt" TIMESTAMP(3),
    "learnerUserId" INTEGER,
    "parentUserId" INTEGER,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationDocument" (
    "id" SERIAL NOT NULL,
    "applicationId" INTEGER NOT NULL,
    "docType" VARCHAR(50) NOT NULL,
    "originalName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" VARCHAR(300) NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Consultation" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "preferredDate" DATE NOT NULL,
    "preferredTime" VARCHAR(40) NOT NULL,
    "topic" TEXT,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Consultation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "role" "Role" NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "passwordHash" VARCHAR(100) NOT NULL,
    "phase" VARCHAR(30),
    "grade" VARCHAR(20),
    "guardianEmail" VARCHAR(160),
    "language" VARCHAR(2) NOT NULL DEFAULT 'en',
    "lowData" BOOLEAN NOT NULL DEFAULT false,
    "captions" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "conductAcceptedAt" TIMESTAMP(3),
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "resetTokenHash" VARCHAR(64),
    "resetExpiresAt" TIMESTAMP(3),
    "invitedAt" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveClass" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(8) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "subject" VARCHAR(80) NOT NULL,
    "syllabusCode" VARCHAR(10),
    "phase" VARCHAR(30) NOT NULL,
    "description" TEXT,
    "teacherId" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "durationMin" INTEGER NOT NULL DEFAULT 60,
    "status" "ClassStatus" NOT NULL DEFAULT 'SCHEDULED',
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "chatOpen" BOOLEAN NOT NULL DEFAULT true,
    "attendancePublishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveClass_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveParticipant" (
    "id" SERIAL NOT NULL,
    "liveClassId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "displayName" VARCHAR(120) NOT NULL,
    "firstJoinAt" TIMESTAMP(3),
    "joinedAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "leftAt" TIMESTAMP(3),
    "seconds" INTEGER NOT NULL DEFAULT 0,
    "handRaisedAt" TIMESTAMP(3),
    "canSpeak" BOOLEAN NOT NULL DEFAULT false,
    "audioOnly" BOOLEAN NOT NULL DEFAULT false,
    "removed" BOOLEAN NOT NULL DEFAULT false,
    "status" "AttendanceStatus",
    "markedById" INTEGER,

    CONSTRAINT "LiveParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveSignal" (
    "id" SERIAL NOT NULL,
    "liveClassId" INTEGER NOT NULL,
    "fromId" INTEGER NOT NULL,
    "toId" INTEGER NOT NULL,
    "kind" VARCHAR(10) NOT NULL,
    "payload" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveSignal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveMessage" (
    "id" SERIAL NOT NULL,
    "liveClassId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "body" VARCHAR(500) NOT NULL,
    "private" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LivePoll" (
    "id" SERIAL NOT NULL,
    "liveClassId" INTEGER NOT NULL,
    "question" VARCHAR(300) NOT NULL,
    "options" JSONB NOT NULL,
    "correct" INTEGER,
    "open" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LivePoll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveVote" (
    "id" SERIAL NOT NULL,
    "pollId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "choice" INTEGER NOT NULL,

    CONSTRAINT "LiveVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveCaption" (
    "id" SERIAL NOT NULL,
    "liveClassId" INTEGER NOT NULL,
    "text" VARCHAR(1000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveCaption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" SERIAL NOT NULL,
    "aId" INTEGER NOT NULL,
    "bId" INTEGER NOT NULL,
    "aReadId" INTEGER NOT NULL DEFAULT 0,
    "bReadId" INTEGER NOT NULL DEFAULT 0,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" SERIAL NOT NULL,
    "conversationId" INTEGER NOT NULL,
    "senderId" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Resource" (
    "id" SERIAL NOT NULL,
    "kind" "ResourceKind" NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "subject" VARCHAR(80) NOT NULL,
    "syllabusCode" VARCHAR(10),
    "phase" VARCHAR(30) NOT NULL,
    "description" TEXT,
    "teacherId" INTEGER NOT NULL,
    "liveClassId" INTEGER,
    "url" VARCHAR(500),
    "storageKey" VARCHAR(300),
    "fileName" VARCHAR(200),
    "mimeType" VARCHAR(100),
    "sizeBytes" INTEGER,
    "chapters" JSONB,
    "session" VARCHAR(40),
    "paper" VARCHAR(60),
    "markScheme" TEXT,
    "msStorageKey" VARCHAR(300),
    "msFileName" VARCHAR(200),
    "msMimeType" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Resource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assignment" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "subject" VARCHAR(80) NOT NULL,
    "syllabusCode" VARCHAR(10),
    "phase" VARCHAR(30) NOT NULL,
    "instructions" TEXT,
    "teacherId" INTEGER NOT NULL,
    "liveClassId" INTEGER,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "maxMarks" INTEGER NOT NULL,
    "storageKey" VARCHAR(300),
    "fileName" VARCHAR(200),
    "mimeType" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Submission" (
    "id" SERIAL NOT NULL,
    "assignmentId" INTEGER NOT NULL,
    "learnerId" INTEGER NOT NULL,
    "body" TEXT,
    "storageKey" VARCHAR(300),
    "fileName" VARCHAR(200),
    "mimeType" VARCHAR(100),
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "score" INTEGER,
    "feedback" TEXT,
    "markedAt" TIMESTAMP(3),
    "markedById" INTEGER,

    CONSTRAINT "Submission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quiz" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "subject" VARCHAR(80) NOT NULL,
    "syllabusCode" VARCHAR(10),
    "phase" VARCHAR(30) NOT NULL,
    "kind" VARCHAR(10) NOT NULL DEFAULT 'PRACTICE',
    "teacherId" INTEGER NOT NULL,
    "durationMin" INTEGER NOT NULL DEFAULT 30,
    "opensAt" TIMESTAMP(3),
    "closesAt" TIMESTAMP(3),
    "questions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Quiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuizAttempt" (
    "id" SERIAL NOT NULL,
    "quizId" INTEGER NOT NULL,
    "learnerId" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "QuizAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudioLesson" (
    "id" SERIAL NOT NULL,
    "teacherId" INTEGER NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "subject" VARCHAR(80) NOT NULL,
    "syllabusCode" VARCHAR(10),
    "phase" VARCHAR(30) NOT NULL,
    "durationMin" INTEGER NOT NULL DEFAULT 45,
    "format" VARCHAR(20) NOT NULL DEFAULT 'live',
    "styleId" VARCHAR(30) NOT NULL DEFAULT 'guided-mastery',
    "tone" VARCHAR(80),
    "hook" VARCHAR(160),
    "outcomes" JSONB NOT NULL,
    "context" TEXT,
    "blocks" JSONB NOT NULL,
    "cards" JSONB NOT NULL,
    "conceptMap" JSONB,
    "worked" JSONB,
    "practice" JSONB NOT NULL,
    "resourceIds" JSONB NOT NULL,
    "liveClassId" INTEGER,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "aiDrafted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudioLesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TutorMessage" (
    "id" SERIAL NOT NULL,
    "lessonId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TutorMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudioProgress" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "completed" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudioProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Enquiry_createdAt_idx" ON "Enquiry"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Application_referenceCode_key" ON "Application"("referenceCode");

-- CreateIndex
CREATE INDEX "Application_createdAt_idx" ON "Application"("createdAt");

-- CreateIndex
CREATE INDEX "Application_learnerUserId_idx" ON "Application"("learnerUserId");

-- CreateIndex
CREATE INDEX "Application_parentUserId_idx" ON "Application"("parentUserId");

-- CreateIndex
CREATE INDEX "ApplicationDocument_applicationId_idx" ON "ApplicationDocument"("applicationId");

-- CreateIndex
CREATE INDEX "Consultation_createdAt_idx" ON "Consultation"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_guardianEmail_idx" ON "User"("guardianEmail");

-- CreateIndex
CREATE UNIQUE INDEX "LiveClass_code_key" ON "LiveClass"("code");

-- CreateIndex
CREATE INDEX "LiveClass_startsAt_idx" ON "LiveClass"("startsAt");

-- CreateIndex
CREATE INDEX "LiveClass_teacherId_startsAt_idx" ON "LiveClass"("teacherId", "startsAt");

-- CreateIndex
CREATE INDEX "LiveClass_phase_startsAt_idx" ON "LiveClass"("phase", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "LiveParticipant_liveClassId_userId_key" ON "LiveParticipant"("liveClassId", "userId");

-- CreateIndex
CREATE INDEX "LiveSignal_liveClassId_toId_id_idx" ON "LiveSignal"("liveClassId", "toId", "id");

-- CreateIndex
CREATE INDEX "LiveMessage_liveClassId_id_idx" ON "LiveMessage"("liveClassId", "id");

-- CreateIndex
CREATE INDEX "LivePoll_liveClassId_idx" ON "LivePoll"("liveClassId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveVote_pollId_userId_key" ON "LiveVote"("pollId", "userId");

-- CreateIndex
CREATE INDEX "LiveCaption_liveClassId_id_idx" ON "LiveCaption"("liveClassId", "id");

-- CreateIndex
CREATE INDEX "Conversation_aId_lastMessageAt_idx" ON "Conversation"("aId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "Conversation_bId_lastMessageAt_idx" ON "Conversation"("bId", "lastMessageAt");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_aId_bId_key" ON "Conversation"("aId", "bId");

-- CreateIndex
CREATE INDEX "Message_conversationId_id_idx" ON "Message"("conversationId", "id");

-- CreateIndex
CREATE INDEX "Resource_phase_kind_createdAt_idx" ON "Resource"("phase", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "Resource_teacherId_idx" ON "Resource"("teacherId");

-- CreateIndex
CREATE INDEX "Resource_liveClassId_idx" ON "Resource"("liveClassId");

-- CreateIndex
CREATE INDEX "Assignment_phase_dueAt_idx" ON "Assignment"("phase", "dueAt");

-- CreateIndex
CREATE INDEX "Assignment_teacherId_dueAt_idx" ON "Assignment"("teacherId", "dueAt");

-- CreateIndex
CREATE INDEX "Submission_learnerId_idx" ON "Submission"("learnerId");

-- CreateIndex
CREATE UNIQUE INDEX "Submission_assignmentId_learnerId_key" ON "Submission"("assignmentId", "learnerId");

-- CreateIndex
CREATE INDEX "Quiz_phase_createdAt_idx" ON "Quiz"("phase", "createdAt");

-- CreateIndex
CREATE INDEX "Quiz_teacherId_idx" ON "Quiz"("teacherId");

-- CreateIndex
CREATE INDEX "QuizAttempt_learnerId_idx" ON "QuizAttempt"("learnerId");

-- CreateIndex
CREATE UNIQUE INDEX "QuizAttempt_quizId_learnerId_key" ON "QuizAttempt"("quizId", "learnerId");

-- CreateIndex
CREATE INDEX "StudioLesson_phase_published_idx" ON "StudioLesson"("phase", "published");

-- CreateIndex
CREATE INDEX "StudioLesson_teacherId_idx" ON "StudioLesson"("teacherId");

-- CreateIndex
CREATE INDEX "TutorMessage_lessonId_createdAt_idx" ON "TutorMessage"("lessonId", "createdAt");

-- CreateIndex
CREATE INDEX "TutorMessage_userId_createdAt_idx" ON "TutorMessage"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StudioProgress_userId_key" ON "StudioProgress"("userId");

-- AddForeignKey
ALTER TABLE "ApplicationDocument" ADD CONSTRAINT "ApplicationDocument_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveClass" ADD CONSTRAINT "LiveClass_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveParticipant" ADD CONSTRAINT "LiveParticipant_liveClassId_fkey" FOREIGN KEY ("liveClassId") REFERENCES "LiveClass"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveParticipant" ADD CONSTRAINT "LiveParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveMessage" ADD CONSTRAINT "LiveMessage_liveClassId_fkey" FOREIGN KEY ("liveClassId") REFERENCES "LiveClass"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LivePoll" ADD CONSTRAINT "LivePoll_liveClassId_fkey" FOREIGN KEY ("liveClassId") REFERENCES "LiveClass"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveVote" ADD CONSTRAINT "LiveVote_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "LivePoll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveCaption" ADD CONSTRAINT "LiveCaption_liveClassId_fkey" FOREIGN KEY ("liveClassId") REFERENCES "LiveClass"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Resource" ADD CONSTRAINT "Resource_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quiz" ADD CONSTRAINT "Quiz_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioLesson" ADD CONSTRAINT "StudioLesson_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TutorMessage" ADD CONSTRAINT "TutorMessage_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "StudioLesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TutorMessage" ADD CONSTRAINT "TutorMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

