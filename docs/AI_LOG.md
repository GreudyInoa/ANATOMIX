# Bitácora de uso de inteligencia artificial

## Prompt 069 · OpenAPI 3.1 y Swagger UI con seguridad integrada (Post-EVA2 / preparación EVA3) · 02-12-2026

Antigravity completó la documentación OpenAPI 3.1 de los 24 controladores REST del backend e integró Swagger UI manteniendo íntegras las políticas de sesión HTTP (`JSESSIONID` HttpOnly), CSRF (`X-CSRF-TOKEN`), roles, propiedad y `ActualizarSesionFilter`, consultando las skills `anatomix-backend`, `anatomix-security`, `anatomix-testing` y `anatomix-documentation`, así como documentación oficial en línea de springdoc-openapi y Spring Security 6 (Context7 MCP no estaba disponible en la sesión).

- **Estado inicial auditado:** `backend/pom.xml` usaba `springdoc-openapi-starter-webmvc-api:2.8.17` sin Swagger UI; `SeguridadHttp` protegía solo `GET /v3/api-docs` con `ADMIN`; `ContratoOpenApi` mostraba metadatos obsoletos (`ANATOMIX` `I1.2`), aplicaba el requisito `csrf` únicamente a `POST` (omitiendo `PUT`, `PATCH` y `DELETE`) y sobreescribía respuestas por heurísticas; ningún controlador declaraba `@Tag` ni `@ApiResponses` completos.
- **Cambios realizados:**
  - Sustitución de `springdoc-openapi-starter-webmvc-api` por `springdoc-openapi-starter-webmvc-ui:2.8.17` en `backend/pom.xml`.
  - Configuración explícita en `application.properties` (`ANATOMIX_OPENAPI_ENABLED`/`ANATOMIX_SWAGGER_UI_ENABLED` por defecto `true` en desarrollo, `persist-authorization=false`, `with-credentials=true`) y deshabilitación por defecto en `application-prod.properties` (`false`).
  - Protección de `/v3/api-docs`, `/v3/api-docs/**`, `/v3/api-docs.yaml`, `/swagger-ui.html` y `/swagger-ui/**` con `hasAuthority("ADMIN")` en `SeguridadHttp.java`, conservando `spring.web.resources.add-mappings=false` y denegación por defecto.
  - Reescritura de `ContratoOpenApi.java` (`ANATOMIX API REST` `1.0.0-eva3`, 14 etiquetas de dominio, esquemas `Problema` RFC 9457 y `ErrorCampo`, `sesion` + `csrf` en todos los métodos mutables) y anotación `@Schema` en `PageDto.java`.
  - Auditoría y anotación OpenAPI (`@Tag`, `@Operation`, `@Parameter`, `@ApiResponses`, contenidos binarios/GLB/multipart y códigos reales `200/201/204/400/401/403/404/409/413/415/429/503`) en los **24 controladores REST (131 endpoints)**.
  - Proxy de desarrollo en `frontend/vite.config.ts` (`/swagger-ui.html`, `/swagger-ui`, `/v3/api-docs`) para reutilizar la sesión HttpOnly local sin modificar la UI ni CORS.
  - Nuevas pruebas de integración Testcontainers: `OpenApiYSwaggerEva3Tests` (4 casos) y `OpenApiProduccionDeshabilitadaEva3Tests` (1 caso).
- **Incidencias detectadas y corregidas durante la verificación (evidencia real):**
  1. **Desaparición de `Problema` y `ErrorCampo` en `components.schemas`:** al ejecutar `OpenApiYSwaggerEva3Tests`, springdoc-openapi 2.8.17 reconstruía `components.schemas` tras escanear los controladores descartando los esquemas definidos solo en el `@Bean OpenAPI`. Se corrigió registrando `ErrorCampo` y `Problema` también dentro del `OpenApiCustomizer`, verificando inmediatamente su presencia completa en `/v3/api-docs`.
  2. **Omisión heredada de CSRF en `PUT`/`PATCH`/`DELETE`:** la inspección de `ContratoOpenApi.java` detectó que el customizer original de I1.2 exigía `csrf` solo en `POST`; se corrigió para cubrir `POST`, `PUT`, `PATCH` y `DELETE` y se validó automáticamente en los 131 endpoints.
  3. **Separación de etiquetas en controladores mixtos:** `AdminVideosController` (`/api/videos/publicados`) e `InscripcionCursoController` (`/api/me/cursos/{cursoId}/recursos/{recursoId}/archivo`) se configuraron con etiquetas por operación para evitar duplicación entre `Administración`/`Catálogo anatómico` e `Inscripciones e invitaciones`/`Materiales educativos`.
  4. **Prompt 069.1 · Herencia de DTO exitosos en respuestas de error `4xx`/`5xx`:** revisión directa de `/v3/api-docs` detectó que springdoc copiaba el tipo de retorno exitoso del método (p. ej. `PerfilOut` o `GuardarRespuestasOut`) en respuestas `@ApiResponse(responseCode = "4xx/5xx")` sin `content` explícito, impidiendo que la guarda condicional `content == null || content.isEmpty()` en `ContratoOpenApi` aplicara `Problema`. Se corrigió reemplazando incondicionalmente el contenido de toda respuesta `4xx`/`5xx` por `application/problem+json` + `#/components/schemas/Problema` (y limpiando cuerpo en `204`), se fijaron campos `required` en `Problema`/`ErrorCampo`, se documentó `500` únicamente en los 4 endpoints con lectura de E/S binaria (`throws IOException`) y se añadió la prueba exhaustiva `todasLasRespuestasDeErrorDeLos131EndpointsUsanProblemJsonYEsquemaProblema` validando los 131 endpoints y la correspondencia exacta de `413`, `415`, `429`, `500` y `503`.
