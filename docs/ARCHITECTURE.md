# Arquitectura técnica consolidada

## Estado vigente de la arquitectura implementada (cierre EVA3 · 14-12-2026)

> **Lectura vigente:** esta sección describe el sistema real ejecutado y verificado tras los incrementos `082.3`, `081.1` y `083` (`Flyway V1–V28`). Las secciones posteriores bajo «Referencia histórica de planificación (25-11-2026)» se conservan íntegramente como trazabilidad documental y no representan código inexistente.

**Diagrama visual actualizado:** [diagrama-arquitectura.png](images/diagrama-arquitectura.png) (fuente editable en [diagrama-arquitectura.svg](diagrams/diagrama-arquitectura.svg)) y diagrama UML del dominio en [diagrama-clases-dominio.png](images/diagrama-clases-dominio.png).

### Componentes reales verificados

| Capa / Componente | Stack y artefactos verificados | Responsabilidad real |
|---|---|---|
| **Frontend SPA** | React `19.3.1`, TypeScript `6.0.3`, Vite `8.3.8`, Tailwind CSS `4.3.5`, `react-hook-form` `7.92.0`, `pdfjs-dist` `6.5.438` | Experiencias separadas (pública, estudiante, docente, administración), enrutamiento SPA (`app/router.tsx`), guardas UI auxiliares (sin autoridad de negocio), notificaciones flotantes (`NotificacionesProvider`), modales accesibles (`ModalAccesible`) y responsive verificado (`360/768/1280 px`). `react-hook-form` se utiliza en `App.tsx`, `FlujoCurso.tsx`, `MaterialesCurso.tsx`, `MiSolicitud.tsx` y `ModalesCuentaDocente.tsx` (junto con `lib/errores.ts`); otros formularios internos emplean estado controlado con mapeo de errores servidor. |
| **Explorador 3D** | Three.js `0.187.0`, `@react-three/fiber` `9.8.2`, `@react-three/drei` `10.7.9` (chunk diferido `React.lazy`) | Visor reutilizable por órgano sobre `ANATOMIX Eye V1 1.1.0-review` (`16` mallas + pupila = `17` estructuras), carga autenticada `no-store`, 6 controles 3D (`Corte anatómico`, `Separación por capas`, `Transparencias`, `Ocultar`, `Aislar`, `Restaurar`), fichas educativas desde PostgreSQL (`V26`/`V27`) y telemetría MongoDB tolerante a `503`. **WebXR se mantiene experimental**, fuera de los requisitos obligatorios EVA3. |
| **Borde y Proxy** | Nginx `nginxinc/nginx-unprivileged:1.27-alpine` (`frontend/nginx/default.conf.template`) | Sirve la SPA estática y proxifica `/api/**`, `/swagger-ui/**` y `/v3/api-docs` hacia el backend interno preservando `JSESSIONID` (`HttpOnly`, `SameSite=Lax`), `X-CSRF-TOKEN` y streaming HTTP `Range` (`206`). |
| **Seguridad HTTP y Métodos** | Spring Security `6.5.11` (`SeguridadHttp`, `ActualizarSesionFilter`, `LimitadorVentanaDeslizante`, `@EnableMethodSecurity`) | Sesiones HTTP con cookie `HttpOnly` (`30 min`, `Secure=true` en `prod`), rotación en login, revalidación de cuenta activa y `epocaSesion`, CSRF por cabecera `X-CSRF-TOKEN`, BCrypt, CORS de origen único, `@PreAuthorize` y cierre por defecto `anyRequest().denyAll()`. |
| **Capa Web / REST** | Spring Boot `3.5.16` / Spring MVC / Java 21 (`26` `@RestController` + `PaginacionRest`, `70` `record` DTOs, `ManejadorErrores` RFC 9457) | **0** repositorios de datos inyectados en controladores; **0** entidades JPA expuestas en JSON; `fail-on-unknown-properties=true`; Bean Validation + `@ClaveValida` + `@ContenidoEducativoValido` con mensajes en español; OpenAPI 3.1 (`125` rutas únicas, `155` operaciones REST, `14` dominios, Swagger UI solo `ADMIN` y deshabilitado en `prod`). |
| **Capa de Aplicación** | `28` interfaces en `cl.anatomix.service` + `40` implementaciones/apoyos en `cl.anatomix.service.impl` | Toda la lógica de negocio, verificación de rol/propiedad/inscripción `ACTIVA`, transacciones `@Transactional(readOnly = true)` / escritura con rollback, `MotorPreguntasService` (calificación determinista y comprobación individual `V28`), `CalculadoraProgresoCurso`, `PurgaPapeleraScheduler` (D18), integración MediaWiki/MedlinePlus asistida para `ADMIN` y comandos CLI (`provisionar-admin`, `recuperar-admin`, `inicializar-demo`). |
| **Persistencia Relacional** | Spring Data JPA / Hibernate `6.6` + PostgreSQL `17.12-alpine` + Flyway `V1–V28` (`32` repositorios JPA, `35` `@Entity`) | Fuente de verdad ACID (`39` tablas base, `1` vista `@Immutable` `v_auditoria_consolidada`, `87` FKs, `97` `@Query` JPQL, `11` entidades `@Version`, herencia `JOINED` en `RecursoEducativo` con 4 subtipos, `ddl-auto=validate`, HikariCP `10`/`5000 ms`/`300000 ms`, `0` advertencias `HHH90003004`). |
| **Persistencia NoSQL** | Spring Data MongoDB + MongoDB `8.0` (`1` repositorio, `EventoExploracionDocument`) | Colección `evento_exploracion` (telemetría 3D no sensible), usuario mínimo `anatomix_mongo_app`, `5` índices verificados (`_id_` + 4 índices explícitos en `init-mongo.js` y `EventoExploracionServiceImpl`), TLS en perfil `prod`, idempotencia por `eventoId` y degradación controlada `HTTP 503` sin afectar PostgreSQL. |
| **Almacenamiento Privado** | `ModeloOjoServiceImpl`, `AlmacenamientoMaterialesServiceImpl`, `ArchivoPendientePurga` | GLB protegido en `assets/models/eye-v1/` (fuera de `frontend/public/`), PDFs/imágenes de cursos, videos MP4 locales y miniaturas JPEG en volumen privado con compensación post-rollback y cola recuperable de purga. |
| **Configuración y Empaquetado** | `application.properties`, `application-prod.properties`, `application-demo.properties` + `@DynamicPropertySource` en pruebas; Docker Compose (`4` archivos en `infra/`) | Credenciales exclusivamente por variables de entorno (`.env*` excluidos de Git). Nota `O22`: equivale funcionalmente a `application.yml` con `dev`/`test`/`prod`, manteniendo formato `.properties` documentado en [EVA3_VALIDATION.md](EVA3_VALIDATION.md). |

