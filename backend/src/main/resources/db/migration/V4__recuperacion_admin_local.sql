-- Recuperación administrativa local: época de sesión (invalida sesiones previas) y auditoría persistente.
-- La auditoría no almacena contraseñas, hashes, tokens ni secretos.
ALTER TABLE usuario ADD COLUMN epoca_sesion bigint NOT NULL DEFAULT 0;

CREATE TABLE auditoria_recuperacion_admin (
    id uuid PRIMARY KEY,
    usuario_id uuid NOT NULL REFERENCES usuario (id),
    operador varchar(120) NOT NULL,
    recuperado_en timestamp with time zone NOT NULL,
    CONSTRAINT ck_auditoria_recuperacion_operador CHECK (length(btrim(operador)) > 0)
);

CREATE INDEX ix_auditoria_recuperacion_usuario ON auditoria_recuperacion_admin (usuario_id, recuperado_en DESC);
