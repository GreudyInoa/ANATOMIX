#!/bin/sh
# Se ejecuta únicamente al inicializar el volumen vacío de este proyecto.
(
    set -eu
    psql --username postgres --dbname anatomix --set ON_ERROR_STOP=1 <<'SQL'
\getenv app_secret ANATOMIX_DB_PASSWORD
CREATE ROLE anatomix_app LOGIN PASSWORD :'app_secret';
GRANT CONNECT ON DATABASE anatomix TO anatomix_app;
GRANT USAGE, CREATE ON SCHEMA public TO anatomix_app;
SQL
)
