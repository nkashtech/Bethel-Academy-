-- Invitations to set a password, and the accounts an application became when the learner was enrolled.
ALTER TABLE `User` ADD COLUMN `invitedAt` DATETIME(3) NULL;
ALTER TABLE `Application` ADD COLUMN `enrolledAt` DATETIME(3) NULL,
    ADD COLUMN `learnerUserId` INTEGER NULL,
    ADD COLUMN `parentUserId` INTEGER NULL;
CREATE INDEX `Application_learnerUserId_idx` ON `Application`(`learnerUserId`);
CREATE INDEX `Application_parentUserId_idx` ON `Application`(`parentUserId`);