- **Alcance EVA3 vigente (`079.10.6.1`):** el módulo de innovación educativa está cubierto íntegramente por el CRUD docente de biblioteca de actividades, cursos privados, prácticas de curso (1–20 preguntas con comprobación individual `V28`), examen final (20 preguntas), fichas de refuerzo asignadas y el recorrido estudiantil completo junto al explorador 3D del ojo humano y apuntes personales. Las actividades autónomas fuera de curso permanecen aplazadas (`403 Forbidden`) y WebXR permanece experimental.
- **Limitación operativa declarada:** sesiones HTTP y `LimitadorVentanaDeslizante` operan en memoria de una sola instancia JVM (adecuado al despliegue académico local con Docker Compose).

---

## Referencia histórica de planificación (25-11-2026)

> Las secciones siguientes conservan las propuestas y decisiones de inicio del proyecto (fase 0 / P1) con valor histórico documental.

**Actualización posterior a V11 (25-11-2026):** el estudiante aprobó sesiones Spring/CSRF/BCrypt, identidad permanente con roles/perfiles, `JOINED` en recursos educativos, ficha asignada, PostgreSQL/MongoDB/Flyway, catálogo poslogin, Three.js/R3F/Drei y WebXR después del MVP. El visor futuro usará el contrato genérico por órgano de `ANATOMIX_EYE_V1_STRATEGY.md` *(archivo histórico en `ANATOMIX-ARCHIVE`; paquete activo en [EYE_V1_DISTRIBUTION.md](EYE_V1_DISTRIBUTION.md))*; no existe todavía. El diagrama de capas siguiente sigue vigente. El [ER físico](ER_PHYSICAL.md) y los [contratos](API_CONTRACTS.md) son borradores de detalle; `TECHNICAL_CONSISTENCY.md` *(archivo histórico en `ANATOMIX-ARCHIVE`)* enumera comprobaciones y pendientes. Los PDF originales no se modificaron.

