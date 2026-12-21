-- Lesson Studio lessons and Learning Studio progress.
-- CreateTable
CREATE TABLE `StudioLesson` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `teacherId` INTEGER NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `subject` VARCHAR(80) NOT NULL,
    `syllabusCode` VARCHAR(10) NULL,
    `phase` VARCHAR(30) NOT NULL,
    `durationMin` INTEGER NOT NULL DEFAULT 45,
    `format` VARCHAR(20) NOT NULL DEFAULT 'live',
    `styleId` VARCHAR(30) NOT NULL DEFAULT 'guided-mastery',
    `tone` VARCHAR(80) NULL,
    `hook` VARCHAR(160) NULL,
    `outcomes` JSON NOT NULL,
    `context` TEXT NULL,
    `blocks` JSON NOT NULL,
    `cards` JSON NOT NULL,
    `conceptMap` JSON NULL,
    `worked` JSON NULL,
    `practice` JSON NOT NULL,
    `resourceIds` JSON NOT NULL,
    `liveClassId` INTEGER NULL,
    `published` BOOLEAN NOT NULL DEFAULT false,
    `aiDrafted` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `StudioLesson_phase_published_idx`(`phase`, `published`),
    INDEX `StudioLesson_teacherId_idx`(`teacherId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StudioProgress` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `xp` INTEGER NOT NULL DEFAULT 0,
    `completed` JSON NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `StudioProgress_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `StudioLesson` ADD CONSTRAINT `StudioLesson_teacherId_fkey` FOREIGN KEY (`teacherId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
