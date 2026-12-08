-- V22: Ciclo de vida educativo de cursos y ampliaciones individuales de plazo.
-- Migración estrictamente aditiva y no destructiva:
--   - Los cursos históricos conservan primera_publicacion_en y fecha_fin_general en NULL
--     para evitar inventar fechas o provocar vencimientos inesperados.
--   - Las ampliaciones son individuales por inscripción y no modifican el plazo general.

ALTER TABLE curso
    ADD COLUMN primera_publicacion_en timestamptz NULL,
    ADD COLUMN fecha_fin_general timestamptz NULL;

CREATE INDEX ix_curso_docente_estado_fin
    ON curso (docente_usuario_id, estado, fecha_fin_general);

ALTER TABLE inscripcion_curso
    ADD COLUMN fecha_limite_individual timestamptz NULL,
    ADD COLUMN ampliacion_actualizada_en timestamptz NULL,
    ADD COLUMN ampliacion_actualizada_por uuid NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    ADD COLUMN ampliacion_comentario varchar(500) NULL;

CREATE TABLE solicitud_ampliacion_curso (
    id uuid PRIMARY KEY,
    inscripcion_id uuid NOT NULL REFERENCES inscripcion_curso(id) ON DELETE CASCADE,
    curso_id uuid NOT NULL REFERENCES curso(id) ON DELETE CASCADE,
    estudiante_usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    motivo varchar(1000) NOT NULL CHECK (length(btrim(motivo)) >= 5),
    estado varchar(20) NOT NULL CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
    fecha_limite_anterior timestamptz NULL,
    fecha_limite_otorgada timestamptz NULL,
    comentario_docente varchar(500) NULL,
    resuelto_por uuid NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    resuelto_en timestamptz NULL,
    creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    CHECK (
        (estado = 'PENDIENTE' AND resuelto_por IS NULL AND resuelto_en IS NULL AND fecha_limite_otorgada IS NULL)
        OR (estado = 'APROBADA' AND resuelto_por IS NOT NULL AND resuelto_en IS NOT NULL AND fecha_limite_otorgada IS NOT NULL)
        OR (estado = 'RECHAZADA' AND resuelto_por IS NOT NULL AND resuelto_en IS NOT NULL AND fecha_limite_otorgada IS NULL)
    )
);

CREATE UNIQUE INDEX ux_solicitud_ampliacion_una_pendiente
    ON solicitud_ampliacion_curso (inscripcion_id)
    WHERE estado = 'PENDIENTE';

CREATE INDEX ix_solicitud_ampliacion_curso_estado
    ON solicitud_ampliacion_curso (curso_id, estado, creado_en DESC);

CREATE INDEX ix_solicitud_ampliacion_inscripcion_creado
    ON solicitud_ampliacion_curso (inscripcion_id, creado_en DESC);
