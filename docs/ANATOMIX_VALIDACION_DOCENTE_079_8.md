# Validación Integral y Cierre de la Experiencia Docente — Prompt 079.8

- **Fecha:** 07-12-2026
- **Alcance:** Consolidación, detección de regresiones, validación funcional, seguridad, calidad técnica y verificación responsive del módulo docente completo (`079.1` a `079.7.1` + menú de perfil animado global).
- **Recomendación de cierre:** **`APROBABLE`** — La experiencia docente cumple las reglas académicas, de seguridad, accesibilidad, persistencia y diseño adaptativo verificadas, sin regresiones en las suites completas de backend ni frontend y con los datos del propietario intactos. Queda lista para autorización del propietario antes de pasar al rediseño del administrador.

---

## 1. Estado consolidado por módulo docente

| Módulo | Ruta(s) | Estado | Verificación realizada |
| --- | --- | --- | --- |
| **Inicio docente** | `/docente` | Validado | Encabezado compartido (`EncabezadoDocente`), métricas, botón `Crear curso`, lista `Mis cursos` con acceso directo al curso seleccionado tras corrección 079.8 (`Docente.tsx` + `Cursos.tsx`). |
| **Cursos y editor en 5 pasos** | `/docente/cursos`, `/docente/cursos/nuevo` | Validado | Listado paginado con búsqueda/filtros/orden, protección académica al volver a borrador y enviar a papelera (toast ámbar sin modal), duración editable con recálculo de `fecha_fin_general` desde `primera_publicacion_en`, modelos anatómicos multi-órgano, materiales/videos, prácticas y examen final (20 preguntas / 20 pts / 40 min / 70 % aprobación). |
| **Mi biblioteca** | `/docente/actividades` | Validado | CRUD de actividades reutilizables, previsualización pregunta a pregunta, bloqueo de edición en biblioteca (candado en UI + `409 Conflict` en backend) cuando existen cursos vinculados, copias independientes y control de títulos únicos. |
| **Estudiantes y detalle plegable** | `/docente/estudiantes`, `/docente/estudiantes/:id` | Validado | Listado con progreso real, detalle con 4 secciones plegables estables sin saltos horizontales, `EditorEducativoVisual` sanitizado contra XSS, `SelectorBuscable` anatómico multi-órgano y `ModalAmpliacionDocente` con `SelectorFechaHora` 12 h AM/PM en `America/Santiago`. |
| **Papelera de cursos** | `/docente/papelera` | Validado | Encabezado `EncabezadoDocente` con subtítulo de retención de 7 días y botón `Volver` a Cursos, sin banner redundante, orden predeterminado `Próximos a vencer`, restauración directa a `BORRADOR` y protección D18. |
| **Mi perfil, Mi solicitud y menú animado** | `/docente/perfil`, `/docente/solicitud`, navbar | Validado | `PerfilDocente` sin botón `Volver`, modales `.axDocModal` (`Editar perfil`, `Cambiar contraseña`, `Cerrar sesión`, `ModalMiSolicitudDocente`), menú `MenuPerfilAnimado` compartido (Docente, Estudiante, Administrador) con apertura fluida, teclado y cierre inmediato con `Escape`. |

---

## 2. Reglas de negocio y requisitos educativos verificados

1. **Protección académica de cursos publicados y finalizados (`079.7` / `079.7.1`):**
   - El backend (`PoliticaProteccionAcademicaCurso` + bloqueo pesimista `bloquearPorId`) impide con `409 Conflict` devolver a `BORRADOR` o enviar a Papelera (`DELETE /api/docente/cursos/{id}`) cualquier curso con inscripciones activas, inscripciones canceladas con historial académico, intentos registrados (incluidos intentos en curso) o estado `Finalizado`.
   - `PurgaPapeleraServiceImpl.purgarCursoSiVencido` omite purga automática D18 sobre cursos históricos con inscritos activos o historial protegido, aplicándola únicamente a cursos elegibles vencidos (> 168 h) mientras preserva actividades compartidas de biblioteca y auditoría `PURGADO_D18`.
   - En cursos publicados vigentes protegidos se permite editar todos los datos básicos (`nombre`, `descripcion`, `duracionSemanas`), añadir materiales/videos y editar título/descripción de materiales existentes sin reemplazar archivos ni alterar asociaciones anatómicas, prácticas o examen final.
