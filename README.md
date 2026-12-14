<div align="center">
  <img src="frontend/src/assets/portada/isotipo-anatomix.svg" alt="Logo oficial de ANATOMIX" width="80" />
  <h1>ANATOMIX</h1>
  <p><strong>Plataforma educativa de anatomía humana en 3D</strong></p>
  <p>Proyecto académico individual — Desarrollo de Software Web II (Técnico en Programación)</p>
  <p>
    <img src="https://img.shields.io/badge/Java-21-007396?style=flat-square" alt="Java 21" />
    <img src="https://img.shields.io/badge/Spring%20Boot-3.5.16-6DB33F?style=flat-square" alt="Spring Boot 3.5.16" />
    <img src="https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logoColor=black" alt="React 19.3" />
    <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square" alt="TypeScript 6.0" />
    <img src="https://img.shields.io/badge/Three.js-R3F-000000?style=flat-square" alt="Three.js y React Three Fiber" />
    <img src="https://img.shields.io/badge/PostgreSQL-17.12-4169E1?style=flat-square" alt="PostgreSQL 17.12" />
    <img src="https://img.shields.io/badge/MongoDB-8.0-47A248?style=flat-square" alt="MongoDB 8.0" />
  </p>
</div>

## Sobre ANATOMIX

ANATOMIX es una plataforma web educativa diseñada para apoyar el aprendizaje de anatomía humana en estudiantes de **1.º medio en Chile**. Combina un explorador anatómico interactivo en 3D con cursos privados, materiales multimedia (YouTube, PDF, imágenes y videos MP4 locales), prácticas guiadas con comprobación pregunta a pregunta, exámenes finales con cronómetro de servidor, apuntes personales privados, fichas de refuerzo asignadas por docentes y gestión administrativa completa.

La unidad inicial implementada es el **ojo humano** (`ANATOMIX Eye V1 1.1.0-review`), construida sobre una arquitectura multi-órgano escalable con interfaz adaptada para escritorio, tablet y móvil (`360/768/1280 px`).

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
      <sub>Panel docente</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/panel-admin-desktop.png" alt="Vista general del panel administrativo" width="100%" /><br />
      <sub>Panel administrativo</sub>
    </td>
  </tr>
</table>

## Funcionalidades principales por perfil

| Perfil | Capacidades verificadas |
|---|---|
| **Visitante** | Portada pública, catálogo anatómico, registro de cuenta estudiantil (sin roles privilegiados) y páginas de error `404`/`500` propias. |
| **Estudiante** | Explorador 3D del ojo humano (corte anatómico, separación por capas, transparencias, ocultar, aislar y restaurar), fichas educativas persistentes, videos del modelo, inscripción a cursos privados por código, materiales privados, práctica del curso con comprobación individual (`V28`) y puntuación parcial, examen final de 20 preguntas con temporizador de servidor, solicitud de ampliación de plazo, apuntes personales con categoría opcional y papelera, y lectura de fichas de refuerzo asignadas. |
| **Docente** | Solicitud de acreditación docente con comprobante PNG privado, CRUD completo de cursos privados (duración, ciclo de vida, invitaciones, papelera con retención de 168 h y restauración/eliminación definitiva), Mi biblioteca de actividades reutilizables, prácticas y examen final (20 preguntas), gestión de materiales, seguimiento académico con ampliaciones individuales de plazo y CRUD de fichas de refuerzo a nombre del estudiante con baja lógica, restauración e historial de cambios. |
| **Administrador** | Panel de resumen, revisión y resolución auditada de solicitudes docentes (con comprobante PNG privado), gestión de usuarios, catálogo anatómico con editor de contenido educativo y autocompletado asistido (MediaWiki/MedlinePlus bajo confirmación explícita), gestión de actividades y videos educativos (YouTube y MP4 local con miniaturas), papelera unificada con restauración y eliminación definitiva, auditoría consolidada paginada y Swagger UI restringido a `ADMIN`. |

La aplicación registra telemetría técnica no sensible de exploración 3D en **MongoDB 8.0** (`evento_exploracion`) de forma completamente desacoplada: ante una caída de MongoDB responde `HTTP 503` (`SERVICIO_DOCUMENTAL_NO_DISPONIBLE`) sin afectar sesiones, visor 3D ni PostgreSQL.

## Diseño y prototipo

- **Prototipo oficial en Figma:** [ANATOMIX · Prototipo UX/UI V1 · Desktop y Móvil](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX-%C2%B7-Prototipo-UX-UI-V1-%C2%B7-Desktop---M%C3%B3vil?node-id=3-2&t=dg39LhaA68KPAAmR-1)

