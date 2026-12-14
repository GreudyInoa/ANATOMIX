# Validación Integral de ANATOMIX y Cumplimiento Académico EVA3

> **Cierre técnico y académico definitivo (Prompt 083 · 14/12/2026):** la sección **0A** registra las comprobaciones definitivas ejecutadas sobre el código final posterior a la limpieza de comentarios (`081.1`, `Flyway V1–V28`), aclara con exactitud el reporte Playwright `082.3`, incorpora las nuevas evidencias reales de CRUD docente móvil (`360×800`) y caída/recuperación en vivo de MongoDB (`§5.7.7`), y consolida la trazabilidad formal frente a `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf` (§2, §5.1–§5.8, §7 y §11). **Declaración expresa:** no se dispone de una rúbrica específica separada de EVA3 en el repositorio; la evaluación se rige exclusivamente por el PDF oficial (§5.8) sin sustituirla por la rúbrica EVA2. Las secciones **0** (`082.3`) y **1–19** (`073` / `03-12-2026`) se conservan íntegras como trazabilidad histórica.

## 0A. Validación académica definitiva · Prompt 083 (14/12/2026, código final post-081.1)

### 0A.1 Suites automatizadas definitivas y calidad de código

| Suite / Verificación | Comando ejecutado | Resultado real (14/12/2026) | Duración | Evidencia archivada (`ANATOMIX-ARCHIVE/prompt-083/`) |
|---|---|---|---|---|
| **Backend completo** | `.\mvnw.cmd verify` (`backend/`) | **`117` pruebas: `115` aprobadas, `0` fallos, `0` errores, `2` omitidas** (`BUILD SUCCESS`) · `0` avisos `HHH90003004` | `04:35 min` (`277,04 s`) | `mvnw-verify.log`, `surefire-reports/` |
| **Javadoc backend** | `.\mvnw.cmd javadoc:javadoc` | **`BUILD SUCCESS`** (`EXIT 0`, `0` errores, `0` advertencias) | `3,42 s` (`5,25 s` wall) | `javadoc.log` |
| **Frontend Lint** | `npm run lint` (`eslint . --max-warnings 0`) | **`EXIT 0`** (`0` errores, `0` advertencias) | `15,31 s` | `frontend-lint.log` |
| **Frontend Typecheck** | `npm run typecheck` (`tsc --noEmit`) | **`EXIT 0`** (`0` errores) | `11,07 s` | `frontend-typecheck.log` |
| **Frontend Vitest** | `npm test` (`vitest run`) | **`49/49` archivos · `237/237` pruebas aprobadas** (`0` fallos, `0` omitidas) | `13,07 s` (`14,07 s` wall) | `frontend-test.log` |
| **Frontend Build** | `npm run build` | **`EXIT 0`** (aviso informativo de chunk diferido `Explorador` `1.031,39 kB` / `273,66 kB` gzip) | `13,57 s` (`1,26 s` Vite) | `frontend-build.log` |
| **Formato de diff Git** | `git diff --check` | **`EXIT 0`** (`0` errores de espacios/conflictos) | `< 2 s` | `git-diff-check.log` |

*Pruebas omitidas justificadamente (`2`):* `CoberturaFuentesRealesTests` y `RevalidacionCoberturaRealTests`, activables únicamente por variables opt-in (`ANATOMIX_VERIFICAR_FUENTES` / `ANATOMIX_REVALIDAR_FUENTES`) para no acoplar el build a servicios externos en vivo.

### 0A.2 Cobertura JaCoCo definitiva post-081.1 (`355` clases · `prompt-083/jacoco/jacoco.csv`)

| Capa / Paquete | Instrucciones | Líneas | Ramas | Umbral académico (`O30`) |
|---|---|---|---|---|
| **Total backend (`355` clases)** | **82,82 %** (`47.584 / 57.455`) | **83,77 %** (`9.047 / 10.800`) | **61,20 %** (`3.150 / 5.147`) | — |
| **`cl.anatomix.service.impl`** | **82,46 %** (`33.728 / 40.901`) | **84,34 %** (`6.628 / 7.859`) | **63,01 %** (`2.663 / 4.226`) | **Cumple con evidencia** (`≥50 %`, `+32,46 pp`) |
| `cl.anatomix.service.impl` (sin `SemillaDemo*`) | **81,11 %** (`29.867 / 36.821`) | **83,35 %** (`5.987 / 7.183`) | **62,34 %** (`2.510 / 4.026`) | **Cumple con evidencia** (`+31,11 pp`) |
| `cl.anatomix.security` | **94,20 %** | **92,59 %** | **72,92 %** | — |
| `cl.anatomix.controller` | **82,62 %** | **84,46 %** | **58,93 %** | — |
| `cl.anatomix.exception` | **94,40 %** | **93,48 %** | **81,82 %** | — |
| `cl.anatomix.repository` | **94,77 %** | **96,08 %** | **77,27 %** | — |
| `cl.anatomix.entity` | **84,54 %** | **85,51 %** | **61,05 %** | — |
| `cl.anatomix.validation` | **77,56 %** | **74,29 %** | **48,31 %** | — |

### 0A.3 Aclaración definitiva de Playwright (`082.3`) y nuevas comprobaciones reales (`083`)

1. **Aclaración transparente del reporte `e2e-val0823-report.json` (`082.3`):** la corrida principal obtuvo **`51/55` aprobadas y `4` fallos de script** (no defectos de la aplicación):
   - `#50` CRUD apuntes personales (`§5.7.1`): `create=400` por payload desalineado en el script inicial → **verificado en `e2e-val0823-part2.mjs`** (`create=201, edit=200, del=204, rest=200`).
   - `#51` Apuntes estudiante en `360×800`: falló en script inicial → **verificado en `e2e-val0823-part2.mjs`** (creación y guardado real desde UI en `360×800`).
   - `#52` Aislamiento entre estudiantes (`§5.7.2`): `apGet=400, apPut=400` por `apunteId` nulo heredado de `#50` (`curso=403, mat=403` ya habían aprobado) → **verificado en `e2e-val0823-part2.mjs`** (`get=403, put=403` entre Estudiante 1 y Estudiante 2).
   - `#53` Flujo independiente de solicitud docente: la aserción esperaba ruta literal `/docente/solicitud`, mientras el espacio docente presenta el flujo en `/docente` → **verificado en `e2e-val0823-part2.mjs`**.
   - **Incidencia honesta en `082.3` para MongoDB `§5.7.7`:** en `e2e-val0823-part2.mjs` y `mongo-577-val0823.mjs` el script envió `tipoEvento: "ESTRUCTURA_SELECCIONADA"` en lugar de `"SELECCION_ESTRUCTURA"`, recibiendo `400 ENTRADA_INVALIDA` (ese `400` **no** se usa como evidencia de `§5.7.7`).
2. **Nuevas pruebas reales en entorno Docker aislado `anatomix-val083` (`18094`, imagen final post-081.1, desmontado al concluir; `val083-mobile-crud-and-mongo.json` — `8/8` aprobadas, `0` `pageErrors`, `0` `5xx`):**
   - **CRUD Docente completo en móvil `360×800` (`5/5` aprobadas, `0 px` overflow en cada pantalla y modal):** inicio de sesión docente vía `<details class="loginModoMovil">`, acceso a `/docente/actividades`, **Crear** actividad completa con pregunta (notificación `Actividad creada.` + persistencia), **Consultar y buscar** tras recarga (`encontrada=true`), **Editar** título y descripción (`Cambios guardados.`, `version=2` persistida tras recarga) y **Eliminar** con modal de confirmación (`Actividad eliminada.`, `totalElementsPostDel=0` tras recarga).
   - **Resiliencia en vivo MongoDB `8.0` (`§5.7.7`, `3/3` aprobadas):** baseline `POST /api/exploracion/eventos` con `tipoEvento: "SELECCION_ESTRUCTURA"` → **`201`**; detención real de `anatomix-val083-mongodb-demo-1` → **`503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE`** mientras `/api/me/apuntes`, `/api/modelos/ojo/manifest` y `/api/estado` responden **`200`**; reinicio de MongoDB → **`201`** (`duplicado=false`) y reenvío idempotente → **`200`** (`duplicado=true`).
   - **Idempotencia `demo-init` en imagen definitiva:** 1.ª y 2.ª corrida `EXIT 0` (`10,41 s` en 2.ª corrida).
   - **Limitación declarada:** toda la validación responsive (`360/768/1280 px`, `75/75` `0 px` overflow + CRUD móvil) y Lighthouse móvil (`95/96`) se ejecutó en Chrome con emulación de viewport, sin teléfonos, tablets ni visores VR físicos.

### 0A.4 Ocho casos oficiales de la sección 5.7 (evidencias distinguidas por capa)

| Caso §5.7 | Descripción oficial | Integración (`mvnw verify`) | API / Navegador real (`Playwright`) | Estado |
|---|---|---|---|---|
| **1** | Estudiante A crea, edita y elimina un recurso propio | `ExperienciaEstudiantilEva2Tests` (CRUD `ApuntePersonal` + papelera/restauración) | `e2e-val0823-part2`: `POST 201`, `PUT 200`, `DELETE 204`, `restaurar 200` + creación UI móvil `360×800` | **Cumple con evidencia** |
| **2** | Estudiante A intenta editar recurso de Estudiante B cambiando ID → `403` | `ExperienciaEstudiantilEva2Tests`, `AuditoriaSeguridadIntegridadEva3Tests` | `e2e-val0823-part2`: `GET /api/me/apuntes/{idAjeno}` → `403`, `PUT` → `403`; cursos/materiales ajenos → `403` | **Cumple con evidencia** |
| **3** | Estudiante intenta entrar a ruta docente → `403` | `ActividadTests`, `AdminPanelEva2Tests`, `AuditoriaSeguridadIntegridadEva3Tests` | `e2e-val0823-report.json`: `/api/docente/**` → `403`, `/api/admin/**` → `403`, actividades autónomas → `403` | **Cumple con evidencia** |
| **4** | Docente crea recurso a nombre de estudiante, lo elimina y lo restaura | `FichasYMongoEva2Tests` (`FichaAsignada`, `docenteId ≠ titularUsuarioId`, baja lógica y restauración a `BORRADOR`) | `e2e-val0823-report.json` (`#34`): `create`, `edit=200`, `del=204`, `rest=200`, `hist=4` | **Cumple con evidencia** |
| **5** | Formulario viola validador personalizado → mensaje en español junto al campo | `AutenticacionTests` (`@ClaveValida`), `FichasYMongoEva2Tests` y `AuditoriaSeguridadIntegridadEva3Tests` (`@ContenidoEducativoValido`) | `e2e-val0823-part2`: `@ClaveValida` → `400` con `fieldErrors` en español; `@ContenidoEducativoValido` → `400`; `playwright-eva3-report.json` en `/registro` | **Cumple con evidencia** |
| **6** | Historial muestra quién cambió qué y cuándo | `FichasYMongoEva2Tests`, `AuditoriaSeguridadIntegridadEva3Tests`, `PersistenciaYPaginacionEva3Tests` (`v_auditoria_consolidada`) | `e2e-val0823-report.json`: historial ficha `4` eventos (`#34`) y `/admin/auditoria` paginado (`#15`, `#22`) | **Cumple con evidencia** |
| **7** | Base NoSQL detenida → aplicación informa error sin caída total | `FichasYMongoEva2Tests` (pausa de contenedor Testcontainers `mongo:8.0` → `503`, PG `200`/`201`, recuperación `201`) | **`val083-mobile-crud-and-mongo.json` (`14/12/2026`):** `docker stop` MongoDB → `503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE`, apuntes/manifest/estado `200`; `docker start` → `201` y `200 duplicado=true` | **Cumple con evidencia** |
| **8** | `mvnw verify` ejecuta satisfactoriamente todas las pruebas configuradas | `.\mvnw.cmd verify` post-081.1 (`14/12/2026`): **`115` aprobadas, `0` fallos, `0` errores, `2` omitidas opt-in** (`BUILD SUCCESS`, `04:35 min`) | Evidencias en `ANATOMIX-ARCHIVE/prompt-083/{mvnw-verify.log,surefire-reports/,jacoco/}` | **Cumple con evidencia** |

### 0A.5 Evaluación de los ocho indicadores oficiales de EVA3 (§5.8 PDF p. 15)

> *Estimación interna de preparación (no es calificación oficial del docente; no existe rúbrica institucional separada de EVA3):*