2. **Ciclo de vida educativo y ampliaciones individuales (`079.4.11`, `079.5.3`, `079.7.1`):**
   - Cambiar `duracionSemanas` recalcula `fecha_fin_general` a partir de `primera_publicacion_en` (nunca desde la fecha de edición ni reiniciando publicación), rechaza vencimientos pasados (`400`) o reducciones con intentos en curso (`409`) y conserva intactas las ampliaciones individuales (`max(fechaFinGeneral, fechaLimiteIndividual)`).
   - Validación inmediata y de servidor en ampliaciones individuales: la nueva fecha límite debe ser estrictamente posterior al instante actual y al plazo efectivo vigente, evaluando fecha y hora conjuntamente en zona `America/Santiago` con formato visual `DD/MM/AAAA` y 12 h AM/PM.
3. **Escalabilidad anatómica multi-órgano (`079.4.9`):**
   - Auditoría en `frontend/src/features/docente/` y `backend/src/main/java/cl/anatomix/service/impl/`: cero lógica funcional codificada para el ojo humano; todas las validaciones, selectores y reglas operan por identificador persistente de modelo/unidad y catálogo dinámico. Las únicas referencias literales corresponden a placeholders de ejemplo de entrada, semilla demo y fixtures de prueba.
4. **Identidad, sesiones y navegación segura:**
   - El login determina la experiencia inicial sin conceder permisos adicionales; el cierre de sesión voluntario invalida sesión y devuelve siempre a `/` (`replaceState`), impidiendo volver a vistas docentes mediante el botón Atrás.

---

## 3. Pruebas ejecutadas y resultados reales

Se distingue explícitamente entre **integración real (sin mocks)** y **pruebas unitarias/visuales con mocks o fixtures**.

### 3.1 Integración real (sin mocks)

| Suite / Verificación | Entorno real | Resultado | Detalle |
| --- | --- | --- | --- |
| **Suite completa backend (`.\mvnw.cmd test`)** | Spring Boot 3.5.16 + Spring Security + Flyway (V1–V22) + PostgreSQL 17.12 (Testcontainers) | **82 / 82 PASSED** (0 fallos, 0 errores, 0 omitidas) | Cubre `ProteccionAcademicaCurso079Tests`, `CicloVidaCursoAmpliacionesTests`, `EstudiantesDocenteSeguimiento079Tests`, `ReglasEducativas079Tests`, `ReutilizacionPracticas079Tests`, `AuditoriaSeguridadIntegridadEva3Tests`, `RollbackLimitesTransaccionalesEva3Tests`, `RollbackYPurgaD18Eva2Tests`, `OpenApiYSwaggerEva3Tests`, `PersistenciaYPaginacionEva3Tests`, `ExperienciaEstudiantilEva2Tests`, `FichasYMongoEva2Tests`, `SemillaDemoEva3Tests`, `SolicitudDocenteTests`, etc. |
| **Contratos OpenAPI y `ProblemDetail`** | Generación real springdoc + `OpenApiYSwaggerEva3Tests` | **PASSED** (140 operaciones verificadas) | Todos los endpoints mutables declaran requisito CSRF, todos los errores usan `application/problem+json` + esquema `Problema`, sin exponer entidades JPA ni parámetros servlet/security. |
| **Compatibilidad migraciones Flyway V15 → V22** | Esquema PostgreSQL real aislado (`PersistenciaYPaginacionEva3Tests`) | **PASSED** (7 migraciones incrementales V16–V22) | Preserva cursos legados, índices válidos y vista consolidada de auditoría sin duplicados. |
| **Sonda real sobre stack Docker vivo (`http://localhost:8090/`)** | `frontend-demo` (reconstruido) + `backend-demo` + `postgres-demo` + `mongodb-demo` (solo lectura, sin mutar datos) | **PASSED** | `GET /api/docente/cursos`, `GET /api/docente/estudiantes`, `GET /api/admin/resumen` y `GET /v3/api-docs` sin sesión devuelven `401`; portada `/` carga sin errores ni overflow horizontal (`overflowPx: 0`). |

### 3.2 Pruebas unitarias y verificación visual/responsive con mocks o fixtures

