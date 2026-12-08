ALTER TABLE actividad ADD COLUMN preguntas_objetivo integer;
ALTER TABLE actividad ADD CONSTRAINT ck_actividad_preguntas_objetivo
    CHECK (preguntas_objetivo IS NULL OR preguntas_objetivo BETWEEN 1 AND 20);

ALTER TABLE intento_actividad ADD COLUMN politica_puntuacion smallint NOT NULL DEFAULT 1;
ALTER TABLE intento_actividad ALTER COLUMN politica_puntuacion SET DEFAULT 2;
ALTER TABLE intento_practica_curso ADD COLUMN politica_puntuacion smallint NOT NULL DEFAULT 1;
ALTER TABLE intento_practica_curso ALTER COLUMN politica_puntuacion SET DEFAULT 2;

ALTER TABLE curso ALTER COLUMN version_regla_educativa SET DEFAULT 3;

-- Los borradores de la regla 2 sin intentos y con una práctica por modelo del curso pasan a la regla 3.
-- Los cursos publicados, con intentos o con vínculos incompatibles conservan su regla.
UPDATE curso c SET version_regla_educativa = 3
WHERE c.version_regla_educativa = 2 AND c.estado = 'BORRADOR'
  AND NOT EXISTS (
      SELECT 1 FROM curso_actividad ca JOIN actividad a ON a.id = ca.actividad_id
      WHERE ca.curso_id = c.id AND (
          a.modelo_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM curso_modelo cm WHERE cm.curso_id = c.id AND cm.modelo_id = a.modelo_id)))
  AND NOT EXISTS (
      SELECT 1 FROM curso_actividad ca JOIN actividad a ON a.id = ca.actividad_id
      WHERE ca.curso_id = c.id GROUP BY a.modelo_id HAVING count(*) > 1)
  AND NOT EXISTS (
      SELECT 1 FROM intento_actividad i JOIN curso_actividad ca ON ca.actividad_id = i.actividad_id
      WHERE ca.curso_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM intento_practica_curso i WHERE i.curso_id = c.id);

-- La cantidad objetivo conserva la intención previa: las preguntas ya redactadas (1 a 20) o 20 si no hay ninguna.
UPDATE actividad a SET preguntas_objetivo = COALESCE(
    (SELECT LEAST(20, GREATEST(1, count(*)::integer)) FROM pregunta p WHERE p.actividad_id = a.id HAVING count(*) > 0), 20)
WHERE EXISTS (
    SELECT 1 FROM curso_actividad ca JOIN curso c ON c.id = ca.curso_id
    WHERE ca.actividad_id = a.id AND c.version_regla_educativa = 3);
