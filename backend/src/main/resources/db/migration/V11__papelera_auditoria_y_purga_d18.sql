-- V11: Auditoría de papelera/purga D18, índice de vencimiento y cola recuperable de limpieza de archivos privados.

CREATE INDEX IF NOT EXISTS ix_curso_papelera_eliminado_en
    ON curso (eliminado_en ASC, id ASC)
    WHERE estado = 'ELIMINADO';

CREATE TABLE auditoria_papelera_curso (
    id uuid PRIMARY KEY,
    curso_id uuid NOT NULL,
    docente_usuario_id uuid NOT NULL REFERENCES usuario(id),
    curso_nombre varchar(200) NOT NULL,
    accion varchar(30) NOT NULL CHECK (accion IN ('ENVIADO_PAPELERA', 'RESTAURADO', 'PURGADO_D18', 'ERROR_PURGA_D18')),
    actor_usuario_id uuid REFERENCES usuario(id),
    actor_sistema varchar(60),
    eliminado_en timestamptz,
    ocurrido_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    detalle varchar(500) NOT NULL,
    CHECK (actor_usuario_id IS NOT NULL OR actor_sistema IS NOT NULL)
);

CREATE INDEX ix_auditoria_papelera_curso_fecha
    ON auditoria_papelera_curso (ocurrido_en DESC, id ASC);
CREATE INDEX ix_auditoria_papelera_curso_docente
    ON auditoria_papelera_curso (docente_usuario_id, ocurrido_en DESC);

CREATE TABLE archivo_pendiente_purga (
    id uuid PRIMARY KEY,
    curso_id uuid NOT NULL,
    ruta_privada varchar(255) NOT NULL CHECK (length(trim(ruta_privada)) > 0),
    estado varchar(20) NOT NULL CHECK (estado IN ('PENDIENTE', 'ELIMINADO', 'ERROR_PERMANENTE')),
    intentos integer NOT NULL DEFAULT 0 CHECK (intentos >= 0),
    proximo_reintento_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ultimo_error varchar(240),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0)
);

CREATE INDEX ix_archivo_pendiente_purga_cola
    ON archivo_pendiente_purga (estado, proximo_reintento_en ASC, id ASC)
    WHERE estado = 'PENDIENTE';