## Stack tecnológico

- **Backend:** Java 21, Spring Boot `3.5.16`, Spring Security `6.5.11` (sesión HttpOnly + CSRF + BCrypt + `@PreAuthorize`), Spring Data JPA / Hibernate `6.6`, Spring Data MongoDB, Bean Validation, Flyway (`V1–V28`), springdoc OpenAPI `2.8.17` y Maven Wrapper `3.3.4`.
- **Frontend:** React `19.3.1`, TypeScript `6.0.3`, Vite `8.3.8`, Tailwind CSS `4.3.5`, React Hook Form `7.92.0`, Three.js `0.187.0`, React Three Fiber `9.8.2`, Drei `10.7.9` y `pdfjs-dist` `6.5.438`.
- **Bases de datos e infraestructura:** PostgreSQL `17.12-alpine`, MongoDB `8.0`, Nginx `1.27-alpine` (no-root) y Docker Compose v2.

## Estructura del repositorio

```text
ANATOMIX/
├── assets/     Modelo 3D protegido Eye V1 (GLB, manifiesto, hashes SHA-256 y licencias)
├── backend/    API REST Spring Boot, migraciones Flyway V1–V28, pruebas y Maven Wrapper
├── frontend/   SPA React + TypeScript, visor 3D, configuración Nginx y pruebas Vitest
├── infra/      Archivos Docker Compose, scripts de inicialización BD y plantillas .env*.example
├── docs/       Arquitectura, ER físico, contratos REST, validación EVA3, diagramas y bitácora IA
├── design/     Referencias de diseño y procedencia de activos
├── AGENTS.md   Reglas de arquitectura, seguridad y convenciones para agentes IA
└── README.md
```

## Requisitos de instalación

### Para ejecución dockerizada completa (recomendado para evaluación)
- **Docker Desktop** (Windows/macOS) o **Docker Engine + Docker Compose v2** (Linux).
- No requiere instalar Java, Maven ni Node.js en el equipo anfitrión.

### Para ejecución local de desarrollo o pruebas directas en el anfitrión
- **JDK 21** (verificable con `java -version`).
- **Node.js 24+** y **npm 11+** (`node -v`, `npm -v`).
- **Docker** (para PostgreSQL, MongoDB y Testcontainers durante `mvnw verify`).
- **Maven Wrapper** incluido en `backend/mvnw` (Linux/macOS) y `backend/mvnw.cmd` (Windows); no requiere Maven global.

## Variables de entorno y política de credenciales

ANATOMIX **no incluye contraseñas reales ni cuentas administrativas predeterminadas en el repositorio**. Todas las credenciales se definen localmente en archivos `.env*` excluidos de Git (`.gitignore`) o como variables temporales de sesión:

| Plantilla versionada | Archivo local a crear (no versionado) | Uso |
|---|---|---|
| `infra/.env.app.demo.example` | `infra/.env.app.demo` | Demostración académica completa en Docker (`http://localhost:8090`) |
| `infra/.env.app.example` | `infra/.env.app` | Aplicación completa en Docker sin datos ficticios (`http://localhost:8088`) |
| `infra/.env.example` | `infra/.env` | Desarrollo local (PostgreSQL `55432`, MongoDB `57017`) |
| `infra/.env.demo.example` | `infra/.env.demo` | Bases de datos demo para ejecución local (`55433`, `57018`) |

> **Diferencia entre credenciales de demostración y secretos reales:** las claves que definas en `infra/.env.app.demo` y `ANATOMIX_DEMO_PASSWORD_COMUN` sirven únicamente para levantar el entorno de demostración académica en `127.0.0.1`/`localhost`. En un despliegue real (`SPRING_PROFILES_ACTIVE=prod`), las contraseñas de BD, `ANATOMIX_ORIGEN` y el cifrado TLS de MongoDB deben gestionarse mediante secretos de plataforma y nunca reutilizar claves de demostración.

## Instalación y ejecución con Docker Compose (recomendado)

### Opción A — Demostración académica completa (`http://localhost:8090`)

Levanta los cuatro servicios (`postgres-demo`, `mongodb-demo`, `backend-demo`, `frontend-demo`) en redes aisladas (`demo_edge` y `demo_datos` interna), exponiendo únicamente Nginx en `127.0.0.1:8090`.

**1. Clonar el repositorio y crear `infra/.env.app.demo`:**

```bash
# Linux / macOS
git clone https://github.com/GreudyInoa/ANATOMIX.git
cd ANATOMIX
cp infra/.env.app.demo.example infra/.env.app.demo
```