- **Verificaciones ejecutadas:**
  - `.\mvnw.cmd verify` desde `backend/`: **45/45 pruebas aprobadas** (`0` fallos, `0` errores, `0` omitidas, `0` avisos `HHH90003004`), JaCoCo `cl.anatomix.service.impl` **66,27 % líneas (3583/5407) / 63,30 % instrucciones**, total **67,98 % líneas / 65,83 % instrucciones**, `ContratoOpenApi` 129/135 líneas y `SeguridadHttp` 69/73 líneas.
  - Playwright + Chrome headless sobre instancia aislada (`postgres:17.12-alpine` efímero en `127.0.0.1:55499` y JAR en `127.0.0.1:18089`, sin tocar datos de desarrollo): verificado rechazo anónimo `401`, carga autenticada como `ADMIN`, renderizado de los 14 grupos de endpoints, consulta `GET /api/admin/resumen` (`200`), rechazo de escritura `PUT /api/me` sin CSRF (`403 CSRF_INVALIDO`), obtención de token en `GET /api/auth/csrf`, autorización en memoria (`localStorage.length === 0`, `JSESSIONID` no visible en `document.cookie`), escritura exitosa `PUT /api/me` (`200`), `0` errores de página JS y 4 capturas verificadas visualmente.
- **Publicación autorizada (Prompt 069.1):** verificados todos los criterios de cierre, `git diff --check` limpio y publicados en `origin/main`.

## Prompt 068 · Documentación Javadoc del backend (Post-EVA2 / preparación EVA3) · 02-12-2026

Previo al inicio del encargo y con autorización expresa del propietario, se revisaron y publicaron los incrementos 067 y 067.1 en `origin/main` mediante el commit `3e7e6f1` (`perf: eliminate JPA N+1 queries and optimize database pagination`, 37 archivos publicados), dejando el árbol de trabajo limpio y preservando íntegro el historial de EVA2.

A continuación, Antigravity ejecutó un incremento estrictamente documental sobre el backend Java 21 / Spring Boot 3 consultando las skills `anatomix-backend` y `anatomix-documentation`:
- **Estado inicial auditado sobre el código vigente:** `cl.anatomix.controller` tenía 16/24 archivos con algún Javadoc (16/24 clases, 3/131 métodos públicos); `cl.anatomix.service` tenía 15/25 archivos (15/25 interfaces, 27/142 métodos públicos); `cl.anatomix.service.impl` tenía 16/25 archivos (15/25 clases, 2/144 métodos públicos). En conjunto, 31/50 archivos en servicios (coincidente con la auditoría histórica EVA2) y 32/417 métodos públicos documentados en los tres paquetes principales.
- **Cobertura alcanzada (91 archivos Java intervenidos):** 24/24 controladores (`131/131` métodos públicos y registros internos), 25/25 interfaces de servicio (`142/142` métodos públicos y registros de salida), 25/25 implementaciones (`144/144` métodos públicos usando `{@inheritDoc}` y notas reales de transaccionalidad, bloqueos, lotes, MongoDB y purga D18) y 17 componentes técnicos complementarios (`SeguridadHttp`, `ActualizarSesionFilter`, `ManejadorErrores`, `ComprobantePng`, `SanitizadorApunteHtml`, `ValidadorArchivoMaterial`, `ValidadorYoutube`, `AuditoriaConsolidada`, `AuditoriaConsolidadaConsulta`, `AuditoriaConsolidadaConsultaImpl`, `AuditoriaConsolidadaRepository`, `RecursoEducativo`, `RecursoEducativoRepository`, `ModeloAnatomicoRepository`, `EstructuraAnatomicaRepository`, `UsuarioRepository` y `ConfiguracionMongo`).
- **Incidencia detectada y corregida durante la validación:** la primera ejecución de `.\mvnw.cmd javadoc:javadoc` advirtió 7 etiquetas `@param` faltantes en los `record` internos públicos (`RegistroOut`, `LoginOut`, `CsrfOut`) de `AuthController.java`; se completaron y se volvió a validar con 0 errores y 0 avisos en los paquetes intervenidos.
- **Verificaciones ejecutadas:** `.\mvnw.cmd -DskipTests clean compile` y `.\mvnw.cmd -DskipTests compile` (`BUILD SUCCESS`, 224 fuentes Java 21), `.\mvnw.cmd javadoc:javadoc` sin modificar `pom.xml` (`BUILD SUCCESS`, sitio generado en `backend/target/reports/apidocs/index.html`), `git diff --check` sin incidencias y comprobación automatizada de 0 líneas funcionales alteradas fuera de comentarios Javadoc. No se ejecutaron suites Testcontainers ni cambios de código por restricción expresa del encargo.
- **Hallazgos técnicos registrados como pendientes de EVA3 (sin modificar código en este incremento):**
  1. Advertencias Javadoc (`doclint`) pendientes por ausencia de `@param` en `record` de `cl.anatomix.dto.*`.
  2. Posible inconsistencia del endpoint legado `ActividadServiceImpl.responder()` (`POST /api/actividades/{id}/intentos`, restringido a una única opción correcta por pregunta) respecto al motor unificado de preguntas (`EvaluacionIntentoServiceImpl` + `MotorPreguntasServiceImpl`).
  3. Ausencia de expulsión de entradas inactivas en el limitador de frecuencia en memoria (`ventanasPorUsuario`) de `EventoExploracionServiceImpl`.
- **Cierre (Prompt 068.1):** verificados los 91 archivos Java y la bitácora sin cambios funcionales ni artefactos generados (`git diff --check` limpio), y publicados en `origin/main`.

## Prompt 067.1 · Cierre y validación de optimización JPA (Post-EVA2 / preparación EVA3) · 02-12-2026

