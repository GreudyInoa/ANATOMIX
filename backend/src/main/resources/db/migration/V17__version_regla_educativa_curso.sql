ALTER TABLE curso ADD COLUMN version_regla_educativa SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE curso ALTER COLUMN version_regla_educativa SET DEFAULT 2;