| # | Indicador (§5.8) | Pts | Evidencias disponibles | Carencias o matices reales |
|---|---|---|---|---|
| 1 | Desarrollo del CRUD estudiantil | 15 | CRUD completo de `ApuntePersonal` (categoría opcional, papelera, restauración) con verificación de dueño en `ApuntePersonalServiceImpl`; casos §5.7.1 y §5.7.2 probados en integración, API y navegador móvil/escritorio. | Sin carencia técnica; consolidar capturas y explicación en informe 084. |
| 2 | Desarrollo del CRUD docente | 15 | CRUD completo de cursos, biblioteca de actividades, prácticas, examen final (20 preguntas), materiales y `FichaAsignada` a nombre de estudiante (`docenteId ≠ titularUsuarioId`) con baja lógica/restauración; casos §5.7.3, §5.7.4 y CRUD docente móvil `360×800` verificados. | Actividades autónomas aplazadas (cubierto por biblioteca + cursos privados); sin pruebas en móvil físico. |
| 3 | Estructura, organización del código y transacciones | 15 | Capas estrictas (`26` controladores sin repositorios, `28` interfaces/`40` impls, `30` repos JPA + `1` Mongo, `70` DTOs), `@Transactional(readOnly=true)` / rollback probado en 5 escenarios compuestos (`RollbackLimitesTransaccionalesEva3Tests`, `RollbackYPurgaD18Eva2Tests`), `11` `@Version`, JaCoCo `82,46 %`/`84,34 %`, Javadoc `0` warnings y código limpio post-081.1. | `SemillaDemoServiceImpl` sigue extenso (deuda menor aceptada); sesiones/limitadores en memoria de instancia única. |
| 4 | Análisis de SGBD | 12 | Matriz ponderada verificada de 4 SGBD (PostgreSQL `4,85`, MongoDB `4,30`, MySQL `3,95`, Redis `3,25`, pesos = `100 %`) aplicada a casos reales de ANATOMIX en `DECISIONS.md`. | Falta incorporarla y redactarla formalmente en el informe Word/PDF (084). |
| 5 | Configuración de conexiones relacionales y no relacionales | 12 | Credenciales por variables de entorno, HikariCP justificado (`10`/`5000 ms`/`300000 ms`), `ddl-auto=validate`, MongoDB autenticado con 4 índices + TLS en `prod`, degradación `503` probada en vivo (`083`) y 4 archivos Docker Compose reproducibles. | **Diferencia formal (`O22`):** usa `application*.properties` (`default`/`prod`/`demo`) + `@DynamicPropertySource` en vez de `application.yml` con perfiles literales `dev`/`test`/`prod`. |
| 6 | Diseño del modelo de datos | 13 | `35` `@Entity` (`39` tablas base + `1` vista `@Immutable`, `87` FKs, `V1–V28`), herencia `JOINED` justificada (4 subtipos), entidades asociativas con atributos propios (`inscripcion_curso`, `curso_actividad`, `curso_modelo`), cascadas justificadas y 5 diagramas SVG/PNG actualizados a `V28`. | Integrar los diagramas PNG definitivos y su narrativa en el informe 084. |
| 7 | Validaciones y auditoría | 12 | Bean Validation en DTOs/entidades, `messages.properties` / `ValidationMessages.properties` en español, 2 anotaciones `@Constraint` (`@ClaveValida`, `@ContenidoEducativoValido`), Spring Data Auditing (`AuditorAware<UUID>`) y vistas de historial docente/admin (`v_auditoria_consolidada`); casos §5.7.5 y §5.7.6 probados. | `react-hook-form` adoptado en `5` archivos (`App`, `FlujoCurso`, `MaterialesCurso`, `MiSolicitud`, `ModalesCuentaDocente`); otros formularios internos usan estado controlado. |
| 8 | Calidad del informe y documentación | 6 | Documentación técnica, diagramas V28, README reproducible y bitácora IA (`AI_LOG.md` con >40 registros reales y >10 errores IA corregidos) preparados. | **Pendiente del incremento 084:** redacción del informe formal `EVU3_GRUPO_APELLIDO_NOMBRE` (10–15 págs. Arial 12, portada IPSS, APA 7, anexos), commits consolidados, etiqueta `v0.2` y ZIP limpio. |

### 0A.6 Integridad del entorno demo principal (`http://localhost:8090`)

Tras reconstruir exclusivamente `backend-demo` y `frontend-demo` (`--no-deps --build`, sin ejecutar `demo-init` ni tocar volúmenes) y eliminar limpiamente el entorno temporal `anatomix-val083`:
- **4/4 contenedores `anatomix-app-demo` saludables:** `frontend-demo` (`anatomix/frontend:local`), `backend-demo` (`anatomix/backend:local`), `postgres-demo` (`postgres:17.12-alpine`) y `mongodb-demo` (`mongo:8.0`).
- **Disponibilidad HTTP:** `/`, `/catalogo`, `/login` y `/api/estado` responden `HTTP 200`.
- **Datos preservados:** `Flyway V1–V28`, `414` filas totales en PostgreSQL (`386` filas de dominio + `28` filas `flyway_schema_history`), `0` eventos en MongoDB (`5` índices verificados: `_id_` + `4` índices de aplicación), `3` cuentas principales, `1` curso curado publicado y `2` archivos educativos intactos.

---

## 0. Validación técnica y funcional integral · Prompt 082.3 (14/12/2026)

### 0.1 Suites automatizadas completas

| Suite | Comando ejecutado | Resultado inicial | Resultado final (tras correcciones 082.3) | Observaciones |
|---|---|---|---|---|
| **Backend completo** | `.\mvnw.cmd verify` (`backend/`) | `117` pruebas: `103` OK, `10` fallos, `2` errores, `2` omitidas | **`117` pruebas: `115` aprobadas, `0` fallos, `0` errores, `2` omitidas** (`BUILD SUCCESS`, `08:42 min`) | Testcontainers PostgreSQL 17.12 + MongoDB 8.0 + Flyway `V1–V28`; `0` advertencias `HHH90003004`. Las 2 pruebas omitidas (`CoberturaFuentesRealesTests`, `RevalidacionCoberturaRealTests`) requieren variables de entorno opt-in (`ANATOMIX_VERIFICAR_FUENTES` / `ANATOMIX_REVALIDAR_FUENTES`) para consultar servicios externos en vivo. |
| **Javadoc backend** | `.\mvnw.cmd -q javadoc:javadoc` | — | **`EXIT 0`** (`0` errores) | Cumple `O31`. |
| **Frontend Lint** | `npm run lint` (`eslint . --max-warnings 0`) | `EXIT 0` (`0` errores, `0` advertencias) | **`EXIT 0`** (`0` errores, `0` advertencias) | — |
| **Frontend Typecheck** | `npm run typecheck` (`tsc --noEmit`) | `EXIT 0` | **`EXIT 0`** | — |
| **Frontend Vitest** | `npm test` (`vitest run`) | `49` archivos (`45` OK, `4` fallos); `237` pruebas (`233` OK, `4` fallos) | **`49/49` archivos, `237/237` pruebas aprobadas** (`0` fallos, `0` omitidas, `44,47 s`) | — |
| **Frontend Build** | `npm run build` | `EXIT 0` | **`EXIT 0`** (`2,48 s`) | Mantiene aviso informativo de chunk diferido `React.lazy` para `Explorador` (`1.031,39 kB` / `273,66 kB` gzip) y `pdf.worker.min` (`1.271,91 kB`). |

### 0.2 Cobertura JaCoCo real (`backend/target/site/jacoco/jacoco.csv`, 355 clases)

| Capa / Paquete | Instrucciones | Líneas | Ramas | Umbral académico (`O30`) |
|---|---|---|---|---|
| **Total backend (355 clases)** | **82,91 %** (`47.637 / 57.454`) | **84,09 %** (`9.306 / 11.067`) | **61,30 %** (`3.155 / 5.147`) | — |
| **`cl.anatomix.service.impl`** | **82,58 %** (`33.777 / 40.900`) | **84,74 %** (`6.886 / 8.126`) | **63,06 %** (`2.665 / 4.226`) | **Cumple con holgura** (`≥50 %`, `+32,58 pp`) |
| `cl.anatomix.service.impl` (sin `SemillaDemo*`) | **81,25 %** (`29.918 / 36.821`) | **83,43 %** (`5.993 / 7.183`) | **62,39 %** (`2.512 / 4.026`) | **Cumple con holgura** (`+31,25 pp`) |
| `cl.anatomix.security` | **94,41 %** (`1.367 / 1.448`) | **92,96 %** (`251 / 270`) | **76,04 %** (`73 / 96`) | — |
| `cl.anatomix.controller` | **82,65 %** (`2.387 / 2.888`) | **84,46 %** (`413 / 489`) | **58,93 %** (`33 / 56`) | — |
| `cl.anatomix.exception` | **94,40 %** (`371 / 393`) | **93,48 %** (`86 / 92`) | **81,82 %** (`27 / 33`) | — |
| `cl.anatomix.repository` | **94,77 %** (`326 / 344`) | **96,08 %** (`49 / 51`) | **77,27 %** (`17 / 22`) | — |
| `cl.anatomix.entity` | **84,54 %** (`3.411 / 4.035`) | **85,51 %** (`997 / 1.166`) | **61,05 %** (`116 / 190`) | — |
| `cl.anatomix.validation` | **77,56 %** (`1.407 / 1.814`) | **74,29 %** (`234 / 315`) | **48,31 %** (`172 / 356`) | — |

### 0.3 Mediciones reales de Lighthouse móvil (`http://localhost:8090`, Chrome headless)

| Ruta pública | Rendimiento | Accesibilidad (`≥80`) | Buenas prácticas (`≥80`) | SEO | Observaciones reales |
|---|---|---|---|---|---|
| `/` | 76 | **95** | **96** | 83 | `aria-prohibited-attr` menor en contenedor de toasts (`div.axToastRegion` con `aria-label` sin `role="region"`, P3); consola registra `401` esperado de `GET /api/auth/me` para visitante anónimo. |
| `/catalogo` | 73 | **95** | **96** | 83 | Mismos avisos menores; supera holgadamente el mínimo `≥80`. |
| `/login` | 85 | **95** | **96** | 83 | Supera holgadamente el mínimo `≥80`. |

### 0.4 Validación funcional E2E, evaluaciones, seguridad, 3D y móvil (entorno Docker aislado `anatomix-val0823`)

Ejecutada mediante Playwright + Chrome real contra una instancia aislada equivalente (`compose.app.demo.yaml` en puerto `18093`, volúmenes propios, posteriormente desmontada y eliminada sin alterar `anatomix-app-demo` en `8090`):

- **Reproducibilidad Docker y semilla (`O17`, `O24`):** levantamiento de 4/4 servicios saludables con Flyway `V1–V28`; 1.ª ejecución de `demo-init` exitosa tras corregir `SemillaDemoServiceImpl`; 2.ª ejecución idempotente (`creados=0, preservados=23`, `11,02 s`). Tiempo total build+up+seed `< 2 min` (bajo caché local, `< 5 min`).
- **Administración:** inicio/cierre de sesión, vistas `/admin`, `/admin/solicitudes`, `/admin/usuarios`, `/admin/actividades`, `/admin/videos`, `/admin/catalogo`, `/admin/papelera`, `/admin/auditoria` y `/admin/perfil` operativas (cero placeholders `AdminProximamente`); comprobante PNG privado (`200 image/png`), aprobación de solicitud docente con asignación de rol `DOCENTE`; CRUD de actividad y video YouTube asociado a modelo (`079.9.5.7`), baja lógica, papelera y restauración a `BORRADOR`; auditoría consolidada paginada de 5 registros; aislamiento `403` frente a rutas docentes y apuntes.
- **Docente (módulo principal de innovación):** CRUD completo de Mi biblioteca (crear, buscar/paginar, editar, eliminar no vinculada), creación de curso desde cero con modelo anatómico, materiales (YouTube + PDF privado), asociación de práctica con bloqueo `409` en biblioteca, examen final exigiendo exactamente 20 preguntas (`400` con 19, `200` con 20), publicación, edición de datos básicos publicado, generación de invitación, papelera/restauración de curso borrador, CRUD + baja lógica + restauración + historial (`4` eventos) de ficha de refuerzo a nombre de estudiante (`§5.7.4`, `§5.7.6`), y seguimiento académico reflejando `100 %` (`practicasCompletadas=1`, `examenFinal=APROBADO`) del estudiante evaluado.
- **Estudiante y evaluaciones (`079.10.6.3–079.10.6.6`):** inscripción por código, acceso a curso y PDF privado (`200`), práctica con botón dinámico `Comprobar respuesta` → retroalimentación correcta y parcialmente correcta sin avance automático → `Siguiente →`, bloqueo de entrega con respuestas seleccionadas sin comprobar (modal `Tienes respuestas pendientes de comprobar` con retorno a la primera pendiente + `409` backend), confirmación de omisiones reales (`Preguntas sin responder`), entrega y resultado; examen final de 20 preguntas independiente sin claves/explicaciones en payload, sin botón comprobar, con cronómetro del servidor, entrega aprobada (`80 %`) y rechazo de intento duplicado (`409`); CRUD completo de apuntes personales con categoría opcional `null`, baja lógica y restauración (`§5.7.1`).
- **Seguridad y sesiones:** bloqueo `401` anónimo en 5 rutas privadas, rechazo de credenciales inválidas, `JSESSIONID` con `HttpOnly=true` y `SameSite=Lax`, CSRF obligatorio (`403` sin `X-CSRF-TOKEN`), aislamiento `403` entre roles y entre estudiantes (`§5.7.2`, `§5.7.3`), perfil estudiantil sin tarjeta docente mientras el flujo independiente `/docente` / `/docente/solicitud` sigue operativo, y **caducidad controlada de sesión en práctica y examen** con redirección directa a `/login` + aviso «Tu sesión ha caducado» + retorno seguro a `Continuar práctica` / `Continuar examen` conservando pregunta visitada y avance.
- **Validadores personalizados (`§5.7.5`):** `@ClaveValida` (`400` con `fieldErrors` en español) y `@ContenidoEducativoValido` (`400` ante `<script>` sin texto visible).
- **Explorador 3D:** carga de GLB protegido (`200`, `Cache-Control: no-store`), canvas WebGL activo (`547×647`), selección anatómica (Córnea + ficha contextual), los 6 controles 3D en `Modos de capas y visibilidad` (`Corte anatómico`, `Separación por capas`, `Transparencias` + opacidad, `Ocultar`, `Aislar`, `Restaurar visibilidad y cámara`) y evento registrado en MongoDB (`201`). Actividades autónomas aplazadas (`403`) y WebXR conservado experimental.
- **Validación móvil (`360×800`, `768×1024`, `1280×800`):** **`0 px` de desplazamiento horizontal en 75/75 combinaciones** (visitante, admin, docente y estudiante), `0` errores de página, `0` respuestas `5xx`, más comprobación operativa real en `360×800` de acceso a creación de actividad docente y creación/guardado completo de apunte estudiantil. *(Validación en resoluciones emuladas de Chrome; sin prueba en dispositivos físicos táctiles).*
- **Persistencia PostgreSQL y MongoDB (`§5.7.7`):** persistencia verificada tras reinicio de contenedores PostgreSQL + Backend en entorno aislado; caída controlada (pausa de contenedor `mongo:8.0`) con degradación `503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE` manteniendo PostgreSQL operativo (`200`), recuperación `201`, idempotencia `200` (`duplicado=true`) y 4 índices verificados en `FichasYMongoEva2Tests` dentro de `.\mvnw.cmd verify`.