25-11-2026. Arquitectura de planificación, sin aplicación implementada. Fuentes: API pp. 1–9, BD pp. 1–7 y DEC p. 1, según las claves de [REQUIREMENTS](REQUIREMENTS.md). OF pp. 4–5, 11 y 13–15 prevalece. No se fijan aquí contratos incompletos ni un ER físico como si estuvieran aprobados.

## Componentes y responsabilidades

| Componente | Tecnología prevista | Responsabilidad |
|---|---|---|
| Interfaz | React + TypeScript, router, Tailwind, React Hook Form | Vistas, formularios, navegación, estados y mensajes de validación |
| Explorador | Three.js + React Three Fiber + Drei, GLB/GLTF | Cámara, selección, modos verificados y presentación de estructuras desde manifiesto por órgano; contenido separado de escena |
| HTTP | Spring Boot 3.x / Spring MVC, Java 21 | RestController, DTO, Bean Validation, ProblemDetail y OpenAPI/springdoc |
| Aplicación | Service con interfaz e implementación | Propiedad, permisos, estados, puntuación, auditoría y transacciones |
| Persistencia SQL | Spring Data JPA/Hibernate + PostgreSQL | Identidad, recursos, cursos, respuestas, apuntes y registros de cambio |
| Eventos U3 | Spring Data MongoDB | Colección evento_exploracion, sin datos sensibles y con fallo controlado |
| Archivos | Almacenamiento privado por definir | GLB, comprobantes y multimedia; BD guarda metadatos y licencia |
| Infraestructura futura | Maven Wrapper, npm, Docker Compose, Git/GitHub | Desarrollo local y entrega reproducible |

Flujo: componente React → cliente HTTP → Spring Security → RestController → Service → Repository → BD. El controlador no conoce repositorios; el cliente no calcula notas ni concede roles. Las operaciones compuestas SQL pertenecen a una transacción de servicio. El registro de eventos Mongo no debe presentarse como parte de una transacción SQL atómica; cerrar la estrategia de fallo/reintento antes de implementar.

Versiones concretas de Spring Boot 3.x, React, Three y herramientas pendientes de verificar con Context7 al generar proyectos. Java 21 es la elección de ANATOMIX, por encima del mínimo oficial 17. WebXR queda después del MVP estable; MediaPipe no entra en el MVP (API p. 1; INF p. 4).

### Contrato del explorador anatómico futuro

La escena consume `organId` y un manifiesto versionado con ruta GLB autorizada, `meshKey` reales, transformaciones ensambladas, vectores de separación, grupos, materiales, cámara, modos soportados y procedencia. El contenido educativo se obtiene mediante los DTO de estructura; la selección por malla o lista converge en un `structureId` estable. El visor genérico controla rotación, zoom, desplazamiento, reset, selección, aislamiento, transparencia y estados de carga/error; cada órgano provee su configuración y solo anuncia modos respaldados por geometría comprobada. Un corte geométrico real es distinto de ocultación y de explosión. El GLB protegido no se ubica en `frontend/public/`. Estrategia histórica en `ANATOMIX_EYE_V1_STRATEGY.md` *(archivo histórico en `ANATOMIX-ARCHIVE`)* y distribución vigente en [EYE_V1_DISTRIBUTION.md](EYE_V1_DISTRIBUTION.md).

## Organización futura

```text
frontend/src/
  app/                    router, proveedores y composición
  features/
    auth/ anatomy/ activities/ notes/ courses/ teacher/ admin/
  components/             controles y patrones compartidos
  lib/                    cliente HTTP y utilidades de presentación
  types/                  contratos de intercambio
backend/src/main/java/<paquete-base>/
  controller/ dto/ service/ service/impl/ repository/ entity/
  security/ validation/ exception/ config/
backend/src/main/resources/
  application.yml messages.properties
backend/src/test/          pruebas por capa y contratos
design/                   referencias y licencias, sin documentos privados
infra/                    Compose y ejemplos de configuración futuros
```

Es una estructura propuesta para iniciar el monorepo, no carpetas o código ya generados. Los seis directorios superiores existen; frontend/backend/infra solo contienen `.gitkeep`. No crear `pom.xml`, `package.json`, Compose ni `.env` en esta fase. Los PDFs exigen credenciales por entorno, pero no confirman nombres de variables: `.env.example` se pospone.

