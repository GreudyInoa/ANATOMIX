-- Examen final de curso y motor común de preguntas interactivas (EVA2: ALTERNATIVAS y VERDADERO_FALSO).
-- Reutiliza la herencia JOINED recurso_educativo -> actividad, pregunta, opcion_respuesta,
-- intento_actividad y respuesta_intento sin duplicar motores.
-- Compatible con D18:
--   * El soft-delete de curso (estado = 'ELIMINADO') conserva el examen, preguntas, opciones e intentos
--     recuperables durante 168 h.
--   * Una purga física futura de curso elimina por cascada el examen exclusivo (curso_id = curso.id),
--     sus preguntas, opciones, intentos y respuestas, pero conserva usuarios, catálogo anatómico
--     y actividades compartidas (curso_id IS NULL).

-- 1) recurso_educativo: admitir EXAMEN_CURSO con exclusividad 1:1 activa por curso.
ALTER TABLE recurso_educativo
    DROP CONSTRAINT IF EXISTS ck_recurso_educativo_tipo,
    DROP CONSTRAINT IF EXISTS ck_recurso_educativo_curso;

ALTER TABLE recurso_educativo
    ADD CONSTRAINT ck_recurso_educativo_tipo CHECK (tipo IN ('ACTIVIDAD', 'MATERIAL_CURSO', 'EXAMEN_CURSO')),
    ADD CONSTRAINT ck_recurso_educativo_curso CHECK (tipo NOT IN ('MATERIAL_CURSO', 'EXAMEN_CURSO') OR curso_id IS NOT NULL);

CREATE UNIQUE INDEX ux_recurso_examen_curso_activo
    ON recurso_educativo (curso_id)
    WHERE tipo = 'EXAMEN_CURSO' AND curso_id IS NOT NULL AND estado <> 'ELIMINADA';

-- 2) actividad: modo EXAMEN_CURSO, tipo MIXTA/EXAMEN, parámetros de examen y FK compatible con D18.
ALTER TABLE actividad
    DROP CONSTRAINT IF EXISTS actividad_id_fkey,
    DROP CONSTRAINT IF EXISTS ck_actividad_modo,
    DROP CONSTRAINT IF EXISTS ck_actividad_tipo_practica;

ALTER TABLE actividad
    ADD COLUMN tiempo_limite_minutos integer,
    ADD COLUMN intentos_permitidos integer,
    ADD COLUMN porcentaje_aprobacion integer;

ALTER TABLE actividad
    ADD CONSTRAINT actividad_id_fkey FOREIGN KEY (id) REFERENCES recurso_educativo (id) ON DELETE CASCADE,
    ADD CONSTRAINT ck_actividad_modo CHECK (modo IN ('PUBLICA', 'CURSO', 'EXAMEN_CURSO')),
    ADD CONSTRAINT ck_actividad_tipo_practica CHECK (tipo_practica IN ('QUIZ', 'VERDADERO_FALSO', 'MIXTA', 'EXAMEN')),
    ADD CONSTRAINT ck_actividad_tiempo_limite CHECK (tiempo_limite_minutos IS NULL OR (tiempo_limite_minutos BETWEEN 5 AND 180)),
    ADD CONSTRAINT ck_actividad_intentos CHECK (intentos_permitidos IS NULL OR (intentos_permitidos BETWEEN 1 AND 10)),
    ADD CONSTRAINT ck_actividad_aprobacion CHECK (porcentaje_aprobacion IS NULL OR (porcentaje_aprobacion BETWEEN 1 AND 100));

-- 3) pregunta: modalidad por pregunta, soporte multi-respuesta en ALTERNATIVAS y feedback opcional.
ALTER TABLE pregunta
    DROP CONSTRAINT IF EXISTS pregunta_actividad_id_fkey,
    DROP CONSTRAINT IF EXISTS pregunta_explicacion_check,
    DROP CONSTRAINT IF EXISTS ck_pregunta_orden;

ALTER TABLE pregunta
    ALTER COLUMN explicacion SET DEFAULT '',
    ADD COLUMN tipo varchar(30) NOT NULL DEFAULT 'ALTERNATIVAS',
    ADD COLUMN seleccion_multiple boolean NOT NULL DEFAULT false;

UPDATE pregunta p
SET tipo = 'VERDADERO_FALSO'
FROM actividad a
WHERE p.actividad_id = a.id
  AND a.tipo_practica = 'VERDADERO_FALSO';

ALTER TABLE pregunta
    ADD CONSTRAINT pregunta_actividad_id_fkey FOREIGN KEY (actividad_id) REFERENCES actividad (id) ON DELETE CASCADE,
    ADD CONSTRAINT ck_pregunta_tipo CHECK (tipo IN ('ALTERNATIVAS', 'VERDADERO_FALSO')),
    ADD CONSTRAINT ck_pregunta_tipo_multiple CHECK (tipo <> 'VERDADERO_FALSO' OR seleccion_multiple = false),
    ADD CONSTRAINT ck_pregunta_orden CHECK (orden >= 0 AND orden < 1000);