Antigravity cerró los puntos pendientes del Prompt 067 conservando el árbol de trabajo sin commit ni push:
- **Confirmación y corrección de `HHH90003004` en usuarios admin:** el log real de `.\mvnw.cmd verify` confirmó dos avisos `HHH90003004: firstResult/maxResults specified with collection fetch; applying in memory` originados en `UsuarioRepository.buscarAdmin()` (`@EntityGraph(attributePaths = "roles")` + `Pageable`). Se retiró el `@EntityGraph` de la consulta paginada y se añadió la precarga por lotes `buscarRolesPorUsuarioIds(Collection<UUID>)` en `AdminPanelServiceImpl.listarUsuarios()`, pasando a **5 consultas SQL constantes** con paginación real en PostgreSQL y **0 avisos `HHH90003004`** en toda la suite.
- **Videos educativos del explorador:** se sustituyó la carga fija `page=0&size=50` en `Explorador.tsx` por `VideosEstructuraPanel.tsx`, priorizando `unidadId` + `estructuraMeshKey` (con fallback a `soloGenerales=true`) y paginación progresiva bajo demanda (`size=6`), manteniendo el diseño actual y haciendo accesibles videos más allá del primer límite de página.
- **Pruebas frontend de consumidores paginados:** se añadieron `FichasAsignadasSeccion.test.tsx`, `CursoEstudianteVista.test.tsx` y `ExploradorVideos.test.tsx` (**9/9 pruebas aprobadas**, 0 avisos ESLint nuevos), cubriendo navegación, CRUD con retroceso automático al eliminar el último ítem de una página, estados vacíos y manejo de errores.
- **Verificación aislada de fallos heredados en commit base `0f4a782`:** mediante `git worktree` temporal se demostró que los 4 fallos de Vitest (`Catalogo.test.tsx` ×2, `Docente.test.tsx` ×2) y los `42 errors, 3 warnings` de ESLint son idénticos y preexistentes en `0f4a782`; quedan documentados para el incremento de calidad frontend.
- **Revisión estricta de `V16` y `AuditoriaConsolidada`:** la nueva prueba `migracionV16CompatibleDesdeV15IndicesValidosVistaSinDuplicadosYSoloLectura` verificó el upgrade Flyway `V15 → V16` sobre datos existentes, validez (`indisvalid = true`) de los 6 índices, unicidad sin duplicados en `v_auditoria_consolidada` y carácter de solo lectura en PostgreSQL. Al comprobar los métodos del repositorio por reflexión, se detectó que `JpaSpecificationExecutor` exponía `delete(Specification)` en Spring Data JPA 3.x; se reemplazó por el fragmento de solo lectura `AuditoriaConsolidadaConsulta`/`AuditoriaConsolidadaConsultaImpl` con `CriteriaBuilder`.
- **Verificación final:** `.\mvnw.cmd verify` **39/39 pruebas aprobadas** (`0` `HHH90003004`), JaCoCo total **67,32 % líneas / 65,39 % instrucciones** y `cl.anatomix.service.impl` **66,09 % líneas / 63,33 % instrucciones**; frontend `npm run build` (`tsc --noEmit` + `vite build`) aprobado sin errores.

## Prompt 067 · Optimización de persistencia JPA y paginación (Post-EVA2 / preparación EVA3) · 01-12-2026

Antigravity ejecutó la corrección de deuda técnica posterior a la entrega EVA2 (commit `168a67c`), conservando los cambios posteriores incluida `/como-funciona`. Se midió primero el comportamiento real previo mediante Hibernate `Statistics` y `StatementInspector` sobre Testcontainers (`postgres:17.12-alpine`), confirmando crecimiento lineal `O(U + M)` en catálogos (`19` SQL en `CatalogoAnatomiaServiceImpl.catalogo()` y `22` SQL en `AdminPanelServiceImpl.catalogo()` con 6 unidades y 11–12 modelos) y cargas completas en memoria en `listarPapelera()`, `listarAuditoria()`, `resumen()`, `FichaAsignadaRepository` y `AdminVideosController.publicados()`.

**Cambios implementados y verificados:**
- Eliminación de consultas N+1 en `CatalogoAnatomiaServiceImpl.catalogo()` y `AdminPanelServiceImpl.catalogo()` mediante consultas por lotes (`IN`) en `ModeloAnatomicoRepository` y `EstructuraAnatomicaRepository`, reduciendo a `4` y `6` consultas SQL constantes (`O(1)`) sin productos cartesianos ni relaciones `EAGER`.
- Migración Flyway `V16__optimizacion_indices_y_vista_auditoria.sql` (sin tocar `V1`–`V15`) con 6 índices focalizados y vista de solo lectura `v_auditoria_consolidada`, respaldando la entidad `@Immutable` `AuditoriaConsolidada` y `AuditoriaConsolidadaRepository` (`JpaSpecificationExecutor`) para `listarAuditoria()` (`3` SQL con `LIMIT/OFFSET` real) y `resumen()` (`LIMIT 6`).
- Paginación polimórfica real en PostgreSQL para `listarPapelera()` mediante `RecursoEducativoRepository.buscarPapeleraAdmin()`, eliminando `paginarMemoria()` y `consolidarAuditoria()`.
- Paginación real con `Pageable` y `PageDto<T>` (validación de `page`, `size` 1–50, `sort` permitido y desempate `id ASC`) en `FichaAsignadaDocenteController`, `FichaAsignadaEstudianteController`, `FichaAsignadaRepository`, `AdminVideosController.publicados()` y `VideoEducativoRepository`, actualizando los tres consumidores frontend (`FichasAsignadasSeccion.tsx`, `CursoEstudianteVista.tsx` y `Explorador.tsx`).
- Nueva suite de integración `PersistenciaYPaginacionEva3Tests` (3 pruebas integrales con medición verificable de SQL y `LIMIT/OFFSET`). Verificación completa: `.\mvnw.cmd verify` **36/36 pruebas aprobadas**, JaCoCo `cl.anatomix.service.impl` **66,09 % líneas / 63,22 % instrucciones** (total 67,14 % líneas / 65,09 % instrucciones); frontend `npm run typecheck` y `npm run build` aprobados (0 errores). No se realizó commit ni push.