## Modelo conceptual conservado

BD pp. 4–5 enumera 22 entidades. No equivalen a 22 tablas aprobadas ni obligan a implementarlas todas simultáneamente. Se conserva el alcance sin reducirlo por iniciativa del agente.

| Entidad | Relaciones y responsabilidad |
|---|---|
| Usuario | Identidad permanente, email normalizado único, hash y estado; roles/perfiles asociados, sin herencia JPA |
| Estudiante | Perfil y capacidad de la misma identidad Usuario; dueño de apuntes, inscripciones e intentos |
| Docente | Perfil y capacidad concedidos tras aprobación a la misma identidad; dueño de cursos, actividades y videos |
| SolicitudDocente | N:1 usuario; institución, motivo, estado y decisión |
| DocumentoDocente | N:1 solicitud en inventario; cardinalidad 1:N o 1:1 pendiente |
| UnidadAnatomica | Catálogo público; 1:N modelos; disponible/próximamente |
| ModeloAnatomico | N:1 unidad, 1:N estructuras; GLB protegido, autor/licencia/versión |
| EstructuraAnatomica | N:1 modelo; nombre, meshKey, función y datos clave |
| RecursoMultimedia | N:1 estructura o curso opcional; archivo/URL y fuente/licencia |
| Actividad | N:1 docente; título, descripción, estado; 1:N preguntas |
| Pregunta | N:1 actividad o evaluación de manera excluyente; tipo/puntos/explicación |
| OpcionRespuesta | N:1 pregunta; texto, orden y clave protegida |
| IntentoActividad | N:1 usuario autenticado y actividad; 1:N respuestas; resultado servidor |
| RespuestaIntento | N:1 intento y pregunta; opción, corrección y observación |
| ApuntePersonal | N:1 estudiante dueño; título/contenido; categoría y estructura opcionales |
| Curso | N:1 docente; fechas, duración, invitación y estado |
| Inscripcion | Entidad asociativa estudiante–curso; fecha, avance y estado |
| EvaluacionCurso | N:1 curso; práctica/examen, estado, intentos y puntos; 1:N preguntas |
| IntentoEvaluacion | N:1 evaluación e inscripción; entrega, puntaje y revisión |
| RespuestaEvaluacion | N:1 intento; alternativa o texto, puntos y corrección manual |
| ProgresoCurso | N:1 inscripción; avance por unidad/estructura y fecha |
| RegistroCambio | Actor, acción, recurso, fecha y resumen; historial autorizado |

Restricciones previstas (BD pp. 1, 6–7): email normalizado único; código de invitación único; inscripción única por estudiante/curso; meshKey único por modelo; intento sin usuario prohibido; propiedad comprobada en cada operación; no duplicar una pregunta entre actividad y evaluación. Definir PK/FK, tipos, índices, cascadas, nulabilidad y recuperación antes de migrar. `categoriaAnatomica: null` significa Sin categoría y no exige estructura ni modelo existente (BD pp. 2–3).

La decisión posterior a V11 aplica `JOINED` a `RecursoEducativo`→Actividad/Ficha, no a Usuario. `usuario` conserva una identidad permanente y roles/perfiles asociados: aprobar docencia no cambia el ID ni elimina apuntes o inscripciones. El rol administrador se provisiona fuera del registro público. Las columnas concretas y el alcance final de revocación siguen en [ER_PHYSICAL](ER_PHYSICAL.md); el porqué de `JOINED` frente a otras estrategias está en ese documento.

Estados previstos (BD p. 6):

| Recurso | Estados |
|---|---|
| Actividad | BORRADOR, PUBLICADA, ARCHIVADA, ELIMINADA |
| SolicitudDocente | PENDIENTE, CORRECCION_SOLICITADA, APROBADA, RECHAZADA |
| Curso | BORRADOR, ACTIVO, FINALIZADO, ELIMINADO |
| Inscripcion | ACTIVA, CANCELADA, FINALIZADA |
| EvaluacionCurso | BORRADOR, PUBLICADA, CERRADA |
| Intento | INICIADO, ENTREGADO, EN_REVISION, CORREGIDO |