### 0.5 Defectos clasificados (P0–P3) y correcciones aplicadas en 082.3

| Prioridad | Hallazgo | Corrección aplicada | Estado |
|---|---|---|---|
| **P0** | Ningún defecto crítico confirmado en seguridad, integridad o pérdida de datos. | — | **0 pendientes** |
| **P1** | `SemillaDemoServiceImpl.asegurarIntentoPracticaUnificada` entregaba prácticas sin comprobar cada respuesta, rompiendo `demo-init` (`ComprobacionesPendientesException`) tras `079.10.6.5`. | Se actualizó `SemillaDemoServiceImpl.java` para ejecutar `comprobarPregunta` de forma idempotente actualizando la versión antes de `entregar`. Verificado en `SemillaDemoEva3Tests`, `SemillaDemoRecuperacionParcialEva3Tests` y `demo-init` Docker (x2). | **Corregido y verificado** |
| **P2** | 9 clases de prueba backend y 4 pruebas Vitest desactualizadas frente a reglas vigentes (`079.10.6.1` aplazamiento `403`, `079.10.6.3` tope 20 preguntas, `079.10.6.5` comprobación obligatoria + operación OpenAPI `155`/`125` rutas, UI de `NavbarEstudiante`, `VistaResultadoCompacto`, `CursoEstudianteVista`, `PracticaUnificadaRunner`). | Pruebas alineadas sin eliminar casos ni debilitar validaciones ni umbrales. Re-ejecutadas suites completas al 100 % en verde. | **Corregido y verificado** |
| **P3** | `div.axToastRegion` en `Notificaciones.tsx` usa `aria-label` sin `role="region"` (Lighthouse A11y ya alcanza `95/100`); chunk diferido `Explorador` de `1.031,39 kB`; pruebas en dispositivos físicos pendientes. | Documentado como mejora menor no bloqueante sin intervenir código innecesariamente. | **Documentado (no bloqueante)** |

### 0.6 Preservación del entorno demo principal (`http://localhost:8090`)

Comprobado al cierre de `082.3`: `4/4` contenedores `anatomix-app-demo` saludables, `Flyway V28`, **`414` filas exactas en PostgreSQL**, **`0` eventos en MongoDB**, las 3 cuentas principales intactas (`admin.demo@demo.anatomix.cl`, `docente.demo@demo.anatomix.cl`, `estudiante1.demo@demo.anatomix.cl`), curso curado *Anatomía y funcionamiento del ojo humano* (`PUBLICADO`) y los 2 archivos educativos persistidos intactos. El entorno temporal `anatomix-val0823` y sus volúmenes fueron eliminados limpiamente.

---

## 1. Contexto y versión auditada *(línea base histórica de backend · 03/12/2026)*

- **Proyecto:** ANATOMIX — Plataforma educativa web de anatomía humana en 3D (unidad inicial: ojo humano, 1.º medio en Chile).
- **Modalidad académica:** Individual (Desarrollo de Software Web II).
- **Fecha de auditoría y cierre documental:** 03 de diciembre de 2026 (Prompts 073 y 073.1).
- **Commit base auditado:** `7f4ddd5c2f48f7f9e2c8d417cae7f5705df341b8` (`refactor: improve code quality and consolidate shared domain logic`), rama `main` sincronizada con `origin/main`.
- **Commit histórico de entrega EVA2 (referencia sin modificar):** `168a67c2504055091d34df4472557b7f941e92fd`.
- **Incrementos post-EVA2 verificados (`168a67c..7f4ddd5`):** 8 commits (presentación `/como-funciona`, optimización JPA/paginación + `V16` [067], Javadoc [068], OpenAPI 3.1/Swagger UI [069], entorno demo aislado [070], dockerización completa [071/071.1], fortalecimiento de seguridad e integridad [072/072.1], y auditoría/refactorización de calidad de diseño [072.2/072.2.1]).
- **Propósito:** Cerrar formalmente la etapa de desarrollo activo del **backend** con evidencia verificable, actualizar diagramas y contratos técnicos, y entregar una transferencia completa al **frente frontend** sin introducir cambios de código funcional ni modificar migraciones `V1–V16`. Este documento distingue explícitamente entre **backend estable y cerrado** y **proyecto académico listo para entregar**.

---

## 2. Fuentes oficiales disponibles

Aplicando el orden de prioridad del proyecto (**PDF oficial del profesor > documentación V11 y decisiones posteriores aprobadas > prototipo Figma > guías y skills**):

| Fuente | Ubicación | Estado | Observación |
|---|---|---|---|
| `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf` (pp. 1–21) | Archivo histórico `ANATOMIX-ARCHIVE/docs/` | **Disponible y leída íntegramente** | Fuente oficial vigente del docente (Vicente Zapata C.). Incluye requisitos generales (§1–3), Parte 1 / EVA2 (§4, pp. 10–12), Parte 2 / EVA3 (§5, pp. 13–15), casos obligatorios (§4.4 y §5.7), tabla de trazabilidad (§4.5 y §5.8), Defensa (§6, p. 16), Formato (§7, p. 17) y Lista de verificación (§11, p. 21). |
| **Rúbrica institucional separada de EVA3** (descriptores detallados por nivel Bajo/Medio/Alto/Sobresaliente) | No localizada | **No disponible** | **Declaración expresa:** no se dispone todavía de una rúbrica específica EVA3 localizada en el repositorio ni en `ANATOMIX-ARCHIVE`. No se utiliza la rúbrica EVA2 como sustituto; la evaluación se ciñe estrictamente a los requisitos y tabla de trazabilidad §5.8 (pp. 13–15) del documento oficial. |
| Documentación académica V11 (`ANATOMIX_01` a `ANATOMIX_06`) | Archivo histórico `ANATOMIX-ARCHIVE/docs/` | **Disponible** | Complementa dominio y trazabilidad en lo no sustituido por decisiones posteriores aprobadas. |
| Decisiones y documentación técnica vigente (`DECISIONS.md`, `ARCHITECTURE.md`, `API_CONTRACTS.md`, `ER_PHYSICAL.md`, `CODE_QUALITY.md`, `EYE_V1_DISTRIBUTION.md`, `AI_LOG.md`) | `docs/` | **Disponible y sincronizada** | Consigna sesiones HttpOnly/CSRF/BCrypt, identidad permanente con roles, herencia `JOINED` en `RecursoEducativo`, fichas asignadas, D17, D18 y Eye V1 `1.1.0-review`. |
| Respaldo informe EVA2 (`ACADEMIC_DELIVERY_REPORT.md`) y evidencias 071–072.2.1 | Archivo histórico `ANATOMIX-ARCHIVE/` | **Disponible** | Referencia histórica; todas las métricas técnicas críticas fueron re-ejecutadas en vivo en el Prompt 073. |

---

## 3. Metodología

1. **Verificación de repositorio e inventario:** comprobación de estado limpio de Git, historial, etiquetas y contraste directo sobre los archivos reales en `backend/`, `frontend/`, `infra/`, `assets/` y `docs/`.
2. **Re-ejecución automatizada del backend:** ejecución completa de `.\mvnw.cmd verify` (Testcontainers PostgreSQL 17.12 + MongoDB 8.0, Flyway `V1–V16`, JaCoCo) y `.\mvnw.cmd javadoc:javadoc` desde `backend/`. En el cierre documental 073.1 no se modificó código funcional, por lo que se conservan los resultados verificados del commit `7f4ddd5` sin repetir `mvnw verify`.
3. **Re-ejecución de línea base del frontend (solo diagnóstico):** ejecución de `npm run build`, `npm run lint` y `npm test -- --run` en `frontend/` sin alterar `frontend/src/`.
4. **Extracción directa del esquema físico:** aplicación de `V1–V16` sobre un contenedor PostgreSQL 17.12 aislado para inspeccionar tablas reales (`36`), vista (`v_auditoria_consolidada`), claves foráneas (`84`) y restricciones `CHECK`/`UNIQUE` como fuente de verdad de los diagramas.
5. **Prueba de instalación limpia y reproducibilidad aislada:** clonación limpia (`git clone --local`), verificación de 0 rutas privadas, ejecución en proyectos Docker Compose temporales (`anatomix-val073-demo` en `18090` y `anatomix-val073-app` en `18088`), `demo-init` (1.ª y 2.ª corrida idempotente), reinicio con persistencia, base vacía + `provisionar-admin`, y eliminación exclusiva de recursos temporales.
6. **Validación funcional, casos oficiales §5.7 y Playwright:** ejecución de Playwright sobre Chrome headless contra el entorno demo aislado (Visitante, Estudiante 1, Estudiante 2, Solicitante, Docente, Administrador), prueba en vivo de caída/recuperación de MongoDB (§5.7.7) y medición diagnóstica de desbordamiento horizontal en `360×800`, `768×1024`, `1280×800` y `1440×900`.

---

## 4. Matriz integral de requisitos oficiales (modalidad individual)

> **Nota metodológica:** no se dispone todavía de una rúbrica específica EVA3 localizada; los estados siguientes se sustentan exclusivamente en `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf` (pp. 1–21) y no asumen aceptación automática de equivalencias técnicas por parte del docente.

Clasificación aplicada: **Cumplido y verificado**, **Implementado con verificación insuficiente**, **Cumplido parcialmente**, **Pendiente**, **No aplicable**, **No evaluable por ausencia de fuente oficial**.