-- 4) opcion_respuesta: FK compatible con D18.
ALTER TABLE opcion_respuesta
    DROP CONSTRAINT IF EXISTS opcion_respuesta_pregunta_id_fkey;

ALTER TABLE opcion_respuesta
    ADD CONSTRAINT opcion_respuesta_pregunta_id_fkey FOREIGN KEY (pregunta_id) REFERENCES pregunta (id) ON DELETE CASCADE;

-- 5) intento_actividad: soporte de intentos cronometrados, múltiples intentos, aprobación y @Version.
ALTER TABLE intento_actividad
    DROP CONSTRAINT IF EXISTS intento_actividad_actividad_id_fkey,
    DROP CONSTRAINT IF EXISTS intento_actividad_estado_check,
    DROP CONSTRAINT IF EXISTS intento_actividad_usuario_id_actividad_id_key;

ALTER TABLE intento_actividad
    ALTER COLUMN entregado_en DROP NOT NULL,
    ADD COLUMN numero_intento integer NOT NULL DEFAULT 1,
    ADD COLUMN expira_en timestamp with time zone,
    ADD COLUMN puntaje_maximo numeric(10,2),
    ADD COLUMN aprobado boolean,
    ADD COLUMN version bigint NOT NULL DEFAULT 0;

ALTER TABLE intento_actividad
    ADD CONSTRAINT intento_actividad_actividad_id_fkey FOREIGN KEY (actividad_id) REFERENCES actividad (id) ON DELETE CASCADE,
    ADD CONSTRAINT ck_intento_actividad_estado CHECK (estado IN ('INICIADO', 'ENTREGADO')),
    ADD CONSTRAINT ck_intento_actividad_entrega CHECK (
        (estado = 'INICIADO' AND entregado_en IS NULL)
        OR (estado = 'ENTREGADO' AND entregado_en IS NOT NULL)
    ),
    ADD CONSTRAINT ck_intento_actividad_numero CHECK (numero_intento >= 1),
    ADD CONSTRAINT ck_intento_actividad_puntaje_max CHECK (puntaje_maximo IS NULL OR puntaje_maximo >= 0),
    ADD CONSTRAINT ck_intento_actividad_version CHECK (version >= 0),
    ADD CONSTRAINT ux_intento_usuario_actividad_numero UNIQUE (usuario_id, actividad_id, numero_intento);

CREATE UNIQUE INDEX ux_intento_actividad_activo
    ON intento_actividad (usuario_id, actividad_id)
    WHERE estado = 'INICIADO';

CREATE INDEX ix_intento_actividad_act_usuario
    ON intento_actividad (actividad_id, usuario_id, numero_intento DESC);

-- 6) respuesta_intento y tabla puente para selección múltiple determinista.
ALTER TABLE respuesta_intento
    DROP CONSTRAINT IF EXISTS respuesta_intento_intento_id_fkey,
    DROP CONSTRAINT IF EXISTS respuesta_intento_pregunta_id_fkey,
    DROP CONSTRAINT IF EXISTS respuesta_intento_opcion_id_fkey;

ALTER TABLE respuesta_intento
    ALTER COLUMN opcion_id DROP NOT NULL;

ALTER TABLE respuesta_intento
    ADD CONSTRAINT respuesta_intento_intento_id_fkey FOREIGN KEY (intento_id) REFERENCES intento_actividad (id) ON DELETE CASCADE,
    ADD CONSTRAINT respuesta_intento_pregunta_id_fkey FOREIGN KEY (pregunta_id) REFERENCES pregunta (id) ON DELETE CASCADE,
    ADD CONSTRAINT respuesta_intento_opcion_id_fkey FOREIGN KEY (opcion_id) REFERENCES opcion_respuesta (id) ON DELETE CASCADE;

CREATE TABLE respuesta_intento_opcion (
    respuesta_intento_id uuid NOT NULL REFERENCES respuesta_intento (id) ON DELETE CASCADE,
    opcion_id uuid NOT NULL REFERENCES opcion_respuesta (id) ON DELETE CASCADE,
    PRIMARY KEY (respuesta_intento_id, opcion_id)
);

CREATE INDEX ix_respuesta_intento_opcion_opcion
    ON respuesta_intento_opcion (opcion_id);

INSERT INTO respuesta_intento_opcion (respuesta_intento_id, opcion_id)
SELECT id, opcion_id
FROM respuesta_intento
WHERE opcion_id IS NOT NULL
ON CONFLICT DO NOTHING;
