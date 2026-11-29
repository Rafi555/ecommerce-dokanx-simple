-- Run once on the VPS MySQL database. Database/user privileges must be provisioned separately.
CREATE TABLE IF NOT EXISTS app_documents (
 id VARCHAR(64) NOT NULL PRIMARY KEY,
 payload JSON NOT NULL,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