```powershell
# Windows (PowerShell)
git clone https://github.com/GreudyInoa/ANATOMIX.git
cd ANATOMIX
Copy-Item infra\.env.app.demo.example infra\.env.app.demo
```

Edita `infra/.env.app.demo` y asigna contraseñas locales propias (sin espacios ni caracteres reservados de URI) para:
- `ANATOMIX_DEMO_PG_PASSWORD`
- `ANATOMIX_DEMO_DB_PASSWORD`
- `ANATOMIX_DEMO_MONGO_ROOT_PASSWORD`
- `ANATOMIX_DEMO_MONGO_APP_PASSWORD`

**2. Construir e iniciar los cuatro servicios** (aplica Flyway `V1–V28` automáticamente, sin insertar cuentas ficticias todavía):

```bash
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml up -d --build --wait
```

**3. Inicializar explícitamente los datos de demostración (`demo-init`, idempotente):**

La carga de datos de prueba es siempre explícita y recibe contraseñas solo en tiempo de ejecución (mínimo 12 caracteres):

```bash
# Linux / macOS
ANATOMIX_DEMO_SEED_HABILITADA=SI \
ANATOMIX_DEMO_PASSWORD_COMUN='<tu-clave-demo-minimo-12-caracteres>' \
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml --profile init run --rm \
  -e ANATOMIX_DEMO_SEED_HABILITADA -e ANATOMIX_DEMO_PASSWORD_COMUN demo-init
```

```powershell
# Windows (PowerShell)
$env:ANATOMIX_DEMO_SEED_HABILITADA="SI"
$env:ANATOMIX_DEMO_PASSWORD_COMUN="<tu-clave-demo-minimo-12-caracteres>"
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml --profile init run --rm -e ANATOMIX_DEMO_SEED_HABILITADA -e ANATOMIX_DEMO_PASSWORD_COMUN demo-init
Remove-Item Env:ANATOMIX_DEMO_SEED_HABILITADA, Env:ANATOMIX_DEMO_PASSWORD_COMUN
```

*(Si omites `ANATOMIX_DEMO_PASSWORD_COMUN`, puedes definir variables individuales por rol o ingresarlas de forma interactiva. La purga automática permanece pausada durante `demo-init` y activa en el servicio `backend-demo`).*

**4. Abrir la aplicación:** `http://localhost:8090` (inicio de sesión en `http://localhost:8090/login`; Swagger UI restringido a `ADMIN` en `http://localhost:8090/swagger-ui/index.html`).

### Usuarios de prueba por rol (creados por `demo-init`)

Todos utilizan la contraseña suministrada en el paso 3 y el dominio ficticio `@demo.anatomix.cl`:

| Perfil | Correo | Roles | Acceso sugerido en `/login` |
|---|---|---|---|
| **Administrador** | `admin.demo@demo.anatomix.cl` | `ADMIN` | Ingresar → `/admin` (solicitudes con comprobante PNG, usuarios, catálogo, actividades, videos, papelera, auditoría y `/swagger-ui/index.html`). |
| **Docente aprobado** | `docente.demo@demo.anatomix.cl` | `DOCENTE`, `ESTUDIANTE` | Seleccionar pestaña **Docente** → `/docente` (curso publicado, borrador, papelera D18, Mi biblioteca, prácticas, examen final, estudiantes y fichas de refuerzo con historial). |
| **Estudiante inscrito** | `estudiante1.demo@demo.anatomix.cl` | `ESTUDIANTE` | Pestaña **Estudiante / público** → `/explorador/ojo`, `/mis-cursos` (práctica con comprobación individual, examen final, materiales y ficha asignada) y `/apuntes`. |
| **Estudiante secundario** | `estudiante2.demo@demo.anatomix.cl` | `ESTUDIANTE` | Pestaña **Estudiante / público** → permite probar aislamiento `403` sobre recursos ajenos e inscripción por código de invitación. |
| **Solicitante docente** | `solicitante.demo@demo.anatomix.cl` | `ESTUDIANTE` | Pestaña **Docente** → `/docente/solicitud` (solicitud `PENDIENTE` sin permisos docentes hasta aprobación administrativa). |

### Opción B — Aplicación dockerizada sin datos ficticios (`http://localhost:8088`)

```bash
cp infra/.env.app.example infra/.env.app
# Completar claves en infra/.env.app
docker compose --env-file infra/.env.app -f infra/compose.app.yaml up -d --build --wait
```

Para crear el primer administrador (comando de un solo uso `provisionar-admin`):

