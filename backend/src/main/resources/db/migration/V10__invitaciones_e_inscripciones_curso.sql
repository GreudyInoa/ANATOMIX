-- V10: Invitaciones privadas e inscripciones de estudiantes a cursos privados (EVA2).
-- Compatible con D18: la baja lógica del curso conserva las inscripciones durante 168 h
-- y revoca las invitaciones activas sin reactivarlas al restaurar como borrador.
-- Las claves foráneas hacia curso usan ON DELETE CASCADE para preparar una purga física futura,
-- mientras usuario usa ON DELETE RESTRICT para nunca eliminar cuentas.

CREATE TABLE invitacion_curso (
    id uuid PRIMARY KEY,
    curso_id uuid NOT NULL REFERENCES curso(id) ON DELETE CASCADE,
    codigo varchar(32) NOT NULL UNIQUE,
    codigo_sha256 varchar(64) NOT NULL UNIQUE,
    estado varchar(20) NOT NULL CHECK (estado IN ('ACTIVA', 'REVOCADA')),
    expira_en timestamptz NULL,
    creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    creado_por uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    actualizado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_por uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    revocada_en timestamptz NULL,
    revocada_por uuid NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    motivo_revocacion varchar(40) NULL
        CHECK (motivo_revocacion IS NULL OR motivo_revocacion IN ('REGENERADA', 'CURSO_EN_BORRADOR', 'CURSO_ELIMINADO')),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    CHECK (length(trim(codigo)) >= 6 AND codigo = upper(trim(codigo)) AND codigo ~ '^[A-Z0-9]+$'),
    CHECK (codigo_sha256 ~ '^[0-9a-f]{64}$'),
    CHECK ((estado = 'ACTIVA' AND revocada_en IS NULL AND revocada_por IS NULL AND motivo_revocacion IS NULL)
        OR (estado = 'REVOCADA' AND revocada_en IS NOT NULL AND revocada_por IS NOT NULL))
);

CREATE UNIQUE INDEX ux_invitacion_curso_una_activa
    ON invitacion_curso (curso_id)
    WHERE estado = 'ACTIVA';

CREATE INDEX ix_invitacion_curso_curso_creado
    ON invitacion_curso (curso_id, creado_en DESC);

CREATE TABLE inscripcion_curso (
    id uuid PRIMARY KEY,
    curso_id uuid NOT NULL REFERENCES curso(id) ON DELETE CASCADE,
    estudiante_usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    invitacion_id uuid NULL REFERENCES invitacion_curso(id) ON DELETE SET NULL,
    estado varchar(20) NOT NULL CHECK (estado IN ('ACTIVA', 'CANCELADA')),
    inscrito_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    creado_por uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    actualizado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_por uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    CONSTRAINT ux_inscripcion_curso_estudiante_curso UNIQUE (curso_id, estudiante_usuario_id)
);

CREATE INDEX ix_inscripcion_curso_curso_estado
    ON inscripcion_curso (curso_id, estado, inscrito_en DESC);

CREATE INDEX ix_inscripcion_curso_estudiante_estado
    ON inscripcion_curso (estudiante_usuario_id, estado, inscrito_en DESC);