| ID | Descripción fiel al documento oficial | Fuente y pág. | Carácter | Implementación / Alcance | Clase, método o archivo responsable | Prueba / Evidencia | Resultado observado | Estado | Acción pendiente |
|---|---|---|---|---|---|---|---|---|---|
| **O01** | Resolver un dolor documentado de usuario concreto, declarar metodología innovada e indicador de mejora; evitar CRUD genérico | OF pp. 3–4, 10 | Obligatorio (EVA2/gral.) | Explorador 3D del ojo humano + actividades/prácticas/exámenes + fichas asignadas para 1.º medio | `Explorador.tsx`, `ActividadController`, `FichaAsignadaDocenteController`, `README.md` | Revisión funcional + Playwright + documentación | Producto educativo especializado con visor 3D y evaluación; medición empírica de mejora corresponde a validación de examen (`O36`) | **Cumplido y verificado** (alcance MVP/EVA3) | Consolidar redacción formal en informe EVA3 |
| **O02** | Módulo de innovación con CRUD docente completo y uso estudiantil; roles Estudiante y Docente | OF pp. 4, 6, 11 | Obligatorio (EVA2/EVA3) | CRUD docente de actividades, cursos, prácticas, exámenes, materiales y fichas; consumo estudiantil completo | `ActividadController`, `CursoController`, `PracticaCursoController`, `ExamenCursoController`, `EvaluacionIntentoController`, `PracticaUnificadaController` | `ActividadTests`, `ExperienciaEstudiantilEva2Tests`, Playwright 073 | CRUD y resolución estudiantil operativos con calificación determinista en servidor | **Cumplido y verificado** | Ninguna en backend |
| **O03** | Stack: Java ≥17, Spring Boot 3.x, Maven/Gradle, Git/GitHub, JPA/Hibernate, PostgreSQL/MySQL, Bean Validation, Tailwind/Bootstrap | OF pp. 4–5 | Obligatorio | Java 21, Spring Boot 3.5.16, Maven Wrapper 3.3.4, Hibernate 6, PostgreSQL 17.12, Bean Validation, Tailwind 4.3.5 | `backend/pom.xml`, `backend/mvnw.cmd`, `frontend/package.json` | `mvnw verify` (`BUILD SUCCESS`), `npm run build` (`EXIT 0`) | Stack completo y compatible verificado | **Cumplido y verificado** | Ninguna |
| **O04** | SPA en monorepo `/backend` y `/frontend`; componentes/router, React Hook Form, OpenAPI/springdoc y DTO JSON | OF p. 5 | Obligatorio | Monorepo `backend/` + `frontend/`, 61 `record` DTOs, OpenAPI 3.1 (`104` rutas, `131` ops); `react-hook-form` 7.92.0 usado en login/registro (`App.tsx`), mientras 10 archivos de features (`16` `<form>`) usan estado controlado | `ContratoOpenApi.java`, `cl.anatomix.dto.*`, `frontend/src/app/App.tsx`, `frontend/src/features/**` | `OpenApiYSwaggerEva3Tests`, inspección estática de `<form>` en `frontend/src` | Backend cumplido al 100 %; React Hook Form pendiente de adoptar en formularios internos CRUD del frontend | **Cumplido parcialmente** (pendiente frontend: React Hook Form en formularios internos) | Transferido al frente frontend (§19.2) |
| **O05** | Capas `Controller → Service (interfaz + impl) → Repository`; negocio exclusivamente en Spring; cero entidades JPA expuestas | OF pp. 5, 11–12 | Obligatorio | 24 `@RestController`, 26 interfaces `Service` + 27 `*Impl`, 27 repositorios JPA + 1 MongoDB; 0 repositorios en controladores; 0 entidades en JSON | `cl.anatomix.controller.*`, `cl.anatomix.service.*`, `cl.anatomix.repository.*` | `CODE_QUALITY.md`, `OpenApiYSwaggerEva3Tests`, `CalidadDisenoMotorYProgresoEva3Tests` | Separación estricta verificada; 0 reglas de calificación en cliente | **Cumplido y verificado** | Ninguna |
| **O06** | Buscar, filtrar, paginar, ordenar, detalle completo, confirmar eliminación y notificar cada acción | OF p. 11 | Obligatorio (EVA2/EVA3) | Listados con `q`, filtros, `Pageable` SQL y `sort` validado (`PaginacionRest`), detalle, confirmación y avisos en vistas operativas | `PaginacionRest.java`, `ActividadController`, `CursoController`, `ApuntePersonalController`, `FichaAsignadaDocenteController`, `AdminPanelController` | `PersistenciaYPaginacionEva3Tests`, `PaginacionRestEva3Tests`, Playwright 073 | Backend verificado al 100 %; en interfaz admin, `/admin/actividades`, `/admin/videos` y `/admin/papelera` muestran placeholder `AdminProximamente` | **Cumplido parcialmente** (backend cumplido; 3 interfaces administrativas pendientes en frontend) | Transferido al frente frontend (§19.4) |
| **O07** | Reglas en servicio: obligatorios, formatos, duplicados y estados coherentes; borradores no visibles al estudiante | OF p. 11 | Obligatorio | Unicidad de correo, título activo por docente, código de invitación, inscripción; borradores/eliminados bloqueados al estudiante | `ActividadServiceImpl`, `CursoServiceImpl`, `FichaAsignadaServiceImpl`, `IdentidadServiceImpl`, Flyway `V1–V16` | `ActividadTests`, `ExperienciaEstudiantilEva2Tests`, `FichasYMongoEva2Tests`, Playwright 073 | Reglas verificadas tanto en servicio como por constraints/índices SQL | **Cumplido y verificado** | Ninguna en backend |
| **O08** | Validación cliente/servidor, errores junto al campo y conservar lo escrito | OF pp. 5, 11–12 | Obligatorio | Bean Validation + `ProblemDetail.fieldErrors` en español; `/registro` conserva entrada y muestra error junto al campo | `ManejadorErrores.java`, `ValidationMessages.properties`, `frontend/src/app/App.tsx` | `AutenticacionTests`, `AuditoriaSeguridadIntegridadEva3Tests`, Playwright `/registro` | Verificado en API (`400` con `fieldErrors`) y en `/registro`; revisar consistencia en formularios CRUD internos al migrar a RHF | **Cumplido y verificado** (backend y acceso; armonizar en formularios internos frontend) | Transferido al frente frontend (§19.2) |
| **O09** | `@RestControllerAdvice` con `ProblemDetail` y páginas 404 y 500 propias | OF pp. 5, 11–12 | Obligatorio | `ManejadorErrores` (`@RestControllerAdvice`) + `Problemas` RFC 9457 (`application/problem+json`); vistas 404 y `/500` propias en `App.tsx` | `ManejadorErrores.java`, `Problemas.java`, `SeguridadHttp.java`, `frontend/src/app/App.tsx` | `DisponibilidadTests`, `AuditoriaSeguridadIntegridadEva3Tests`, Playwright `/ruta-que-no-existe-073` | 400/401/403/404/409/413/415/429/500/503 en `ProblemDetail`; vista 404 propia verificada | **Cumplido y verificado** | Ninguna en backend |
| **O10** | Consultas derivadas, ≥2 JPQL `@Query`, `Pageable` en todos los listados, sin N+1 | OF pp. 11–12, 21 | Obligatorio | 76 `@Query` JPQL, consultas derivadas, `CriteriaBuilder` en vista consolidada, precargas por lotes `IN`, `Pageable` SQL en todos los listados | `cl.anatomix.repository.*`, `AdminPanelServiceImpl`, `CatalogoAnatomiaServiceImpl` | `PersistenciaYPaginacionEva3Tests`, `mvnw-verify.log` | 0 advertencias `HHH90003004`, 0 regresiones N+1 | **Cumplido y verificado** | Ninguna |
| **O11** | Diseño responsivo mobile-first verificado en 360, 768 y 1280 px sin scroll horizontal; Lighthouse móvil ≥80 en accesibilidad y buenas prácticas | OF pp. 6, 11–12 | Obligatorio | Vistas internas aún desktop-first; Playwright 073 detectó overflow horizontal en `360×800` en `/admin` (`+258 px`) y `/docente/cursos` (`+13 px`); Lighthouse móvil aún sin re-ejecutar tras cierre | CSS en `frontend/src/features/**` | Playwright 073 (32 combinaciones ruta×viewport en `playwright-eva3-report.json`) | 30/32 sin overflow; 2 vistas autenticadas desbordan en 360 px; falta Lighthouse móvil actualizado | **Cumplido parcialmente** (pendiente exclusivo frontend) | Transferido al frente frontend (§19.1 y §19.8) |
| **O12** | Dos fichas completas de perfiles (estudiante y docente), mapa de empatía y journey map | OF pp. 6, 10, 20 | Obligatorio (EVA2) | Documentado en entrega EVA2 (`ANATOMIX_01`, `ANATOMIX_05`, `ACADEMIC_DELIVERY_REPORT.md` en `ANATOMIX-ARCHIVE`) | `ANATOMIX-ARCHIVE/docs/ANATOMIX_05_Informe_General_v11.pdf` | Entrega EVA2 histórica | Cubierto en hito EVA2 | **Cumplido y verificado** (hito EVA2) | Conservar coherencia en informe EVA3 |
| **O13** | ≥15 historias Dado/Cuando/Entonces con perfil, RNF medibles y MoSCoW | OF pp. 6, 10 | Obligatorio (EVA2) | 37 HU y RNF01–RNF10 documentados | `ANATOMIX-ARCHIVE/docs/ANATOMIX_01_Historias_de_Usuario_v11.pdf`, `docs/REQUIREMENTS.md` | Revisión documental | Supera el mínimo de 15 HU | **Cumplido y verificado** (hito EVA2) | Ninguna |
| **O14** | ≥3 fuentes académicas APA 7, benchmark ≥3 soluciones y diferencia concreta | OF p. 10 | Obligatorio (EVA2/informe) | Benchmark y referencias técnicas APA 7 presentes en respaldo EVA2; pendiente verificar ≥3 fuentes académicas pedagógicas en informe EVA3 | `ANATOMIX-ARCHIVE/docs/ACADEMIC_DELIVERY_REPORT.md`, `ANATOMIX_05_Informe_General_v11.pdf` | Revisión documental | Verificación insuficiente respecto a fuentes académicas pedagógicas del informe final EVA3 | **Implementado con verificación insuficiente** | Verificar e incluir ≥3 fuentes académicas APA 7 en el informe Word/PDF EVA3 |
| **O15** | Diagrama de clases del dominio, diagrama de capas MVC y tabla de rutas (URL, método, controlador, vista, rol) | OF p. 10 | Obligatorio (EVA2/informe) | Diagrama de capas en `CODE_QUALITY.md`; `API_CONTRACTS.md` actualizado en 073.1 sincronizado con las 104 rutas, 131 operaciones y 14 dominios de los 24 controladores + OpenAPI vivo `/v3/api-docs` | `docs/API_CONTRACTS.md`, `docs/CODE_QUALITY.md`, `ContratoOpenApi.java` | Contraste directo contra los 24 `@RestController` + `OpenApiYSwaggerEva3Tests` | Contratos REST y arquitectura MVC completamente actualizados y coherentes; el diagrama UML formal de clases del dominio y mapeo de vistas finales se consolidan en el informe EVA3 | **Cumplido parcialmente** (contratos REST y capas MVC verificados; falta incluir diagrama UML de clases actualizado en el informe EVA3) | Incluir diagrama de clases actualizado y tabla de vistas finales en el informe Word/PDF EVA3 |
| **O16** | Prototipo navegable móvil/escritorio en Figma (≥10 pantallas) | OF pp. 6, 10 | Obligatorio (EVA2) | Prototipo oficial Figma V1 (desktop y móvil) enlazado en `README.md` | `README.md` | Entrega EVA2 | Enlace disponible y vigente | **Cumplido y verificado** (hito EVA2) | Mantener enlace en informe si aplica |
| **O17** | Datos semilla para demostración y README que permita ejecutar en <5 minutos | OF pp. 11, 17, 21 | Obligatorio (EVA2/EVA3) | Entorno demo aislado (`compose.app.demo.yaml` + `demo-init` idempotente, 5 cuentas `@demo.anatomix.cl` sin contraseñas fijas) y `README.md` actualizado | `SemillaDemoServiceImpl.java`, `InicializarDemoComando.java`, `infra/compose.app.demo.yaml`, `README.md` | Clon limpio 073: build+up `111,24 s` (caché parcial) + `demo-init` `22,48 s` = **`133,72 s` (~2 min 14 s)** | Reproducible <5 min con caché parcial; sin ninguna caché previa debe sumarse descarga de red | **Cumplido y verificado** | Mantener nota honesta de tiempos con/sin caché en informe |
| **O18** | Spring Security, BCrypt, autorización por rol en rutas y métodos (`@PreAuthorize`), sesión+CSRF (o JWT), CORS restringido | OF pp. 4–5, 13 | Obligatorio (EVA3) | `SeguridadHttp`, `ActualizarSesionFilter`, `BCryptPasswordEncoder`, `@EnableMethodSecurity` + `@PreAuthorize`, CSRF solo cabecera `X-CSRF-TOKEN`, cookie `HttpOnly`+`SameSite=Lax` (+`Secure` en `prod`), CORS origen único, `anyRequest().denyAll()` | `SeguridadHttp.java`, `ActualizarSesionFilter.java`, `AuthController.java`, `AdminPanelServiceImpl.java`, `SolicitudDocenteServiceImpl.java` | `AutenticacionTests`, `SesionExpiracionTests`, `AuditoriaSeguridadIntegridadEva3Tests`, Playwright 073 | 401/403/CSRF/CORS/rotación/expiración verificados; D17 conservada | **Cumplido y verificado** | Ninguna en backend |
| **O19** | Perfil Estudiante: CRUD de recursos propios con verificación de dueño en servicio | OF pp. 13–15 | Obligatorio (EVA3) | CRUD completo de `ApuntePersonal` con sanitización HTML, categoría opcional (`null` = Sin categoría), papelera y restauración; propiedad verificada en `ApuntePersonalServiceImpl` | `ApuntePersonalController.java`, `ApuntePersonalServiceImpl.java`, `ApuntePersonal.java` | `ExperienciaEstudiantilEva2Tests`, Playwright 073 casos §5.7.1 y §5.7.2 | `201/200/204/200` propio y `403` para estudiante ajeno al cambiar ID en URL | **Cumplido y verificado** | Ninguna |
| **O20** | Perfil Docente: CRUD cursos/recursos, registrar recursos en nombre de estudiante, ver registros de sus cursos, baja lógica y restauración | OF pp. 13–15 | Obligatorio (EVA3) | CRUD cursos (con papelera D18 y restauración), actividades, prácticas, exámenes, materiales y `FichaAsignada` a nombre de estudiante inscrito (`docenteId ≠ titularUsuarioId`, baja lógica y restauración a `BORRADOR`) | `CursoController`, `CursoServiceImpl`, `ActividadController`, `FichaAsignadaDocenteController`, `FichaAsignadaServiceImpl`, `EstudianteDocenteController` | `ActividadTests`, `ExperienciaEstudiantilEva2Tests`, `FichasYMongoEva2Tests`, `RollbackYPurgaD18Eva2Tests`, verificación 073 casos §5.7.4 y §5.7.6 | Todas las operaciones CRUD, separación actor/titular, baja lógica y restauración verificadas | **Cumplido y verificado** | Ninguna en backend |
| **O21** | Matriz ponderada ≥4 SGBD (2 SQL + 2 NoSQL) aplicada a casos del proyecto con decisión justificada | OF pp. 13, 15 | Obligatorio (EVA3) | Matriz ponderada de 6 criterios (100 %) comparando PostgreSQL 17 (4,85), MongoDB 8.0 (4,30), MySQL 8.x (3,95) y Redis (3,25) aplicada a transacciones escolares y telemetría 3D | `docs/DECISIONS.md` | Revisión documental | Criterios ponderados, casos del proyecto y decisión políglota justificados | **Cumplido y verificado** | Incorporar tabla y justificación en informe formal EVA3 |
| **O22** | `application.yml` con perfiles `dev`, `test` y `prod`, credenciales solo por variables de entorno, HikariCP justificado y `ddl-auto: validate` en `prod` | OF p. 13 | Obligatorio (EVA3) | `application.properties` (perfil por defecto/desarrollo), `application-prod.properties` (`secure=true`, TLS Mongo, Swagger off), `application-demo.properties` y `@DynamicPropertySource` en pruebas; HikariCP (`10`/`5000`/`300000`), `ddl-auto=validate` y 0 secretos en Git | `backend/src/main/resources/application*.properties`, `PostgresDePrueba.java`, `ConfiguracionPersistencia.java` | `mvnw verify`, `OpenApiProduccionDeshabilitadaEva3Tests`, clon limpio 073 | **Equivalencia funcional implementada, no formato literal:** usa `.properties` (`default`/`prod`/`demo`) + `@DynamicPropertySource` en lugar de `application.yml` con perfiles explícitos `dev`/`test`/`prod`. **No se asume aceptación automática de esta equivalencia por el docente** | **Cumplido parcialmente** (equivalencia funcional verificada; difiere del formato literal YAML/nombres `dev`/`test`) | Justificar explícitamente la equivalencia ante el docente en el informe EVA3 (o confirmar si exige formato YAML literal) |
| **O23** | ≥1 colección NoSQL con Spring Data, autenticación, índices declarados, cifrado en `prod` y degradación controlada sin caída total | OF pp. 6, 13–14 | Obligatorio (EVA3) | Colección MongoDB `evento_exploracion`, usuario mínimo `anatomix_mongo_app`, 4 índices (`ux_evento_exploracion_evento_id` único + 3 compuestos), `tls=true` en `prod`, `503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE` ante caída sin afectar PostgreSQL | `EventoExploracionDocument.java`, `EventoExploracionRepository.java`, `EventoExploracionServiceImpl.java`, `infra/init-mongo.js`, `application-prod.properties` | `FichasYMongoEva2Tests`, prueba en vivo detención/arranque `mongodb-demo` (caso §5.7.7) | `503` al caer MongoDB con `200` en apuntes y manifiesto 3D; `201` al recuperar; idempotencia `201 → 200` | **Cumplido y verificado** | Ninguna |
| **O24** | Docker Compose levantando ambas BD con un comando y SPA/backend reproducibles | OF pp. 5, 7, 13, 21 | Obligatorio (EVA3) | 4 archivos Compose: `compose.yaml` (BD dev), `compose.demo.yaml` (BD demo), `compose.app.yaml` (full vacío) y `compose.app.demo.yaml` (full demo), con Dockerfiles multietapa no-root | `infra/compose*.yaml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx/default.conf.template` | Clon limpio (`anatomix-val073-demo` y `anatomix-val073-app`), 4/4 `healthy` | Levanta PostgreSQL + MongoDB + Backend + Frontend/Nginx con un solo comando | **Cumplido y verificado** | Ninguna |
| **O25** | ≥7 entidades JPA propias, ≥1 jerarquía de herencia justificada, relaciones 1:N y N:M, entidad asociativa con atributos propios y cascadas justificadas | OF pp. 6, 14 | Obligatorio (EVA3) | **32 entidades JPA** (31 tablas + vista `@Immutable` `AuditoriaConsolidada`; 36 tablas base totales en PostgreSQL), jerarquía `JOINED` en `RecursoEducativo` → `Actividad`, `VideoEducativo`, `RecursoCurso`, `FichaAsignada`; relaciones 1:N y N:M con `InscripcionCurso`, `CursoActividad`, `CursoModelo`; cascadas justificadas | `cl.anatomix.entity.*`, `docs/DECISIONS.md`, Flyway `V1–V16` | `mvnw verify` (`ddl-auto=validate`), extracción de esquema PostgreSQL 17.12 (`84` FKs) | Supera holgadamente el mínimo (32 entidades JPA vs ≥7; 4 subclases `JOINED` con contrato LSP) | **Cumplido y verificado** | Ninguna |
| **O26** | Diagrama entidad-relación relacional y diagrama de colecciones NoSQL | OF p. 14 | Obligatorio (EVA3) | `docs/images/diagrama-entidad-relacion.png` (regenerado en 073.1 sobre esquema real `V1–V16`: 36 tablas base, 4 subtipos `JOINED` incluido `video_educativo` y vista `@Immutable` `v_auditoria_consolidada` diferenciada visualmente) y `docs/images/diagrama-mongodb.png` (13 campos incluyendo `versionEsquema` y `ojo-humano`), más fuentes editables SVG | `docs/images/diagrama-entidad-relacion.png`, `docs/images/diagrama-mongodb.png`, `docs/diagrams/*.svg`, `docs/ER_PHYSICAL.md` | Extracción de esquema PostgreSQL 17.12 aislado + inspección visual de ambos PNG | Ambos diagramas legibles, sin solapamientos y 100 % fieles al esquema `V1–V16` y `EventoExploracionDocument.java` | **Cumplido y verificado** | Insertar ambos PNG actualizados en el informe formal EVA3 |
| **O27** | ≥2 validadores personalizados con anotación propia, Bean Validation en entidades/DTO y `messages.properties` en español | OF pp. 6, 14 | Obligatorio (EVA3) | 2 anotaciones `@Constraint`: `@ClaveValida` y `@ContenidoEducativoValido`; Bean Validation en DTOs/controladores; `ValidationMessages.properties` y `messages.properties` en español | `ClaveValida.java`, `ContenidoEducativoValido.java`, `ValidationMessages.properties`, `messages.properties` | `AutenticacionTests`, `FichasYMongoEva2Tests`, `AuditoriaSeguridadIntegridadEva3Tests`, Playwright caso §5.7.5 | Ambas anotaciones activas y probadas con mensajes en español independientes del `Locale` | **Cumplido y verificado** | Ninguna |
| **O28** | `@CreatedBy`, `@CreatedDate`, `@LastModifiedBy`, `@LastModifiedDate` con `AuditorAware` + vista «Historial de cambios» para docente/admin | OF pp. 6, 14–15 | Obligatorio (EVA3) | `@EnableJpaAuditing`, `AuditorAware<UUID>`, `AuditingEntityListener` en `RecursoEducativo`, `Curso`, `ApuntePersonal` y `FichaAsignada`; tablas de historial + vista `v_auditoria_consolidada` (`V16`); vistas UI docente y admin | `ConfiguracionPersistencia.java`, `ConfiguracionMongo.java`, `AuditoriaConsolidada.java`, `AdminAuditoria.tsx`, `FichasAsignadasSeccion.tsx` | `AuditoriaSeguridadIntegridadEva3Tests`, `FichasYMongoEva2Tests`, `PersistenciaYPaginacionEva3Tests`, caso §5.7.6 | Auditoría JPA y vistas de historial docente y administrativa operativas | **Cumplido y verificado** | Ninguna en backend |
| **O29** | `@Transactional` en servicios, `readOnly = true` en lecturas, rollback explícito y prueba de operación compuesta con fallo inducido | OF p. 14 | Obligatorio (EVA3) | `@Transactional(readOnly = true)` a nivel de clase y `@Transactional` en mutaciones; compensación de disco post-rollback en `RecursoCursoServiceImpl` | `cl.anatomix.service.impl.*`, `RollbackLimitesTransaccionalesEva3Tests.java`, `RollbackYPurgaD18Eva2Tests.java` | `mvnw verify` (4 escenarios sin transacción externa con `@MockitoSpyBean` + `RollbackYPurgaD18Eva2Tests`) | Cero escritura parcial demostrada en 5 escenarios compuestos | **Cumplido y verificado** | Ninguna |
| **O30** | `@Version` en recurso principal; pruebas automatizadas y JaCoCo ≥50 % en `Service`; `mvnw verify` en verde | OF pp. 6, 14–15 | Obligatorio (EVA3) | `@Version` en 9 entidades (incluido `RecursoEducativo`, `Curso`, `ApuntePersonal`, `IntentoActividad`, `SolicitudDocente`); 75 pruebas; JaCoCo servicios `78,54 %` (`76,43 %` sin semilla) | `RecursoEducativo.java`, `Curso.java`, `ApuntePersonal.java`, `backend/pom.xml`, 24 clases de prueba | `.\mvnw.cmd verify` (`75/75`, `0` fallos, `jacoco-backend.csv`) | Supera ampliamente el 50 % exigido (`+28,54 pp` en servicios) | **Cumplido y verificado** | Ninguna |
| **O31** | `AGENTS.md`, Javadoc en controladores y servicios, `README.md`, código explicable, sin código muerto ni secretos | OF pp. 8, 12 | Obligatorio | `AGENTS.md` vigente, Javadoc limpio (`0` advertencias), `README.md` actualizado, 0 secretos en Git, 0 enlaces rotos en `docs/`, auditoría 19 principios en `CODE_QUALITY.md` | `AGENTS.md`, `README.md`, `docs/CODE_QUALITY.md`, `backend/src/main/java/**` | `.\mvnw.cmd javadoc:javadoc` (`0` advertencias), escaneo de enlaces (`0` rotos), clon limpio | Cumplido íntegramente | **Cumplido y verificado** | Preparar dominio oral del código para revisión de 10 min |
| **O32** | Bitácora de IA (anexo del informe): ≥10 registros relevantes por parte, ≥3 errores de IA detectados y corregidos, y skills declaradas | OF pp. 8, 19 | Obligatorio | `docs/AI_LOG.md` acumula >20 registros cronológicos reales (IA-001 a Prompt 073.1) con >10 incidencias reales detectadas y corregidas | `docs/AI_LOG.md`, `.agents/skills/` | Revisión directa de `docs/AI_LOG.md` | Cumple cantidad de registros y errores reales; falta formatear el anexo tabular oficial (§9, p. 19) declarando explícitamente las skills usadas y su efecto en el informe EVA3 | **Cumplido parcialmente** (datos reales completos; falta formato tabular anexo en informe EVA3) | Maquetar anexo tabular de bitácora IA y skills en el informe Word/PDF EVA3 |
| **O33** | Historial real con Conventional Commits repartidos en ≥3 semanas distintas por parte | OF p. 8 | Obligatorio | Commits auténticos Conventional Commits distribuidos en 2 semanas ISO (`W48`: `2026-11-25`–`26`; `W49`: `2026-11-30`–`12-03`) | Historial Git (`git log`) | `git log --format='%h %ad %s'` | **Limitación histórica real no fabricable:** el desarrollo actual cubre 2 semanas ISO distintas, no 3 semanas por parte; nunca se debe alterar el historial Git | **Cumplido parcialmente** (Conventional Commits reales, duración menor a 3 semanas por parte) | Continuar commits reales durante el frente frontend y cierre; no manipular fechas Git |
| **O34** | Informe individual 10–15 páginas sin anexos, portada IPSS, índice, introducción/desarrollo/conclusión, APA 7, capturas y explicación por archivo (`EVU3_GRUPO_APELLIDO_NOMBRE`) | OF pp. 7, 10, 12, 15, 17 | Obligatorio (EVA3) | Documento Word/PDF final de EVA3 aún no redactado (existe respaldo técnico actualizado en `docs/`) | Pendiente de redacción por el estudiante | Revisión del repositorio | Pendiente de redacción y maquetación formal Word/PDF | **Pendiente** (entregable documental final) | Redactar `EVU3_GRUPO_APELLIDO_NOMBRE` al concluir el frente frontend |
| **O35** | Entrega de informe + ZIP sin `target/`, `build/` ni `node_modules/` + GitHub accesible + etiquetas `v0.1` (U2), `v0.2` (U3), `v1.0` (examen) | OF pp. 16–17 | Obligatorio (EVA3) | Repositorio GitHub accesible; `0` etiquetas creadas en Git (`v0.2` reservada hasta cierre integral post-frontend) | Repositorio Git | `git tag -l` (vacío) | Etiqueta `v0.2` y empaquetado ZIP pendientes del cierre completo | **Pendiente** (cierre final EVA3) | Crear etiqueta `v0.2` y generar ZIP limpio solo al aprobar el cierre integral |
| **O36** | Defensa final con ≥3 usuarios reales, puntaje SUS, hallazgos/cambios, diapositivas, video ≤3 min y etiqueta `v1.0` (48 h antes) | OF pp. 7, 16 | Obligatorio (**Examen final**, posterior a EVA3) | Fuera del alcance de EVA3 | — | — | Corresponde al hito posterior (Examen final) | **No aplicable** (hito Examen final) | Planificar tras entrega de EVA3 |