**Incidencias detectadas y corregidas durante la implementación (evidencia real):**
1. **Parámetro `Instant` en `JdbcTemplate` con PostgreSQL:** en el fixture SQL de `PersistenciaYPaginacionEva3Tests`, pasar `Instant.now()` directo a `JdbcTemplate.update` lanzó `PSQLException` por tipo inferido; se corrigió usando `Timestamp.from(...)`.
2. **Nombre de campo JSON en DTO de auditoría:** la primera ejecución de `PersistenciaYPaginacionEva3Tests` verificó `fuente` en lugar del campo real `origenRegistro` de `AdminDtos.AuditoriaItemOut`; se corrigió la aserción preservando el contrato existente.
3. **Regla ESLint `react-hooks/set-state-in-effect`:** al revisar ESLint sobre los tres archivos frontend modificados, se detectó un `setState` síncrono dentro de un `useEffect` recién agregado en `FichasAsignadasSeccion.tsx`; se reemplazó por estado derivado asociado a `inscripcionId` para no introducir nuevos errores de lint.

## Prompts 054–058 · MongoDB, fichas asignadas, adaptación móvil, limpieza, validación y entrega · 29-11-2026

Antigravity completó la integración de MongoDB 8.0 autenticado (`evento_exploracion` con 4 índices y tolerancia `HTTP 503`), la migración Flyway `V15` y CRUD completo de `FichaAsignada` (herencia `JOINED`, `@ContenidoEducativoValido`, `@Version`, baja lógica, restauración a borrador e historial), la adaptación responsive móvil/tableta (drawers docente y administrativo, formularios, tablas y visor 3D táctil), la limpieza de `formatoAdmin.ts`, la prueba de rollback real y purga D18 aislada (`RollbackYPurgaD18Eva2Tests`), la configuración de JaCoCo 0.8.13, `mvnw.cmd verify` (33/33 aprobadas, 64,73 % líneas en `service`), Lighthouse móvil sobre `frontend/dist` (Accesibilidad 100, Buenas prácticas 96), Playwright (24/24 en 6 viewports sin desbordamiento) y la documentación definitiva (`README.md`, `EYE_V1_DISTRIBUTION.md`, `ACADEMIC_DELIVERY_REPORT.md`, matriz de 4 SGBD en `DECISIONS.md`).

**Errores de IA detectados y corregidos durante esta etapa (evidencia real):**
1. **Precedencia de propiedades en Testcontainers (`PostgresDePrueba`):** la propiedad `spring.data.mongodb.uri` registrada vía `@DynamicPropertySource` en la clase base impedía que `FichasYMongoEva2Tests` conectara a su `MongoDBContainer` aislado, provocando `503` en el primer `POST`. Se corrigió moviendo el valor de aislamiento base a `@TestPropertySource` (menor precedencia que `@DynamicPropertySource`), resolviendo el enlace sin afectar el resto de las clases de prueba.
2. **Bloqueo del event loop en el script de Lighthouse (`run_lighthouse.mjs`):** el primer script invocó `execFileSync` en el mismo proceso Node que servía `frontend/dist` en `127.0.0.1:4173`, causando `ETIMEDOUT`. Se corrigió usando `promisify(execFile)` asíncrono y las tres auditorías completaron con éxito.
3. **Contrato `ProblemDetail` y columna 3FN en pruebas nuevas:** `FichasYMongoEva2Tests` inicialmente verificó `errors` en vez de `fieldErrors` y envió `POST` anónimo sin renovar CSRF; `RollbackYPurgaD18Eva2Tests` consultó `curso_id` en `ficha_asignada` cuando la columna reside en la tabla padre `recurso_educativo` (`JOINED`), y esperó `PURGA_DEFINITIVA` en vez de `PURGADO_D18`. Todos se corrigieron contrastando el código fuente real sin relajar validaciones ni seguridad.
4. **Disfraz de datos en `formatoAdmin.ts`:** se detectó que funciones heredadas reemplazaban textos reales que contenían palabras de prueba; se simplificaron para mostrar fielmente los datos almacenados.

## Prompt 031 · 27-11-2026

Codex consultó mediante Figma MCP los frames 428:518, 489:650, 470:680, 470:788, 470:896, 470:1004, 470:1436, 470:1544 y 973:1424, descargó al repositorio los recursos visuales necesarios y no editó Figma. Implementó perfiles personal/docente, modales, persistencia del contexto elegido en login y guardas de navegación. En backend añadió consulta/edición de perfil y cambio de contraseña con contraseña actual, DTO, servicio transaccional y reglas Spring Security.

La propuesta inicial de cambiar directamente entre espacios desde el perfil fue descartada por contradecir el prompt: ahora se requiere logout y nuevo login. También se dejó visible el límite real de preferencias/privacidad y de revocación de otras sesiones, en vez de simular persistencia o cierre global. Playwright detectó que dos exports PNG incluían fondos o contenido compuesto incorrecto y que el layout desbordaba 36 px a 768 px; se sustituyeron por SVG transparentes y se movió el apilado responsive a 900 px. Aprobaron 24 pruebas backend y 22 frontend, además de typecheck, lint, build y diff check. Playwright verificó registro, ambos modos, edición, contraseña, recarga, guardas, logout y 360/768/1280/1440 px con capturas `output/playwright/p031-*.png`. No hubo commit, push ni edición de PDF.

## Prompt 028 · Implementación del espacio docente · 27-11-2026

Codex leyó el encargo aprobado, AGENTS.md y las skills de frontend, Figma, seguridad, pruebas, DevOps, React y Playwright. Consultó mediante Figma MCP los contextos y capturas de Vista general, formulario, pendiente, corrección, aprobada y cursos; descargó localmente los SVG visibles del prototipo. No editó Figma ni reauditó el archivo completo.

La implementación creó el shell y sus estados sobre los contratos existentes. Las pruebas se escribieron antes del código: cuatro casos fallaron contra el panel anterior y luego aprobaron para cuenta sin solicitud, PENDIENTE, APROBADA sin rol vigente y multipart real. El acceso a actividades monta el CRUD anterior solo con `DOCENTE`; los módulos sin backend se rotulan como pendientes y sus acciones permanecen deshabilitadas. La elegibilidad administrativa no resuelta se bloquea sin conceder capacidades.

