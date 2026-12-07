-- Flyway Migration V3: Add soft-delete timestamp to habits to prevent accidental data loss

ALTER TABLE habits ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX idx_habits_deleted_at ON habits(deleted_at);
