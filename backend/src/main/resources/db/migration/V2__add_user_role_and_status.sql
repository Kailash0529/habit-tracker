-- Flyway Migration V2: Add user role, active status, and last login timestamp

ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'USER';
ALTER TABLE users ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN last_login_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_active ON users(active);