Playwright usó cuentas sintéticas generadas para esta comprobación. Recorrió registro/login, solicitud PNG real, consulta PENDIENTE, 403 directo de `/api/docente/**`, promoción controlada de una cuenta sintética y acceso al listado de actividades tras renovar la sesión. Detectó dos incidencias durante la ejecución: el origen `127.0.0.1:5173` fue rechazado por la política local configurada para `localhost:5173`, por lo que se repitió desde el origen autorizado; y la primera captura de 1024 px reveló que una media query dejaba una sola columna de grid, por lo que el contenido aparecía debajo del lateral. Se corrigió la plantilla de columnas y se repitieron geometría y captura sin desbordamiento.

La verificación final aprobó 16 pruebas frontend, typecheck, lint, build y 22 pruebas backend con empaquetado. El primer `verify` no pudo reemplazar un JAR abierto pese a que las pruebas habían aprobado; se detuvo exclusivamente el backend ANATOMIX, se ejecutó `clean verify` con éxito y se levantó de nuevo junto con PostgreSQL y Vite. No hubo commit ni push. Las diferencias de formatos/tamaño del comprobante, reenvío y CRUD de cursos quedaron documentadas, no simuladas.

## Prompt 026A · Actualización técnica del espacio docente · 27-11-2026

Codex leyó el encargo, AGENTS.md y las skills de documentación, revisión, Figma, seguridad, backend, base de datos y PDF. Consultó en modo lectura los 15 nodos Figma indicados y solicitó cinco capturas representativas; no editó el archivo ni auditó las 323 pantallas. Registró como declaración del propietario el inventario 156/167 y la verificación estructural de 2.600 acciones, dejando pendiente la reproducción completa.

Se contrastaron Spring Security, controladores, servicios, entidades, validadores, migraciones, pruebas y rutas React. La revisión encontró reutilizables la sesión/CSRF, la identidad permanente, la aprobación docente y el CRUD de actividades. Detectó que el contrato ejecutable admite solo PNG de 2 MiB frente a PDF/JPG/PNG de hasta 10 MB en Figma; que el backend permite un expediente nuevo tras corrección/rechazo pero no ofrece edición/reenvío específico; y que no existen clases ni migraciones de cursos, inscripciones, estudiantes o papelera. Se consultaron las páginas físicas 11 y 13–15 de `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf`; las pp. 13–15 confirman el CRUD docente completo de cursos y recursos, la acción en nombre del estudiante y la restauración como obligaciones de Unidad 3.

La actualización distingue código existente, diseño aprobado, contrato propuesto y pendientes. Solo se editaron documentos técnicos; no se ejecutaron pruebas de aplicación porque no cambió código. La comprobación de cierre se limita a revisión de diff y `git diff --check`, sin commit ni push.

## Prompt 027 · Movimiento del carrusel · 27-11-2026

Codex diagnosticó la animación existente con Playwright y trazas de rendimiento de Chromium. La medición separó layout, actualización de estilos, pintura y prepintado, y una prueba aislada confirmó el coste del desenfoque animado. Se unificaron duración y curva para pista, escala y opacidad, se retiró el filtro de la transición y se añadió una cola acotada para pulsaciones consecutivas. Una prueba focalizada falló antes del cambio porque dos clics saltaban directamente al tercer estado y aprobó después al comprobar la serialización por `transitionend`. Playwright verificó ambos sentidos, estados intermedios y movimiento reducido. No se declaró una tasa de FPS, no se instalaron dependencias y no se modificaron elementos protegidos, backend, Figma ni otras pantallas.

## Prompt 026 · Refinamiento del catálogo · 27-11-2026

Codex leyó el encargo, AGENTS.md y las skills pertinentes, y consultó con Figma MCP `get_design_context` y `get_screenshot` de catálogo `3:24`, modal `194:103` y estados `116:53`/`116:119`. Comprobó los cinco PNG aportados por el propietario y documentó que fueron generados mediante ChatGPT para ANATOMIX, con uso decorativo y sin validación anatómica formal. Refinó navbar, tarjetas, pista animada y modal; conservó el retorno contextual en el salto registro→login. La descarga del SVG temporal del icono desde Figma quedó bloqueada por red, por lo que se recreó localmente el icono decorativo; no se copiaron PNG de procedencia incierta del prototipo.

Playwright generó capturas de siete tamaños, tres estados, transición en ambos sentidos, modal y pantallas aprobadas. Comprobó ancho sin desbordamiento, imágenes cargadas, controles, teclado, módulos bloqueados, retorno y 401 anónimo del GLB. Detectó que Escape cerraba el modal sin devolver el foco; tras ajustar el cierre, repitió el caso con foco restaurado. Al no encontrar credenciales sintéticas reutilizables documentadas, creó una cuenta sintética en desarrollo y comprobó registro→login→explorador, sesión ESTUDIANTE, manifiesto protegido 200 y entrada directa desde catálogo autenticado; no expuso las credenciales. Typecheck, lint, 11 pruebas Vitest y build aprobaron. No se editó Figma ni se hizo commit o push. La aceptación visual del propietario sigue pendiente.

## Prompt 025 · Catálogo anatómico de escritorio · 26-11-2026

Codex consultó mediante Figma MCP `get_design_context` y `get_screenshot` de `3:24`, `116:53` y `116:119`; contrastó el repositorio y conservó las pantallas aprobadas. Implementó en `/catalogo` la composición de escritorio y un carrusel de tres posiciones con orden ojo, corazón, oído, sistema respiratorio y sistema óseo; solo el ojo enlaza al explorador protegido. Los PNG anatómicos de Figma carecen de autorización de reutilización verificable y quedaron pendientes con especificaciones en `frontend/src/assets/catalogo/README.md`. La descarga de SVG nuevos desde Figma falló por bloqueo de red; se reutilizaron vectores aprobados de la portada y se dibujó una curva decorativa propia. Playwright comprobó siete tamaños de escritorio, tres tamaños adicionales, controles, teclado, módulos futuros y retorno contextual del visitante; las capturas reales están en `output/playwright/`. `typecheck`, `lint`, Vitest (10 pruebas) y build aprobaron. No se editó Figma ni se hizo commit o push; la fidelidad anatómica espera ilustraciones originales autorizadas y aprobación visual.

## Prompt 009 · 26-11-2026