| Suite / Verificación | Tipo | Resultado | Detalle |
| --- | --- | --- | --- |
| **ESLint (`npm run lint`)** | Análisis estático | **PASSED** | `eslint . --max-warnings 0` — 0 errores, 0 advertencias. |
| **TypeScript + Vite (`npm run build`)** | Compilación y empaquetado | **PASSED** | `tsc --noEmit` sin errores; 754 módulos empaquetados limpiamente. |
| **Vitest + React Testing Library (`npx vitest run`)** | Unitarias / integración UI con mocks HTTP (`jsdom`) | **32 / 32 archivos · 135 / 135 PASSED** | Incluye pruebas de `PerfilMenu`, `SelectorFechaHora` (medianoche, mediodía, verano UTC-3 e invierno UTC-4 en `America/Santiago`), `EditorEducativoVisual`, `SelectorBuscable`, `FlujoCurso`, `PracticasCurso`, `ExamenFinalCurso`, `MaterialesCurso`, `BibliotecaActividades`, `EstudiantesDocente`, `PapeleraCursos`, `ProteccionYCuenta079`, `CicloVidaAmpliaciones079`, `App` y `Perfil`. |
| **Playwright sobre bundle productivo en `http://localhost:8090/`** | Verificación visual, de interacción y matriz responsive con fixtures API controlados (para no mutar la BD demo del propietario) | **PASSED** | Verificadas 24 combinaciones viewport × ruta (1440, 768, 390 y 320 px × 6 rutas docentes) con `0 px` de desbordamiento horizontal, 0 errores de consola y validaciones de flujo (`Ver curso` directo desde Inicio, bloqueo ámbar de papelera sin modal, duración editable, `Perfil` sin Volver, `MenuPerfilAnimado` + `Escape`, `ModalMiSolicitudDocente`, logout → `/`). |

---

## 4. Defectos encontrados y corregidos en 079.8

