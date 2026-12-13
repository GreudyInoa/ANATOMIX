<div align="center">
  <img src="frontend/src/assets/portada/isotipo-anatomix.svg" alt="Logo oficial de ANATOMIX" width="80" />
  <h1>ANATOMIX</h1>
  <p><strong>Plataforma educativa de anatomía humana en 3D</strong></p>
  <p>Proyecto académico individual — Desarrollo de Software Web II (Ingeniería en Informática)</p>
  <p>
    <img src="https://img.shields.io/badge/Java-21-007396?style=flat-square" alt="Java 21" />
    <img src="https://img.shields.io/badge/Spring%20Boot-3.5-6DB33F?style=flat-square" alt="Spring Boot 3.5" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square" alt="TypeScript 6" />
    <img src="https://img.shields.io/badge/Three.js-R3F-000000?style=flat-square" alt="Three.js y React Three Fiber" />
    <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?style=flat-square" alt="PostgreSQL 17" />
    <img src="https://img.shields.io/badge/MongoDB-8.0-47A248?style=flat-square" alt="MongoDB 8.0" />
  </p>
</div>

## Sobre ANATOMIX

ANATOMIX es una plataforma web educativa diseñada para apoyar el aprendizaje de anatomía humana en estudiantes de **1.º medio en Chile**. Combina un explorador anatómico interactivo en 3D con cursos privados, materiales multimedia, prácticas guiadas, exámenes finales, apuntes personales y fichas educativas asignadas por docentes.

Esta primera entrega está enfocada íntegramente en la unidad del **ojo humano** y prioriza la experiencia funcional de escritorio.

## Capturas de la aplicación

<p align="center">
  <img src="docs/images/portada-desktop.png" alt="Portada principal de ANATOMIX" width="100%" />
  <br />
  <sub>Portada principal</sub>
</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/catalogo-desktop.png" alt="Catálogo anatómico de ANATOMIX" width="100%" /><br />
      <sub>Catálogo anatómico</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/explorador-desktop.png" alt="Explorador anatómico 3D del ojo humano" width="100%" /><br />
      <sub>Explorador 3D del ojo humano</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/mis-cursos-desktop.png" alt="Vista Mis cursos privados" width="100%" /><br />
      <sub>Mis cursos privados</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/mis-apuntes-desktop.png" alt="Vista Mis apuntes personales" width="100%" /><br />
      <sub>Mis apuntes personales</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/panel-docente-desktop.png" alt="Vista general del panel docente" width="100%" /><br />
      <sub>Vista general docente</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/panel-admin-desktop.png" alt="Vista general del panel administrativo" width="100%" /><br />
      <sub>Vista general administrativa</sub>
    </td>
  </tr>
</table>

## Diseño y prototipado en Figma

- **Prototipo oficial:** [ANATOMIX · Prototipo UX/UI V1 · Desktop y Móvil](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX-%C2%B7-Prototipo-UX-UI-V1-%C2%B7-Desktop---M%C3%B3vil?node-id=3-2&t=dg39LhaA68KPAAmR-1)

El prototipo incluye maquetas tanto de escritorio como móviles. Las pantallas móviles fueron diseñadas en Figma, pero su implementación funcional quedó pendiente para una iteración posterior.

## Funcionalidades principales

| Perfil | Capacidades principales |
|---|---|
| **Visitante** | Consulta de portada pública, catálogo anatómico y registro de cuenta estudiantil. |
| **Estudiante** | Exploración 3D interactiva del ojo humano (rotación, zoom, capas, corte anatómico, aislamiento y transparencia), inscripción a cursos privados por código o enlace, consulta de materiales y videos, práctica integrada, examen final con temporizador, apuntes personales privados con papelera y lectura de fichas asignadas por su docente. |
| **Docente** | Solicitud de acceso docente con respaldo, creación y gestión completa de cursos privados, biblioteca de actividades reutilizables, configuración de prácticas y examen final, invitaciones, papelera de cursos con restauración, seguimiento de estudiantes y gestión completa de fichas educativas asignadas con historial de cambios. |
| **Administrador** | Revisión, aprobación o rechazo de solicitudes docentes, consulta de usuarios, revisión del catálogo anatómico y seguimiento de auditoría operativa. |

