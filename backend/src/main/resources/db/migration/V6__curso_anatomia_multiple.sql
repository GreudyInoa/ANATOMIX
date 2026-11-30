-- Selección anatómica múltiple por curso con asociaciones normalizadas y FKs compatibles con purga futura de Papelera.
-- Migra datos existentes de V5 sin perder identidad, duración, datos básicos ni estructuras, y retira el esquema singular obsoleto.

CREATE TABLE curso_modelo (
    id uuid PRIMARY KEY,
    curso_id uuid NOT NULL REFERENCES curso (id) ON DELETE CASCADE,
    modelo_id uuid NOT NULL REFERENCES modelo_anatomico (id) ON DELETE RESTRICT,
    orden integer NOT NULL DEFAULT 0,
    CONSTRAINT ck_curso_modelo_orden CHECK (orden >= 0),
    CONSTRAINT ux_curso_modelo_curso_modelo UNIQUE (curso_id, modelo_id)
);

CREATE INDEX ix_curso_modelo_curso ON curso_modelo (curso_id);
CREATE INDEX ix_curso_modelo_modelo ON curso_modelo (modelo_id);

CREATE TABLE curso_modelo_estructura (
    curso_modelo_id uuid NOT NULL REFERENCES curso_modelo (id) ON DELETE CASCADE,
    estructura_id uuid NOT NULL REFERENCES estructura_anatomica (id) ON DELETE RESTRICT,
    PRIMARY KEY (curso_modelo_id, estructura_id)
);

CREATE INDEX ix_curso_modelo_estructura_estructura ON curso_modelo_estructura (estructura_id);

-- Migra las asociaciones singulares de V5 usando gen_random_uuid() nativo de PostgreSQL (sin extensiones adicionales).
INSERT INTO curso_modelo (id, curso_id, modelo_id, orden)
SELECT gen_random_uuid(), c.id, c.modelo_id, 0
FROM curso c
WHERE c.modelo_id IS NOT NULL;

INSERT INTO curso_modelo_estructura (curso_modelo_id, estructura_id)
SELECT cm.id, ce.estructura_id
FROM curso_estructura ce
JOIN estructura_anatomica ea ON ea.id = ce.estructura_id
JOIN curso_modelo cm ON cm.curso_id = ce.curso_id AND cm.modelo_id = ea.modelo_id;

-- Retira el esquema singular obsoleto de V5 de forma segura.
DROP TABLE curso_estructura;

DROP INDEX IF EXISTS ix_curso_modelo;
DROP INDEX IF EXISTS ix_curso_unidad;

ALTER TABLE curso
    DROP CONSTRAINT IF EXISTS ck_curso_modelo_unidad,
    DROP COLUMN modelo_id,
    DROP COLUMN unidad_id;
