-- Prácticas educativas del curso reutilizando la herencia JOINED recurso_educativo -> actividad.
-- Compatible con D18:
--   * El soft-delete de un curso conserva curso_actividad y las actividades asociadas durante 168 h.
--   * curso_actividad usa ON DELETE CASCADE desde curso y ON DELETE RESTRICT hacia actividad:
--     una purga física futura de curso elimina solo los vínculos y jamás borra actividades compartidas.
--   * Las actividades creadas exclusivamente para un curso llevan recurso_educativo.curso_id = curso.id;
--     si se comparten con otro curso o se retiran sin eliminar, curso_id pasa a NULL para preservarlas.
--   * modelo_anatomico y estructura_anatomica usan ON DELETE RESTRICT para proteger el catálogo general.

ALTER TABLE actividad
    DROP CONSTRAINT IF EXISTS actividad_modo_check;

ALTER TABLE actividad
    ADD COLUMN tipo_practica varchar(30) NOT NULL DEFAULT 'QUIZ',
    ADD COLUMN modelo_id uuid REFERENCES modelo_anatomico (id) ON DELETE RESTRICT;

ALTER TABLE actividad
    ADD CONSTRAINT ck_actividad_modo CHECK (modo IN ('PUBLICA', 'CURSO')),
    ADD CONSTRAINT ck_actividad_tipo_practica CHECK (tipo_practica IN ('QUIZ', 'VERDADERO_FALSO'));

CREATE INDEX ix_actividad_modelo ON actividad (modelo_id) WHERE modelo_id IS NOT NULL;
CREATE INDEX ix_actividad_tipo_practica ON actividad (tipo_practica);

ALTER TABLE pregunta
    DROP CONSTRAINT IF EXISTS pregunta_orden_check;

ALTER TABLE pregunta
    ADD CONSTRAINT ck_pregunta_orden CHECK (orden >= 0 AND orden < 50);

ALTER TABLE opcion_respuesta
    DROP CONSTRAINT IF EXISTS opcion_respuesta_orden_check;

ALTER TABLE opcion_respuesta
    ADD CONSTRAINT ck_opcion_respuesta_orden CHECK (orden >= 0 AND orden < 10);

CREATE TABLE actividad_estructura (
    actividad_id uuid NOT NULL REFERENCES actividad (id) ON DELETE CASCADE,
    estructura_id uuid NOT NULL REFERENCES estructura_anatomica (id) ON DELETE RESTRICT,
    PRIMARY KEY (actividad_id, estructura_id)
);

CREATE INDEX ix_actividad_estructura_estructura ON actividad_estructura (estructura_id);

CREATE TABLE curso_actividad (
    id uuid PRIMARY KEY,
    curso_id uuid NOT NULL REFERENCES curso (id) ON DELETE CASCADE,
    actividad_id uuid NOT NULL REFERENCES actividad (id) ON DELETE RESTRICT,
    orden integer NOT NULL DEFAULT 0,
    agregado_en timestamp with time zone NOT NULL DEFAULT now(),
    agregado_por uuid NOT NULL REFERENCES usuario (id),
    CONSTRAINT ck_curso_actividad_orden CHECK (orden >= 0),
    CONSTRAINT ux_curso_actividad_curso_actividad UNIQUE (curso_id, actividad_id)
);

CREATE INDEX ix_curso_actividad_curso_orden ON curso_actividad (curso_id, orden, agregado_en);
CREATE INDEX ix_curso_actividad_actividad ON curso_actividad (actividad_id);