La plataforma registra además eventos técnicos de exploración 3D en MongoDB de forma desacoplada, manteniendo la operación normal de la aplicación y de PostgreSQL incluso si el servicio documental no se encuentra disponible.

## Tecnologías

- **Backend:** Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Spring Data MongoDB y Flyway.
- **Frontend:** React 19, TypeScript, Tailwind CSS, Three.js y React Three Fiber.
- **Bases de datos e infraestructura:** PostgreSQL 17, MongoDB 8.0 y Docker Compose.

## Estructura del repositorio

```text
ANATOMIX/
├── assets/     Modelo anatómico 3D protegido (Eye V1, manifiesto, procedencia y licencias)
├── backend/    API REST en Spring Boot, migraciones Flyway, pruebas automatizadas y Maven Wrapper
├── frontend/   Aplicación web en React, TypeScript y visor 3D
├── infra/      Docker Compose (PostgreSQL y MongoDB), script de inicialización y variables de ejemplo
├── docs/       Documentación académica, diagramas de bases de datos y capturas
├── design/     Referencias del prototipo y procedencia de activos 3D
└── README.md
```

## Instalación y ejecución rápida con Docker Compose (recomendado para evaluación)

ANATOMIX ofrece cuatro modos de ejecución independientes y compatibles entre sí:

| Modo | Archivo Compose / comando | Acceso web | Bases de datos y volúmenes |
|---|---|---|---|
| **1. Demostración completamente dockerizada** | `infra/compose.app.demo.yaml` + `infra/.env.app.demo` | `http://localhost:8090` | Aisladas en red interna (`anatomix_demo`, `demo_*_data`), carga explícita vía `demo-init` |
| **2. Aplicación completamente dockerizada (sin datos ficticios)** | `infra/compose.app.yaml` + `infra/.env.app` | `http://localhost:8088` | Aisladas en red interna (`anatomix`, `app_*_data`), base vacía |
| **3. Desarrollo habitual (ejecución local)** | `infra/compose.yaml` + `backend/` + `frontend/` | `http://localhost:5173` (API `127.0.0.1:8080`) | `anatomix-i12` (`55432`/`57017`, `postgres_data`, `mongodb_data`) |
| **4. Demostración con ejecución local** | `infra/compose.demo.yaml` + `backend/` (`--spring.profiles.active=demo`) + `frontend/` | `http://localhost:5173` (API `127.0.0.1:8080`) | `anatomix-demo` (`55433`/`57018`, `postgres_demo_data`, `mongodb_demo_data`) |

Los modos **1 y 2** permiten ejecutar los cuatro componentes (**Frontend React/Nginx**, **Backend Spring Boot**, **PostgreSQL 17.12** y **MongoDB 8.0**) sin instalar Java, Maven ni Node.js en el equipo anfitrión (solo requieren **Docker Desktop** o Docker Engine con Docker Compose v2).

### Opción A — Demostración académica completa en Docker (`infra/compose.app.demo.yaml`)

Incluye redes internas aisladas (`demo_edge` y `demo_datos` interna), volúmenes propios (`demo_postgres_data`, `demo_mongodb_data`, `demo_materiales_data`) y expone únicamente el proxy Nginx en `127.0.0.1:8090` (sin exponer bases de datos ni backend al exterior y sin alterar las bases habituales de desarrollo).

1. **Clonar el repositorio y copiar variables de entorno** (excluido de Git):

```powershell
git clone https://github.com/GreudyInoa/ANATOMIX.git
cd ANATOMIX
Copy-Item infra\.env.app.demo.example infra\.env.app.demo
```

Completa en `infra/.env.app.demo` tus claves locales propias para `ANATOMIX_DEMO_PG_PASSWORD`, `ANATOMIX_DEMO_DB_PASSWORD`, `ANATOMIX_DEMO_MONGO_ROOT_PASSWORD` y `ANATOMIX_DEMO_MONGO_APP_PASSWORD`.

2. **Construir e iniciar los cuatro servicios** (no inserta datos ficticios automáticamente):

```powershell
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml up -d --build --wait
```

