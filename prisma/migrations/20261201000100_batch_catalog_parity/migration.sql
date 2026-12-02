ALTER TABLE `program_section_batches`
    MODIFY COLUMN `batch_name` VARCHAR(255) NOT NULL,
    ADD COLUMN `batch_type` VARCHAR(100) NULL,
    ADD COLUMN `no_of_interns` INTEGER NULL;