> **Capacidades opcionales para individual (OF pp. 6–7) implementadas por encima del mínimo:** Flyway (`V1–V16`), 58 pruebas de integración con Testcontainers (exigido a tríos), cobertura JaCoCo en servicios `78,54 %` (superior al `75 %` de tríos) y rol `ADMIN` completo. **Fuera del alcance individual:** IA dentro del producto, Hibernate Envers, bitácora SSE/WebSocket en tiempo real y despliegue en nube pública.

---

## 5. Validación arquitectónica

La auditoría del código real frente a `ARCHITECTURE.md`, `API_CONTRACTS.md` y `CODE_QUALITY.md` confirma coherencia estructural completa:

- **Arquitectura cliente-servidor:** SPA React 19 + TypeScript (`frontend/`) consumiendo la API REST de Spring Boot (`backend/`) mediante HTTP/JSON con cookie de sesión `HttpOnly` y cabecera `X-CSRF-TOKEN`.
- **Backend monolítico en capas + Spring MVC:**
  - `cl.anatomix.controller`: 24 `@RestController` + `PaginacionRest` (25 archivos). Ningún controlador inyecta repositorios, `EntityManager` ni `@Transactional`.
  - `cl.anatomix.service` y `cl.anatomix.service.impl`: 26 interfaces y 27 implementaciones + `CalculadoraProgresoCurso` (28 archivos). Toda la lógica de negocio, permisos, puntuación (`MotorPreguntasService`), transacciones y auditoría vive aquí.
  - `cl.anatomix.repository` y `cl.anatomix.repository.mongo`: 27 repositorios JPA (+ 2 fragmentos personalizados `AuditoriaConsolidadaConsulta`) y 1 repositorio MongoDB (`EventoExploracionRepository`).
  - `cl.anatomix.entity`: 32 entidades JPA (`31` tablas + vista `@Immutable` `AuditoriaConsolidada`), 1 documento MongoDB (`EventoExploracionDocument`) y 2 enums (`EstadoSolicitud`, `TipoPregunta`). En PostgreSQL `V1–V16` existen `36` tablas base (`31` entidades + `5` tablas de colección/asociación) y `1` vista SQL de solo lectura (`v_auditoria_consolidada`), con `84` claves foráneas.
  - `cl.anatomix.dto`: 61 archivos de DTOs `record` con Bean Validation y `fail-on-unknown-properties=true`. Cero entidades JPA expuestas en JSON.
  - `cl.anatomix.security` (6), `cl.anatomix.validation` (6), `cl.anatomix.exception` (4), `cl.anatomix.config` (9).
- **Inyección de dependencias:** 100 % por constructor (sin `@Autowired` en campos en `src/main/java`).
- **Herencia JPA `JOINED`:** `RecursoEducativo` (`@Inheritance(strategy = InheritanceType.JOINED)`) → `Actividad`, `VideoEducativo`, `RecursoCurso` y `FichaAsignada`, compartiendo ciclo de vida, `@Version`, auditoría JPA y `getUnidadId()` polimórfico.
- **Persistencia híbrida:** PostgreSQL 17.12 (fuente de verdad transaccional ACID) + MongoDB 8.0 (`evento_exploracion` desacoplado con degradación `503`).
- **Infraestructura Docker:** Docker Compose (`compose.yaml`, `compose.demo.yaml`, `compose.app.yaml`, `compose.app.demo.yaml`) se documenta como **empaquetado, aislamiento de red y despliegue reproducible**, no como sustitución de la arquitectura cliente-servidor ni de MVC en capas.