3. **Inicializar explícitamente los datos de demostración** (comando de un solo uso `demo-init` con contraseñas suministradas solo en tiempo de ejecución; si omites `ANATOMIX_DEMO_PASSWORD_COMUN`, el proceso solicitará cada clave de forma oculta en consola):

```powershell
$env:ANATOMIX_DEMO_SEED_HABILITADA="SI"
$env:ANATOMIX_DEMO_PASSWORD_COMUN="<tu-clave-demo-minimo-12-caracteres>"
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml --profile init run --rm -e ANATOMIX_DEMO_SEED_HABILITADA -e ANATOMIX_DEMO_PASSWORD_COMUN demo-init
Remove-Item Env:ANATOMIX_DEMO_SEED_HABILITADA, Env:ANATOMIX_DEMO_PASSWORD_COMUN
```

*(Opcional en Windows/PowerShell: el script auxiliar `.\infra\iniciar-demo.ps1 -InicializarDemo` ejecuta los pasos 2 y 3 sin ocultar errores, sin crear claves predeterminadas y sin borrar datos).*

4. **Acceder en el navegador:** abre `http://localhost:8090/login` e inicia sesión con las cuentas ficticias `@demo.anatomix.cl` listadas en la sección de demostración más abajo. Swagger UI queda disponible para `ADMIN` en `http://localhost:8090/swagger-ui/index.html`.

### Opción B — Aplicación completa sin datos ficticios (`infra/compose.app.yaml`)

Usa el proyecto `anatomix-app`, volúmenes propios (`app_postgres_data`, `app_mongodb_data`, `app_materiales_data`) y expone únicamente `127.0.0.1:8088`:

```powershell
Copy-Item infra\.env.app.example infra\.env.app
# Completa ANATOMIX_PG_PASSWORD, ANATOMIX_DB_PASSWORD, ANATOMIX_MONGO_ROOT_PASSWORD y ANATOMIX_MONGO_APP_PASSWORD
docker compose --env-file infra/.env.app -f infra/compose.app.yaml up -d --build --wait
```

Para crear la primera cuenta administrativa en este entorno normal:

```powershell
$env:ANATOMIX_ADMIN_EMAIL="admin@institucion.cl"
$env:ANATOMIX_ADMIN_PASSWORD="<clave-segura-minimo-12-caracteres>"
docker compose --env-file infra/.env.app -f infra/compose.app.yaml run --rm -e ANATOMIX_ADMIN_EMAIL -e ANATOMIX_ADMIN_PASSWORD backend provisionar-admin
Remove-Item Env:ANATOMIX_ADMIN_EMAIL, Env:ANATOMIX_ADMIN_PASSWORD
```

### Operación diaria de los entornos Docker (sin perder datos)

```powershell
# Verificar estado y healthchecks
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml ps

# Consultar logs (agrega el nombre de servicio: backend-demo, frontend-demo, postgres-demo, mongodb-demo)
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml logs -f --tail 100

# Detener conservando todos los volúmenes y materiales (no usar down -v si deseas conservar datos)
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml stop

# Reiniciar sin reconstruir ni perder datos
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml up -d --wait

# Volver al entorno habitual de desarrollo local (infra/compose.yaml en 55432/57017, backend 8080, Vite 5173)
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml stop
docker compose -f infra/compose.yaml up -d --wait
```

> **Sesiones en memoria al reiniciar el backend:** ANATOMIX gestiona las sesiones HTTP en la memoria del servidor Spring Boot (sin almacén externo de sesiones). Al detener, reiniciar o recrear el contenedor `backend`/`backend-demo`, todos los datos persistidos en PostgreSQL, MongoDB y volúmenes de materiales se conservan íntegros, pero las personas conectadas deberán iniciar sesión nuevamente.