Se debe definir la matriz de transiciones y restauración, no solo enums. La revisión de coherencia (`TECHNICAL_CONSISTENCY.md`, *archivo histórico en `ANATOMIX-ARCHIVE`*) propone `@OpcionesDePreguntaValidas` y `@PuntajeEvaluacionCoherente` como dos validadores propios, todavía sin contrato implementado. La unicidad de título se protege además en BD cuando se apruebe su ámbito; falta fijar normalización, límites y tipos de pregunta (BD p. 6).

MongoDB: una colección `evento_exploracion` para eventos técnicos no sensibles (BD pp. 1, 7). Campos, identificadores, índices, retención, autenticación y cifrado prod pendientes; no duplicar calificaciones ni permisos fuera de PostgreSQL.

## Acceso

| Área | Visitante | Estudiante | Docente/admin |
|---|---|---|---|
| Portada y catálogo | Sí | Sí | Sí |
| Visor, GLB, estructura, ficha y video contextual | 401 | Con sesión y recurso autorizado | Según permiso |
| Actividad publicada y envío de intento | 401 | Con sesión; curso requiere inscripción | Según permiso de actividad |
| Apuntes | 401 | Solo propios | Alcance de propiedad por cerrar |
| Curso privado y evaluación | 401 | Inscripción ACTIVA | Docente dueño/autorización explícita |
| CRUD de actividades/cursos | No | No | Docente aprobado y dueño; no asumir permiso admin global |
| Comprobante y resolución docente | No | Solo solicitud propia en lo permitido | Revisión administrativa autorizada |
| Historial | No | No por defecto | Solo recursos autorizados |

Fuente: API pp. 1–2, 5, 9 y BD p. 1. Guardas React son presentación. Spring controla identidad, permisos, propiedad e inscripción. Error 401 sin sesión, 403 sin permiso, 404 inexistente. El botón demo admin no puede producir un rol real.

Autenticación aprobada: sesión Spring/CSRF/BCrypt. Cerrar duración/renovación, origen CORS y provisión operativa del administrador. Retorno contextual: destino interno permitido de un solo uso; nunca URL externa ni fuente de autorización. Catálogo es destino general aprobado después de V11; los anexos que dicen perfil/inicio quedan como discrepancia histórica para revisar al implementar navegación.

## Inventario de endpoints de planificación

Todas las rutas son propuestas conservadas, no una API publicada. Separar métodos agrupados al crear OpenAPI. No asignar por intuición roles o formatos faltantes. Cada listado deberá admitir paginación/orden y filtros pertinentes.

