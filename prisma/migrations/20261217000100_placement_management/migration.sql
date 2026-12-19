CREATE TABLE `placement_types` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `send_email` BOOLEAN NOT NULL DEFAULT false,
    `status` VARCHAR(20) NOT NULL DEFAULT 'Active',
    `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    UNIQUE INDEX `placement_types_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_section_placements` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `student_id` BIGINT NOT NULL,
    `student_section_id` BIGINT NOT NULL,
    `placement_type_id` BIGINT NOT NULL,
    `email_send_required` VARCHAR(10) NOT NULL DEFAULT 'No',
    `email_sent_at` DATETIME(3) NULL,
    `created_by` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `student_section_placements_student_id_student_section_id_idx`(`student_id`, `student_section_id`),
    INDEX `student_section_placements_student_section_id_idx`(`student_section_id`),
    INDEX `student_section_placements_placement_type_id_idx`(`placement_type_id`),
    INDEX `student_section_placements_created_by_idx`(`created_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_section_placement_feedbacks` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `student_id` BIGINT NOT NULL,
    `placement_id` BIGINT NOT NULL,
    `feedback` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ssp_fb_sid_pid_idx`(`student_id`, `placement_id`),
    INDEX `student_section_placement_feedbacks_placement_id_idx`(`placement_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `placement_company` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(200) NOT NULL,
    `no_of_vaccancies` INTEGER NULL,
    `date` DATE NULL,
    `contact_person` VARCHAR(255) NULL,
    `contact_number` VARCHAR(50) NULL,
    `intership_program` BIGINT NULL,
    `email` VARCHAR(255) NULL,
    `location` VARCHAR(255) NULL,
    `salary_package` VARCHAR(255) NULL,
    `job_description` TEXT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'active',
    `created_by` BIGINT NULL,
    `updated_by` BIGINT NULL,
    `auth_status` VARCHAR(30) NOT NULL DEFAULT 'pending',
    `auth_at` DATETIME(3) NULL,
    `auth_by` BIGINT NULL,
    `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    INDEX `placement_company_intership_program_idx`(`intership_program`),
    INDEX `placement_company_status_idx`(`status`),
    INDEX `placement_company_auth_status_idx`(`auth_status`),
    INDEX `placement_company_created_by_idx`(`created_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `placement_details` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `placement_company_id` BIGINT NOT NULL,
    `student_id` BIGINT NULL,
    `remarks` TEXT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'pending',
    `interview_date` DATE NULL,
    `second_remarks` TEXT NULL,
    `second_status` VARCHAR(50) NULL,
    `second_interview` DATE NULL,
    `second_created_by` BIGINT NULL,
    `second_created_at` DATETIME(3) NULL,
    `third_remarks` TEXT NULL,
    `third_status` VARCHAR(50) NULL,
    `third_interview` DATE NULL,
    `third_created_by` BIGINT NULL,
    `third_created_at` DATETIME(3) NULL,
    `created_by` BIGINT NULL,
    `updated_by` BIGINT NULL,
    `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    INDEX `placement_details_placement_company_id_idx`(`placement_company_id`),
    INDEX `placement_details_student_id_idx`(`student_id`),
    INDEX `placement_details_created_by_idx`(`created_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `student_section_placements`
    ADD CONSTRAINT `student_section_placements_student_id_fkey`
    FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `student_section_placements`
    ADD CONSTRAINT `student_section_placements_student_section_id_fkey`
    FOREIGN KEY (`student_section_id`) REFERENCES `student_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `student_section_placements`
    ADD CONSTRAINT `student_section_placements_placement_type_id_fkey`
    FOREIGN KEY (`placement_type_id`) REFERENCES `placement_types`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `student_section_placements`
    ADD CONSTRAINT `student_section_placements_created_by_fkey`
    FOREIGN KEY (`created_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `student_section_placement_feedbacks`
    ADD CONSTRAINT `student_section_placement_feedbacks_student_id_fkey`
    FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `student_section_placement_feedbacks`
    ADD CONSTRAINT `student_section_placement_feedbacks_placement_id_fkey`
    FOREIGN KEY (`placement_id`) REFERENCES `student_section_placements`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `placement_company`
    ADD CONSTRAINT `placement_company_intership_program_fkey`
    FOREIGN KEY (`intership_program`) REFERENCES `sections`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `placement_company`
    ADD CONSTRAINT `placement_company_created_by_fkey`
    FOREIGN KEY (`created_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `placement_company`
    ADD CONSTRAINT `placement_company_updated_by_fkey`
    FOREIGN KEY (`updated_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `placement_company`
    ADD CONSTRAINT `placement_company_auth_by_fkey`
    FOREIGN KEY (`auth_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `placement_details`
    ADD CONSTRAINT `placement_details_placement_company_id_fkey`
    FOREIGN KEY (`placement_company_id`) REFERENCES `placement_company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `placement_details`
    ADD CONSTRAINT `placement_details_student_id_fkey`
    FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `placement_details`
    ADD CONSTRAINT `placement_details_created_by_fkey`
    FOREIGN KEY (`created_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `placement_details`
    ADD CONSTRAINT `placement_details_updated_by_fkey`
    FOREIGN KEY (`updated_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `placement_details`
    ADD CONSTRAINT `placement_details_second_created_by_fkey`
    FOREIGN KEY (`second_created_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `placement_details`
    ADD CONSTRAINT `placement_details_third_created_by_fkey`
    FOREIGN KEY (`third_created_by`) REFERENCES `institution_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