> **Tiempos reales medidos y alcance (Windows + Docker Desktop, Prompt 071):** descarga de 4 imágenes base (`eclipse-temurin:21-jdk-alpine`, `eclipse-temurin:21-jre-alpine`, `node:24-alpine`, `nginxinc/nginx-unprivileged:1.27-alpine`) **33,56 s** (`postgres:17.12-alpine` y `mongo:8.0` ya estaban en caché local); construcción inicial backend (incluyendo descarga de Maven Wrapper y dependencias) **~75 s**; construcción inicial frontend (`npm ci` 23,0 s + `npm run build` 23,8 s + empaquetado Nginx) **56,27 s**; arranque de los 4 servicios hasta `healthy` con imágenes construidas **32,76 s** (demo) / **34,32 s** (normal); inicialización explícita `demo-init` **15,53 s** (2.ª corrida idempotente **13,11 s**). Total medido en esas condiciones: **~213 s (~3 min 33 s)** con 2 imágenes de BD ya cacheadas y **48,29 s** con imágenes ya construidas. **Limitaciones conocidas:** en una instalación sin ninguna caché previa debe sumarse la descarga de red de `postgres:17.12-alpine` y `mongo:8.0`; la adaptación móvil permanece pendiente para una iteración posterior; y el frontend mantiene errores preexistentes de ESLint/Vitest documentados fuera del alcance de la dockerización (`npm run build` compila limpio).

## Instalación y ejecución local de desarrollo (sin contenerizar backend/frontend)

### Requisitos previos

- JDK 21.
- Node.js 24+ y npm 11+.
- Docker Desktop (o Docker Engine con Docker Compose v2).

### 1. Clonar el repositorio

```powershell
git clone https://github.com/GreudyInoa/ANATOMIX.git
cd ANATOMIX
```

### 2. Configurar las variables de entorno

Copia el archivo de ejemplo a `infra/.env` (excluido de Git) y asigna contraseñas seguras propias para PostgreSQL y MongoDB:

```powershell
Copy-Item infra\.env.example infra\.env
```

Docker Compose lee `infra/.env` automáticamente al estar en la misma carpeta que `infra/compose.yaml`, y el backend de Spring Boot lo importa desde `../infra/.env` cuando se ejecuta dentro de `backend/`. El modelo 3D ya viene incluido en `assets/models/eye-v1/` (protegido por autenticación en el backend; `ANATOMIX_EYE_MODEL_DIR` solo es necesario si deseas usar otra ruta).

### 3. Levantar PostgreSQL y MongoDB

Desde la raíz del repositorio, inicia ambos servicios y espera a que pasen sus comprobaciones de salud:

```powershell
docker compose -f infra/compose.yaml up -d --wait
```

PostgreSQL quedará disponible en `127.0.0.1:55432` y MongoDB en `127.0.0.1:57017` (inicializado con usuario de aplicación de privilegio mínimo e índices creados).

### 4. Compilar y ejecutar el backend

Desde la carpeta `backend/`, compila el proyecto e inicia el servidor (las migraciones Flyway se aplican automáticamente al arrancar y el backend carga automáticamente el modelo 3D desde `assets/models/eye-v1/`):

```powershell
cd backend
.\mvnw.cmd package -DskipTests
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar
```

La API quedará operativa en `http://127.0.0.1:8080`.

### 5. Ejecutar el frontend

En una segunda terminal, instala las dependencias e inicia la interfaz web:

```powershell
cd frontend
npm ci
npm run dev
```

### 6. Acceder a la aplicación

Abre `http://localhost:5173` en tu navegador.

## Creación de cuentas

ANATOMIX no incluye cuentas ni contraseñas administrativas predeterminadas.

- **Administrador:** crea la primera cuenta administrativa desde `backend/` con el comando seguro de un solo uso `provisionar-admin`, definiendo las credenciales temporalmente en la terminal y eliminándolas al finalizar (contraseña mínima de 12 caracteres):

```powershell
cd backend
$env:ANATOMIX_ADMIN_EMAIL="admin@institucion.cl"
$env:ANATOMIX_ADMIN_PASSWORD="<clave-segura-minimo-12-caracteres>"
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar provisionar-admin
Remove-Item Env:ANATOMIX_ADMIN_EMAIL, Env:ANATOMIX_ADMIN_PASSWORD
```

- **Estudiante:** se registra directamente desde `/registro` en la interfaz web.
- **Docente:** se registra como estudiante, envía su solicitud desde el panel docente y espera la aprobación del administrador para habilitar sus herramientas docentes sobre la misma cuenta.

Para emergencias de acceso administrativo local existe además el comando interactivo auditado `recuperar-admin`.

## Documentación OpenAPI y Swagger UI

