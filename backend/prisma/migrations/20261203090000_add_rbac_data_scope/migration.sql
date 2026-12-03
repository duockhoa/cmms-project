-- Add configurable RBAC Data Scope levels (ALL, DEPARTMENT, OWN) to Role and User
ALTER TABLE `Role` ADD COLUMN `dataScope` VARCHAR(32) NULL;
ALTER TABLE `User` ADD COLUMN `dataScopeOverride` VARCHAR(32) NULL;
