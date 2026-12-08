-- Prompt 079.4.6: Permite que copias exclusivas de un curso (curso_id NOT NULL) conserven
-- un título limpio sin sufijos automáticos "(copia)", manteniendo unicidad estricta en PostgreSQL
-- tanto dentro de cada curso como en Mi biblioteca (curso_id IS NULL).

DROP INDEX IF EXISTS recurso_titulo_docente_activo;

CREATE UNIQUE INDEX recurso_titulo_biblioteca_activo
    ON recurso_educativo (docente_usuario_id, lower(btrim(titulo)))
    WHERE tipo = 'ACTIVIDAD' AND estado <> 'ELIMINADA' AND curso_id IS NULL;

CREATE UNIQUE INDEX ux_actividad_curso_titulo_activo
    ON recurso_educativo (curso_id, lower(btrim(titulo)))
    WHERE tipo = 'ACTIVIDAD' AND estado <> 'ELIMINADA' AND curso_id IS NOT NULL;