### Correcciones documentales aplicadas en el cierre 073.1
1. **Diagrama ER (`docs/images/diagrama-entidad-relacion.png` + `docs/diagrams/diagrama-entidad-relacion.svg`):** regenerado desde el esquema real extraído de PostgreSQL 17.12 (`V1–V16`), incluyendo `video_educativo` y los 4 subtipos `JOINED`, las 36 tablas base, y diferenciando visualmente la vista de solo lectura `@Immutable` `v_auditoria_consolidada` con estilo punteado distinto al de tablas persistentes, sin solapamientos.
2. **Diagrama MongoDB (`docs/images/diagrama-mongodb.png` + `docs/diagrams/diagrama-mongodb.svg`):** corregida la omisión real del campo `versionEsquema` (`int = 1`) y alineado el ejemplo a `"organoSlug": "ojo-humano"`, conservando el SVG editable.
3. **Contratos REST (`docs/API_CONTRACTS.md`):** actualizado frente a los 24 controladores reales y OpenAPI `1.0.0-eva3` (`131` operaciones, `104` rutas, `14` dominios, paginación, `ProblemDetail`, límites de archivo y compatibilidad legado/moderno).
4. **Enlaces rotos (`30 → 0`):** los 30 enlaces relativos rotos en `docs/` (todos apuntando a documentos históricos y PDFs trasladados a `ANATOMIX-ARCHIVE`) fueron reemplazados por referencias claras en texto/código que conservan la identificación histórica sin depender de rutas locales del equipo del propietario.
5. **Procedencia Eye V1 (`docs/EYE_V1_DISTRIBUTION.md`):** aclarada la relación entre el registro histórico `assets/models/eye-v1/provenance.json` (25-11-2026, conservado intacto) y el paquete distribuido vigente `1.1.0-review`, sin tocar el GLB.

---

## 6. Validación funcional por perfiles (entorno demo aislado)

Ejecutada sobre la copia limpia en Docker (`http://localhost:18090`, proyecto temporal aislado `anatomix-val073-demo`):

| Perfil | Capacidad verificada | Backend | Interfaz gráfica (SPA) | Estado combinado |
|---|---|---|---|---|
| **Visitante** | Portada (`/`), presentación (`/como-funciona` + video `206`), catálogo público (`/catalogo`), registro con validación `@ClaveValida`, login, vista 404 propia, bloqueo `401` sobre recursos privados y Swagger | Operativo (`401` en 5/5 rutas privadas) | Operativa | **Cumplido y verificado** |
| **Estudiante** | Explorador 3D Eye V1 (`GLB 15.600.272 B`, `no-store`, selección Córnea, eventos MongoDB `201`/`200`), inscripción por código, cursos inscritos, actividades, prácticas, examen final, retroalimentación, progreso (`100 %`), CRUD apuntes + baja lógica + restauración, fichas asignadas (solo lectura), solicitud docente (`PENDIENTE` con `solicitante.demo`), aislamiento `403` entre Estudiante 1 y 2 | Operativo | Operativa (edición perfil/contraseña operativa; preferencias/privacidad/baja de cuenta marcadas como no disponibles según D17) | **Cumplido y verificado** (D17 documentada) |
| **Docente** | Acceso según roles vigentes, CRUD cursos, configuración anatómica múltiple, invitaciones, participantes, CRUD actividades, prácticas y examen final, materiales/videos, progreso estudiantil (coherente 100 % con vista estudiante), CRUD fichas asignadas + baja lógica + restauración + historial, papelera de cursos D18, restricciones de propiedad y `403` sobre `/api/admin/**` | Operativo | Operativa en escritorio (desbordamiento de `+13 px` en `360×800` en `/docente/cursos`) | **Backend cumplido y verificado** / **Parcial en móvil** |
| **Administrador** | Solicitudes docentes (con comprobante PNG privado), usuarios (estados/roles), catálogo anatómico, auditoría consolidada (`V16`), Swagger UI (`/swagger-ui/index.html`, 104 rutas / 131 ops / 14 dominios), restricciones `403` sobre cursos docentes y apuntes privados | Operativo (todos los endpoints `200`, incluidos `/api/admin/actividades`, `/api/admin/videos` y `/api/admin/papelera`) | **Parcial:** `/admin`, `/admin/solicitudes`, `/admin/usuarios`, `/admin/catalogo` y `/admin/auditoria` implementadas; **`/admin/actividades`, `/admin/videos` y `/admin/papelera` muestran placeholder `AdminProximamente` («Próximamente»)**. Además `/admin` presenta overflow `+258 px` en `360×800`. | **Backend cumplido y verificado** / **Experiencia UI parcial** |

---

## 7. Casos académicos obligatorios

### 7.1 Casos oficiales de Evaluación Unidad 3 (`Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf`, §5.7, pp. 14–15)

| ID | Precondiciones | Actor | Acción | Resultado esperado | Resultado real observado | Evidencia | Estado |
|---|---|---|---|---|---|---|---|
| **5.7.1** | Sesión autenticada Estudiante 1 en demo aislado | Estudiante 1 | Crear, editar, eliminar lógicamente y restaurar un `ApuntePersonal` propio | CRUD completo sobre recurso propio | `POST /api/me/apuntes` → `201`; `PUT` → `200`; `DELETE` → `204`; `POST .../restaurar` → `200` | `playwright-eva3-report.json` + `ExperienciaEstudiantilEva2Tests` | **Cumplido y verificado** |
| **5.7.2** | Apunte creado por Estudiante 1 y sesión de Estudiante 2 | Estudiante 2 | Intentar leer (`GET`) y editar (`PUT`) el apunte del Estudiante 1 cambiando el ID en la URL (y consultar curso no inscrito) | HTTP `403` en todos los intentos | `GET /api/me/apuntes/{idEst1}` → `403`; `PUT` → `403`; `GET /api/me/cursos/{cursoEst1}` → `403` | `playwright-eva3-report.json` + `ExperienciaEstudiantilEva2Tests` | **Cumplido y verificado** |
| **5.7.3** | Sesión de Estudiante 1 (solo rol `ESTUDIANTE`) | Estudiante 1 | Intentar acceder a rutas de docente (`/api/docente/cursos`) y admin (`/api/admin/usuarios`) | HTTP `403` | `/api/docente/cursos` → `403`; `/api/admin/usuarios` → `403` | `playwright-eva3-report.json` + `AutenticacionTests` | **Cumplido y verificado** |
| **5.7.4** | Sesión de Docente dueño de curso con Estudiante 1 inscrito | Docente | Crear ficha asignada a nombre del Estudiante 1, editarla, eliminarla lógicamente y restaurarla | Recurso creado con `docenteId ≠ titularUsuarioId`, editado, eliminado y restaurado a `BORRADOR` | `POST` → `201` (`actorNeTitular=true`), `PUT` → `200`, `DELETE` → `204`, `POST .../restaurar` → `200` (`estado=BORRADOR`) | Ejecución complementaria `CASO_4_6` (título único) + `FichasYMongoEva2Tests` | **Cumplido y verificado** |
| **5.7.5** | Visitante en `/registro` y Estudiante 1 en `/api/me/apuntes` | Visitante / Estudiante | Violar validadores personalizados `@ClaveValida` (<12 caracteres) y `@ContenidoEducativoValido` (HTML sin texto visible) | HTTP `400` con mensaje en español junto al campo conservando datos escritos | `/registro` muestra error en español y conserva correo; `POST /api/auth/registro` → `400` con `fieldErrors` en español (`ClaveValida`); `POST /api/me/apuntes` con `<script>` → `400` | `playwright-eva3-report.json` + `AuditoriaSeguridadIntegridadEva3Tests` | **Cumplido y verificado** |
| **5.7.6** | Ficha asignada creada/editada/eliminada/restaurada + auditoría admin | Docente / Admin | Consultar historial de cambios (`GET /api/docente/fichas/{id}` y `GET /api/admin/auditoria`) | Muestra quién cambió qué y cuándo | `historial` devuelve 4 registros ordenados (`RESTAURADA_BORRADOR`, `ELIMINADA_LOGICA`, `EDITADA`, `CREADA`) con `actorNombre` y `ocurridoEn`; `/api/admin/auditoria` devuelve 6 registros consolidados (`V16`) | Ejecución complementaria `CASO_4_6` + `playwright-eva3-report.json` + `PersistenciaYPaginacionEva3Tests` | **Cumplido y verificado** |
| **5.7.7** | Stack demo operativo con PostgreSQL y MongoDB activos | Estudiante 1 + Operador | Detener `mongodb-demo`, enviar evento a `POST /api/exploracion/eventos`, consultar `/api/me/apuntes` y `/api/modelos/ojo/manifest`, y reiniciar `mongodb-demo` | Operación NoSQL informa error sin caída total; el resto sigue operativo | Con MongoDB detenido: `POST /api/exploracion/eventos` → `503` (`SERVICIO_DOCUMENTAL_NO_DISPONIBLE`), `/api/me/apuntes` → `200`, `/api/modelos/ojo/manifest` → `200`; tras reiniciar MongoDB → `201` | Verificación live `CASO_7` + `FichasYMongoEva2Tests` | **Cumplido y verificado** |
| **5.7.8** | Repositorio limpio en `backend/` con Docker disponible | Operador | Ejecutar `.\mvnw.cmd verify` | Todas las pruebas en verde | **75/75** aprobadas, `0` fallos, `0` errores, `0` omitidas (`BUILD SUCCESS`, `04:35 min`) | `mvnw-verify.log` + `jacoco-backend.csv` | **Cumplido y verificado** |

> **Nota sobre casos heredados de EVA2 (§4.4, pp. 11–12):** los casos backend y escritorio (§4.4.1–8 y §4.4.10) están cubiertos y operativos, pero el **caso §4.4.9** (*«Recorrer las vistas en 360 px: no hay desplazamiento horizontal»*) depende del **frente frontend** por el overflow detectado en `/admin` (`+258 px`) y `/docente/cursos` (`+13 px`).

---

## 8. Seguridad e integridad

Consolidación verificada sobre el código fuente y las pruebas de los incrementos 072, 072.1 y 072.2:

- **Autenticación y sesión:** `BCryptPasswordEncoder`, sesiones HTTP en servidor (`HttpSessionSecurityContextRepository` sin reescritura de URL), cookie `JSESSIONID` con `HttpOnly=true`, `SameSite=Lax`, `Secure=true` en `application-prod.properties`, rotación de ID de sesión al autenticarse (`request.changeSessionId()`), expiración (`30m`, `SesionExpiracionTests`) y revalidación por petición en `ActualizarSesionFilter` (estado de cuenta, roles y `epocaSesion`).
- **CSRF y CORS:** `HttpSessionCsrfTokenRepository` + `XorCsrfTokenRequestAttributeHandler` exigido **estrictamente por cabecera `X-CSRF-TOKEN`** (`403 CSRF_INVALIDO` si falta); CORS restringido al origen único configurado en `anatomix.origen`.
- **Autorización y defensa en profundidad:** denegación por defecto (`anyRequest().denyAll()`), reglas por ruta en `SeguridadHttp`, `@PreAuthorize` en servicios administrativos con propagación correcta de `AccessDeniedException` en `ManejadorErrores` (`403 application/problem+json`), y verificación de cuenta activa, rol vigente y propiedad en cada servicio.
- **Limitadores de frecuencia:** `LimitadorVentanaDeslizante` atómico (`ConcurrentHashMap.compute`/`computeIfPresent`, `Clock` inyectable, tope de 10 000 usuarios con rechazo *fail-closed*, reserva atómica `adquirirIntento`/`liberarIntentoExitoso`) aplicado a eventos de exploración (40/10 s) e intentos de invitación (10/10 min), verificado en `LimitadoresFrecuenciaEva3Tests` (6 pruebas).
- **Validación, sanitización y errores:** Bean Validation con `ValidationMessages.properties` y `messages.properties` en español, `@ClaveValida`, `@ContenidoEducativoValido`, `SanitizadorApunteHtml`, `ComprobantePng` (recodificación real), `ValidadorArchivoMaterial` (magic bytes y límite 10 MiB), `ValidadorYoutube` y `ProblemDetail` RFC 9457 sin stack traces ni fugas.
- **Integridad transaccional y concurrencia:** `@Transactional(readOnly = true)` / `@Transactional`, rollback probado sin transacción externa (`RollbackLimitesTransaccionalesEva3Tests`), `@Version` en 9 entidades, `@Lock(PESSIMISTIC_WRITE)` en 4 repositorios, restricciones `UNIQUE`/`CHECK`/índices parciales en `V1–V16`, y calificación unificada en `MotorPreguntasService` manteniendo compatibilidad entre `POST /api/actividades/{id}/intentos`, `/api/evaluaciones/**` y práctica unificada.
- **Decisiones D17 y D18 conservadas:** D17 mantiene sesiones concurrentes tras `PATCH /api/me/password` (`recuperar-admin` sí revoca todas vía `epocaSesion`); D18 conserva retención de 168 h y `anatomix.papelera.purga-habilitada=false` por defecto.
- **Alcance honesto:** las verificaciones cubren los controles exigidos por el alcance académico y no equivalen a una certificación de ausencia absoluta de vulnerabilidades.

---

## 9. Persistencia y modelo de datos

