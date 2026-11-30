-- Duración del curso y selección de anatomía (modelo en revisión técnica, no aprobado anatómicamente).
-- Los cursos existentes se conservan: las columnas nuevas admiten NULL hasta que el docente las complete.

CREATE TABLE modelo_anatomico (
    id uuid PRIMARY KEY,
    unidad_id uuid NOT NULL REFERENCES unidad_anatomica (id),
    ruta_privada varchar(500) NOT NULL,
    formato varchar(10) NOT NULL,
    autor varchar(200) NOT NULL,
    licencia varchar(200) NOT NULL,
    version_activo varchar(80) NOT NULL,
    bytes bigint NOT NULL,
    sha256 char(64) NOT NULL,
    estado varchar(20) NOT NULL,
    CONSTRAINT ck_modelo_formato CHECK (formato IN ('GLB', 'GLTF')),
    CONSTRAINT ck_modelo_bytes CHECK (bytes > 0),
    CONSTRAINT ck_modelo_estado CHECK (estado IN ('EN_REVISION', 'DISPONIBLE', 'RETIRADO')),
    CONSTRAINT ux_modelo_unidad_version UNIQUE (unidad_id, version_activo)
);
CREATE INDEX ix_modelo_unidad_estado ON modelo_anatomico (unidad_id, estado);

CREATE TABLE estructura_anatomica (
    id uuid PRIMARY KEY,
    modelo_id uuid NOT NULL REFERENCES modelo_anatomico (id),
    mesh_key varchar(180) NOT NULL,
    nombre varchar(160) NOT NULL,
    funcion text,
    datos_clave text,
    orden integer NOT NULL,
    CONSTRAINT ck_estructura_orden CHECK (orden >= 0),
    CONSTRAINT ux_estructura_modelo_mesh UNIQUE (modelo_id, mesh_key)
);
CREATE INDEX ix_estructura_modelo_orden ON estructura_anatomica (modelo_id, orden);

ALTER TABLE curso
    ADD COLUMN duracion_semanas integer,
    ADD COLUMN unidad_id uuid REFERENCES unidad_anatomica (id),
    ADD COLUMN modelo_id uuid REFERENCES modelo_anatomico (id),
    ADD CONSTRAINT ck_curso_duracion CHECK (duracion_semanas IS NULL OR duracion_semanas BETWEEN 1 AND 104),
    ADD CONSTRAINT ck_curso_modelo_unidad CHECK (modelo_id IS NULL OR unidad_id IS NOT NULL);
CREATE INDEX ix_curso_unidad ON curso (unidad_id);
CREATE INDEX ix_curso_modelo ON curso (modelo_id);

CREATE TABLE curso_estructura (
    curso_id uuid NOT NULL REFERENCES curso (id),
    estructura_id uuid NOT NULL REFERENCES estructura_anatomica (id),
    PRIMARY KEY (curso_id, estructura_id)
);
CREATE INDEX ix_curso_estructura_estructura ON curso_estructura (estructura_id);

-- Semilla: metadatos reales del manifiesto (organId ojo-derecho, modelVersion 1.0.1-review).
INSERT INTO modelo_anatomico (id, unidad_id, ruta_privada, formato, autor, licencia, version_activo, bytes, sha256, estado)
SELECT '00000000-0000-0000-0000-000000000101', u.id, 'exports/anatomix-eye-v1-review2.glb', 'GLB',
       'Human Reference Atlas / HuBMAP; geometría propia ANATOMIX (nervio óptico)',
       'CC BY 4.0 (HRA); nervio óptico propio con revisión de distribución pendiente',
       '1.0.1-review', 12251328, '87d5fb52d4ee8b25e6f03ddabe1683a69da9111170017844a305e92dcc0608f9', 'EN_REVISION'
FROM unidad_anatomica u
WHERE u.id = '00000000-0000-0000-0000-000000000001';

INSERT INTO estructura_anatomica (id, modelo_id, mesh_key, nombre, orden)
SELECT v.id::uuid, '00000000-0000-0000-0000-000000000101', v.mesh_key, v.nombre, v.orden
FROM (VALUES
    ('00000000-0000-0000-0000-000000000201', 'esclerotica', 'Esclerótica', 0),
    ('00000000-0000-0000-0000-000000000202', 'cornea', 'Córnea', 1),
    ('00000000-0000-0000-0000-000000000203', 'iris', 'Iris', 2),
    ('00000000-0000-0000-0000-000000000204', 'cristalino', 'Cristalino', 3),
    ('00000000-0000-0000-0000-000000000205', 'retina', 'Retina', 4),
    ('00000000-0000-0000-0000-000000000206', 'coroides', 'Coroides', 5),
    ('00000000-0000-0000-0000-000000000207', 'humor_vitreo', 'Humor vítreo', 6),
    ('00000000-0000-0000-0000-000000000208', 'humor_acuoso', 'Humor acuoso', 7),
    ('00000000-0000-0000-0000-000000000209', 'cuerpo_ciliar', 'Cuerpo ciliar', 8),
    ('00000000-0000-0000-0000-000000000210', 'procesos_ciliares', 'Procesos ciliares', 9),
    ('00000000-0000-0000-0000-000000000211', 'ligamentos_suspensorios', 'Ligamentos suspensorios', 10),
    ('00000000-0000-0000-0000-000000000212', 'disco_optico', 'Disco óptico', 11),
    ('00000000-0000-0000-0000-000000000213', 'macula', 'Mácula', 12),
    ('00000000-0000-0000-0000-000000000214', 'fovea', 'Fóvea', 13),
    ('00000000-0000-0000-0000-000000000215', 'limbo', 'Limbo', 14),
    ('00000000-0000-0000-0000-000000000216', 'nervio_optico', 'Nervio óptico', 15)
) AS v (id, mesh_key, nombre, orden)
WHERE EXISTS (SELECT 1 FROM modelo_anatomico WHERE id = '00000000-0000-0000-0000-000000000101');
