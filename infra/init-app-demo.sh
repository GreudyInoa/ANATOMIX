#!/bin/sh
# Se ejecuta unicamente al inicializar el volumen vacio del entorno de demostracion academica.
(
    set -eu
    psql --username postgres --dbname anatomix_demo --set ON_ERROR_STOP=1 <<'SQL'
\getenv app_secret ANATOMIX_DEMO_DB_PASSWORD
CREATE ROLE anatomix_app LOGIN PASSWORD :'app_secret';
GRANT CONNECT ON DATABASE anatomix_demo TO anatomix_app;
GRANT USAGE, CREATE ON SCHEMA public TO anatomix_app;
SQL
)
