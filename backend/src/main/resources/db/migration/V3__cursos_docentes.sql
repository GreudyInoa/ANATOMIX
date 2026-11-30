-- Cursos docentes con baja lógica (papelera), auditoría y bloqueo optimista.
-- Base para futuras asociaciones con actividades e inscripciones de estudiantes (FK hacia curso.id).
CREATE TABLE curso (
    id uuid PRIMARY KEY,
    docente_usuario_id uuid NOT NULL REFERENCES usuario (id),
    nombre varchar(120) NOT NULL,
    descripcion varchar(1000) NOT NULL DEFAULT '',
    estado varchar(20) NOT NULL,
    creado_en timestamp with time zone NOT NULL,
    actualizado_en timestamp with time zone NOT NULL,
    actualizado_por uuid NOT NULL REFERENCES usuario (id),
    eliminado_en timestamp with time zone,
    eliminado_por uuid REFERENCES usuario (id),
    restaurado_en timestamp with time zone,
    restaurado_por uuid REFERENCES usuario (id),
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT ck_curso_estado CHECK (estado IN ('BORRADOR', 'PUBLICADO', 'ELIMINADO')),
    CONSTRAINT ck_curso_nombre CHECK (length(btrim(nombre)) > 0),
    CONSTRAINT ck_curso_eliminacion CHECK ((estado = 'ELIMINADO') = (eliminado_en IS NOT NULL AND eliminado_por IS NOT NULL))
);

CREATE UNIQUE INDEX ux_curso_docente_nombre ON curso (docente_usuario_id, lower(btrim(nombre))) WHERE estado <> 'ELIMINADO';
CREATE INDEX ix_curso_docente_estado ON curso (docente_usuario_id, estado, actualizado_en DESC);