- **Flyway `V1–V16`:** 16 migraciones inmutables aplicadas limpiamente sobre PostgreSQL 17.12 vacío (`EMPTY_DB_USERS=0`, `FLYWAY_MAX_VERSION=16`) y en los 21 contextos Testcontainers de `mvnw verify`, validadas con `spring.jpa.hibernate.ddl-auto=validate` y `spring.flyway.clean-disabled=true`.
- **HikariCP:** `maximum-pool-size=10`, `connection-timeout=5000`, `idle-timeout=300000`, `logServerErrorDetail=false`, `spring.jpa.open-in-view=false`.
- **Modelo relacional real (verificado en PostgreSQL 17.12):** `36` tablas base + `1` vista SQL de solo lectura (`v_auditoria_consolidada`), `84` claves foráneas, `32` entidades JPA (`31` tablas + `1` vista `@Immutable`), herencia `JOINED` en `RecursoEducativo` → `Actividad`, `VideoEducativo`, `RecursoCurso` y `FichaAsignada`, entidades asociativas `InscripcionCurso`, `CursoActividad` y `CursoModelo`. Diagrama actualizado en `docs/images/diagrama-entidad-relacion.png` (fuente editable `docs/diagrams/diagrama-entidad-relacion.svg`).
- **Consultas y optimización:** consultas derivadas + 76 `@Query` JPQL + `CriteriaBuilder` sobre `v_auditoria_consolidada` (`V16`). Única consulta SQL nativa en repositorios: `UsuarioRepository.insertarSiDisponible` (`INSERT ... ON CONFLICT DO NOTHING`); más borrado *bottom-up* en `PurgaPapeleraServiceImpl`. **0 advertencias `HHH90003004`** y **0 regresiones N+1**.
- **MongoDB 8.0:** usuario mínimo `anatomix_mongo_app`, colección `evento_exploracion` (13 campos incluyendo `versionEsquema`), 4 índices (`ux_evento_exploracion_evento_id` único + 3 compuestos), idempotencia verificada (`201` → `200 duplicado=true`), degradación controlada `503`. Diagrama actualizado en `docs/images/diagrama-mongodb.png` (`docs/diagrams/diagrama-mongodb.svg`).
- **Materiales educativos:** volumen privado (`/app/uploads/materiales-cursos*`), validación de magic bytes, descarga `no-store`, limpieza post-rollback y cola `ArchivoPendientePurga` (D18).
- **Matriz de 4 SGBD (O21):** revisada en `docs/DECISIONS.md` (PostgreSQL 4,85 / MongoDB 4,30 / MySQL 3,95 / Redis 3,25).

---

## 10. Explorador anatómico (`ANATOMIX Eye V1`)

- **Distribución y protección:** alojado en `assets/models/eye-v1/` (fuera de `frontend/public/`), embebido en solo lectura en `backend/Dockerfile` y entregado únicamente a sesiones autenticadas vía `GET /api/modelos/ojo/manifest` y `GET /api/modelos/ojo/archivo` con `Cache-Control: no-store` (`401` anónimo).
- **Integridad SHA-256 verificada:**
  - `exports/anatomix-eye-v1-1.1.0-review.glb`: `15.600.272` bytes, SHA-256 `497227fd63f86b95b5bce8cee63b00e275a5871f064fa161ca1af9c0fad734af` (coincide 100 %).
  - `manifest.json`: `14.639` bytes, SHA-256 `f8217057e48d8904fb47ad7fcbbdfdef3fb0159efb681af6123557edde05bb96` (coincide 100 %).
- **Licencias y procedencia:** derivado de HRA `eye-female-right` v1.3 (`CC BY 4.0`, HuBMAP / Visible Human Dataset) + geometrías/texturas PBR propias, sin mallas `CC BY-SA 2.1 Japan`. `provenance.json` se conserva intacto como registro histórico de evaluación del 25-11-2026 y su relación con la distribución vigente queda documentada en `docs/EYE_V1_DISTRIBUTION.md` sin alterar el GLB ni el paquete del modelo.
- **Funcionamiento verificado en Playwright:** descarga GLB `200` (`15.600.272` B, `no-store`), renderizado WebGL `<canvas>`, selección (`Córnea`) con contenido contextual y emisión real de eventos MongoDB (`201`, `201`).
- **Alcance real vs planificado:** rotación, zoom, selección por malla/lista, capas, corte, aislamiento, transparencia y videos contextuales del ojo humano implementados; **no** cuenta con validación clínica profesional (`1.1.0-review`); WebXR (experimental), otros órganos y MediaPipe siguen fuera del alcance actual.

---

## 11. Instalación y reproducibilidad (copia limpia aislada)

Prueba ejecutada clonando `HEAD` (`7f4ddd5`) en un directorio temporal independiente (`ANATOMIX-CLEAN-TEST-073`) sin `.env`, `target/` ni `node_modules/`:

- **Integridad del paquete en Git:** 20/20 archivos requeridos presentes (`mvnw`, `mvnw.cmd`, `package-lock.json`, `.env*.example`, `Dockerfile`s, 4 `compose*.yaml`, `assets/models/eye-v1/`, `anatomix-demo.mp4`), **0 rutas privadas del equipo**.
- **Tiempos reales medidos en proyectos temporales aislados (`anatomix-val073-demo` en `18090` y `anatomix-val073-app` en `18088`):**

| Etapa medida (03-12-2026) | Tiempo medido | Condición de caché | Resultado |
|---|---|---|---|
| `compose.app.demo.yaml up -d --build --wait` | `111,24 s` | **Con caché parcial** (imágenes base Docker y BuildKit Maven; `npm ci`, `vite build` y compilación JAR desde clon limpio) | 4/4 contenedores `healthy` |
| `demo-init` (1.ª corrida sobre BD vacía) | `22,48 s` | Imagen recién construida | `creados=24, preservados=0`, 5 cuentas, 3 eventos MongoDB |
| `demo-init` (2.ª corrida idempotente) | `10,51 s` | Imagen recién construida | `creados=0, preservados=24`, 0 eventos duplicados |
| `restart` completo + espera `healthy` | `12,18 s` | Sin reconstrucción | Persistencia intacta (`5` usuarios, `3` eventos MongoDB) |
| `compose.app.yaml up -d --wait` (BD vacía) | `24,66 s` | Imágenes construidas | `EMPTY_DB_USERS=0`, `FLYWAY_MAX_VERSION=16`, 4/4 `healthy` |
| `provisionar-admin` sobre BD vacía | `7,71 s` (JVM) | Imagen construida | `AFTER_PROVISION_USERS=1`, `GET /api/estado` → `200` |

> **Conservación del entorno habitual:** únicamente se eliminaron los proyectos temporales `anatomix-val073-demo`, `anatomix-val073-app` y la carpeta temporal `ANATOMIX-CLEAN-TEST-073`. Los contenedores y volúmenes habituales `anatomix-i12` (`anatomix-i12_postgres_data`, `anatomix-i12_mongodb_data`) permanecieron **intactos**.

---

## 12. Resultados de verificaciones automatizadas finales

### 12.1 Backend (`.\mvnw.cmd verify` y `.\mvnw.cmd javadoc:javadoc` sobre `7f4ddd5`)

| Indicador | Línea base (072.2.1) | Resultado verificado (073) | Estado |
|---|---|---|---|
| Pruebas totales (`mvnw verify`) | 75 / 75 | **75 / 75** (`0` fallos, `0` errores, `0` omitidas; `04:35 min`) | Estable |
| Desglose pruebas | 58 integración + 17 unitarias | **58 integración (20 clases Testcontainers) + 17 unitarias (4 clases)** | Estable |
| JaCoCo total (líneas / instr. / ramas) | 78,59 % / 78,24 % / 57,22 % | **78,59 %** (`6633/8440`) / **78,24 %** (`34010/43468`) / **57,22 %** (`2025/3539`) | Estable |
| JaCoCo `service.impl` (total) | 78,54 % / 77,38 % / 58,80 % | **78,54 %** (`4567/5815`) / **77,38 %** (`22279/28792`) / **58,80 %** (`1604/2728`) | Supera ≥50 % |
| JaCoCo `service.impl` (sin `SemillaDemoServiceImpl`) | 76,43 % / 74,62 % / 57,43 % | **76,43 %** (`3944/5160`) / **74,62 %** (`18586/24906`) / **57,43 %** (`1461/2544`) | Supera ≥50 % |
| JaCoCo por capa (líneas) | — | `controller` **79,49 %**, `entity` **81,31 %**, `security` **91,01 %**, `exception` **90,79 %**, `validation` **71,58 %** | Sólido |
| Javadoc (`mvnw javadoc:javadoc`) | 0 advertencias | **`BUILD SUCCESS` (`5,82 s`), `0` advertencias doclint, `0` errores** | Limpio |
| Advertencias Hibernate (`HHH90003004` / `WARN` / `ERROR`) | 0 | **`0`** | Limpio |
| OpenAPI (`/v3/api-docs` en vivo vía Nginx) | 131 ops / 104 rutas / 14 dominios | **131 operaciones / 104 rutas / 14 dominios** | Estable |
| Migraciones Flyway | V1–V16 | **V1–V16 intactas** | Estable |

### 12.2 Frontend (línea base actual sin modificaciones)

| Comprobación | Resultado actual (03-12-2026) | Comparación con línea base |
|---|---|---|
| `npm run build` (`tsc --noEmit && vite build`) | **Aprobado (`EXIT 0`, `1,35 s`)** — aviso de chunks >500 kB (`index` 840,70 kB, `Explorador` 1048,24 kB) | Igual (sin regresión) |
| `npm run lint` (`eslint . --max-warnings 0`) | **Fallido (`EXIT 1`)** — **45 problemas (`42` errores, `3` advertencias)** | Igual (deuda preexistente del frente frontend) |
| `npm test -- --run` (Vitest) | **Fallido (`EXIT 1`)** — **38 aprobadas / 4 fallidas (42 totales)** en 7 archivos (`Docente.test.tsx` [2], `Catalogo.test.tsx` [2]) | Igual (deuda preexistente del frente frontend) |

### 12.3 Aclaración detallada de resultados Playwright y pruebas complementarias (sin doble conteo)

Para evitar contabilizar escenarios solapados como casos independientes, el desglose exacto de la validación E2E es el siguiente:

1. **Suite Playwright principal (`playwright-eva3-report.json`, 22 comprobaciones funcionales):**
   - **20 / 22 aprobadas** en la corrida sobre la instancia demo reutilizada.
   - **2 / 22 fallidas por estado reutilizado del script de prueba (NO defecto de la aplicación):**
     - *Escenario §5.7.4 (CRUD ficha asignada):* el script reutilizó el título estático `"Ficha Validacion EVA3 073 Editada"` que había quedado activo en PostgreSQL desde la corrida exploratoria anterior. El backend rechazó correctamente la duplicación con `HTTP 409 CONFLICTO` (validando la regla de unicidad de título activo), impidiendo completar la edición y posterior restauración en esa corrida.
     - *Escenario §5.7.6 (Historial de ficha):* como consecuencia directa de que `PUT` y `restaurar` devolvieran `409` en el paso anterior, `GET /api/docente/fichas/{id}` devolvió únicamente 2 eventos (`ELIMINADA_LOGICA`, `CREADA`) en lugar de los 4 esperados por la aserción del script.
2. **Re-ejecución limpia de los 2 escenarios recuperados (`CASO_4_6`, con título único por timestamp):**
   - Reemplazando los 2 fallos de script anteriores (sin sumarlos como casos nuevos), ambos escenarios pasaron limpiamente: `POST` `201` (`docenteId ≠ titularUsuarioId`), `PUT` `200`, `DELETE` `204`, `POST .../restaurar` `200` (`estado = BORRADOR`), e `historial` con **4 eventos completos** (`RESTAURADA_BORRADOR`, `ELIMINADA_LOGICA`, `EDITADA`, `CREADA`).
3. **Prueba en vivo independiente de resiliencia NoSQL (`CASO_7` / §5.7.7):**
   - **1 escenario único adicional** (detención del contenedor `mongodb-demo` → `503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE`, PostgreSQL/manifiesto 3D en `200`, reinicio de `mongodb-demo` → `201`).
4. **Consolidado sin duplicación:** **23 escenarios funcionales y de resiliencia distintos verificados y aprobados** (`20` de corrida principal + `2` escenarios recuperados con título único + `1` prueba de caída/recuperación MongoDB), **`0` errores JS de página (`pageerror`)**, **`0` errores de consola inesperados** y **`0` respuestas HTTP `≥500` inesperadas**.
5. **Diagnóstico de viewports (`32` combinaciones = `8` rutas × `4` resoluciones `360×800`, `768×1024`, `1280×800`, `1440×900`):**
   - **30 / 32 sin overflow (`0 px`):** `/`, `/catalogo`, `/login`, `/apuntes`, `/mis-cursos` y `/explorador/ojo` en los 4 viewports; `/docente/cursos` y `/admin` en `768×1024`, `1280×800` y `1440×900`.
   - **2 / 32 con overflow horizontal en móvil (`360×800`):** `/docente/cursos` (`+13 px`, `scrollWidth=373`) y `/admin` (`+258 px`, `scrollWidth=618`).

---

## 13. Evidencias archivadas

Conservadas de forma sanitizada (sin contraseñas, cookies, tokens ni PII) en `ANATOMIX-ARCHIVE/prompt-073/`:

- `mvnw-verify.log`, `jacoco-backend.csv`, `javadoc.log`.
- `frontend-build.log`, `frontend-lint.log`, `frontend-test.log`.
- `playwright-eva3-report.json`, `validacion-instalacion.json`, `resumen-hallazgos-073.json`, `matriz-cumplimiento-eva3.md`.
- 6 capturas PNG sanitizadas (`01-visitante-portada-1440.png` a `06-admin-swagger-ui-1440.png`).

---

## 14. Limitaciones reales documentadas

1. **Ausencia de rúbrica institucional separada de EVA3:** no se dispone todavía de una rúbrica específica EVA3 localizada; toda evaluación se apoya en `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf` (§5.1–§5.8 y §11).
2. **Equivalencia técnica de perfiles (`O22`):** se utilizan `application*.properties` (`default`/`prod`/`demo`) y `@DynamicPropertySource` en pruebas en lugar de un archivo literal `application.yml` con perfiles `dev`/`test`/`prod`. No se asume aceptación automática sin justificación explícita al docente.
3. **Arquitectura de instancia única JVM:** sesiones HTTP en memoria, `LimitadorVentanaDeslizante` y `PurgaPapeleraScheduler.enEjecucion` operan en instancia única.
4. **Decisión D17:** `PATCH /api/me/password` conserva sesiones concurrentes (`recuperar-admin` sí invalida todas vía `epocaSesion`).
5. **Distribución histórica de commits (`O33`):** 19+ commits auténticos distribuidos en 2 semanas ISO (`W48–W49`), por debajo de las 3 semanas nominales por parte. No debe alterarse el historial Git.
6. **Validación anatómica clínica:** `ANATOMIX Eye V1 1.1.0-review` es una vista previa educativa sin validación clínica formal.

---

## 15. Pendientes exclusivos del frontend

