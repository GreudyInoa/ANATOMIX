-- V16: Optimización de consultas paginadas e índices de soporte, más vista de solo lectura para auditoría consolidada.

CREATE INDEX ix_recurso_educativo_papelera_admin
    ON recurso_educativo (eliminado_en DESC, id ASC)
    WHERE estado = 'ELIMINADA' AND curso_id IS NULL;

CREATE INDEX ix_recurso_educativo_videos_publicados
    ON recurso_educativo (actualizado_en DESC, id ASC)
    WHERE tipo = 'VIDEO_GENERAL' AND estado = 'PUBLICADA';

CREATE INDEX ix_recurso_educativo_ficha_curso_pub
    ON recurso_educativo (curso_id, actualizado_en DESC, id ASC)
    WHERE tipo = 'FICHA_ASIGNADA' AND estado = 'PUBLICADA';

CREATE INDEX ix_solicitud_docente_decididas
    ON solicitud_docente (decidido_en DESC, id ASC)
    WHERE decidido_en IS NOT NULL;

CREATE INDEX ix_auditoria_recuperacion_fecha
    ON auditoria_recuperacion_admin (recuperado_en DESC, id ASC);

CREATE INDEX ix_auditoria_admin_recurso_id
    ON auditoria_admin (recurso_tipo, recurso_id)
    WHERE recurso_id IS NOT NULL;

-- Vista de solo lectura que consolida las cuatro fuentes de auditoría en PostgreSQL
-- para permitir filtrado, ordenamiento global y paginación real sin cargar tablas completas en memoria.
CREATE VIEW v_auditoria_consolidada AS
SELECT
    aa.id AS id,
    aa.ocurrido_en AS ocurrido_en,
    aa.actor_usuario_id AS actor_id,
    CAST(u.nombre AS varchar(160)) AS actor_nombre,
    CAST(aa.actor_sistema AS varchar(140)) AS actor_sistema,
    CAST(aa.accion AS varchar(50)) AS accion,
    CAST(aa.recurso_tipo AS varchar(40)) AS recurso_tipo,
    aa.recurso_id AS recurso_id,
    CAST(aa.recurso_nombre AS varchar(400)) AS recurso_nombre,
    CAST(aa.estado_anterior AS varchar(40)) AS estado_anterior,
    CAST(aa.estado_nuevo AS varchar(40)) AS estado_nuevo,
    CAST(aa.observacion AS varchar(2000)) AS observacion,
    CAST('AUDITORIA_ADMIN' AS varchar(40)) AS fuente
FROM auditoria_admin aa
LEFT JOIN usuario u ON u.id = aa.actor_usuario_id

UNION ALL

SELECT
    s.id AS id,
    s.decidido_en AS ocurrido_en,
    s.decidido_por AS actor_id,
    CAST(rev.nombre AS varchar(160)) AS actor_nombre,
    CAST(NULL AS varchar(140)) AS actor_sistema,
    CAST(
        CASE s.estado
            WHEN 'APROBADA' THEN 'SOLICITUD_APROBADA'
            WHEN 'RECHAZADA' THEN 'SOLICITUD_RECHAZADA'
            WHEN 'CORRECCION_SOLICITADA' THEN 'SOLICITUD_CORRECCION'
            ELSE 'SOLICITUD_DECISION'
        END AS varchar(50)
    ) AS accion,
    CAST('SOLICITUD_DOCENTE' AS varchar(40)) AS recurso_tipo,
    s.id AS recurso_id,
    CAST(
        CASE
            WHEN sol.nombre IS NOT NULL THEN sol.nombre || ' · ' || s.institucion
            ELSE s.institucion
        END AS varchar(400)
    ) AS recurso_nombre,
    CAST('PENDIENTE' AS varchar(40)) AS estado_anterior,
    CAST(s.estado AS varchar(40)) AS estado_nuevo,
    CAST(s.motivo_decision AS varchar(2000)) AS observacion,
    CAST('SOLICITUD_DOCENTE' AS varchar(40)) AS fuente
FROM solicitud_docente s
LEFT JOIN usuario rev ON rev.id = s.decidido_por
LEFT JOIN usuario sol ON sol.id = s.solicitante_id
WHERE s.decidido_en IS NOT NULL
  AND NOT EXISTS (
      SELECT 1
      FROM auditoria_admin aa
      WHERE aa.recurso_tipo = 'SOLICITUD_DOCENTE'
        AND aa.recurso_id = s.id
  )

UNION ALL

SELECT
    r.id AS id,
    r.recuperado_en AS ocurrido_en,
    r.usuario_id AS actor_id,
    CAST(af.nombre AS varchar(160)) AS actor_nombre,
    CAST('CLI local (' || r.operador || ')' AS varchar(140)) AS actor_sistema,
    CAST('RECUPERACION_ADMIN' AS varchar(50)) AS accion,
    CAST('CUENTA_ADMIN' AS varchar(40)) AS recurso_tipo,
    r.usuario_id AS recurso_id,
    CAST(COALESCE(af.email_normalizado, 'Cuenta administrativa') AS varchar(400)) AS recurso_nombre,
    CAST(NULL AS varchar(40)) AS estado_anterior,
    CAST('SESIONES_ROTADAS' AS varchar(40)) AS estado_nuevo,
    CAST('Recuperación local ejecutada por operador autorizado.' AS varchar(2000)) AS observacion,
    CAST('AUDITORIA_RECUPERACION' AS varchar(40)) AS fuente
FROM auditoria_recuperacion_admin r
LEFT JOIN usuario af ON af.id = r.usuario_id

UNION ALL

SELECT
    p.id AS id,
    p.ocurrido_en AS ocurrido_en,
    p.actor_usuario_id AS actor_id,
    CAST(act.nombre AS varchar(160)) AS actor_nombre,
    CAST(p.actor_sistema AS varchar(140)) AS actor_sistema,
    CAST(p.accion AS varchar(50)) AS accion,
    CAST('PAPELERA_CURSO' AS varchar(40)) AS recurso_tipo,
    p.curso_id AS recurso_id,
    CAST(p.curso_nombre AS varchar(400)) AS recurso_nombre,
    CAST(NULL AS varchar(40)) AS estado_anterior,
    CAST(p.accion AS varchar(40)) AS estado_nuevo,
    CAST(p.detalle AS varchar(2000)) AS observacion,
    CAST('AUDITORIA_PAPELERA_CURSO' AS varchar(40)) AS fuente
FROM auditoria_papelera_curso p
LEFT JOIN usuario act ON act.id = p.actor_usuario_id;
