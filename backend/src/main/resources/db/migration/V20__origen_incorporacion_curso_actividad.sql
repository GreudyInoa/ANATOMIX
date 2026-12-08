-- Prompt 079.4.5: Distingue el origen de incorporación de cada vínculo curso_actividad
-- ("Vincular es reutilizar. Copiar es personalizar").
-- Estrategia histórica segura:
-- - Si la actividad es copia exclusiva (disponible_biblioteca = FALSE) -> COPIA.
-- - Si actividad.curso_id coincide con curso_actividad.curso_id -> CREADA.
-- - En cualquier otro caso (actividades de biblioteca o re-vinculadas sin exclusividad) -> VINCULADA.

ALTER TABLE curso_actividad
    ADD COLUMN origen_incorporacion VARCHAR(20) NOT NULL DEFAULT 'CREADA';

UPDATE curso_actividad ca
SET origen_incorporacion = CASE
    WHEN a.disponible_biblioteca = FALSE THEN 'COPIA'
    WHEN r.curso_id IS NOT NULL AND r.curso_id = ca.curso_id THEN 'CREADA'
    ELSE 'VINCULADA'
END
FROM actividad a
JOIN recurso_educativo r ON r.id = a.id
WHERE a.id = ca.actividad_id;

ALTER TABLE curso_actividad
    ADD CONSTRAINT ck_curso_actividad_origen_incorporacion
        CHECK (origen_incorporacion IN ('CREADA', 'VINCULADA', 'COPIA'));
