CREATE TABLE apunte_personal (
    id uuid PRIMARY KEY,
    estudiante_usuario_id uuid NOT NULL REFERENCES usuario (id),
    titulo varchar(200) NOT NULL CHECK (length(trim(titulo)) > 0),
    contenido text NOT NULL CHECK (length(trim(contenido)) > 0),
    categoria_anatomica varchar(80),
    estructura_id uuid REFERENCES estructura_anatomica (id) ON DELETE SET NULL,
    creado_en timestamp with time zone NOT NULL,
    creado_por uuid NOT NULL REFERENCES usuario (id),
    actualizado_en timestamp with time zone NOT NULL,
    actualizado_por uuid NOT NULL REFERENCES usuario (id),
    eliminado_en timestamp with time zone,
    eliminado_por uuid REFERENCES usuario (id),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0)
);

CREATE INDEX ix_apunte_personal_usuario_act
    ON apunte_personal (estudiante_usuario_id, actualizado_en DESC)
    WHERE eliminado_en IS NULL;

CREATE INDEX ix_apunte_personal_usuario_cat
    ON apunte_personal (estudiante_usuario_id, categoria_anatomica)
    WHERE eliminado_en IS NULL;

CREATE INDEX ix_apunte_personal_papelera
    ON apunte_personal (estudiante_usuario_id, eliminado_en DESC)
    WHERE eliminado_en IS NOT NULL;

ALTER TABLE intento_actividad
    ADD COLUMN curso_id uuid REFERENCES curso (id) ON DELETE CASCADE;

UPDATE intento_actividad i
SET curso_id = r.curso_id
FROM recurso_educativo r
WHERE i.actividad_id = r.id
  AND r.curso_id IS NOT NULL
  AND i.curso_id IS NULL;

ALTER TABLE intento_actividad
    DROP CONSTRAINT IF EXISTS ux_intento_usuario_actividad_numero;

DROP INDEX IF EXISTS ux_intento_actividad_activo;

CREATE UNIQUE INDEX ux_intento_usuario_actividad_curso_num
    ON intento_actividad (
        usuario_id,
        actividad_id,
        COALESCE(curso_id, '00000000-0000-0000-0000-000000000000'::uuid),
        numero_intento
    );

CREATE UNIQUE INDEX ux_intento_actividad_curso_activo
    ON intento_actividad (
        usuario_id,
        actividad_id,
        COALESCE(curso_id, '00000000-0000-0000-0000-000000000000'::uuid)
    )
    WHERE estado = 'INICIADO';

CREATE INDEX ix_intento_actividad_curso_usuario
    ON intento_actividad (curso_id, usuario_id, actividad_id)
    WHERE curso_id IS NOT NULL;
