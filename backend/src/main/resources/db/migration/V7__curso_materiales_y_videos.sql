-- Materiales y videos de apoyo exclusivos de cursos privados (herencia JOINED sobre recurso_educativo).
-- Compatible con D18: el soft-delete del curso conserva filas y archivos físicos durante 168 h;
-- la purga física futura de curso elimina por cascada solo recursos exclusivos (curso_id NOT NULL),
-- protegiendo usuarios, catálogo anatómico (ON DELETE RESTRICT) y recursos no asociados al curso.

ALTER TABLE recurso_educativo
    DROP CONSTRAINT IF EXISTS recurso_educativo_tipo_check,
    DROP CONSTRAINT IF EXISTS recurso_educativo_descripcion_check;

ALTER TABLE recurso_educativo
    ADD COLUMN curso_id uuid REFERENCES curso (id) ON DELETE CASCADE,
    ADD COLUMN actualizado_por uuid REFERENCES usuario (id);

ALTER TABLE recurso_educativo
    ADD CONSTRAINT ck_recurso_educativo_tipo CHECK (tipo IN ('ACTIVIDAD', 'MATERIAL_CURSO')),
    ADD CONSTRAINT ck_recurso_educativo_descripcion CHECK (tipo <> 'ACTIVIDAD' OR length(btrim(descripcion)) > 0),
    ADD CONSTRAINT ck_recurso_educativo_curso CHECK (tipo <> 'MATERIAL_CURSO' OR curso_id IS NOT NULL);

DROP INDEX IF EXISTS recurso_titulo_docente_activo;

CREATE UNIQUE INDEX recurso_titulo_docente_activo
    ON recurso_educativo (docente_usuario_id, lower(btrim(titulo)))
    WHERE tipo = 'ACTIVIDAD' AND estado <> 'ELIMINADA';

CREATE UNIQUE INDEX ux_recurso_curso_titulo_activo
    ON recurso_educativo (curso_id, lower(btrim(titulo)))
    WHERE curso_id IS NOT NULL AND tipo = 'MATERIAL_CURSO' AND estado <> 'ELIMINADA';

CREATE INDEX ix_recurso_educativo_curso_estado
    ON recurso_educativo (curso_id, estado, actualizado_en DESC)
    WHERE curso_id IS NOT NULL;

CREATE TABLE recurso_curso (
    id uuid PRIMARY KEY REFERENCES recurso_educativo (id) ON DELETE CASCADE,
    subtipo varchar(20) NOT NULL,
    modelo_id uuid REFERENCES modelo_anatomico (id) ON DELETE RESTRICT,
    estructura_id uuid REFERENCES estructura_anatomica (id) ON DELETE RESTRICT,
    url_externa varchar(500),
    youtube_video_id varchar(16),
    ruta_privada varchar(255),
    nombre_original varchar(255),
    mime_type varchar(120),
    tamano_bytes bigint,
    sha256 varchar(64),
    CONSTRAINT ck_recurso_curso_subtipo CHECK (subtipo IN ('ARCHIVO', 'VIDEO_YOUTUBE')),
    CONSTRAINT ck_recurso_curso_anatomia CHECK (estructura_id IS NULL OR modelo_id IS NOT NULL),
    CONSTRAINT ck_recurso_curso_video CHECK (
        (subtipo = 'VIDEO_YOUTUBE' AND youtube_video_id IS NOT NULL AND url_externa IS NOT NULL)
        OR (subtipo = 'ARCHIVO' AND youtube_video_id IS NULL AND url_externa IS NULL)
    ),
    CONSTRAINT ck_recurso_curso_archivo_excl CHECK (
        subtipo <> 'VIDEO_YOUTUBE'
        OR (ruta_privada IS NULL AND nombre_original IS NULL AND mime_type IS NULL AND tamano_bytes IS NULL AND sha256 IS NULL)
    ),
    CONSTRAINT ck_recurso_curso_bytes CHECK (tamano_bytes IS NULL OR tamano_bytes > 0),
    CONSTRAINT ck_recurso_curso_sha256 CHECK (sha256 IS NULL OR length(sha256) = 64)
);

CREATE INDEX ix_recurso_curso_modelo ON recurso_curso (modelo_id) WHERE modelo_id IS NOT NULL;
CREATE INDEX ix_recurso_curso_estructura ON recurso_curso (estructura_id) WHERE estructura_id IS NOT NULL;
CREATE INDEX ix_recurso_curso_youtube ON recurso_curso (youtube_video_id) WHERE youtube_video_id IS NOT NULL;
