-- CreateTable
CREATE TABLE `User` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `role` ENUM('LEARNER', 'TEACHER', 'PARENT', 'ADMIN') NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `email` VARCHAR(160) NOT NULL,
    `passwordHash` VARCHAR(100) NOT NULL,
    `phase` VARCHAR(30) NULL,
    `grade` VARCHAR(20) NULL,
    `guardianEmail` VARCHAR(160) NULL,
    `language` VARCHAR(2) NOT NULL DEFAULT 'en',
    `lowData` BOOLEAN NOT NULL DEFAULT false,
    `captions` BOOLEAN NOT NULL DEFAULT false,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `conductAcceptedAt` DATETIME(3) NULL,
    `tokenVersion` INTEGER NOT NULL DEFAULT 0,
    `resetTokenHash` VARCHAR(64) NULL,
    `resetExpiresAt` DATETIME(3) NULL,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `User_email_key`(`email`),
    INDEX `User_role_idx`(`role`),
    INDEX `User_guardianEmail_idx`(`guardianEmail`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LiveClass` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(8) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `subject` VARCHAR(80) NOT NULL,
    `syllabusCode` VARCHAR(10) NULL,
    `phase` VARCHAR(30) NOT NULL,
    `description` TEXT NULL,
    `teacherId` INTEGER NOT NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `durationMin` INTEGER NOT NULL DEFAULT 60,
    `status` ENUM('SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
    `startedAt` DATETIME(3) NULL,
    `endedAt` DATETIME(3) NULL,
    `chatOpen` BOOLEAN NOT NULL DEFAULT true,
    `attendancePublishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `LiveClass_code_key`(`code`),
    INDEX `LiveClass_startsAt_idx`(`startsAt`),
    INDEX `LiveClass_teacherId_startsAt_idx`(`teacherId`, `startsAt`),
    INDEX `LiveClass_phase_startsAt_idx`(`phase`, `startsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LiveParticipant` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `liveClassId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `displayName` VARCHAR(120) NOT NULL,
    `firstJoinAt` DATETIME(3) NULL,
    `joinedAt` DATETIME(3) NULL,
    `lastSeenAt` DATETIME(3) NULL,
    `leftAt` DATETIME(3) NULL,
    `seconds` INTEGER NOT NULL DEFAULT 0,
    `handRaisedAt` DATETIME(3) NULL,
    `canSpeak` BOOLEAN NOT NULL DEFAULT false,
    `audioOnly` BOOLEAN NOT NULL DEFAULT false,
    `removed` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('PRESENT', 'LATE', 'ABSENT') NULL,
    `markedById` INTEGER NULL,

    UNIQUE INDEX `LiveParticipant_liveClassId_userId_key`(`liveClassId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LiveSignal` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `liveClassId` INTEGER NOT NULL,
    `fromId` INTEGER NOT NULL,
    `toId` INTEGER NOT NULL,
    `kind` VARCHAR(10) NOT NULL,
    `payload` MEDIUMTEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `LiveSignal_liveClassId_toId_id_idx`(`liveClassId`, `toId`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LiveMessage` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `liveClassId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `body` VARCHAR(500) NOT NULL,
    `private` BOOLEAN NOT NULL DEFAULT false,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `LiveMessage_liveClassId_id_idx`(`liveClassId`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LivePoll` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `liveClassId` INTEGER NOT NULL,
    `question` VARCHAR(300) NOT NULL,
    `options` JSON NOT NULL,
    `correct` INTEGER NULL,
    `open` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `LivePoll_liveClassId_idx`(`liveClassId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LiveVote` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pollId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `choice` INTEGER NOT NULL,

    UNIQUE INDEX `LiveVote_pollId_userId_key`(`pollId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LiveCaption` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `liveClassId` INTEGER NOT NULL,
    `text` VARCHAR(1000) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `LiveCaption_liveClassId_id_idx`(`liveClassId`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `LiveClass` ADD CONSTRAINT `LiveClass_teacherId_fkey` FOREIGN KEY (`teacherId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LiveParticipant` ADD CONSTRAINT `LiveParticipant_liveClassId_fkey` FOREIGN KEY (`liveClassId`) REFERENCES `LiveClass`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LiveParticipant` ADD CONSTRAINT `LiveParticipant_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LiveMessage` ADD CONSTRAINT `LiveMessage_liveClassId_fkey` FOREIGN KEY (`liveClassId`) REFERENCES `LiveClass`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LivePoll` ADD CONSTRAINT `LivePoll_liveClassId_fkey` FOREIGN KEY (`liveClassId`) REFERENCES `LiveClass`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LiveVote` ADD CONSTRAINT `LiveVote_pollId_fkey` FOREIGN KEY (`pollId`) REFERENCES `LivePoll`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LiveCaption` ADD CONSTRAINT `LiveCaption_liveClassId_fkey` FOREIGN KEY (`liveClassId`) REFERENCES `LiveClass`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