| Métodos | Ruta | Acceso / finalidad | Fuente |
|---|---|---|---|
| GET | `/api/unidades` | Público; metadatos del catálogo | API p. 6 |
| POST | `/api/auth/registro` | Público; cuenta sin rol privilegiado | API pp. 1, 6 |
| POST | `/api/auth/login` | Público; credenciales y contexto permitido | API pp. 1, 6 |
| POST | `/api/auth/logout` | Autenticado; invalidar/revocar según mecanismo | API pp. 1, 6 |
| GET | `/api/unidades/{id}/modelos` | Autenticado; unidad disponible | API p. 6 |
| GET | `/api/modelos/{id}/archivo` | Autenticado; entrega GLB protegida | API p. 6 |
| GET | `/api/modelos/{id}/estructuras` | Autenticado; mapeo y contenido | API p. 6 |
| GET | `/api/estructuras/{id}/recursos` | Autenticado; recursos autorizados | API p. 6 |
| GET | `/api/actividades/publicadas` | Autenticado; búsqueda/listado | API p. 6 |
| GET | `/api/actividades/{id}` | Autenticado; preguntas sin clave correcta | API p. 6 |
| POST | `/api/actividades/{id}/intentos` | Autenticado; dueño derivado de identidad; corrige servidor | API p. 6 |
| GET, PUT, DELETE | `/api/me` | Perfil propio y baja con confirmación | API p. 7 |
| PATCH | `/api/me/password` | Cambio de contraseña propio | API p. 7 |
| GET, PATCH | `/api/me/preferencias` | Preferencia email | API p. 7 |
| GET | `/api/me/privacidad` | Resumen propio | API p. 7 |
| GET, POST | `/api/me/apuntes` | Propios; q, categoria, page, size, sort; crear sin categoría | API pp. 3, 7 |
| GET, PUT, DELETE | `/api/me/apuntes/{id}` | Propiedad; detalle/edición/baja | API pp. 3, 7 |
| GET | `/api/categorias-anatomicas` | Catálogo de categorías; público/autenticado aún abierto | API p. 3 |
| POST | `/api/solicitudes-docente` | Usuario autenticado; comprobante privado | API p. 7 |
| GET | `/api/me/solicitud-docente` | Solicitante | API p. 7 |
| GET, POST | `/api/me/inscripciones` | Estudiante; listado e invitación válida | API p. 7 |
| GET | `/api/me/cursos/{id}` | Estudiante con inscripción ACTIVA | API p. 7 |
| POST | `/api/me/evaluaciones/{id}/intentos` | Inscrito; entrega de evaluación | API p. 7 |
| GET | `/api/me/evaluaciones/{id}/resultados` | Resultado propio | API p. 7 |
| GET, POST | `/api/docente/actividades` | Docente aprobado; listar/crear borrador | API p. 8 |
| GET, PUT, DELETE | `/api/docente/actividades/{id}` | Docente dueño; detalle/editar/baja | API p. 8 |
| PATCH | `/api/docente/actividades/{id}/publicacion` | Dueño; publicar/retirar validando estado | API p. 8 |
| POST, PUT, DELETE | `/api/docente/actividades/{id}/preguntas` | Dueño; PDF agrupa CRUD sin ID individual, falta cerrar contrato | API p. 8 |
| GET, POST | `/api/docente/videos` | Docente aprobado; listado/registro | API p. 8 |
| GET, PUT, DELETE | `/api/docente/videos/{id}` | Dueño; detalle/editar/baja | API p. 8 |
| GET, POST | `/api/docente/cursos` | Docente aprobado; listar/crear | API p. 8 |
| GET, PUT, DELETE | `/api/docente/cursos/{id}` | Dueño; consultar/editar/baja | API p. 8 |
| POST | `/api/docente/cursos/{id}/materiales` | Dueño; archivo/video | API p. 8 |
| GET, POST | `/api/docente/cursos/{id}/evaluaciones` | Dueño; prácticas/exámenes | API p. 8 |
| PUT | `/api/docente/evaluaciones/{id}` | Dueño; configuración/preguntas/puntos | API p. 8 |
| GET | `/api/docente/cursos/{id}/participantes` | Dueño; inscritos | API p. 8 |
| GET | `/api/docente/evaluaciones/{id}/resultados` | Dueño; resultados; escritura de corrección manual sin ruta definida | API p. 8 |
| POST | `/api/docente/papelera/{tipo}/{id}/restaurar` | Dueño; restauración bajo política pendiente | API p. 8 |
| GET | `/api/admin/solicitudes-docente` | Admin; pendientes | API p. 9 |
| GET | `/api/admin/solicitudes-docente/{id}` | Admin; detalle | API p. 9 |
| GET | `/api/admin/solicitudes-docente/{id}/documento` | Admin; comprobante privado | API p. 9 |
| POST | `/api/admin/solicitudes-docente/{id}/aprobar` | Admin; habilitación auditada | API p. 9 |
| POST | `/api/admin/solicitudes-docente/{id}/rechazar` | Admin; motivo y decisión | API p. 9 |
| POST | `/api/admin/solicitudes-docente/{id}/correccion` | Admin; pedir cambios | API p. 9 |
| GET | `/api/admin/auditoria` | Historial autorizado | API p. 9 |

Códigos confirmados: nota válida 201; entradas inválidas 400; autenticación/permisos/inexistencia 401/403/404; fallos 500/504 según causa (API pp. 3, 9; HU p. 15). Éxitos de actualización/baja, conflicto optimista, esquema de errores por campo y DTO definitivos se cerrarán en OpenAPI; no se inventan respuestas reales.

Faltan contratos para acción docente en nombre del estudiante, acceso docente al historial propio, inicio/avance/entrega del intento si se quiere persistencia por pregunta, corrección escrita y recuperación de apuntes. Tampoco hay tabla definitiva de rutas UI → controlador → servicio → vista. La fase P1 los debe cerrar antes de implementar sus flujos.

## Transacciones, seguridad y operación

En U3: `@Transactional` en Service, lectura `readOnly`, rollback explícito, `@Version` en Actividad. Guardar intento/respuestas/resultado de manera consistente y probar fallo intermedio. Spring Data Auditing añade actor/fechas; por sí solo no constituye historial de cambios: diseñar `RegistroCambio` con resumen suficiente, acceso y política de retención. No asumir Envers obligatorio para individual.

