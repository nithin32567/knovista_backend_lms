INSERT INTO `student_report_heads` (`name`, `status`, `created_at`, `updated_at`)
SELECT `defaults`.`name`, 'active', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM (
  SELECT 'Welcome Call' AS `name`
  UNION ALL SELECT 'Service Call'
  UNION ALL SELECT 'Module Wise Review'
) AS `defaults`
WHERE NOT EXISTS (
  SELECT 1
  FROM `student_report_heads` AS `existing`
  WHERE LOWER(`existing`.`name`) = LOWER(`defaults`.`name`)
    AND LOWER(`existing`.`status`) <> 'deleted'
);
