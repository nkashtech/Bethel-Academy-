-- Which form each application came from. Everything already stored came from an earlier form: mark it "basic".
-- scripts/import-earlier-applications.js then upgrades the ones that kept fuller answers to "registration-v1".
ALTER TABLE `Application` ADD COLUMN `formVersion` VARCHAR(20) NOT NULL DEFAULT 'full';
UPDATE `Application` SET `formVersion` = 'basic' WHERE `signedAt` IS NULL;

-- Earlier applications get a reference number in the same style as new ones.
UPDATE `Application` SET `referenceCode` = CONCAT('BHGA-', YEAR(`createdAt`), '-', LPAD(`id`, 4, '0')) WHERE `referenceCode` IS NULL;

-- The first form never asked for an academic year; don't show the default as if it had.
UPDATE `Application` SET `academicYear` = '' WHERE `formVersion` = 'basic';