Perfiles dev/test/prod; credenciales de entorno; HikariCP con parámetros razonados, PostgreSQL `ddl-auto: validate` en prod; Mongo autenticado, índices declarados y cifrado prod (OF p. 13). Maven Wrapper y lockfile npm harán reproducibles las versiones cuando existan proyectos. Docker Compose futuro levantará los servicios; nada se inicia en esta preparación.

La información anatómica será educativa, con fuentes revisadas. Validar el GLB definitivo, su licencia, tamaños y mallas; la imagen realista de Figma no acredita geometría seleccionable. Proporcionar carga/error y lectura/selección textual cuando falte WebGL. La protección de acceso evita servir archivos al visitante, pero no implica impedir toda copia por un usuario autorizado.

## Entorno aislado de demostración académica (Prompt 070 · 02-12-2026)

Para permitir evaluaciones reproducibles sin contaminar las bases de desarrollo (`anatomix`) ni debilitar Spring Security, el monorepo incorpora una infraestructura de demostración paralela:

- **Infraestructura aislada (`infra/compose.demo.yaml` e `infra/.env.demo.example`):** proyecto Compose `anatomix-demo` con volúmenes propios (`postgres_demo_data`, `mongodb_demo_data`), bases `anatomix_demo` y puertos locales dedicados (`127.0.0.1:55433` para PostgreSQL 17.12 y `127.0.0.1:57018` para MongoDB 8.0), reutilizando `infra/init-mongo.js` e incorporando `infra/init-app-demo.sh`.
- **Perfil Spring `demo` (`application-demo.properties`):** conecta el backend exclusivamente a `anatomix_demo` y a un directorio de materiales separado (`./uploads/materiales-cursos-demo`), manteniendo `anatomix.papelera.purga-habilitada=false`, `spring.jpa.hibernate.ddl-auto=validate`, sesiones HttpOnly/CSRF y Swagger UI restringido a `ADMIN`.
- **Comando CLI explícito `inicializar-demo` (`InicializarDemoComando` → `SemillaDemoService` / `SemillaDemoServiceImpl`):** proceso sin servidor web (`WebApplicationType.NONE`) que verifica perfil `demo`, ausencia de `prod`, bandera explícita `ANATOMIX_DEMO_SEED_HABILITADA=SI` y base de datos activa `*_demo` antes de invocar de manera idempotente los servicios transaccionales del dominio con contraseñas provistas únicamente en tiempo de ejecución. Los eventos técnicos de demostración en MongoDB se validan y persisten de forma desacoplada a través de `EventoExploracionService`.

## Arquitectura dockerizada completa (Prompt 071 · 02-12-2026)

Para permitir instalación reproducible sin exigir JDK, Maven ni Node.js en el anfitrión —conservando intactos `infra/compose.yaml` y `infra/compose.demo.yaml` para desarrollo local—, el repositorio incorpora construcción multietapa y orquestación completa de los cuatro servicios:

- **Backend (`backend/Dockerfile`):** construcción multietapa (`eclipse-temurin:21-jdk-alpine` con Maven Wrapper `./mvnw` → `eclipse-temurin:21-jre-alpine` con `fontconfig`/`ttf-dejavu` preindexado). Ejecuta como usuario sin privilegios `anatomix` (`uid=1001`), embebe el modelo protegido `assets/models/eye-v1` en `/app/assets/models/eye-v1` (solo lectura, con manifiesto, procedencia y licencias), monta volumen persistente para materiales educativos en `/app/uploads/materiales-cursos` (o `-demo`), habilita apagado ordenado (`server.shutdown=graceful` + `ENTRYPOINT` en forma exec) y verifica salud real sobre `GET /api/estado`.
- **Frontend y proxy inverso (`frontend/Dockerfile` + `frontend/nginx/default.conf.template`):** construcción multietapa (`node:24-alpine` con `npm ci` y `npm run build` → `nginxinc/nginx-unprivileged:1.27-alpine`, `uid=101`, puerto interno `8080`). Sirve la SPA (`try_files $uri $uri/ /index.html`), archivos estáticos inmutables y el video `/media/anatomix-demo.mp4` con soporte HTTP Range (`206`), y actúa como proxy inverso para `/api/`, `/swagger-ui.html`, `/swagger-ui/` y `/v3/api-docs`, preservando cookies HttpOnly (`JSESSIONID`), cabeceras CSRF (`X-CSRF-TOKEN`), `Host`/`X-Forwarded-*` y `client_max_body_size 12m` con `proxy_buffering off` para streaming de GLB y materiales.
- **Orquestación aislada y segmentación de red:**
  - `infra/compose.app.yaml` (`name: anatomix-app`, `infra/.env.app.example`): entorno completo normal (`127.0.0.1:8088`), redes `edge` (`frontend` ↔ `backend`) y `datos` (`internal: true`, `backend` ↔ `postgres`/`mongodb`), volúmenes `app_postgres_data`, `app_mongodb_data`, `app_materiales_data`.
  - `infra/compose.app.demo.yaml` (`name: anatomix-app-demo`, `infra/.env.app.demo.example`): entorno demo completo (`127.0.0.1:8090`), redes `demo_edge` y `demo_datos` (`internal: true`), volúmenes `demo_postgres_data`, `demo_mongodb_data`, `demo_materiales_data`, más servicio de un solo uso `demo-init` bajo `profiles: ["init"]`.
  - Solo el contenedor Nginx expone un puerto al equipo anfitrión (`127.0.0.1`); PostgreSQL, MongoDB y Spring Boot no publican puertos en el anfitrión.
- **Validación estricta de hosts demo en contenedores (`ValidadorHostDemo`):** mantiene loopback (`127.0.0.1`/`localhost`/`::1`) y permite únicamente nombres de servicio internos de una sola etiqueta terminados en `-demo`/`_demo` (`postgres-demo`, `mongodb-demo`) cuando figuran explícitamente en `ANATOMIX_DEMO_HOSTS_PERMITIDOS`, resuelven exclusivamente a direcciones RFC 1918/locales y el servidor PostgreSQL reporta `inet_server_addr()` privado y `current_database()` terminado en `_demo`.

## Fortalecimiento de seguridad e integridad funcional (Prompts 072 y 072.1 · 02-12-2026)

- **Limitadores de frecuencia acotados en memoria (`LimitadorVentanaDeslizante`):** unifica el control por ventana deslizante de `EventoExploracionServiceImpl` (40 eventos / 10 s) y `LimitadorIntentosInvitacion` / `InscripcionCursoServiceImpl` (10 fallos / 10 min configurables) sobre `ConcurrentHashMap.compute`/`computeIfPresent` con reloj inyectable (`Clock`), limpieza atómica de ventanas expiradas, tope global estricto de 10 000 usuarios con rechazo seguro (*fail-closed*, sin expulsar nunca ventanas activas) y reserva atómica `adquirirIntento`/`liberarIntentoExitoso` que evita condiciones de carrera entre verificación y registro de fallos. Limitación documentada: al operar en memoria local de JVM, un futuro despliegue horizontal multi-instancia requeriría un almacenamiento compartido o limitación en el borde.
- **Unificación del motor de calificación:** `ActividadServiceImpl.responder()` delega íntegramente validación y puntuación en `MotorPreguntasService`, eliminando divergencias con `EvaluacionIntentoServiceImpl` y `PracticaUnificadaServiceImpl` y preservando consistencia ante secuencias cruzadas y concurrencia entre ambos endpoints.
- **Propagación correcta de `@PreAuthorize` y defensa en profundidad:** `ManejadorErrores` reenvía `AccessDeniedException` a `ExceptionTranslationFilter` para emitir `403`/`401` RFC 9457 (`application/problem+json`), `FichaAsignadaServiceImpl` verifica cuenta activa y rol vigente (`DOCENTE`/`ESTUDIANTE`) además del filtro HTTP, y `ValidationMessages.properties` + `messages.properties` garantizan mensajes Bean Validation en español independientemente del `Locale` del contenedor.
- **Auditoría JPA estandarizada:** `RecursoEducativo` (con `updatable = false` en `docenteId` y `creadoEn`), `Curso`, `ApuntePersonal` y `FichaAsignada` incorporan `AuditingEntityListener` con `@CreatedDate`, `@LastModifiedDate`, `@LastModifiedBy` y `@CreatedBy` (en las tablas con columna `creado_por`), alimentados por `AuditorAware<UUID>` sin modificar las migraciones `V1–V16`.
