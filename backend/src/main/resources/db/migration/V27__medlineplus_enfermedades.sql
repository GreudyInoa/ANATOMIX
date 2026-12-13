ALTER TABLE enfermedad_anatomica ADD COLUMN medlineplus_id varchar(32);
ALTER TABLE enfermedad_anatomica ADD COLUMN nombre varchar(220);
ALTER TABLE enfermedad_anatomica ADD COLUMN resumen text;
ALTER TABLE enfermedad_anatomica ADD COLUMN url_fuente varchar(500);
ALTER TABLE enfermedad_anatomica ADD COLUMN consultado_en timestamptz;
CREATE UNIQUE INDEX uq_enfermedad_medlineplus_id ON enfermedad_anatomica (medlineplus_id) WHERE medlineplus_id IS NOT NULL;
