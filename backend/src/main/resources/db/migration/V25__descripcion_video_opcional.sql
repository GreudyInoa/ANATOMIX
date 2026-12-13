ALTER TABLE recurso_educativo
    DROP CONSTRAINT IF EXISTS recurso_educativo_descripcion_check,
    DROP CONSTRAINT IF EXISTS ck_recurso_educativo_descripcion;

ALTER TABLE recurso_educativo
    ADD CONSTRAINT ck_recurso_educativo_descripcion
        CHECK (tipo NOT IN ('ACTIVIDAD', 'FICHA_ASIGNADA') OR length(btrim(descripcion)) > 0);