```bash
ANATOMIX_ADMIN_EMAIL="admin@institucion.cl" \
ANATOMIX_ADMIN_PASSWORD="<clave-segura-minimo-12-caracteres>" \
docker compose --env-file infra/.env.app -f infra/compose.app.yaml run --rm \
  -e ANATOMIX_ADMIN_EMAIL -e ANATOMIX_ADMIN_PASSWORD backend provisionar-admin
```

### Operación diaria de Docker (preservando volúmenes)

```bash
# Ver estado y healthchecks
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml ps

# Detener conservando PostgreSQL, MongoDB y archivos (NO usar down -v si deseas conservar datos)
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml stop

# Reiniciar sin reconstruir ni perder datos
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml up -d --wait
```

> **Nota sobre tiempos de instalación:** con imágenes base (`postgres:17.12-alpine`, `mongo:8.0`) y caché local de dependencias, el arranque de contenedores en entorno aislado toma ~`27 s` y `demo-init` ~`10–17 s` (~`2–3,5 min` incluyendo compilación inicial en Windows con Docker Desktop). En una máquina completamente sin caché previa debe sumarse el tiempo de descarga de red de las imágenes Docker, dependencias Maven y paquetes npm, que depende del ancho de banda disponible.

## Ejecución local de desarrollo (sin contenerizar backend/frontend)

```bash
# 1. Configurar variables locales y levantar PostgreSQL (55432) + MongoDB (57017)
cp infra/.env.example infra/.env
# Completar contraseñas en infra/.env
docker compose -f infra/compose.yaml up -d --wait

# 2. Compilar y ejecutar backend (desde backend/, usa ./mvnw en Linux/macOS o .\mvnw.cmd en Windows)
cd backend
./mvnw package -DskipTests
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar

# 3. En otra terminal, iniciar frontend (http://localhost:5173)
cd frontend
npm ci
npm run dev
```

## Ejecución de pruebas automatizadas y calidad

Las pruebas backend utilizan **Testcontainers** (requieren Docker activo) con PostgreSQL `17.12-alpine` y MongoDB `8.0` efímeros; no modifican bases de datos locales.

```bash
# Backend: pruebas completas + reporte JaCoCo (backend/target/site/jacoco/index.html)
cd backend
./mvnw verify             # En Windows: .\mvnw.cmd verify
./mvnw javadoc:javadoc    # En Windows: .\mvnw.cmd javadoc:javadoc

# Frontend: lint, verificación de tipos, suite Vitest y build de producción
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
```

### Resultados verificados (Prompt 083 · 14/12/2026)

| Verificación | Resultado real |
|---|---|
| Backend `mvnw verify` (`Flyway V1–V28`) | **115 aprobadas**, `0` fallos, `0` errores, `2` omitidas justificadamente (pruebas opt-in de fuentes externas en vivo) |
| Cobertura JaCoCo en `cl.anatomix.service.impl` | **82,46 %** instrucciones · **84,34 %** líneas (`81,11 %` / `83,35 %` sin `SemillaDemo*`; mínimo académico: `≥50 %`) |
| Cobertura JaCoCo total backend (`355` clases) | **82,82 %** instrucciones · **83,77 %** líneas · `0` advertencias `HHH90003004` |
| Backend Javadoc (`mvnw javadoc:javadoc`) | **0 errores · 0 advertencias** |
| Frontend `npm test` (Vitest) | **49 / 49 archivos · 237 / 237 pruebas aprobadas** |
| Frontend `lint` / `typecheck` / `build` | **0 errores · 0 advertencias ESLint** · compilación exitosa |
| Contrato OpenAPI 3.1 (`GET /v3/api-docs`) | **125 rutas únicas · 155 operaciones REST · 14 dominios** (`ADMIN`, deshabilitado en `prod`) |
| Responsive y Lighthouse móvil (`360/768/1280 px`) | **0 px overflow** en `75/75` combinaciones + CRUD docente móvil `360×800` verificado · Lighthouse móvil **95** Accesibilidad / **96** Buenas prácticas |

## Recursos anatómicos, licencias y atribuciones

