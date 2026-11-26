# ANATOMIX

Plataforma educativa web en desarrollo para aprender anatomía humana mediante exploración 3D, fichas breves y actividades con retroalimentación. Proyecto académico individual de Desarrollo de Software Web II, dirigido principalmente a estudiantes de 1.º medio en Chile.

La primera unidad será el **ojo humano**. El objetivo es ayudar a comprender sus estructuras y relaciones espaciales, y conectar la exploración con actividades que el docente pueda crear, consultar, editar y eliminar. La mejora del aprendizaje sigue siendo una hipótesis que deberá medirse.

## Estado actual

**Prompt 006 en implementación local, sin commit.** I1.2 ya quedó publicado. La migración V2, el CRUD docente y las actividades del ojo conectan Spring, PostgreSQL y React. [Rutas](docs/API_CONTRACTS.md#rutas-ejecutables-del-módulo-educativo) y [esquema](docs/ER_PHYSICAL.md#esquema-ejecutado-del-módulo-educativo). El modelo 3D sigue pendiente.

### Ejecutar I1.2

En PowerShell desde la raíz, copiar `infra/.env.example` a `infra/.env` y asignar dos claves aleatorias independientes a `ANATOMIX_PG_PASSWORD` y `ANATOMIX_DB_PASSWORD`. En Linux, `cp infra/.env.example infra/.env` y editar con un editor local. El archivo `.env` está excluido de Git. Después:

```powershell
docker compose -f infra/compose.yaml up -d --wait
cd backend
.\mvnw.cmd verify
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar
```

En Linux, ejecutar `sh mvnw verify` en `backend/`. Iniciar el JAR desde `backend/` para leer `../infra/.env`. Para detener únicamente la base ANATOMIX, usar `docker compose -f infra/compose.yaml stop` desde la raíz. El volumen `anatomix-i12_postgres_data` conserva los datos. Si el puerto está ocupado, cambiar `ANATOMIX_DB_PORT` en `infra/.env`. Los valores predeterminados son PostgreSQL en `127.0.0.1:55432` y API en `127.0.0.1:8080`.

Para crear el administrador inicial, configurar `ANATOMIX_ADMIN_EMAIL` y `ANATOMIX_ADMIN_PASSWORD` en el entorno privado de una terminal local, ejecutar `java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar provisionar-admin` desde `backend/` y retirar ambas variables. La clave debe cumplir 12 caracteres y 72 bytes UTF-8. La orden no abre HTTP y rechaza la repetición. No copiar claves a ejemplos o comandos versionados.

React obtiene `GET /api/auth/csrf` con credenciales del mismo origen, guarda el token solo en memoria y lo envía mediante `X-CSRF-TOKEN` en cada operación que modifica datos. Tras login obtiene un token nuevo. La cookie de sesión es HttpOnly, SameSite=Lax y usa Secure en HTTPS mediante `ANATOMIX_COOKIE_SECURE=true` o el perfil `prod`. Para despliegue, fijar `ANATOMIX_ORIGEN` al origen HTTPS exacto. `DEBUG` global puede activar registro detallado de Spring, por lo que el backend fija niveles conservadores. La documentación OpenAPI está en `/v3/api-docs` para ADMIN. Las pruebas HTTP de caja negra se ejecutan con `node infra/verificar-http.mjs` desde la raíz tras `verify`. Usan PostgreSQL efímero propio y datos sintéticos.

Para abrir la interfaz local, ejecutar `npm ci` y `npm run dev` desde `frontend/`, y entrar por `http://localhost:5173` (origen CORS configurado). Registrar una cuenta estudiantil, solicitar docencia con un PNG sintético válido y aprobar la solicitud desde `/admin/solicitudes` con el administrador provisionado por la CLI anterior. Luego la misma cuenta puede crear tres preguntas, publicar y realizar una entrega con otra cuenta estudiantil. `ActividadTests` reproduce el flujo con PostgreSQL efímero y datos sintéticos. El formulario docente funciona sin GLB. Portada y catálogo usan una composición abstracta propia en CSS: conserva el espacio visual de Figma, no pretende representar anatomía ni depende de activos externos. La verificación visual de cierre se centra en escritorio 1280 y 1440 px; adaptación móvil específica pendiente.

I1.1 inicia la base local sobre la planificación aprobada en `5eea489`. Spring MVC ofrece una comprobación de disponibilidad y React muestra una pantalla técnica. La persistencia y la autenticación corresponden a I1.2. La estrategia Eye V1 sigue condicionada por anatomía, compatibilidad y licencias. Las decisiones funcionales y los resultados de este bloque se recogen en [Decisiones](docs/DECISIONS.md) y [Estado del proyecto](docs/PROJECT_STATUS.md).

## Tecnologías previstas

- React, TypeScript, Tailwind CSS y React Hook Form para la interfaz.
- Three.js, React Three Fiber y Drei para el visor anatómico reutilizable.
- Java 21, Spring Boot 3.x, Spring Security, Spring Data JPA, Bean Validation y Maven Wrapper para backend.
- PostgreSQL para datos transaccionales; MongoDB para eventos no sensibles en Unidad 3.
- Docker Compose para ejecución local futura; Git y GitHub para versionado.

WebXR será experimental después del núcleo estable. MediaPipe queda fuera del MVP. Las versiones instaladas se fijan en el POM, las propiedades del wrapper y el manifiesto y lockfile de npm.

## Estructura

```text
ANATOMIX/
├── .agents/skills/       Diez guías locales de desarrollo
├── backend/             Proyecto Spring MVC y Maven Wrapper
├── frontend/            Proyecto React, TypeScript y Vite
├── docs/                Siete PDF originales y documentación técnica
├── design/              Inventario Figma y evaluación de activos 3D
├── infra/               Compose local y herramientas de verificación
├── AGENTS.md            Instrucciones permanentes
├── .editorconfig
├── .gitignore
└── README.md
```

## Documentación

| Documento | Propósito |
|---|---|
| [Requisitos](docs/REQUIREMENTS.md) | Obligaciones, historias y trazabilidad a páginas de los PDF |
| [Arquitectura](docs/ARCHITECTURE.md) | Capas, datos, permisos y endpoints propuestos |
| [Plan de desarrollo](docs/DEVELOPMENT_PLAN.md) | Fases, dependencias y aceptación |
| [Referencia Figma](docs/FIGMA_REFERENCE.md) | Nodos, estilo observado y límites de revisión |
| [Estrategia de pruebas](docs/TESTING_STRATEGY.md) | Casos, herramientas y evidencias esperadas |
| [Decisiones](docs/DECISIONS.md) | Base conservada, contradicciones y aprobaciones pendientes |
| [Bitácora IA](docs/AI_LOG.md) | Actividades acreditables de esta preparación |
| [Estado](docs/PROJECT_STATUS.md) | Entorno, validaciones reales y siguientes pasos |
| [Traspaso](docs/ANATOMIX_HANDOFF.md) | Contexto autosuficiente y primer incremento para la nueva conversación |
| [Coherencia técnica](docs/TECHNICAL_CONSISTENCY.md) | Decisiones aprobadas y ocho casos oficiales |
| [Evaluación 3D](docs/ASSET_3D_EVALUATION.md) | Candidatos GLB, licencias, capturas y brechas |
| [ANATOMIX Eye V1](docs/ANATOMIX_EYE_V1_STRATEGY.md) | Estrategia híbrida, puertas de aceptación y manifiesto genérico |

## Prototipo y acceso previsto

[Figma oficial de ANATOMIX](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX?node-id=3-3). Es un prototipo; no demuestra funcionamiento del visor, persistencia ni seguridad. Portada y catálogo serán públicos; explorar, responder y guardar apuntes requerirá sesión. Los cursos privados requerirán inscripción activa. El registro público nunca otorgará privilegios docentes o administrativos automáticamente.

## Entorno y ejecución

Se probaron JDK 21, Node.js 24.21.0 y npm 11.19.0. La primera ejecución descarga dependencias de Maven Central y del registro npm. Cada bloque parte de la raíz en una terminal independiente. Ambos servidores escuchan en `127.0.0.1`. Para detenerlos, usar Ctrl+C en sus terminales.

**Backend en PowerShell**

```powershell
cd backend
.\mvnw.cmd --version
.\mvnw.cmd verify
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar
```

En Linux se requieren un JDK 21, `sh`, `unzip` y `sha256sum` o `shasum`. Desde `backend/`, ejecutar `sh mvnw verify` y el mismo comando `java -jar`. El wrapper comprueba el SHA-256 del ZIP de Maven.

**Frontend en PowerShell**

```powershell
cd frontend
npm.cmd ci
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run dev
```

En Linux se usa `npm` en lugar de `npm.cmd`. Abrir [ANATOMIX](http://localhost:5173/). Para comprobar Spring desde otra terminal, ejecutar `curl.exe -i http://127.0.0.1:8080/api/estado` en Windows o `curl -i http://127.0.0.1:8080/api/estado` en Linux. La respuesta esperada es HTTP 200 con `{"estado":"disponible"}`. La interfaz conecta los flujos de identidad y actividad con la API local.
