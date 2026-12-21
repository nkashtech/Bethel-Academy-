-- Recordings, study packs and past papers; homework and marking; mock exams and practice quizzes.
-- CreateTable
CREATE TABLE `Resource` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kind` ENUM('RECORDING', 'STUDY_PACK', 'PAST_PAPER') NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `subject` VARCHAR(80) NOT NULL,
    `syllabusCode` VARCHAR(10) NULL,
    `phase` VARCHAR(30) NOT NULL,
    `description` TEXT NULL,
    `teacherId` INTEGER NOT NULL,
    `liveClassId` INTEGER NULL,
    `url` VARCHAR(500) NULL,
    `storageKey` VARCHAR(300) NULL,
    `fileName` VARCHAR(200) NULL,
    `mimeType` VARCHAR(100) NULL,
    `sizeBytes` INTEGER NULL,
    `chapters` JSON NULL,
    `session` VARCHAR(40) NULL,
    `paper` VARCHAR(60) NULL,
    `markScheme` TEXT NULL,
    `msStorageKey` VARCHAR(300) NULL,
    `msFileName` VARCHAR(200) NULL,
    `msMimeType` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Resource_phase_kind_createdAt_idx`(`phase`, `kind`, `createdAt`),
    INDEX `Resource_teacherId_idx`(`teacherId`),
    INDEX `Resource_liveClassId_idx`(`liveClassId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Assignment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(160) NOT NULL,
    `subject` VARCHAR(80) NOT NULL,
    `syllabusCode` VARCHAR(10) NULL,
    `phase` VARCHAR(30) NOT NULL,
    `instructions` TEXT NULL,
    `teacherId` INTEGER NOT NULL,
    `liveClassId` INTEGER NULL,
    `dueAt` DATETIME(3) NOT NULL,
    `maxMarks` INTEGER NOT NULL,
    `storageKey` VARCHAR(300) NULL,
    `fileName` VARCHAR(200) NULL,
    `mimeType` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Assignment_phase_dueAt_idx`(`phase`, `dueAt`),
    INDEX `Assignment_teacherId_dueAt_idx`(`teacherId`, `dueAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Submission` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `assignmentId` INTEGER NOT NULL,
    `learnerId` INTEGER NOT NULL,
    `body` TEXT NULL,
    `storageKey` VARCHAR(300) NULL,
    `fileName` VARCHAR(200) NULL,
    `mimeType` VARCHAR(100) NULL,
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `score` INTEGER NULL,
    `feedback` TEXT NULL,
    `markedAt` DATETIME(3) NULL,
    `markedById` INTEGER NULL,

    INDEX `Submission_learnerId_idx`(`learnerId`),
    UNIQUE INDEX `Submission_assignmentId_learnerId_key`(`assignmentId`, `learnerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Quiz` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(160) NOT NULL,
    `subject` VARCHAR(80) NOT NULL,
    `syllabusCode` VARCHAR(10) NULL,
    `phase` VARCHAR(30) NOT NULL,
    `kind` VARCHAR(10) NOT NULL DEFAULT 'PRACTICE',
    `teacherId` INTEGER NOT NULL,
    `durationMin` INTEGER NOT NULL DEFAULT 30,
    `opensAt` DATETIME(3) NULL,
    `closesAt` DATETIME(3) NULL,
    `questions` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Quiz_phase_createdAt_idx`(`phase`, `createdAt`),
    INDEX `Quiz_teacherId_idx`(`teacherId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `QuizAttempt` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `quizId` INTEGER NOT NULL,
    `learnerId` INTEGER NOT NULL,
    `answers` JSON NOT NULL,
    `score` INTEGER NOT NULL DEFAULT 0,
    `total` INTEGER NOT NULL DEFAULT 0,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finishedAt` DATETIME(3) NULL,

    INDEX `QuizAttempt_learnerId_idx`(`learnerId`),
    UNIQUE INDEX `QuizAttempt_quizId_learnerId_key`(`quizId`, `learnerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Resource` ADD CONSTRAINT `Resource_teacherId_fkey` FOREIGN KEY (`teacherId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Assignment` ADD CONSTRAINT `Assignment_teacherId_fkey` FOREIGN KEY (`teacherId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Submission` ADD CONSTRAINT `Submission_assignmentId_fkey` FOREIGN KEY (`assignmentId`) REFERENCES `Assignment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Submission` ADD CONSTRAINT `Submission_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Quiz` ADD CONSTRAINT `Quiz_teacherId_fkey` FOREIGN KEY (`teacherId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `QuizAttempt` ADD CONSTRAINT `QuizAttempt_quizId_fkey` FOREIGN KEY (`quizId`) REFERENCES `Quiz`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `QuizAttempt` ADD CONSTRAINT `QuizAttempt_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
