CREATE TABLE `posters` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `start_date` DATE NULL,
  `end_date` DATE NULL,
  `image` VARCHAR(255) NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'active',
  `created_by` BIGINT NULL,
  `updated_by` BIGINT NULL,
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `student_sections`
  ADD COLUMN `actual_start_date` DATE NULL,
  ADD COLUMN `actual_end_date` DATE NULL;

CREATE TABLE `student_extension_requests` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT NOT NULL,
  `batch_id` BIGINT NOT NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'new',
  `updated_by` BIGINT NULL,
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  INDEX `student_extension_requests_student_id_idx` (`student_id`),
  INDEX `student_extension_requests_batch_id_idx` (`batch_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `student_extension_requests_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `student_extension_requests_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `program_section_batches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `daily_quotes` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `quote` TEXT NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'active',
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `leave_reasons` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'active',
  `created_by` BIGINT NULL,
  `updated_by` BIGINT NULL,
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_block_reasons` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'active',
  `created_by` BIGINT NULL,
  `updated_by` BIGINT NULL,
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_block_histories` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT NOT NULL,
  `reason_id` BIGINT NULL,
  `description` TEXT NULL,
  `blocked_by` BIGINT NULL,
  `unblocked_by` BIGINT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'blocked',
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `student_block_histories_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `student_block_histories_reason_id_fkey` FOREIGN KEY (`reason_id`) REFERENCES `student_block_reasons` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_drop_histories` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT NOT NULL,
  `reason` TEXT NULL,
  `dropped_by` BIGINT NULL,
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `student_drop_histories_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_notifications` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT NOT NULL,
  `title` VARCHAR(255) NULL,
  `message` TEXT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'new',
  `type` VARCHAR(100) NULL,
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `student_notifications_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_leaves` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `no_of_days` INTEGER NULL,
  `reason_id` BIGINT NULL,
  `description` TEXT NULL,
  `proof` VARCHAR(255) NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'pending',
  `authorized_by` BIGINT NULL,
  `authorization_remark` TEXT NULL,
  `created_by` BIGINT NULL,
  `updated_by` BIGINT NULL,
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `student_leaves_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `student_leaves_reason_id_fkey` FOREIGN KEY (`reason_id`) REFERENCES `leave_reasons` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_report_heads` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'active',
  `created_by` BIGINT NULL,
  `updated_by` BIGINT NULL,
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_reports` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT NOT NULL,
  `report_head_id` BIGINT NULL,
  `description` TEXT NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'active',
  `created_by` BIGINT NULL,
  `updated_by` BIGINT NULL,
  `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NULL,
  INDEX `student_reports_student_id_idx` (`student_id`),
  INDEX `student_reports_report_head_id_idx` (`report_head_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `student_reports_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `student_reports_report_head_id_fkey` FOREIGN KEY (`report_head_id`) REFERENCES `student_report_heads` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `programs`
  ADD COLUMN `code` VARCHAR(50) NULL,
  ADD COLUMN `language` VARCHAR(50) NOT NULL DEFAULT 'English',
  ADD COLUMN `icon` VARCHAR(255) NULL,
  ADD COLUMN `cover_image` VARCHAR(255) NULL;

ALTER TABLE `sections`
  ADD COLUMN `code` VARCHAR(50) NULL,
  ADD COLUMN `icon` VARCHAR(255) NULL,
  ADD COLUMN `cover_image` VARCHAR(255) NULL,
  ADD COLUMN `duration` VARCHAR(50) NULL,
  ADD COLUMN `amount` DECIMAL(10,2) NULL DEFAULT 0.00,
  ADD COLUMN `priority` INTEGER NULL DEFAULT 0,
  ADD COLUMN `duration_in_months` INTEGER NULL,
  ADD COLUMN `is_demo` BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE `topics`
  ADD COLUMN `cover_image` VARCHAR(255) NULL,
  ADD COLUMN `file_url` VARCHAR(500) NULL,
  ADD COLUMN `day_count` INTEGER NULL DEFAULT 1,
  ADD COLUMN `priority` INTEGER NULL DEFAULT 0,
  ADD COLUMN `content_url` VARCHAR(500) NULL;