Codex consultó el Prompt 009, Git, documentación y skills locales; leyó el nodo de explorador de Figma mediante MCP y documentación actual de Three.js, React Three Fiber y Spring Boot con Context7. Ejecutó la integración protegida del GLB, la interfaz 3D y una revisión visual reproducible sobre el `.blend` existente. La primera exportación revisada falló glTF Validator por UV ausente en el limbo y textura 768 × 768; se corrigió en el script y la exportación final obtuvo cero incidencias. Playwright detectó una pupila rosada y una apariencia demasiado grande del nervio en perspectiva; se oscurecieron superficies interiores, ajustó el encuadre y moderó el nervio. Las capturas y pruebas reales se registran en `PROJECT_STATUS.md`. No se editaron Figma/PDF ni se hizo commit o push; la revisión anatómica experta y la licencia de distribución siguen pendientes.

## IA-008 · Cierre de Prompt 006 · 26-11-2026

Codex revisó los 44 archivos informados, las pruebas focalizadas del CRUD y la actividad, el índice candidato y las exclusiones de secretos y artefactos. La revisión de procedencia detectó que los PNG descargados desde Figma no incluían autorización de redistribución verificable. Se retiraron esos dos archivos y las capturas que los reproducían; una composición abstracta propia en CSS ocupa el espacio visual sin simular anatomía. Se añadió una aserción de que el intento persistido pertenece al usuario de la sesión. `ActividadTests`, typecheck, lint, Vitest y build aprobaron después de la corrección. Playwright comprobó portada y catálogo a 1280/1440 sin desbordamiento horizontal. Se conservaron las evidencias del CRUD que no contienen los activos retirados. Este cierre fue autorizado para commit y push con el mensaje indicado por el propietario.

## IA-007 · Prompt 006 · 25-11-2026

