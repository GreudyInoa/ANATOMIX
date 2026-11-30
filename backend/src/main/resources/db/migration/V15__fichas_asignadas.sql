-- V15: Fichas educativas asignadas por docentes a estudiantes inscritos (herencia JOINED sobre recurso_educativo)
-- y auditoría relacional inmutable de operaciones delegadas.

ALTER TABLE recurso_educativo
    DROP CONSTRAINT IF EXISTS ck_recurso_educativo_tipo,
    DROP CONSTRAINT IF EXISTS ck_recurso_educativo_curso,
    DROP CONSTRAINT IF EXISTS ck_recurso_educativo_descripcion;

ALTER TABLE recurso_educativo
    ADD CONSTRAINT ck_recurso_educativo_tipo
        CHECK (tipo IN ('ACTIVIDAD', 'MATERIAL_CURSO', 'EXAMEN_CURSO', 'VIDEO_GENERAL', 'FICHA_ASIGNADA')),
    ADD CONSTRAINT ck_recurso_educativo_curso
        CHECK (
            (tipo IN ('MATERIAL_CURSO', 'EXAMEN_CURSO', 'FICHA_ASIGNADA') AND curso_id IS NOT NULL)
            OR (tipo = 'VIDEO_GENERAL' AND curso_id IS NULL)
            OR (tipo = 'ACTIVIDAD')
        ),
    ADD CONSTRAINT ck_recurso_educativo_descripcion
        CHECK (tipo NOT IN ('ACTIVIDAD', 'VIDEO_GENERAL', 'FICHA_ASIGNADA') OR length(btrim(descripcion)) > 0);

CREATE INDEX ix_recurso_educativo_ficha_docente
    ON recurso_educativo (docente_usuario_id, estado, actualizado_en DESC)
    WHERE tipo = 'FICHA_ASIGNADA';

CREATE TABLE ficha_asignada (
    id uuid PRIMARY KEY REFERENCES recurso_educativo (id) ON DELETE CASCADE,
    inscripcion_id uuid NOT NULL REFERENCES inscripcion_curso (id) ON DELETE CASCADE,
    titular_usuario_id uuid NOT NULL REFERENCES usuario (id) ON DELETE RESTRICT,
    creado_por uuid NOT NULL REFERENCES usuario (id) ON DELETE RESTRICT,
    contenido text NOT NULL,
    unidad_id uuid REFERENCES unidad_anatomica (id) ON DELETE RESTRICT,
    modelo_id uuid REFERENCES modelo_anatomico (id) ON DELETE RESTRICT,
    estructura_id uuid REFERENCES estructura_anatomica (id) ON DELETE RESTRICT,
    CONSTRAINT ck_ficha_asignada_contenido CHECK (length(btrim(contenido)) > 0),
    CONSTRAINT ck_ficha_asignada_anatomia CHECK (estructura_id IS NULL OR (unidad_id IS NOT NULL AND modelo_id IS NOT NULL))
);

CREATE INDEX ix_ficha_asignada_inscripcion ON ficha_asignada (inscripcion_id);
CREATE INDEX ix_ficha_asignada_titular ON ficha_asignada (titular_usuario_id);
CREATE INDEX ix_ficha_asignada_unidad ON ficha_asignada (unidad_id) WHERE unidad_id IS NOT NULL;
CREATE INDEX ix_ficha_asignada_estructura ON ficha_asignada (estructura_id) WHERE estructura_id IS NOT NULL;

CREATE TABLE auditoria_ficha_asignada (
    id uuid PRIMARY KEY,
    ficha_id uuid NOT NULL,
    curso_id uuid NOT NULL,
    inscripcion_id uuid NOT NULL,
    titular_usuario_id uuid NOT NULL REFERENCES usuario (id) ON DELETE RESTRICT,
    actor_usuario_id uuid NOT NULL REFERENCES usuario (id) ON DELETE RESTRICT,
    accion varchar(30) NOT NULL CHECK (accion IN (
        'CREADA', 'EDITADA', 'PUBLICADA', 'DESPUBLICADA', 'ELIMINADA_LOGICA', 'RESTAURADA_BORRADOR'
    )),
    estado_anterior varchar(20),
    estado_nuevo varchar(20) NOT NULL,
    ficha_titulo varchar(200) NOT NULL,
    detalle_cambio varchar(600) NOT NULL,
    ocurrido_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_auditoria_ficha_ficha_fecha ON auditoria_ficha_asignada (ficha_id, ocurrido_en DESC);
CREATE INDEX ix_auditoria_ficha_titular_fecha ON auditoria_ficha_asignada (titular_usuario_id, ocurrido_en DESC);
CREATE INDEX ix_auditoria_ficha_actor_fecha ON auditoria_ficha_asignada (actor_usuario_id, ocurrido_en DESC);
