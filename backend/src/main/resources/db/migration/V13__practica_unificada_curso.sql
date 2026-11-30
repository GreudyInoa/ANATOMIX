CREATE TABLE intento_practica_curso (
    id uuid PRIMARY KEY,
    curso_id uuid NOT NULL REFERENCES curso (id) ON DELETE CASCADE,
    usuario_id uuid NOT NULL REFERENCES usuario (id),
    numero_intento integer NOT NULL DEFAULT 1 CHECK (numero_intento >= 1),
    estado varchar(20) NOT NULL CHECK (estado IN ('INICIADO', 'ENTREGADO')),
    iniciado_en timestamp with time zone NOT NULL,
    entregado_en timestamp with time zone,
    puntaje numeric(10,2) NOT NULL DEFAULT 0 CHECK (puntaje >= 0),
    puntaje_maximo numeric(10,2) NOT NULL DEFAULT 0 CHECK (puntaje_maximo >= 0),
    total_preguntas integer NOT NULL DEFAULT 0 CHECK (total_preguntas >= 0),
    correctas integer NOT NULL DEFAULT 0 CHECK (correctas >= 0),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    CONSTRAINT ck_intento_practica_curso_entrega CHECK (
        (estado = 'INICIADO' AND entregado_en IS NULL)
        OR (estado = 'ENTREGADO' AND entregado_en IS NOT NULL)
    ),
    CONSTRAINT ux_intento_practica_curso_numero UNIQUE (usuario_id, curso_id, numero_intento)
);

CREATE UNIQUE INDEX ux_intento_practica_curso_activo
    ON intento_practica_curso (usuario_id, curso_id)
    WHERE estado = 'INICIADO';

CREATE INDEX ix_intento_practica_curso_lookup
    ON intento_practica_curso (curso_id, usuario_id, numero_intento DESC);

CREATE TABLE respuesta_practica_curso (
    id uuid PRIMARY KEY,
    intento_id uuid NOT NULL REFERENCES intento_practica_curso (id) ON DELETE CASCADE,
    actividad_id uuid NOT NULL REFERENCES actividad (id) ON DELETE CASCADE,
    pregunta_id uuid NOT NULL REFERENCES pregunta (id) ON DELETE CASCADE,
    orden_global integer NOT NULL CHECK (orden_global >= 0),
    respondida boolean NOT NULL DEFAULT false,
    correcta boolean NOT NULL DEFAULT false,
    puntos numeric(8,2) NOT NULL DEFAULT 0 CHECK (puntos >= 0),
    puntos_maximos numeric(8,2) NOT NULL DEFAULT 0 CHECK (puntos_maximos >= 0),
    CONSTRAINT ux_respuesta_practica_curso_pregunta UNIQUE (intento_id, pregunta_id),
    CONSTRAINT ux_respuesta_practica_curso_orden UNIQUE (intento_id, orden_global)
);

CREATE INDEX ix_respuesta_practica_curso_intento
    ON respuesta_practica_curso (intento_id, orden_global ASC);

CREATE TABLE respuesta_practica_curso_opcion (
    respuesta_id uuid NOT NULL REFERENCES respuesta_practica_curso (id) ON DELETE CASCADE,
    opcion_id uuid NOT NULL REFERENCES opcion_respuesta (id) ON DELETE CASCADE,
    PRIMARY KEY (respuesta_id, opcion_id)
);

CREATE INDEX ix_respuesta_practica_curso_opcion_op
    ON respuesta_practica_curso_opcion (opcion_id);
