CREATE TABLE usuario (
    id uuid PRIMARY KEY,
    email_normalizado varchar(254) NOT NULL UNIQUE,
    nombre varchar(160) NOT NULL CHECK (length(trim(nombre)) > 0),
    password_hash varchar(100) NOT NULL,
    estado varchar(20) NOT NULL CHECK (estado IN ('ACTIVO', 'BLOQUEADO', 'ELIMINADO')),
    creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (email_normalizado = lower(trim(email_normalizado))
        AND email_normalizado ~ '^[!-~]+@[!-~]+$')
);

CREATE TABLE usuario_rol (
    usuario_id uuid NOT NULL REFERENCES usuario(id),
    rol varchar(20) NOT NULL CHECK (rol IN ('ESTUDIANTE', 'DOCENTE', 'ADMIN')),
    concedido_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (usuario_id, rol)
);

CREATE TABLE perfil_estudiante (
    usuario_id uuid PRIMARY KEY REFERENCES usuario(id)
);

CREATE TABLE solicitud_docente (
    id uuid PRIMARY KEY,
    solicitante_id uuid NOT NULL REFERENCES perfil_estudiante(usuario_id),
    institucion varchar(180) NOT NULL CHECK (length(trim(institucion)) > 0),
    motivo varchar(2000) NOT NULL CHECK (length(trim(motivo)) > 0),
    correo_institucional varchar(254) NOT NULL,
    estado varchar(25) NOT NULL CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA', 'CORRECCION_SOLICITADA')),
    creado_en timestamptz NOT NULL,
    decidido_por uuid REFERENCES usuario(id),
    decidido_en timestamptz,
    motivo_decision varchar(2000),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    UNIQUE (id, solicitante_id),
    CHECK ((estado = 'PENDIENTE' AND decidido_por IS NULL AND decidido_en IS NULL AND motivo_decision IS NULL)
        OR (estado <> 'PENDIENTE' AND decidido_por IS NOT NULL AND decidido_en IS NOT NULL)),
    CHECK (estado NOT IN ('RECHAZADA', 'CORRECCION_SOLICITADA')
        OR (motivo_decision IS NOT NULL AND length(trim(motivo_decision)) > 0))
);

CREATE UNIQUE INDEX solicitud_docente_una_pendiente ON solicitud_docente (solicitante_id)
    WHERE estado = 'PENDIENTE';
CREATE INDEX solicitud_docente_por_solicitante ON solicitud_docente (solicitante_id, creado_en DESC, id);
CREATE INDEX solicitud_docente_por_estado ON solicitud_docente (estado, creado_en DESC, id);

CREATE TABLE documento_docente (
    solicitud_id uuid PRIMARY KEY REFERENCES solicitud_docente(id),
    contenido bytea NOT NULL CHECK (octet_length(contenido) BETWEEN 1 AND 2097152)
);

CREATE TABLE perfil_docente (
    usuario_id uuid PRIMARY KEY REFERENCES perfil_estudiante(usuario_id),
    institucion varchar(180) NOT NULL,
    aprobado_en timestamptz NOT NULL,
    solicitud_aprobada_id uuid NOT NULL UNIQUE,
    FOREIGN KEY (solicitud_aprobada_id, usuario_id) REFERENCES solicitud_docente(id, solicitante_id)
);

-- Fila permanente que serializa la provisión y conserva quién y cuándo la completó.
CREATE TABLE provision_admin_inicial (
    id integer PRIMARY KEY CHECK (id = 1),
    usuario_id uuid UNIQUE REFERENCES usuario(id),
    creado_en timestamptz,
    CHECK ((usuario_id IS NULL) = (creado_en IS NULL))
);
INSERT INTO provision_admin_inicial (id) VALUES (1);
