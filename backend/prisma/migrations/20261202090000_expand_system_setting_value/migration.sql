-- Expand SystemSetting.value from VARCHAR(191) to LONGTEXT so structured JSON
-- settings (such as mail routing rules & per-user notification preferences) fit safely.
ALTER TABLE `SystemSetting` MODIFY `value` LONGTEXT NOT NULL;
