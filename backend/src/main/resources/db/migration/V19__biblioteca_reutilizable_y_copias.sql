ALTER TABLE actividad
    ADD COLUMN IF NOT EXISTS disponible_biblioteca BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS ix_actividad_biblioteca_docente
    ON actividad (disponible_biblioteca)
    WHERE disponible_biblioteca = TRUE;
