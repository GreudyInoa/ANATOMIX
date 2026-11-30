-- Panel administrativo EVA2:
--   1. Estado ARCHIVADA y origen ADMIN/DOCENTE en actividades generales (sin mezclar con biblioteca docente ni cursos).
--   2. Videos educativos generales como subtipo JOINED de recurso_educativo (tipo = VIDEO_GENERAL, curso_id IS NULL).
--   3. Registro de auditoría administrativa inmutable (auditoria_admin) sin almacenar secretos ni comprobantes.

ALTER TABLE recurso_educativo
    DROP CONSTRAINT IF EXISTS recurso_educativo_estado_check,
    DROP CONSTRAINT IF EXISTS ck_recurso_educativo_tipo,
    DROP CONSTRAINT IF EXISTS ck_recurso_educativo_curso,
    DROP CONSTRAINT IF EXISTS ck_recurso_educativo_descripcion;

ALTER TABLE recurso_educativo
    ADD CONSTRAINT ck_recurso_educativo_estado
        CHECK (estado IN ('BORRADOR', 'PUBLICADA', 'ARCHIVADA', 'ELIMINADA')),
    ADD CONSTRAINT ck_recurso_educativo_tipo
        CHECK (tipo IN ('ACTIVIDAD', 'MATERIAL_CURSO', 'EXAMEN_CURSO', 'VIDEO_GENERAL')),
    ADD CONSTRAINT ck_recurso_educativo_curso
        CHECK (
            (tipo IN ('MATERIAL_CURSO', 'EXAMEN_CURSO') AND curso_id IS NOT NULL)
            OR (tipo = 'VIDEO_GENERAL' AND curso_id IS NULL)
            OR (tipo = 'ACTIVIDAD')
        ),
    ADD CONSTRAINT ck_recurso_educativo_descripcion
        CHECK (tipo NOT IN ('ACTIVIDAD', 'VIDEO_GENERAL') OR length(btrim(descripcion)) > 0);

CREATE UNIQUE INDEX ux_video_general_titulo_activo
    ON recurso_educativo (lower(btrim(titulo)))
    WHERE tipo = 'VIDEO_GENERAL' AND estado <> 'ELIMINADA';

ALTER TABLE actividad
    ADD COLUMN origen varchar(20) NOT NULL DEFAULT 'DOCENTE',
    ADD CONSTRAINT ck_actividad_origen CHECK (origen IN ('DOCENTE', 'ADMIN'));

CREATE INDEX ix_actividad_origen_modo
    ON actividad (origen, modo, unidad_id);

CREATE TABLE video_educativo (
    id uuid PRIMARY KEY REFERENCES recurso_educativo (id) ON DELETE CASCADE,
    unidad_id uuid NOT NULL REFERENCES unidad_anatomica (id) ON DELETE RESTRICT,
    modelo_id uuid REFERENCES modelo_anatomico (id) ON DELETE RESTRICT,
    estructura_id uuid REFERENCES estructura_anatomica (id) ON DELETE RESTRICT,
    url_externa varchar(500) NOT NULL,
    youtube_video_id varchar(16) NOT NULL,
    fuente varchar(200) NOT NULL,
    licencia varchar(250),
    CONSTRAINT ck_video_educativo_anatomia CHECK (estructura_id IS NULL OR modelo_id IS NOT NULL),
    CONSTRAINT ck_video_educativo_fuente CHECK (length(btrim(fuente)) > 0),
    CONSTRAINT ck_video_educativo_url CHECK (length(btrim(url_externa)) > 0),
    CONSTRAINT ck_video_educativo_yt CHECK (length(btrim(youtube_video_id)) = 11)
);

CREATE INDEX ix_video_educativo_unidad ON video_educativo (unidad_id);
CREATE INDEX ix_video_educativo_modelo ON video_educativo (modelo_id) WHERE modelo_id IS NOT NULL;
CREATE INDEX ix_video_educativo_estructura ON video_educativo (estructura_id) WHERE estructura_id IS NOT NULL;
CREATE INDEX ix_video_educativo_youtube ON video_educativo (youtube_video_id);

CREATE TABLE auditoria_admin (
    id uuid PRIMARY KEY,
    actor_usuario_id uuid REFERENCES usuario (id),
    actor_sistema varchar(60),
    accion varchar(50) NOT NULL,
    recurso_tipo varchar(40) NOT NULL,
    recurso_id uuid,
    recurso_nombre varchar(220),
    estado_anterior varchar(40),
    estado_nuevo varchar(40),
    observacion varchar(1000),
    ocurrido_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_auditoria_admin_actor CHECK (actor_usuario_id IS NOT NULL OR actor_sistema IS NOT NULL)
);

CREATE INDEX ix_auditoria_admin_fecha ON auditoria_admin (ocurrido_en DESC, id ASC);
CREATE INDEX ix_auditoria_admin_tipo ON auditoria_admin (recurso_tipo, ocurrido_en DESC);
CREATE INDEX ix_auditoria_admin_accion ON auditoria_admin (accion, ocurrido_en DESC);
CREATE INDEX ix_auditoria_admin_actor ON auditoria_admin (actor_usuario_id, ocurrido_en DESC)
    WHERE actor_usuario_id IS NOT NULL;
