CREATE TABLE unidad_anatomica (
    id uuid PRIMARY KEY,
    nombre varchar(160) NOT NULL,
    slug varchar(160) NOT NULL UNIQUE,
    estado varchar(20) NOT NULL CHECK (estado IN ('DISPONIBLE', 'PROXIMAMENTE'))
);
INSERT INTO unidad_anatomica(id, nombre, slug, estado) VALUES
    ('00000000-0000-0000-0000-000000000001', 'Ojo humano', 'ojo-humano', 'DISPONIBLE');

CREATE TABLE recurso_educativo (
    id uuid PRIMARY KEY,
    tipo varchar(24) NOT NULL CHECK (tipo = 'ACTIVIDAD'),
    titulo varchar(200) NOT NULL CHECK (length(trim(titulo)) > 0),
    descripcion text NOT NULL CHECK (length(trim(descripcion)) > 0),
    estado varchar(20) NOT NULL CHECK (estado IN ('BORRADOR','PUBLICADA','ELIMINADA')),
    docente_usuario_id uuid NOT NULL REFERENCES usuario(id),
    creado_en timestamptz NOT NULL,
    actualizado_en timestamptz NOT NULL,
    eliminado_en timestamptz,
    eliminado_por uuid REFERENCES usuario(id),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0)
);
CREATE INDEX recurso_docente_estado ON recurso_educativo(docente_usuario_id, estado, actualizado_en DESC);
CREATE UNIQUE INDEX recurso_titulo_docente_activo ON recurso_educativo(docente_usuario_id, lower(titulo))
    WHERE estado <> 'ELIMINADA';

CREATE TABLE actividad (
    id uuid PRIMARY KEY REFERENCES recurso_educativo(id),
    unidad_id uuid NOT NULL REFERENCES unidad_anatomica(id),
    modo varchar(20) NOT NULL CHECK (modo = 'PUBLICA')
);
CREATE INDEX actividad_unidad ON actividad(unidad_id);

CREATE TABLE pregunta (
    id uuid PRIMARY KEY,
    actividad_id uuid NOT NULL REFERENCES actividad(id),
    enunciado text NOT NULL CHECK (length(trim(enunciado)) > 0),
    explicacion text NOT NULL CHECK (length(trim(explicacion)) > 0),
    puntos numeric(8,2) NOT NULL CHECK (puntos > 0),
    orden integer NOT NULL CHECK (orden BETWEEN 0 AND 2),
    UNIQUE(actividad_id, orden)
);
CREATE INDEX pregunta_actividad ON pregunta(actividad_id, orden);

CREATE TABLE opcion_respuesta (
    id uuid PRIMARY KEY,
    pregunta_id uuid NOT NULL REFERENCES pregunta(id),
    texto text NOT NULL CHECK (length(trim(texto)) > 0),
    orden integer NOT NULL CHECK (orden BETWEEN 0 AND 3),
    correcta boolean NOT NULL,
    UNIQUE(pregunta_id, orden)
);
CREATE INDEX opcion_pregunta ON opcion_respuesta(pregunta_id, orden);

CREATE TABLE intento_actividad (
    id uuid PRIMARY KEY,
    usuario_id uuid NOT NULL REFERENCES usuario(id),
    actividad_id uuid NOT NULL REFERENCES actividad(id),
    estado varchar(20) NOT NULL CHECK (estado = 'ENTREGADO'),
    iniciado_en timestamptz NOT NULL,
    entregado_en timestamptz NOT NULL,
    puntaje numeric(10,2) NOT NULL CHECK (puntaje >= 0),
    UNIQUE(usuario_id, actividad_id)
);
CREATE INDEX intento_usuario_fecha ON intento_actividad(usuario_id, iniciado_en DESC);

CREATE TABLE respuesta_intento (
    id uuid PRIMARY KEY,
    intento_id uuid NOT NULL REFERENCES intento_actividad(id),
    pregunta_id uuid NOT NULL REFERENCES pregunta(id),
    opcion_id uuid NOT NULL REFERENCES opcion_respuesta(id),
    correcta boolean NOT NULL,
    puntos numeric(8,2) NOT NULL CHECK (puntos >= 0),
    UNIQUE(intento_id, pregunta_id)
);