La especificación OpenAPI 3.1 y la interfaz interactiva Swagger UI están disponibles para desarrollo y demostración académica, **restringidas estrictamente al rol `ADMIN`** y **deshabilitadas por defecto en producción** (`application-prod.properties`).

- **Swagger UI (vía frontend en desarrollo):** `http://localhost:5173/swagger-ui/index.html` (o `/swagger-ui.html`)
- **Swagger UI (directo al backend):** `http://127.0.0.1:8080/swagger-ui/index.html`
- **Documento OpenAPI JSON:** `/v3/api-docs`

### Uso seguro con sesión y CSRF

1. Inicia sesión en `http://localhost:5173/login` con una cuenta con autoridad `ADMIN`. El navegador guarda la cookie HttpOnly `JSESSIONID` y la envía automáticamente en peticiones al mismo origen.
2. Abre `http://localhost:5173/swagger-ui/index.html`.
3. Las consultas `GET` autorizadas se ejecutan directamente con **Execute** sin copiar cookies ni credenciales.
4. Para probar operaciones de escritura (`POST`, `PUT`, `PATCH`, `DELETE`): ejecuta `GET /api/auth/csrf` dentro de Swagger UI, copia únicamente el campo `token`, abre **Authorize** e ingrésalo en `csrf (X-CSRF-TOKEN)` (se mantiene solo en memoria; no se persiste en `localStorage`). Renueva el token tras cualquier `login` o `logout`.

### Activar o desactivar la documentación

Controlada explícitamente mediante variables de entorno:

- `ANATOMIX_OPENAPI_ENABLED` (`true` en desarrollo, `false` en perfil `prod`)
- `ANATOMIX_SWAGGER_UI_ENABLED` (`true` en desarrollo, `false` en perfil `prod`)

## Entorno seguro de demostración académica

ANATOMIX incluye un entorno de demostración académica **independiente, deshabilitado por defecto y prohibido en producción (`prod`)** que permite evaluar todos los roles y flujos de la unidad del ojo humano sin alterar las bases de datos habituales de desarrollo (`anatomix`).

> [!WARNING]
> Las cuentas ficticias `@demo.anatomix.cl` y la variable de conveniencia `ANATOMIX_DEMO_PASSWORD_COMUN` están diseñadas **exclusivamente para demostración académica local** (`127.0.0.1` / `localhost`). **Nunca deben utilizarse en producción ni en entornos compartidos o expuestos públicamente.**

- **Aislamiento de infraestructura y conexión real:** utiliza un proyecto Docker Compose propio (`infra/compose.demo.yaml`, proyecto `anatomix-demo`), volúmenes separados (`postgres_demo_data` y `mongodb_demo_data`), puertos vinculados exclusivamente a `127.0.0.1` (`127.0.0.1:55433` y `127.0.0.1:57018`), bases de datos dedicadas (`anatomix_demo`) y carpeta separada de archivos adjuntos (`backend/uploads/materiales-cursos-demo`). En tiempo de ejecución verifica sobre las conexiones activas que tanto el host (`localhost`/`127.0.0.1`) como el nombre real de la base (`*_demo`, distinto de `anatomix`) correspondan al entorno aislado, no solo el nombre del perfil Spring.
- **Activación explícita y salvaguardas:** el arranque normal del servidor nunca inserta datos ficticios. La carga exige ejecutar el comando CLI de un solo uso `inicializar-demo` con perfil `--spring.profiles.active=demo` y `ANATOMIX_DEMO_SEED_HABILITADA=SI`. La siembra aislada exige purga pausada durante su ejecución; el servicio demo normal mantiene la purga automática activa. Swagger UI sigue restringido a `ADMIN`.
- **Idempotencia, recuperación parcial y no sobrescritura:** si el comando se ejecuta más de una vez o se reanuda tras una interrupción parcial, converge los recursos pendientes a su estado objetivo sin duplicar registros, sin sobrescribir usuarios ni contraseñas existentes y sin realizar eliminaciones masivas.

### 1. Configurar variables del entorno de demostración

Desde la raíz del repositorio (`ANATOMIX/`), copia la plantilla de ejemplo a `infra/.env.demo` (excluido de Git) y asigna contraseñas locales propias para PostgreSQL y MongoDB demo:

```powershell
Copy-Item infra\.env.demo.example infra\.env.demo
```

Completa en `infra/.env.demo` las claves `ANATOMIX_DEMO_PG_PASSWORD`, `ANATOMIX_DEMO_DB_PASSWORD`, `ANATOMIX_DEMO_MONGO_ROOT_PASSWORD` y `ANATOMIX_DEMO_MONGO_APP_PASSWORD` antes de continuar.

### 2. Iniciar las bases de datos de demostración

Desde la raíz del repositorio (`ANATOMIX/`):

```powershell
docker compose --env-file infra/.env.demo -f infra/compose.demo.yaml up -d --wait
```

*(Las bases habituales de desarrollo en `55432`/`57017` pueden permanecer encendidas sin conflicto, ya que la demo usa `55433`/`57018` y volúmenes propios).*

### 3. Compilar el backend y suministrar contraseñas de demostración

> **Evitar conflictos con el puerto `8080` y el JAR en Windows:** tanto el backend habitual como el backend demo utilizan por defecto `127.0.0.1:8080` (para que el proxy de Vite en `http://localhost:5173` funcione directamente sin editar configuración) y comparten `backend/target/anatomix-backend-0.0.1-SNAPSHOT.jar`. Si tienes el backend habitual en ejecución, detenlo primero con `Ctrl + C` antes de compilar e iniciar el modo demostración.

No existen contraseñas predeterminadas en el código ni en Git. Desde la raíz del repositorio, entra a `backend/` y define contraseñas individuales por cuenta (`ANATOMIX_DEMO_ADMIN_PASSWORD`, `ANATOMIX_DEMO_DOCENTE_PASSWORD`, `ANATOMIX_DEMO_ESTUDIANTE_1_PASSWORD`, `ANATOMIX_DEMO_ESTUDIANTE_2_PASSWORD`, `ANATOMIX_DEMO_SOLICITANTE_PASSWORD`) o una contraseña temporal común exclusivamente para el entorno demo local (`ANATOMIX_DEMO_PASSWORD_COMUN`, mínimo 12 caracteres), o bien omite las variables para ingresarlas de forma oculta en una consola interactiva:

```powershell
cd backend
.\mvnw.cmd package -DskipTests
$env:ANATOMIX_DEMO_SEED_HABILITADA="SI"
$env:ANATOMIX_DEMO_PASSWORD_COMUN="<tu-clave-demo-minimo-12-caracteres>"
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar inicializar-demo --spring.profiles.active=demo
Remove-Item Env:ANATOMIX_DEMO_SEED_HABILITADA, Env:ANATOMIX_DEMO_PASSWORD_COMUN
```

El comando aplica Flyway (`V1–V16`) sobre `anatomix_demo`, crea las cuentas mediante BCrypt y los servicios reales del dominio, imprime en consola el código de invitación vigente del curso publicado (sin mostrar contraseñas) y finaliza sin abrir puertos.

### 4. Iniciar backend y frontend en modo demostración

En la misma terminal ubicada en `backend/` (con el puerto `8080` libre):

```powershell
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar --spring.profiles.active=demo
```

En una segunda terminal, desde la raíz del repositorio (`ANATOMIX/`) —si Vite no estaba ya en ejecución—:

```powershell
cd frontend
npm ci
npm run dev
```

Abre `http://localhost:5173/login` en tu navegador.

### 5. Cuentas ficticias disponibles para evaluación

Todas las cuentas usan correos ficticios en `@demo.anatomix.cl` con la contraseña establecida por el evaluador en el paso 3:

| Perfil | Correo ficticio | Roles | Acceso en `/login` y recorrido sugerido |
|---|---|---|---|
| **Administrador** | `admin.demo@demo.anatomix.cl` | `ADMIN` | Ingresar en `/login` → `/admin`: solicitudes docentes (1 pendiente con comprobante PNG de prueba y 1 aprobada), usuarios, catálogo anatómico, auditoría real y `/swagger-ui/index.html`. |
| **Docente aprobado** | `docente.demo@demo.anatomix.cl` | `ESTUDIANTE`, `DOCENTE` | Seleccionar pestaña **Docente** → `/docente`: curso publicado, curso borrador, curso en papelera recuperable (D18), actividades (2 publicadas y 1 borrador), examen final y fichas asignadas con historial. |
| **Estudiante inscrito** | `estudiante1.demo@demo.anatomix.cl` | `ESTUDIANTE` | Pestaña **Estudiante / público** → `/explorador/ojo`, `/mis-cursos` (curso publicado, práctica unificada, examen aprobado con 1 intento restante y ficha asignada publicada), `/actividades` y `/apuntes` (con categoría, «Sin categoría» y papelera). |
| **Estudiante secundario** | `estudiante2.demo@demo.anatomix.cl` | `ESTUDIANTE` | Pestaña **Estudiante / público** → verifica aislamiento (`403` sobre recursos del Estudiante 1, apunte privado propio) y permite probar la inscripción en vivo con el código de invitación del curso publicado. |
| **Solicitante docente** | `solicitante.demo@demo.anatomix.cl` | `ESTUDIANTE` | Pestaña **Docente** → `/docente/solicitud`: muestra postulación `PENDIENTE` y módulos docentes bloqueados hasta aprobación administrativa. |

### 6. Detener servicios sin perder datos y volver al entorno habitual

- **Detener el backend demo (y el frontend si deseas cerrarlo):** presiona `Ctrl + C` en su terminal para liberar `127.0.0.1:8080`.
- **Detener las bases de demostración conservando todos los datos y volúmenes** (ejecutar desde la raíz del repositorio `ANATOMIX/`):

```powershell
docker compose --env-file infra/.env.demo -f infra/compose.demo.yaml stop
```

- **Volver al entorno habitual de desarrollo:** con el backend demo detenido (`8080` libre) y `infra/compose.yaml` activo (`55432` / `57017`), inicia el backend desde `backend/` sin el perfil `demo`:

```powershell
cd backend
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar
```

- **Reiniciar la demostración desde cero (opcional, borra únicamente los volúmenes demo; ejecutar desde la raíz `ANATOMIX/`):**

```powershell
docker compose --env-file infra/.env.demo -f infra/compose.demo.yaml down -v
```

> **Tiempo de preparación medido:** con imágenes Docker (`postgres:17.12-alpine`, `mongo:8.0`) y dependencias Maven/npm ya en caché local, la secuencia completa (compilación JAR + arranque de contenedores demo + inicialización `inicializar-demo` + arranque backend demo + arranque Vite) tomó **145,89 s (~2 min 26 s)** en entorno Windows local. En una instalación inicial desde cero debe sumarse el tiempo de descarga de red de las imágenes Docker, dependencias Maven y `npm ci`, el cual depende de la conexión del equipo evaluador y no fue cronometrado en esa medición.

## Resultados de pruebas

Las pruebas automatizadas del backend se ejecutan sobre contenedores aislados con `.\mvnw.cmd verify` desde `backend/` sin alterar bases de datos locales:

| Indicador | Resultado verificado |
|---|---|
| Pruebas automatizadas backend (`mvnw verify`) | **75 / 75 aprobadas** (`58` integración Testcontainers + `17` unitarias) |
| Cobertura JaCoCo de líneas en servicios (`service.impl`) | **78,54 %** (`76,43 %` sin `SemillaDemoServiceImpl`; mínimo exigido: 50 %) |
| Cobertura JaCoCo de instrucciones en servicios | **77,38 %** (mínimo exigido: 50 %) |
| Cobertura JaCoCo total backend (líneas) | **78,59 %** |
| Documentación Javadoc y Hibernate | **0 advertencias Javadoc** · **0 advertencias `HHH90003004`** |
| Contrato OpenAPI 3.1 y migraciones Flyway | **131 operaciones REST** (`104` rutas, `14` dominios) · **Flyway `V1–V16`** |

Las comprobaciones técnicas adicionales, la validación integral EVA3 ([EVA3_VALIDATION.md](docs/EVA3_VALIDATION.md)), los diagramas de bases de datos (`docs/images/`), los contratos y la bitácora de IA se conservan en la carpeta `docs/`.

## Alcance actual

ANATOMIX es una primera versión académica centrada en el ojo humano y la experiencia de escritorio. La adaptación móvil, los demás órganos, los contenidos generales aplazados y WebXR quedan para futuras iteraciones.
