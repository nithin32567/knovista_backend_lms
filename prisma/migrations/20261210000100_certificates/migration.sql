ALTER TABLE `sections`
    ADD COLUMN `position` VARCHAR(100) NULL AFTER `name`;

CREATE TABLE `certificate_types` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'active',
    `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_section_certificates` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `student_section_id` BIGINT NOT NULL,
    `certificate_type_id` BIGINT NOT NULL,
    `certificate_number` VARCHAR(50) NULL,
    `start_date` DATE NULL,
    `end_date` DATE NULL,
    `is_placement_needed` BOOLEAN NOT NULL DEFAULT false,
    `certificate_file_path` VARCHAR(255) NULL,
    `email_sent_at` DATETIME(3) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'pending',
    `created_by` BIGINT NULL,
    `updated_by` BIGINT NULL,
    `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    UNIQUE INDEX `student_section_certificates_certificate_number_key`(`certificate_number`),
    INDEX `student_section_certificates_student_section_id_idx`(`student_section_id`),
    INDEX `student_section_certificates_certificate_type_id_idx`(`certificate_type_id`),
    INDEX `student_section_certificates_status_idx`(`status`),
    INDEX `student_section_certificates_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `student_section_certificates`
    ADD CONSTRAINT `student_section_certificates_student_section_id_fkey`
    FOREIGN KEY (`student_section_id`) REFERENCES `student_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `student_section_certificates`
    ADD CONSTRAINT `student_section_certificates_certificate_type_id_fkey`
    FOREIGN KEY (`certificate_type_id`) REFERENCES `certificate_types`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `student_section_certificates`
    ADD CONSTRAINT `student_section_certificates_created_by_fkey`
    FOREIGN KEY (`created_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `student_section_certificates`
    ADD CONSTRAINT `student_section_certificates_updated_by_fkey`
    FOREIGN KEY (`updated_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO `certificate_types` (`name`, `status`, `created_at`, `updated_at`)
SELECT `defaults`.`name`, 'active', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM (
    SELECT 'Internship Certificate' AS `name`
    UNION ALL SELECT 'Pursuing Certificate'
    UNION ALL SELECT 'Course Completion Certificate'
) AS `defaults`
WHERE NOT EXISTS (
    SELECT 1
    FROM `certificate_types` AS `existing`
    WHERE LOWER(`existing`.`name`) = LOWER(`defaults`.`name`)
      AND LOWER(`existing`.`status`) <> 'deleted'
);