Resumidos en §16 y detallados íntegramente para ejecución directa en la **Sección 19 (Transferencia al frente frontend)**.

---

## 16. Clasificación de hallazgos (actualizada tras cierre 073.1)

| Categoría | Cantidad | Detalle |
|---|---|---|
| **Bloqueante técnico del backend** | **0** | Cero defectos funcionales, de seguridad, concurrencia, persistencia o rendimiento. |
| **Bloqueante académico (para entrega integral EVA3, fuera del backend)** | **3** | (1) Adaptación móvil `360 px` sin overflow + Lighthouse móvil (`O11` / §4.4.9); (2) redacción del informe formal `EVU3_GRUPO_APELLIDO_NOMBRE` de 10–15 págs. con diagrama UML de clases, ≥3 fuentes académicas APA 7 y anexo tabular IA (`O34`, `O14`, `O15`, `O32`); (3) etiqueta `v0.2` y ZIP limpio al cierre integral (`O35`). |
| **Defecto funcional / seguridad del backend** | **0** | Todos los flujos, casos §5.7 y controles de 072/072.1 verificados. |
| **Pendiente frontend** | **6** | Overflow `360 px` (`/admin`, `/docente/cursos`), 3 pantallas admin en placeholder, adopción de React Hook Form en formularios CRUD internos (`O04`), 42 errores ESLint / 3 warnings, 4 fallos Vitest, re-auditoría Lighthouse móvil y división de bundles >500 kB. |
| **Inconsistencia documental** | **0 pendientes en repositorio** | Las 4 inconsistencias del Prompt 073 (`README.md`, `diagrama-entidad-relacion.png` + `diagrama-mongodb.png`, `API_CONTRACTS.md` + 30 enlaces rotos, y aclaración de `provenance.json` en `EYE_V1_DISTRIBUTION.md`) quedaron resueltas en el cierre 073.1. |
| **Deuda técnica no bloqueante** | **3** | `SemillaDemoServiceImpl` extenso (`1349` líneas, `95,11 %` cobertura), bean `AuditorAware` ubicado en `ConfiguracionMongo` en vez de `ConfiguracionPersistencia`, y formato `.properties` frente a `application.yml` (`O22`). |
| **Mejora futura** | **4** | Otros órganos del catálogo, WebXR experimental, escalamiento horizontal multi-instancia y validación anatómica profesional. |

---

## 17. Conclusión sobre la estabilidad del backend

**Sí: el backend de ANATOMIX es estable y cierra formalmente su etapa de desarrollo activo.**

1. **Estabilidad técnica acreditada:** `75/75` pruebas en verde (`58` integración Testcontainers + `17` unitarias), JaCoCo `78,54 %` en servicios (`76,43 %` sin semilla), `0` advertencias Javadoc, `0` `HHH90003004`, `131` operaciones REST / `104` rutas / `14` dominios OpenAPI, `V1–V16` intactas sobre PostgreSQL 17.12 + MongoDB 8.0 (`503` controlado), `8/8` casos oficiales §5.7 verificados en vivo, `0` enlaces rotos en documentación y diagramas ER/MongoDB sincronizados con el esquema real.
2. **Distinción frente a entrega EVA3:** cerrar el backend **no** declara completa toda EVA3. Restan los entregables del **frente frontend** (§19) y el **informe y empaquetado formal** (§18). Salvo corrección puntual ante un hallazgo real durante la integración frontend, no se deben abrir nuevas iteraciones ni refactorizaciones en `backend/`.

---

## 18. Checklist de verificación antes de la entrega definitiva de EVA3

- [ ] Completar todos los puntos de la transferencia al frente frontend (§19).
- [ ] Ejecutar auditoría Lighthouse móvil (Accesibilidad ≥80 y Buenas prácticas ≥80) sobre el build de producción final.
- [ ] Redactar el informe formal `EVU3_GRUPO_APELLIDO_NOMBRE` (Word/PDF, Arial 12, interlineado 1,15, justificado, 10–15 págs. sin anexos, portada IPSS, índice, ≥3 fuentes académicas APA 7, matriz 4 SGBD, justificación `JOINED`, diagrama UML de clases, PNGs actualizados `diagrama-entidad-relacion.png` y `diagrama-mongodb.png`, capturas de solución/pruebas, explicación por archivo, justificación de equivalencia de perfiles `O22` y anexo tabular de bitácora IA con skills declaradas).
- [ ] Re-ejecutar `.\mvnw.cmd verify`, `npm run build`, `npm run lint`, `npm test` y prueba limpia Docker tras cerrar el frente frontend.
- [ ] Crear etiqueta Git `v0.2` (solo cuando se apruebe el cierre integral) y generar ZIP limpio sin `target/`, `build/`, `node_modules/` ni archivos `.env` locales.

---

## 19. Transferencia al frente frontend

Esta sección consolida todo lo necesario para continuar exclusivamente con el desarrollo y cierre del **frente frontend**, sin repetir auditorías del backend ni reabrir `backend/src/`.

### 19.1 Hallazgos responsive (`O11`, caso EVA2 §4.4.9)
- **Desbordamiento horizontal medido en `360×800` (bloqueante académico):**
  - `/admin`: `scrollWidth = 618 px` (**`+258 px`** de overflow).
  - `/docente/cursos`: `scrollWidth = 373 px` (**`+13 px`** de overflow).
- **Rutas ya verificadas sin overflow (`0 px`) en `360×800`, `768×1024`, `1280×800`, `1440×900`:** `/`, `/catalogo`, `/login`, `/apuntes`, `/mis-cursos`, `/explorador/ojo`.
- **Pendiente de inspección y ajuste móvil (`360/768/1280 px`):** subrutas internas no medidas individualmente (`/docente/actividades`, `/docente/estudiantes`, `/docente/papelera`, `/docente/solicitud`, `/cursos/:id`, `/cursos/:id/practica`, `/cursos/:id/examen`, `/perfil`, `/admin/solicitudes`, `/admin/usuarios`, `/admin/catalogo`, `/admin/auditoria`) y verificación completa de operaciones CRUD en móvil.

### 19.2 Formularios que necesitan React Hook Form (`O04`, `O08`)
`react-hook-form: 7.92.0` ya está instalado y utilizado únicamente en los 2 formularios de `frontend/src/app/App.tsx` (`/login` y `/registro`). Los siguientes **10 archivos (`16` elementos `<form>`)** utilizan actualmente estado controlado manual y deben evaluarse/migrarse a `useForm` conservando errores junto al campo y preservación de entrada (`ProblemDetail.fieldErrors`):
1. `frontend/src/features/apuntes/MisApuntes.tsx` (1 `<form>`)
2. `frontend/src/features/docente/BibliotecaActividades.tsx` (1 `<form>`)
3. `frontend/src/features/docente/FlujoCurso.tsx` (1 `<form>`)
4. `frontend/src/features/docente/MaterialesCurso.tsx` (4 `<form>`)
5. `frontend/src/features/docente/MiSolicitud.tsx` (3 `<form>`)
6. `frontend/src/features/docente/PracticasCurso.tsx` (1 `<form>`)
7. `frontend/src/features/docente/preguntas/ModalEditorPregunta.tsx` (1 `<form>`)
8. `frontend/src/features/estudiantes/InvitacionEstudiante.tsx` (1 `<form>`)
9. `frontend/src/features/estudiantes/MisCursosEstudiante.tsx` (1 `<form>`)
10. `frontend/src/features/perfil/Perfil.tsx` (2 `<form>`)
*(Revisar también los modales de creación/edición en `FichasAsignadasSeccion.tsx`, `ExamenFinalCurso.tsx` y decisiones en `AdminSolicitudes.tsx`).*

### 19.3 Deuda ESLint y Vitest preexistente
- **`npm run lint` (`eslint . --max-warnings 0`):** **42 errores y 3 advertencias** (incluidos errores `react-hooks/refs` en `App.tsx`, `react-hooks/set-state-in-effect` y advertencias `react-hooks/exhaustive-deps` en `Explorador.tsx`). Log completo archivado en `ANATOMIX-ARCHIVE/prompt-073/frontend-lint.log`.
- **`npm test -- --run` (Vitest):** **4 fallos de 42 pruebas** en 2 archivos:
  - `src/features/docente/Docente.test.tsx` (2 fallos: `limita una cuenta sin aprobación al proceso` y `redirige al seguimiento si la solicitud`).
  - `src/features/catalogo/Catalogo.test.tsx` (2 fallos: `conserva la navegación de sesión y abre` y `ofrece el perfil al estudiante sin añadir`).
  - Log completo en `ANATOMIX-ARCHIVE/prompt-073/frontend-test.log`.

### 19.4 Pantallas administrativas pendientes (`O06`)
Los siguientes 3 módulos renderizan actualmente `AdminProximamente` («Próximamente»), pese a contar con **APIs backend 100 % operativas, paginadas y probadas**:
- **`/admin/actividades` (`AdminActividades.tsx`):** conectar con `GET`/`POST /api/admin/actividades`, `GET`/`PUT`/`DELETE /api/admin/actividades/{id}` y `PATCH /api/admin/actividades/{id}/estado`.
- **`/admin/videos` (`AdminVideos.tsx`):** conectar con `GET`/`POST /api/admin/videos`, `GET`/`PUT`/`DELETE /api/admin/videos/{id}` y `PATCH /api/admin/videos/{id}/estado`.
- **`/admin/papelera` (`AdminPapelera.tsx`):** conectar con `GET /api/admin/papelera` (`PageDto` polimórfico) y `POST /api/admin/papelera/{tipo}/{id}/restaurar`.

### 19.5 Hallazgos estructurales frontend de `CODE_QUALITY.md` (§5)
- **Componentes monolíticos >1.100 líneas:** `Explorador.tsx` (1589), `PracticasCurso.tsx` (1534), `ExamenFinalCurso.tsx` (1324), `BibliotecaActividades.tsx` (1217), `CursoEstudianteVista.tsx` (1171) y `MaterialesCurso.tsx` (1160) — descomponer en subcomponentes/hooks según prioridad.
- **`frontend/src/lib/api.ts` (733 líneas):** separar definiciones de tipos DTO hacia `frontend/src/types/` por dominio, manteniendo `lib/api.ts` acotado al cliente HTTP y manejo de CSRF/401.
- **Helpers repetidos:** unificar `mensaje(error)` y formateadores de fecha (`33` repeticiones) en `lib/errores.ts` y `lib/formato.ts`.
- **Enrutador manual en `App.tsx` (443 líneas):** considerar extracción limpia a `app/router.tsx` sin romper la separación de experiencias (`D17`).

### 19.6 Advertencias de tamaño de bundles (`vite build`)
- `dist/assets/index-*.js`: **840,70 kB** (`211,99 kB` gzip) — supera el umbral de 500 kB.
- `dist/assets/Explorador-*.js`: **1.048,24 kB** (`278,84 kB` gzip) — ya usa `React.lazy`, pero conviene separar chunks de vistas docente/admin y vendors pesados (`three`/`@react-three/*`) mediante `React.lazy` o `manualChunks` / `codeSplitting` para mejorar LCP y Lighthouse móvil.

### 19.7 Contratos backend que deben conservarse intactos (NO romper)
1. **Sesión y CSRF:** nunca almacenar sesiones, tokens CSRF ni roles en `localStorage`; mantener `credentials: 'same-origin'`, obtención de `GET /api/auth/csrf`, envío de cabecera `X-CSRF-TOKEN` en mutaciones y renovación tras `login`/`logout`.
2. **Separación de experiencias (`D17`):** conservar `sessionStorage` (`anatomix-experiencia`) únicamente para UX; las guardas de ruta nunca sustituyen la autorización del servidor.
3. **Concurrencia optimista (`@Version`):** enviar siempre `version` en ediciones/restauraciones de cursos, actividades, apuntes, recursos y fichas asignadas, manejando `409 CONFLICTO` con recarga guiada.
4. **Paginación y ordenamiento:** consumir `PageDto<T> {items, page, size, totalElements, totalPages}` y enviar solo valores `sort` admitidos por contrato (`API_CONTRACTS.md` / OpenAPI).
5. **Errores RFC 9457 (`ProblemDetail`):** mapear `fieldErrors` junto a cada campo sin borrar la entrada del usuario y mostrar mensaje claro ante `401`, `403`, `409`, `413`, `415`, `429` y `503` (`SERVICIO_DOCUMENTAL_NO_DISPONIBLE`).
6. **Evaluaciones y modelo 3D:** nunca calcular ni persistir calificaciones en cliente; consumir `/api/modelos/ojo/manifest` y `/api/modelos/ojo/archivo` solo con sesión (nunca mover el GLB a `frontend/public/`); tolerar fallo `503` en `POST /api/exploracion/eventos` sin interrumpir el visor 3D.

### 19.8 Pruebas de regresión necesarias al cerrar el frente frontend
- `npm run build` (`tsc --noEmit && vite build` en 0 errores y chunks optimizados).
- `npm run lint` (`0` errores y `0` advertencias).
- `npm test -- --run` (`100 %` pruebas Vitest en verde, agregando pruebas para formularios/vistas nuevas).
- Playwright E2E sobre entorno demo Docker (`compose.app.demo.yaml`): `0 px` overflow en `360×800`, `768×1024`, `1280×800` y `1440×900` en vistas públicas y autenticadas; flujos CRUD de los 4 perfiles (incluidos módulos admin); 8 casos oficiales §5.7; 0 errores de consola/página/HTTP ≥500.
- Auditoría Lighthouse móvil sobre build de producción (`Accesibilidad ≥80` y `Buenas prácticas ≥80`).

### 19.9 Requisitos académicos directamente asociados al frente frontend
- `O04` (React Hook Form en formularios SPA), `O06` (CRUD y pantallas administrativas completas), `O08` (validación cliente/servidor junto al campo), `O11` + caso §4.4.9 (mobile-first `360/768/1280 px` sin scroll horizontal + Lighthouse móvil ≥80), `O34` (capturas responsivas en informe final) y `O35` (cierre previo a etiqueta `v0.2` y ZIP limpio).