- **Modelo 3D incluido (`assets/models/eye-v1/`):** `ANATOMIX Eye V1 1.1.0-review` (`15.600.272` bytes, `0` errores en `glTF Validator`), derivado de **Human Reference Atlas (HRA) 3D Reference Object Library** (`eye-female-right` v1.3, HuBMAP Consortium / Visible Human Dataset, National Library of Medicine) bajo licencia **CC BY 4.0**, más geometrías y texturas propias. Se sirve exclusivamente bajo sesión autenticada (`Cache-Control: no-store`), nunca desde `frontend/public/`. Detalles y sumas SHA-256 en [docs/EYE_V1_DISTRIBUTION.md](docs/EYE_V1_DISTRIBUTION.md) y `assets/models/eye-v1/ATTRIBUTION_AND_LICENSE.txt`.
- **Contenido educativo anatómico:** atribuciones de Wikipedia (**CC BY-SA 4.0**) y referencias de MedlinePlus documentadas en [docs/ANATOMICAL_CONTENT_ATTRIBUTION.md](docs/ANATOMICAL_CONTENT_ATTRIBUTION.md).
- **Activos gráficos:** procedencia y observaciones sobre exportaciones SVG de Figma registradas en [docs/ASSET_PROVENANCE_076_7.md](docs/ASSET_PROVENANCE_076_7.md).

## Documentación técnica y diagramas

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) y [diagrama de arquitectura](docs/images/diagrama-arquitectura.png)
- [docs/ER_PHYSICAL.md](docs/ER_PHYSICAL.md), [ER físico completo V28](docs/images/diagrama-entidad-relacion.png), [ER resumido](docs/images/diagrama-entidad-relacion-resumen.png), [esquema MongoDB](docs/images/diagrama-mongodb.png) y [UML de clases del dominio](docs/images/diagrama-clases-dominio.png)
- [docs/API_CONTRACTS.md](docs/API_CONTRACTS.md) · [docs/DECISIONS.md](docs/DECISIONS.md) · [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)
- [docs/EVA3_VALIDATION.md](docs/EVA3_VALIDATION.md) · [docs/CODE_QUALITY.md](docs/CODE_QUALITY.md) · [docs/AI_LOG.md](docs/AI_LOG.md)

## Solución de problemas frecuentes

- **Error `Falta ANATOMIX_*_PASSWORD` al ejecutar Docker Compose:** verifica haber copiado el archivo `.env*.example` correspondiente y haber completado todas las contraseñas antes de ejecutar `docker compose`.
- **Error `403 CSRF_INVALIDO` al probar endpoints en Swagger UI o clientes HTTP:** obtén primero un token vigente desde `GET /api/auth/csrf` y envíalo en la cabecera `X-CSRF-TOKEN` junto con la cookie `JSESSIONID` (renovar el token tras `login` o `logout`).
- **Puerto ocupado (`8090`, `8080`, `55432` o `57017`):** detén instancias previas de ANATOMIX o ajusta `ANATOMIX_DEMO_WEB_PORT` en `infra/.env.app.demo`.
- **Sesión cerrada al reiniciar el contenedor backend:** las sesiones HTTP residen en memoria del proceso Spring Boot; los datos en PostgreSQL, MongoDB y volúmenes permanecen íntegros y basta volver a iniciar sesión.
- **MongoDB detenido temporalmente:** el explorador 3D, las sesiones y todas las operaciones en PostgreSQL continúan operando normalmente; solo `POST /api/exploracion/eventos` responde `HTTP 503` hasta que MongoDB vuelve a estar disponible.
- **Pruebas `CoberturaFuentesRealesTests` y `RevalidacionCoberturaRealTests` omitidas en `mvnw verify`:** es el comportamiento esperado por diseño para evitar dependencia de red externa; solo se activan explícitamente definiendo `ANATOMIX_VERIFICAR_FUENTES=1` o `ANATOMIX_REVALIDAR_FUENTES=1`.

## Limitaciones conocidas

- **Unidad anatómica inicial:** el ojo humano es el único órgano disponible actualmente en el explorador 3D (vista previa educativa sin validación clínica formal); los demás órganos del catálogo se muestran como «Próximamente».
- **Actividades autónomas fuera de curso:** se mantienen aplazadas (`403 Forbidden` y «Próximamente»); el flujo completo de innovación educativa y evaluación opera dentro de cursos privados y Mi biblioteca docente.
- **WebXR:** permanece experimental y fuera del alcance obligatorio de EVA3.
- **Pruebas móviles:** verificadas mediante emulación de viewports en Chrome/Playwright y Lighthouse móvil; no se ejecutaron pruebas en teléfonos, tablets o visores VR físicos.
- **Configuración Spring Boot:** se utilizan archivos `application*.properties` (`default`/`prod`/`demo`) y `@DynamicPropertySource` en pruebas en lugar del formato literal `application.yml` (`dev`/`test`/`prod`), con equivalencia funcional completa documentada en [docs/EVA3_VALIDATION.md](docs/EVA3_VALIDATION.md).
- **Instancia única JVM:** las sesiones HTTP y los limitadores de frecuencia en memoria están dimensionados para despliegue académico en una sola instancia.