1. **Condición de carrera al cerrar `MenuPerfilAnimado` con `Escape` o clic rápido ([PerfilMenu.tsx](file:///c:/Users/greud/Developer/ANATOMIX/frontend/src/components/PerfilMenu.tsx)):**
   - *Defecto:* Al pulsar `Escape` antes de completarse el doble `requestAnimationFrame` de apertura, el listener de teclado aún no estaba activo y `role="menu"` permanecía presente durante los 240 ms de transición de cierre (fallo real detectado por `ComponentesUi.test.tsx`).
   - *Corrección:* Se separó el estado lógico inmediato `interactivo` del estado visual animado `abierto`, cancelando los `rAF` pendientes al cerrar y retirando `role="menu"` con `aria-hidden="true"` de inmediato sin romper la transición visual.
2. **Conversión horaria dependiente de la zona local del navegador en `SelectorFechaHora` ([SelectorFechaHora.tsx](file:///c:/Users/greud/Developer/ANATOMIX/frontend/src/components/SelectorFechaHora.tsx)):**
   - *Defecto:* `validarSegmentosFechaHora` y `segmentosDesdeFecha` construían fechas con `new Date(anio, mes - 1, dia, ...)` usando la zona del sistema operativo en lugar de fijar explícitamente `America/Santiago`.
   - *Corrección:* Se implementó resolución explícita `America/Santiago` mediante `Intl.DateTimeFormat` (`partesEnChile` + `resolverInstanteChile`), garantizando conversión exacta en medianoche (`12:00 AM`), mediodía (`12:00 PM`), horario de verano (`UTC-3`), horario de invierno (`UTC-4`) y rechazo de horas inexistentes por cambio DST. Cobertura añadida en [ControlesEducativos079.test.tsx](file:///c:/Users/greud/Developer/ANATOMIX/frontend/src/components/ControlesEducativos079.test.tsx).
3. **Botón `Ver curso` en Inicio docente no abría el curso seleccionado ([Docente.tsx](file:///c:/Users/greud/Developer/ANATOMIX/frontend/src/features/docente/Docente.tsx), [Cursos.tsx](file:///c:/Users/greud/Developer/ANATOMIX/frontend/src/features/docente/Cursos.tsx)):**
   - *Defecto:* Al pulsar `Ver curso` sobre una tarjeta reciente en Inicio, la vista solo navegaba al listado `/docente/cursos` sin abrir el curso elegido.
   - *Corrección:* Se propagó el curso seleccionado (`cursoPorAbrir` → `cursoInicial`) para abrir directamente `FlujoCurso` del curso elegido.
4. **Resguardo de `HTMLDialogElement.showModal` en modales de cuenta ([ModalesCuentaDocente.tsx](file:///c:/Users/greud/Developer/ANATOMIX/frontend/src/features/docente/ModalesCuentaDocente.tsx)):**
   - *Defecto:* `useDialogoModal` invocaba `dialogo.showModal()` sin comprobar disponibilidad en entornos sin implementación nativa (como `jsdom`).
   - *Corrección:* Se agregó resguardo seguro equivalente al resto de diálogos del proyecto (`typeof dialogo.showModal === 'function'`).
5. **Actualización de aserciones históricas desactualizadas por los cambios aprobados de 079.x:**
   - [OpenApiYSwaggerEva3Tests.java](file:///c:/Users/greud/Developer/ANATOMIX/backend/src/test/java/cl/anatomix/OpenApiYSwaggerEva3Tests.java): conteo total de operaciones OpenAPI actualizado de `132` a `140` (endpoints legítimos añadidos en 079.x), manteniendo intactas todas las aserciones de CSRF y `ProblemDetail`.
   - [PersistenciaYPaginacionEva3Tests.java](file:///c:/Users/greud/Developer/ANATOMIX/backend/src/test/java/cl/anatomix/PersistenciaYPaginacionEva3Tests.java): conteo de migraciones incrementales desde V15 actualizado de `3` (V16–V18) a `7` (V16–V22).
   - [RollbackYPurgaD18Eva2Tests.java](file:///c:/Users/greud/Developer/ANATOMIX/backend/src/test/java/cl/anatomix/RollbackYPurgaD18Eva2Tests.java): adaptado a la regla 079.7.1 para verificar explícitamente el bloqueo `409 Conflict` y preservación sobre el curso con estudiante inscrito y ficha asignada, y ejecutar la purga aislada D18 sobre un curso elegible sin historial con recurso exclusivo + actividad compartida de biblioteca.
   - [App.test.tsx](file:///c:/Users/greud/Developer/ANATOMIX/frontend/src/app/App.test.tsx): actualizado al encabezado `Mi solicitud` (079.7) y cierre de sesión desde `MenuUsuarioDocente` en `/docente/perfil`.

---

## 5. Validación responsive y móvil

Se comprobaron todas las pantallas principales de la experiencia docente (`/docente`, `/docente/cursos`, `/docente/actividades`, `/docente/estudiantes`, `/docente/papelera`, `/docente/perfil`) en el bundle productivo servido por `frontend-demo` (`http://localhost:8090/`):

| Viewport | Rutas verificadas | Desbordamiento horizontal (`overflowPx`) | Observación |
| --- | --- | --- | --- |
| **Escritorio `1440×900`** | 6 / 6 | `0 px` en todas | Jerarquía visual consistente, navbar y sidebar estables, notificaciones flotantes sin desplazar contenido. |
| **Tablet `768×1024`** | 6 / 6 | `0 px` en todas | Adaptación limpia de tablas, tarjetas y modales. |
| **Móvil `390×844`** | 6 / 6 | `0 px` en todas | Acciones CRUD accesibles con botones compactos y menú animado alineado al extremo derecho sin desborde. |
| **Móvil compacto `320×568`** | 6 / 6 | `0 px` en todas | Sin recortes ni desbordamiento horizontal. |

---

## 6. Preservación de datos y entorno Docker

- **Volúmenes e infraestructura:** no se eliminaron volúmenes, no se reinicializó la base de datos y no se alteraron credenciales demo. Solo se reconstruyó el contenedor `frontend-demo` (el código productivo de backend no requirió cambios).
- **Contenedores activos y saludables (`anatomix-app-demo`):** `frontend-demo` (healthy, `127.0.0.1:8090->8080`), `backend-demo` (healthy), `postgres-demo` (healthy), `mongodb-demo` (healthy).
- **Conteo exacto en PostgreSQL `anatomix_demo` antes y después de 079.8:**

| Tabla | Pre-079.8 | Post-079.8 | Estado |
| --- | ---: | ---: | --- |
| `curso` | 7 | 7 | Preservado (incluye curso real del propietario `Anatomía y funcionamiento del ojo humano`) |
| `inscripcion_curso` | 5 | 5 | Preservado |
| `recurso_curso` | 7 | 7 | Preservado |
| `actividad` | 18 | 18 | Preservado |
| `intento_practica_curso` | 3 | 3 | Preservado |
| `intento_actividad` | 6 | 6 | Preservado |
| `ficha_asignada` | 5 | 5 | Preservado |
| `solicitud_ampliacion_curso` | 0 | 0 | Preservado |
| `usuario` | 39 | 39 | Preservado |

---

## 7. Limitaciones reales y observaciones

1. **Verificación visual Playwright con fixtures API en sesiones autenticadas:** dado que las contraseñas de las cuentas demo del entorno `anatomix_demo` no se almacenan en texto plano en el repositorio y por restricción estricta de no alterar credenciales ni contaminar la BD del propietario con usuarios o cursos temporales, la matriz visual/responsive en navegador autenticado sobre `http://localhost:8090/` se ejecutó con fixtures API controlados, mientras que la integración real completa (HTTP, cookies, CSRF, BCrypt, JPA, PostgreSQL 17.12, transacciones, rollbacks, D18 y seguridad por rol/propiedad) quedó demostrada con las **82 pruebas reales de Testcontainers** y las sondas reales no destructivas sobre `:8090`.
2. **Curso histórico demo en `BORRADOR` con inscripciones previas:** en `anatomix_demo` existe un curso semilla anterior a 079.7 (`Anatomía del Ojo Humano — 1.º Medio A (Demo)`) con `estado = BORRADOR` y `primera_publicacion_en = NULL`; se dejó intacto respetando la prohibición de modificar datos existentes del propietario.
3. **Advertencia de tamaño de chunk de Vite (`Explorador-*.js` > 500 kB):** corresponde al visor 3D Three.js/React Three Fiber (ya cargado con *lazy loading* separado del módulo docente), sin impacto en las pantallas docentes.
4. **Git:** no se realizó `git commit` ni `git push`; todos los cambios permanecen en el árbol de trabajo local a disposición del propietario.

---

## 8. Conclusión y acta de cierre (079.8.2)

- **Estado:** **Cierre del rediseño docente aprobado** (`APROBABLE` con aprobación visual del propietario).
- **Evidencia consolidada:** `82/82` pruebas backend reales (PostgreSQL 17.12 Testcontainers), `135/135` pruebas frontend Vitest (`32/32` archivos), `112` rutas y `140` operaciones REST en OpenAPI, migraciones Flyway hasta `V22`, integración autenticada real satisfactoria en `http://localhost:8090/` sin mocks ni interceptaciones, y conservación íntegra de los datos existentes en `anatomix_demo`.
- **Limitaciones conocidas:** matriz responsive de Playwright ejecutada con fixtures API controlados, curso histórico demo en `BORRADOR` conservado sin mutación y advertencia de tamaño del chunk del visor 3D (lazy-loaded fuera del módulo docente).
- **Próxima etapa:** **rediseño del módulo Administrador** (aún no iniciado; pendiente de inicio tras consolidación en Git).

---

## 9. Anexo 079.8.1 — Verificación de pruebas, auditoría Git y estado de integración real

### 9.1 Integración real autenticada en `http://localhost:8090/` (Playwright sin mocks ni interceptaciones)

Ejecutado contra el stack real (`frontend-demo` + `backend-demo` + `postgres-demo` + `mongodb-demo`) con la cuenta docente demo `docente.demo@demo.anatomix.cl` en modo **estrictamente de lectura**, sin interceptar ninguna petición API y sin almacenar la contraseña en archivos ni logs:

| Flujo verificado en vivo (`http://localhost:8090/`) | Resultado real |
| --- | --- |
| **Login docente (`/login` → `/docente`)** | **PASSED** — sesión real Spring Security con redirección directa a `/docente`. |
| **Inicio y acceso directo `Ver curso`** | **PASSED** — `overflowPx: 0`; pulsar `Ver curso` en *Anatomía y funcionamiento del ojo humano* abrió directamente el editor de ese curso. |
| **Protección en Cursos (sin acciones destructivas)** | **PASSED** — intentar *Pasar a borrador* mostró notificación flotante ámbar (*«No puedes devolver a borrador un curso con estudiantes inscritos.»*) sin modal; intentar *Eliminar* mostró notificación flotante ámbar (*«No puedes eliminar un curso con estudiantes inscritos.»*) sin modal. |
| **Editor de curso protegido (solo lectura)** | **PASSED** — Paso 1 `Datos básicos` mantiene `duracionSemanas` editable; pasos `Materiales`, `Prácticas` y `Examen final` abren y muestran los avisos de protección académica. |
| **Mi biblioteca (`/docente/actividades`)** | **PASSED** — listado real cargado con controles de bloqueo visibles en actividades vinculadas. |
| **Estudiantes y detalle con 4 secciones plegables** | **PASSED** — detalle de inscripción existente cargado con las 4 secciones (`Prácticas del curso`, `Examen final`, `Material de refuerzo`, `Plazo educativo`) desplegando al primer clic (`aria-expanded: false → true`). |
| **Papelera (`/docente/papelera`)** | **PASSED** — subtítulo con plazo de 7 días, botón `Volver` visible y 3 filas reales cargadas. |
| **Mi perfil, Mi solicitud, Menú animado y Logout** | **PASSED** — `Mi perfil` sin botón `Volver`, `MenuPerfilAnimado` abre y cierra con `Escape`, `ModalMiSolicitudDocente` muestra estado `Aprobada`, y `Cerrar sesión` invalida la sesión real devolviendo a `/` (`0` errores JS `pageErrors`, `0` respuestas HTTP `5xx`; únicamente los `401` esperados de `/api/auth/me` sin sesión). |
| **Preservación de BD `anatomix_demo`** | **PASSED** — conteos exactos intactos tras el recorrido (`cursos: 7`, `inscripciones: 5`, `recursos_curso: 7`, `actividades: 18`, `intentos_practica: 3`, `intentos_actividad: 6`, `fichas_asignadas: 5`, `solicitudes_ampliacion: 0`, `usuarios: 39`). |

### 9.2 Auditoría de pruebas históricas actualizadas en 079.8

Se revisó el diff completo de los 4 archivos históricos ajustados en 079.8:

- **[OpenApiYSwaggerEva3Tests.java](file:///c:/Users/greud/Developer/ANATOMIX/backend/src/test/java/cl/anatomix/OpenApiYSwaggerEva3Tests.java):** se detectó que `paths.size()` había quedado con `isGreaterThanOrEqualTo(105)` en 079.8; se **endureció de vuelta a igualdad exacta** `assertThat(paths.size()).isEqualTo(112)` (104 base + 8 rutas nuevas: 5 en `AmpliacionCursoController`, 1 en `ActividadController`, 2 en `PracticaCursoController`) junto a `totalOperaciones == 140`. Verificado ejecutando únicamente `OpenApiYSwaggerEva3Tests`: **5 / 5 PASSED**. Todas las comprobaciones de CSRF, `ProblemDetail` y ausencia de fugas de entidades/parámetros siguen intactas.
- **[PersistenciaYPaginacionEva3Tests.java](file:///c:/Users/greud/Developer/ANATOMIX/backend/src/test/java/cl/anatomix/PersistenciaYPaginacionEva3Tests.java):** mantiene intactas la verificación de migración incremental desde V15, la preservación del curso legado (`version_regla_educativa = 1`), los 6 índices válidos en `pg_index` y la vista consolidada sin duplicados; solo actualizó el conteo de migraciones incrementales de `3` (V16–V18) a `7` (V16–V22).
- **[RollbackYPurgaD18Eva2Tests.java](file:///c:/Users/greud/Developer/ANATOMIX/backend/src/test/java/cl/anatomix/RollbackYPurgaD18Eva2Tests.java):** conserva íntegra la prueba de rollback real en `fichaService.crear`, añade la verificación explícita de protección `409 Conflict` y preservación en BD sobre el curso con estudiante inscrito y ficha asignada (regla 079.7.1), y ejecuta la purga aislada D18 sobre un curso elegible sin historial con recurso exclusivo (`recurso_curso`) + actividad compartida de biblioteca + auditoría `PURGADO_D18`.
- **[App.test.tsx](file:///c:/Users/greud/Developer/ANATOMIX/frontend/src/app/App.test.tsx):** conserva las aserciones de aislamiento de experiencia y logout hacia `/`, actualizando solo los selectores de UI al encabezado `Mi solicitud` y al menú `MenuUsuarioDocente` en `/docente/perfil`.

### 9.3 Auditoría de Git y estrategia de consolidación (sin ejecutar commit ni push)

- **Estado de rama:** `main...origin/main [ahead 4]` (último commit local: `08e52dd docs: record provisional acceptance and asset provenance`).
- **Resumen del árbol de trabajo:** `124` archivos modificados, `90` archivos nuevos sin seguimiento, `0` archivos eliminados (`+10.061 / -5.646` líneas en archivos rastreados).
- **Seguridad y secretos:** escaneo de `git diff` limpio — sin credenciales, claves privadas, tokens ni contraseñas reales.
- **Migraciones Flyway nuevas (V17–V22):** `V17` a `V22` intactas y sin modificaciones sobre migraciones previas (`V1`–`V16`).
- **Archivos sin seguimiento que conviene EXCLUIR de los commits funcionales (13 archivos):**
  - `design/ux-ui-076.2/` (5 archivos: `index.html`, `propuestas.css`, `propuestas.js`, `README.md`, `serve.cjs`) — propuestas visuales rechazadas en 076.2.
  - `design/ux-ui-079/referencias.html` — archivo auxiliar de referencia visual.
  - 7 assets no referenciados en `frontend/src/`: `frontend/src/assets/catalogo/{corazon,craneo,oido,ojo,pulmones}-figma.webp`, `frontend/src/assets/portada/hero-figma.webp` y `frontend/src/assets/portada/luz-figma.svg`. *(Nota: `curvas-mobile-figma.svg` sí está en uso en `App.tsx` y ya está versionado).*

#### Estrategia sugerida de commits (Conventional Commits)

1. `feat(backend): add course educational rules, lifecycle extensions, and academic protection`
   - Migraciones `V17`–`V22`, entidades, repositorios, DTOs, controladores y servicios (`PoliticaPlazosCurso`, `PoliticaProteccionAcademicaCurso`, `AmpliacionCurso*`, `ReglasEducativas*`, `CursoServiceImpl`, `PurgaPapeleraServiceImpl`, `RecursoCursoServiceImpl`, `PracticaCursoServiceImpl`, `ActividadServiceImpl`, `EstudianteDocenteServiceImpl`, etc.).
2. `test(backend): cover 079.x teacher rules, academic protection, and update EVA3 suites`
   - Pruebas nuevas (`CicloVidaCursoAmpliacionesTests`, `EstudiantesDocenteSeguimiento079Tests`, `ProteccionAcademicaCurso079Tests`, `ReglasEducativas079Tests`, `ReutilizacionPracticas079Tests`) y ajustes en suites EVA2/EVA3 (`OpenApiYSwaggerEva3Tests`, `PersistenciaYPaginacionEva3Tests`, `RollbackYPurgaD18Eva2Tests`, etc.).
3. `feat(frontend): add shared notifications, educational controls, and animated profile menu`
   - `Notificaciones`, `SelectorBuscable`, `SelectorFechaHora`, `EditorEducativoVisual`, `VisorRecurso`, `VisorPdfCanvas`, `PerfilMenu` (`MenuPerfilAnimado`), `NavbarEstudiante`, `formato.ts`, `styles.css`, `router.tsx` y `nginx/default.conf.template`.
4. `feat(docente): consolidate teacher experience redesign, academic protection, and account flows`
   - Todo `frontend/src/features/docente/` (Inicio, Cursos, FlujoCurso, Modelos, Materiales, Prácticas, Examen final, Mi biblioteca, Estudiantes, Detalle plegable, Papelera, `PerfilDocente`, `ModalesCuentaDocente`, `proteccionCurso.ts`), ajustes relacionados en `estudiantes/`, `evaluaciones/`, `admin/`, `perfil/`, `catalogo/` y `types/`.
5. `test(frontend): add 079.x teacher, controls, and account unit/UI tests`
   - Todas las nuevas pruebas `*.test.ts(x)` de `079.x` y actualizaciones en `App.test.tsx` / `EvaluacionRunner.test.tsx`.
6. `docs: record 079.x decisions, API contracts, skills, and teacher validation report`
   - `AGENTS.md`, `.agents/skills/**`, `docs/DECISIONS.md`, `docs/API_CONTRACTS.md`, `docs/AI_LOG.md` y `docs/ANATOMIX_VALIDACION_DOCENTE_079_8.md`.