Codex implementó el flujo docente y estudiantil del ojo sobre I1.2, consultó los frames Figma necesarios y `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf` §§4.3–4.5, pp. 11–12. Creó V2 y los contratos, servicios, rutas, pantallas y pruebas indicados en [estado](PROJECT_STATUS.md#prompt-006--experiencia-web-y-actividad-del-ojo--25-11-2026). Detectó mediante prueba HTTP un conflicto de orden al reemplazar preguntas y lo corrigió con vaciado y `flush` transaccional. Detectó asimismo la consulta JPQL con parámetro nulo que PostgreSQL no podía tipar; la cambió por parámetro vacío. Playwright reveló el 403 de CORS al usar `127.0.0.1:5173` en lugar del origen configurado `localhost:5173`; la ejecución local se documenta con este último. El propietario reorientó el cierre visual a Desktop First durante la sesión. No se editó Figma ni los PDF y no se autorizó commit/push.

## IA-006 · Auditoría de cierre de I1.1 · 25-11-2026

Codex revisó con el modelo GPT-6.2 Sol los archivos modificados y nuevos, las dependencias resueltas y el alcance del primer commit. Comparó ambos Markdown restaurados con `HEAD` y el índice, y reprodujo el efecto de actualizar sus metadatos en una copia del índice. Repitió las pruebas en Windows, inspeccionó el JAR y ejecutó `npm audit`. La corrección de cierre actualiza el estado y esta bitácora. La decisión de crear el commit queda a cargo del propietario. [Resultados de I1.1](PROJECT_STATUS.md#i11--base-ejecutable-local--25-11-2026)

## IA-005 · Implementación y verificación de I1.1 · 25-11-2026

El estudiante encargó a Codex comprobar el entorno e inicializar la base de Spring MVC y React. Codex contrastó las decisiones de planificación con los PDF, siete skills ANATOMIX, Context7, la documentación oficial y los metadatos de dependencias. Creó los dos proyectos, el wrapper, la configuración de pruebas y la pantalla técnica. La selección de versiones y del paquete base queda para revisión del propietario.

Durante la verificación, la primera consulta del PDF oficial leyó las páginas 5 y 11, pero usó un método de cierre incorrecto de PDF.js. Se corrigió la consulta para cerrar la tarea de carga y leer directamente las páginas de V11. En WSL el JDK temporal se extrajo inicialmente en el directorio personal. Se cotejaron los nombres con el manifiesto de la distribución y las fechas de creación antes de trasladar los archivos de la prueba a un directorio temporal aislado. También se comprobó la diferencia de formato ZIP/TAR del wrapper y se corrigió el 404 de favicon observado en el navegador.

El registro de verificación distingue las pruebas HTTP en dos sistemas, la prueba de componente y las observaciones del navegador. La aceptación académica y del propietario continúa pendiente. [Resultados](PROJECT_STATUS.md) · [Decisiones](DECISIONS.md) · [Comandos reproducibles](../README.md#entorno-y-ejecución)

## IA-004 · Cierre definitivo y preparación del primer commit

| Campo | Registro acreditable |
|---|---|
| Fecha | 25 de noviembre de 2026, America/Santiago |
| Herramienta | Codex, agente de esta sesión; identificación de modelo según contexto de ejecución |
| Objetivo | Consolidar decisiones aprobadas, estrategia Eye V1 y traspaso; verificar archivos antes de primer commit/push autorizados |
| Entrada | Petición de cierre definitivo en adjunto del usuario; documentación P0/P1, dos GLB candidatos ya inspeccionados y sus reportes |
| Decisión aceptada | HRA como posible base, OrganUI/BodyParts3D como complementos condicionales, creación propia cuando corresponda; visor genérico por manifiesto |
| Trabajo documental | D16, estrategia Eye V1, actualización de arquitectura, requisitos, plan, evaluación, manifiesto de procedencia, handoff y skill 3D |
| Límites | No se fusionaron modelos ni se creó `.blend`/GLB; no hay revisión experta, pruebas físicas o aplicación. El resultado Git y validaciones de este cierre se registra en el informe final y reportes de evidencia, no se presupone aquí |

Esta entrada registra una decisión y preparación reales; no acredita por sí sola un modelo aceptado ni sustituye la cuota académica de usos de IA.

## IA-003 · Cierre de planificación y evaluación de activos 3D

| Campo | Registro acreditable |
|---|---|
| Fecha | 25 de noviembre de 2026, America/Santiago |
| Herramienta/modelo | Codex, modelo de sesión GPT-6 Sol según contexto visible |
| Objetivo | Registrar aprobaciones P1, revisar coherencia con OF §5.7, evaluar candidatos anatómicos reales y preparar traspaso |
| Prompt resumido | Consolidar documentación, investigar HRA/NIH/OrganUI, medir y renderizar GLB, comparar adquisición/adaptación/modelado Blender, sin iniciar aplicación |
| Fuentes | Siete PDF ya leídos; HRA, NIH 3D, BodyParts3D/OrganUI, NEI, NCBI Bookshelf, Blender; Figma y documentos locales previos |
| Herramientas | Búsqueda web y fuentes primarias; curl para dos GLB; Node para hash/inspección; gltf-validator; Three.js y Playwright MCP para renders; `apply_patch`, Git y validadores locales |
| Resultado aceptado como preparación | Enfoques aprobados registrados; HRA v1.3 recomendado solo como base de adaptación; OrganUI separado y commit identificado/verificado por hash; manifiesto y mapa de mallas propuesto, capturas reales y revisión de ocho casos |
| Errores o límites detectados | Primer render HRA salió vacío por centrar antes de escalar; se corrigió la transformación y se repitió la captura. El validador halló normales no unitarias en ambos GLB; no se presentó una carga WebGL correcta como validación del activo. La pupila etiquetada en HRA no demuestra abertura anatómica |
| Evidencia | `design/assets/3d/provenance.json`, `docs/evidence/3d/`, `ASSET_3D_EVALUATION.md`, `TECHNICAL_CONSISTENCY.md`, `ANATOMIX_HANDOFF.md`; validación final: 16 comprobaciones aprobadas, 0 fallidas, más 38 documentales aprobadas |
| Pendiente | Revisión clínica/visual, Blender y `.blend`, GLB derivado corregido, prueba móvil física, aprobación de detalles ER/API, producto y pruebas funcionales |

Esta entrada acredita un uso real de IA y una corrección observada; no reconstruye resultados ni cuenta como la cuota de usos académicos por parte. Las capturas proceden del GLB descargado en Chromium, no de una imagen generada. Ninguna evidencia se declara prueba clínica ni benchmark móvil.

## IA-002 · Propuesta técnica P1

| Campo | Registro acreditable |
|---|---|
| Fecha | 25 de noviembre de 2026, America/Santiago |
| Herramienta/modelo | Codex, modelo de sesión GPT-6 Sol según contexto de esta ejecución |
| Objetivo | Cerrar propuestas técnicas de identidad, herencia, ER, API, operación docente y activo 3D para revisión del estudiante |
| Prompt resumido | Comparar sesión/JWT y dos alternativas de herencia; diseñar ER/colección Mongo, contratos y ficha docente; revisar GLB y prototipo, sin implementar |
| Fuentes | Siete PDF y documentación fase 0, skills locales; Context7 para Spring Security/Hibernate/Flyway/Mongo; documentación oficial consultada en web |
| Propuesta aceptada como borrador | Sesión CSRF, identidad permanente con roles, JOINED en recursos educativos, ficha asignada, diccionario ER y rutas nuevas marcadas N |
| Qué se corrigió y por qué | Se evitó tratar `JOINED` entre Estudiante/Docente como múltiple rol automático; se distinguió cookie HttpOnly de sesión del token CSRF que la SPA debe poder enviar. El inventario Figma 282 histórico no se atribuyó a la consulta actual de 274 |
| Evidencia | Cuatro documentos P1 y actualizaciones de DECISIONS/REQUIREMENTS/DEVELOPMENT_PLAN/PROJECT_STATUS; `evidence/p1-validation.json`: 38 comprobaciones aprobadas, 0 fallidas, 24 Markdown sin incidencias |
| Estado | Todas las decisiones que alteran V11 quedan pendientes de aprobación; no hay implementación ni medición 3D |

Es un único uso relevante de IA para P1, no varios registros creados para alcanzar la cuota. Los enlaces a fuentes externas se usan para justificar el diseño, no prueban que una configuración se haya ejecutado.

Solo registra actividades acreditables de esta sesión. No se reconstruye el historial de diseño de Figma ni el de los PDF como si lo hubiera realizado este agente. OF pp. 8 y 19 exige para individual ≥10 usos relevantes por parte y al menos tres errores IA detectados/corregidos; esta entrada no acredita haber cumplido esas cuotas.

## IA-001 · Preparación documental de fase 0

| Campo | Registro |
|---|---|
| Fecha | 25 de noviembre de 2026, referencia America/Santiago |
| Herramienta/modelo | Codex, agente basado en GPT-6 según la sesión; identificador exacto de ejecución no verificado |
| Responsable | Estudiante del proyecto, con apoyo del agente; no se atribuye aprobación de cada decisión por existir este registro |
| Objetivo | Revisar requisitos y preparar repositorio/documentación sin implementar la aplicación |
| Prompt resumido | Leer siete PDF y Figma, revisar diez skills, crear AGENTS, ocho documentos técnicos y archivos raíz, planificar monorepo y reportar evidencias reales |
| Fuentes | Siete PDF de docs/, diez SKILL.md locales, README/Git y consultas MCP al Figma oficial |
| Propuesta aceptada para generar artefactos | Consolidar requisitos por prioridad, separar obligaciones/propuestas/experimentos, conservar reglas V11 y registrar contradicciones sin resolverlas unilateralmente |
| Resultado generado | AGENTS, README, ocho Markdown, .gitignore/.editorconfig, directorios reservados, inventario Figma, manifiesto PDF y ajustes de las diez skills |
| Decisiones conservadas | Ojo primero, actividad con CRUD docente, recursos protegidos, categoría opcional, JOINED conceptual y WebXR experimental |
| Decisiones no tomadas | JWT/sesión, ER físico definitivo, transición de roles, nuevas rutas faltantes, retención y licencias no verificadas |
| Evidencia de revisión | REQUIREMENTS con páginas, FIGMA_REFERENCE con muestra observada, DECISIONS con pendientes y PROJECT_STATUS con validación ejecutada |

Se usaron `exec_command` para inspección, versiones y validación; PDF.js/canvas aislados para extracción por página y render; `apply_patch` para archivos; Figma MCP para sesión de consulta, metadata, inventario y tres capturas. Se revisaron las instrucciones de skills locales y de proceso, PDF, autoría de skills y Figma. Se buscó una referencia de estilo con la herramienta conectada; devolvió una lista vacía y se siguió el tono solicitado sin afirmar coincidencia con un estilo recuperado.

Context7 y Playwright estaban expuestos como herramientas. No se consultaron APIs de implementación ni se ejecutaron pruebas de navegador de una aplicación inexistente. No se contactó a personas, no se guardaron credenciales ni se publicaron cambios.

## Correcciones observadas durante la sesión

1. La comprobación inicial encontró un comando `python`, pero su ejecución reveló que era el alias de Microsoft Store. Se corrigió la expectativa de disponibilidad; se usaron dependencias Node locales en `tmp/phase0`, sin instalar Python ni cambiar Windows.
2. El script temporal de extracción llamó `doc.destroy()`, método inexistente en el objeto usado. La primera ejecución se detuvo después del primer PDF. Se corrigió a `loading.destroy()` y se repitió la extracción completa: siete documentos, 79 páginas con texto. No se dio por leído el resto a partir de aquella ejecución fallida.
3. El primer inventario amplio de Figma excedió el límite de retorno (64.549 bytes frente a 48.000). Se redujo la consulta a páginas y después a datos acotados; se obtuvo el inventario sin modificaciones de diseño. No se interpretó el error como una auditoría completada.
4. Las skills aún hablaban de V11 como documentación por llegar y la de seguridad ampliaba en exceso el disparador de una skill global. Se sustituyeron esas referencias por fuentes disponibles y se acotó el uso de la revisión de seguridad al alcance que realmente admite.
5. La primera invocación de Markdownlint apuntaba al módulo de biblioteca y terminaba sin salida, lo que no probaba haber analizado archivos. Se inspeccionó el campo bin de package.json y se ejecutó la entrada CLI correcta; la validación ahora exige evidencia de 20 archivos procesados. La salida final fue cero incidencias.

Son incidencias distintas y acreditables del mismo encargo, no registros históricos separados de uso. Las validaciones de estructura y contenido no prueban por sí solas que las skills guiarán correctamente todos los trabajos futuros.

## Cómo continuar la bitácora

Añadir un registro por uso relevante real, con fecha, herramienta/modelo comprobable, objetivo y prompt resumido, propuesta, aceptación/rechazo, corrección y motivo, verificación y evidencia. No dividir artificialmente una sesión para alcanzar mínimos. Referenciar cambios y resultados del estudiante y distinguir lo sugerido por IA de lo aprobado o probado. El registro de cada parte se anexará al informe académico.

# I1.2 · Registro de asistencia IA, 25-11-2026

Se utilizó Codex para consultar los siete PDF originales mediante extracciones por página ya presentes y verificar sus hashes, leer documentación y skills locales, definir parámetros concretos de I1.2, generar código de infraestructura, migración, servicios, controladores, seguridad, pruebas e instrucciones de reproducción. Se consultó Context7 para Spring Boot 3.5.16 y documentación primaria de Spring Security, springdoc y la imagen oficial PostgreSQL. Las decisiones técnicas adoptadas están en `DECISIONS.md`; el resultado real de las pruebas se documenta en `PROJECT_STATUS.md` y en la respuesta final de la sesión.

Correcciones comprobables durante este trabajo: se sustituyó un PNG sintético de prueba con CRC inválido por uno válido, se recuperó Docker Desktop tras perderse el daemon y se reforzó el nivel de logging al detectar `DEBUG` heredado. Estas correcciones no se cuentan como evidencia de usuarios o rendimiento. No se modificaron PDF ni Figma.

En el cierre autorizado de I1.2, Codex revisó el diff y las pruebas de seguridad existentes, reutilizó las evidencias de roles y documentos privados y añadió una prueba aislada de expiración. La primera ejecución falló porque Tomcat mantuvo la sesión con un timeout de un segundo configurado solo por propiedad. Se corrigió el login para fijar el intervalo efectivo desde la misma propiedad y la prueba pasó con 401 tras la inactividad. Después se ejecutaron únicamente las pruebas de autenticación, expiración y solicitud afectadas. La comprobación bajo HTTPS se conservó como pendiente.
# Prompt 029 · 27-11-2026

Se revisaron los nodos Figma 1908:1937, 1908:1730, 974:1430 y 583:839 y el código de login, catálogo y espacio docente. Se corrigió el estado compartido de formulario, la navegación según el acceso elegido, el aviso de éxito y la cabecera autenticada. Se añadió un menú de perfil reutilizable y se redujo el espaciado del formulario docente. Se ejecutaron typecheck, lint, Vitest (17 pruebas aprobadas), build y `git diff --check`. Playwright comprobó el recorrido con cuentas sintéticas, menú, logout y cinco viewports; guardó capturas en `output/playwright/p029-*.png`. El espacio docente espera aprobación visual; se observó autocompletado externo de Chromium tras registro, con almacenamiento local/de sesión vacío.

## Prompt 030 · 27-11-2026

Se consultó por Figma MCP el formulario docente 974:1430 y los perfiles 428:518, 489:650, 470:788 y 470:1436, además de referencias de navegación del proyecto. Se midieron con Playwright los navbar de portada, catálogo y docente en cinco viewports, y el formulario a 1440×900 y 1920×820. Se implementaron la separación de experiencias, perfil real y marca compartida; se corrigió el margen global heredado que agrandaba el formulario. Se verificó una cuenta estudiantil sintética y una docente sintética, incluido el cambio de espacio y el logout. Typecheck, lint, 18 pruebas Vitest, build y diff check aprobaron. No se modificó el backend ni Figma.
