# Plan Ejecutable de Rediseño e Integración Frontend EVA3 — ANATOMIX

> **Decisión posterior 076.7:** el frontend actual tiene aceptación funcional y visual provisional para continuar el desarrollo funcional. La aprobación estética definitiva se reserva al rediseño integral posterior; las referencias históricas de este plan a una revisión estética previa como bloqueo de 077 quedan sustituidas. Persisten las exigencias de accesibilidad, navegación, responsive y funciones académicas obligatorias.

> Prompt 076.4 sustituye la referencia visual 076.3: preservar el escritorio original anterior a 076 y adaptar móvil según Figma. Prompt 076.8 consolida el trabajo con aceptación provisional; la revisión estética definitiva no bloquea 077.

> **Actualización 04-12-2026 (Prompt 076.3):** el propietario rechazó las propuestas visuales de 076.2. Este plan conserva valor histórico y de alcance funcional; sus composiciones concretas y la galería 076.2 no son referencia. Cada incremento reproduce los frames originales de Figma: 076.3 público, 077 estudiante y explorador, 078 docente, 079 administración, 080 cierre integral. La [matriz de correspondencia](FIGMA_ROUTE_MATRIX_076_3.csv) distingue frames, rutas y estados de verificación. La revisión visual del propietario continúa pendiente. «0 px overflow» no basta como aceptación.

- **Fecha de planificación:** 03-12-2026 (`America/Santiago`).
- **Base diagnóstica:** [FRONTEND_AUDIT.md](FRONTEND_AUDIT.md) sobre el commit `b0f31f4a6dced94b85238e84c685c3612d1808be`.
- **Restricción global:** el backend permanece **congelado funcionalmente** (`131` operaciones REST, `104` rutas, Flyway `V1–V16`, `75/75` pruebas). Ningún incremento de este plan modifica contratos REST, reglas de seguridad ni el modelo 3D `ANATOMIX Eye V1`.
- **Estrategia de agrupación:** se agrupan las tareas que comparten componentes y responsabilidades en **6 incrementos cohesivos (`Prompt 075` a `Prompt 080`)**, evitando refactorizar un módulo dos veces (primero estructuralmente y luego visualmente).

---

## 1. Mapa de ruta y dependencias

```mermaid
flowchart LR
  P075["P075 · Estabilización técnica,\nHTTP/tipos y lazy-loading"] --> P076["P076 · Sistema visual responsive,\nshells y vistas públicas"]
  P076 --> P077["P077 · Experiencia estudiantil\ny Explorador 3D móvil"]
  P076 --> P078["P078 · Espacio docente,\nCRUD móvil y RHF"]
  P078 --> P079["P079 · Panel admin responsive\ny 3 módulos pendientes"]
  P077 --> P080["P080 · Bundles, Playwright,\nLighthouse móvil y cierre EVA3"]
  P079 --> P080
```

| Incremento | Eje principal | Requisitos académicos cubiertos | Estado |
|---|---|---|---|
| **Prompt 075** | Estabilización (`0` ESLint, `57/57` Vitest), tipos/HTTP, helpers compartidos y `React.lazy` por área | `O04`, `O08`, `O09`, `O31` | **Cerrado en commit local `f453cb3` (03-12-2026)** |
| **Prompt 076 / 076.1–076.8** | Fundamentos compartidos, propuestas 076.2 rechazadas, matriz Figma, vistas públicas, estados de carga y consolidación | `O11`, `O16`, `O08` | **Cierre local autorizado en 076.8; aceptación funcional y visual provisional; estética definitiva pendiente del rediseño integral** |
| **Prompt 077** | Experiencia estudiantil responsive + Explorador 3D móvil + RHF en `MisApuntes` + descomposición de `CursoEstudianteVista` y `Explorador` | `O02`, `O04`, `O08`, `O11`, `O19` | Pendiente; puede iniciarse después del cierre local de 076 sin exigir aprobación estética definitiva |
| **Prompt 078** | Espacio docente responsive + CRUD obligatorio móvil (`360/768/1280 px`) + RHF en editor de preguntas/actividades/prácticas/examen/fichas + descomposición modular | `O02`, `O04`, `O06`, `O08`, `O11` (§4.4.9), `O20` | Pendiente |
| **Prompt 079** | Panel administrativo responsive sin overflow + implementación completa con RHF de `/admin/actividades`, `/admin/videos` y `/admin/papelera` | `O04`, `O06`, `O08`, `O11` | Pendiente |
| **Prompt 080** | Optimización de bundles/activos, regresión Playwright multi-viewport, Lighthouse móvil, integración Docker y documentación final EVA3 | `O11`, `O17`, `O31`, `O32`, `O34`, `O35` | Pendiente |

---

## 2. Detalle ejecutable por incremento

### Prompt 075 — Estabilización técnica, cliente HTTP/tipos, helpers compartidos y carga diferida

1. **Número provisional:** `Prompt 075`.
2. **Objetivo:** dejar el frontend en verde técnico (`0` errores/advertencias ESLint, `0` errores TypeScript, `100 %` Vitest aprobadas), desacoplar `lib/api.ts` en tipos y utilidades compartidas, romper la dependencia circular `Docente <-> MiSolicitud` y habilitar carga diferida por perfil en `App.tsx`.
3. **Alcance funcional:**
   - Resolver los **42 errores y 3 advertencias de ESLint** sin suprimir reglas ni debilitar `eslint.config.js`: renombrar `usarListado` → `useListadoCursos`, corregir las 4 mutaciones de `ref.current` en render (`App.tsx`, `EvaluacionRunner.tsx`, `PracticaUnificadaRunner.tsx`), eliminar los 29 `setState` síncronos en `useEffect` y cerrar las 3 advertencias `exhaustive-deps` (`ExamenFinalCurso.tsx`, `Explorador.tsx`).
   - Resolver los **4 fallos de Vitest** (`Catalogo.test.tsx` [2] y `Docente.test.tsx` [2]) alineando las pruebas (y confirmando la decisión de `<AccesoNoVigente>` vs. redirección en `/docente/actividades`).
   - Dividir `frontend/src/lib/api.ts` (`733` líneas): extraer tipos DTO a `src/types/` por dominio (`auth.ts`, `catalogo.ts`, `cursos.ts`, `evaluaciones.ts`, `apuntes.ts`, `fichas.ts`, `admin.ts`, `comun.ts`), extraer `src/lib/errores.ts` (`ApiError`, `Problema` completo con `code`/`status`/`traceId`, `textoError`, `aplicarErroresFormulario`), `src/lib/formato.ts` (fechas `es-CL`, tamaños, duración) y `src/lib/api.ts` acotado al cliente HTTP + CSRF + descargas protegidas (`apiBlob`/`apiArrayBuffer`), corrigiendo el manejo de `503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE` para que nunca redirija a `/500`.
   - Unificar las 25 repeticiones de `textoError`/`mensaje` y duplicaciones de formateadores.
   - Romper la dependencia circular `Docente.tsx <-> MiSolicitud.tsx` moviendo `SolicitudDocente` a `src/types/docente.ts`.
   - Extraer `useRuta` y las tablas de rutas a `src/app/router.tsx` y aplicar `React.lazy` a `PanelAdmin`, `EspacioDocente`, `BibliotecaActividades`, `CursoEstudianteVista`, `EvaluacionRunner`, `PracticaUnificadaRunner` y `MisApuntes`.
4. **Archivos o módulos afectados:** `src/app/App.tsx`, `src/app/router.tsx` *(nuevo)*, `src/lib/api.ts`, `src/lib/errores.ts` *(nuevo)*, `src/lib/formato.ts` *(nuevo)*, `src/types/*.ts` *(nuevos)*, `src/features/explorador/exploracionEventos.ts`, `src/features/docente/Cursos.tsx`, `Docente.tsx`, `MiSolicitud.tsx`, `Catalogo.test.tsx`, `Docente.test.tsx` y los 19 archivos con `react-hooks/set-state-in-effect`.
5. **Dependencias:** aprobación de la decisión sobre `Docente.test.tsx:54` (`AccesoNoVigente` vs. redirección).
6. **Riesgos:** regresiones sutiles de ciclos de recarga al refactorizar `useEffect` (riesgo medio; mitigar conservando cancelación `vigente` y añadiendo pruebas unitarias de `errores.ts` y `api.ts`).
7. **Criterios de aceptación:**
   - `npm run typecheck` → `0` errores.
   - `npm run lint` → `0` errores, `0` advertencias.
   - `npm test` → `100 %` en verde (≥42 pruebas + nuevas pruebas de `lib/errores.ts` y `api.ts`).
   - `npm run build` → exitoso y reducción significativa del chunk inicial `index-*.js` por `React.lazy`.
   - `0` dependencias circulares en `frontend/src/`.
8. **Pruebas necesarias:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y smoke test rápido de navegación por rol.
9. **Necesidad de Docker:** **No** (solo Node/npm; opcional para smoke test manual).
10. **MCP y skills recomendados:** `anatomix-frontend`, `anatomix-testing`, `anatomix-code-review`, `anatomix-security`; Context7 si surgen dudas de `eslint-plugin-react-hooks` v7.
11. **Modelo y nivel de razonamiento sugeridos:** modelo de codificación principal en razonamiento medio-alto (cambios transversales en ~20 archivos).
12. **Condición de cierre:** `typecheck`, `lint`, `test` y `build` en verde, sin cambios en `backend/` ni alteración de contratos REST.

---

### Prompt 076 — Sistema visual compartido, navegación responsive y corrección móvil de vistas públicas

1. **Número provisional:** `Prompt 076`.
2. **Objetivo:** establecer tokens de diseño coherentes y componentes base reutilizables (modal accesible, alertas, paginador, botones, drawer móvil), y corregir todos los defectos móviles (`360/768/1280/1440 px`) en las vistas públicas y cabeceras compartidas sin romper los diseños aprobados de escritorio.
3. **Alcance funcional:**
   - Crear capa de design tokens (`src/styles/tokens.css` o `@theme` en `styles.css`) preservando la paleta azul oscuro/violeta/cian y tipografía `Inter`, retirando los estilos legados sin uso de `styles.css`.
   - Crear componentes base reutilizables en `src/components/ui/`: `ModalAccesible` (con foco atrapado, Escape, `aria-modal` y cierre seguro), `Paginador`, `BannerEstado`, `BarraLateralMovil` (drawer accesible para Docente y Admin <1024 px).
   - Corregir **Portada `/`** a `360–768 px`: evitar solapamiento entre marca «ANATOMIX» y «Iniciar sesión», pasar `.portadaHero` a columna única centrada en móvil con CTAs completamente visibles y torso adaptado sin recortes.
   - Corregir **`/login` y `/registro`** a `360–768 px`: eliminar solapamiento «ANATOMIX»/«Inicio» en `.loginHeader` y compactar `.loginIntroduccion` para que el formulario sea visible en el primer pantallazo móvil.
   - Afinar **`/catalogo`** y **`/como-funciona`** en móvil: ampliar área táctil de indicadores de carrusel (≥44×44 px con punto visual interno) y botón de cierre del modal visitante.
   - Optimizar peso de imágenes públicas (`hero-anatomy`, `catalogo/*.png`, `perfil/fondo`) a WebP/AVIF (previa aprobación) y retirar los 5 PNG muertos de `src/assets/` (`3,38 MB`).
4. **Archivos o módulos afectados:** `src/app/styles.css`, `login.css`, `registro.css`, `como-funciona.css`, `src/app/App.tsx`, `src/components/NavbarEstudiante.tsx`, `navbar-estudiante.css`, `src/components/ui/*` *(nuevos)*, `src/features/catalogo/Catalogo.tsx`, `catalogo.css`, `src/assets/*`.
5. **Dependencias:** `Prompt 075` cerrado; aprobación para optimización WebP de imágenes estáticas.
6. **Riesgos:** alteración accidental de proporciones aprobadas de escritorio (`1280/1440 px`) en Portada, Login, Registro y Catálogo (mitigar aplicando todos los ajustes móviles estrictamente bajo media queries `<1024 px` / `<768 px` y comparando capturas escritorio antes/después).
7. **Criterios de aceptación:**
   - `0 px` overflow y `0` solapamientos/recortes en `/`, `/como-funciona`, `/catalogo`, `/login`, `/registro`, `/404` en `360×800`, `768×1024`, `1280×800`, `1440×900`.
   - Controles interactivos móviles con área táctil ≥44 px.
   - Escritorio (`1280/1440 px`) de Portada, Login, Registro y Catálogo visualmente intacto.
   - `typecheck`, `lint`, `test` y `build` en verde.
8. **Pruebas necesarias:** Vitest (`App.test.tsx`, `Catalogo.test.tsx`, nuevos tests de `ModalAccesible` y `BarraLateralMovil`) + verificación Playwright en 4 viewports de las vistas públicas.
9. **Necesidad de Docker:** **Opcional** (vistas públicas funcionan con Vite + backend o preview; recomendado demo para validar login/catálogo autenticado).
10. **MCP y skills recomendados:** `anatomix-frontend`, `anatomix-figma`, `anatomix-testing`; Figma MCP (si disponible) + Playwright.
11. **Modelo y nivel de razonamiento sugeridos:** modelo de codificación principal en razonamiento medio.
12. **Condición de cierre:** vistas públicas y componentes shell listos y verificados visualmente en `360/768/1280/1440 px`.

---

### Prompt 077 — Experiencia estudiantil responsive, Explorador 3D móvil y RHF en Apuntes

1. **Número provisional:** `Prompt 077`.
2. **Objetivo:** optimizar la experiencia móvil del estudiante sin degradar escritorio, elevar el visor 3D sobre el primer pliegue en `360 px` protegiendo íntegramente `ANATOMIX Eye V1`, migrar `MisApuntes` a React Hook Form con `fieldErrors` y descomponer `Explorador.tsx` y `CursoEstudianteVista.tsx`.
3. **Alcance funcional:**
   - **Explorador 3D (`/explorador/ojo`):** descomponer `Explorador.tsx` (`1.589` líneas) en `EscenaOjo3D.tsx`, `useModeloOjo.ts`, `PanelEstructuras.tsx`, `PanelInfoEstructura.tsx` y modales sin modificar GLB, manifiesto, `meshKeys`, modos soportados ni eventos MongoDB (`503` tolerado). En móvil (`<860 px`), posicionar el **visor 3D primero arriba** (`~45–50 svh`) con barra de herramientas táctil ≥44 px y debajo pestañas conmutables «Información» / «Estructuras (17)».
   - **Mis apuntes (`/apuntes`):** migrar formulario a `useForm` (React Hook Form), mapear `ProblemDetail.fieldErrors` junto a cada campo, preservar sanitización HTML y `@Version`/`409`, mejorar toolbar móvil (`≥40–44 px`), y dividir en `ListaApuntes.tsx` + `EditorApunte.tsx`.
   - **Cursos estudiantiles (`/mis-cursos`, `/unirse/:codigo`, `/cursos/:id`):** descomponer `CursoEstudianteVista.tsx` (`1.171` líneas) por pestaña, revisar tamaños táctiles en móvil (`360 px`), unificar el formulario de código de invitación entre `MisCursosEstudiante` e `InvitacionEstudiante` (opcionalmente con `useForm`).
   - **Evaluaciones (`/actividades`, `/cursos/:id/practica`, `/cursos/:id/examen`) y `/perfil`:** extraer hooks compartidos `useAutoguardadoIntento` y `useTemporizadorServidor` entre `EvaluacionRunner` y `PracticaUnificadaRunner`; verificar ergonomía móvil de preguntas, temporizador y resultados.
4. **Archivos o módulos afectados:** `src/features/explorador/*`, `src/features/apuntes/*`, `src/features/estudiantes/*`, `src/features/evaluaciones/*`, `src/features/perfil/*`.
5. **Dependencias:** `Prompt 075` y `Prompt 076`.
6. **Riesgos:** regresión en selección 3D, corte stencil o telemetría MongoDB al dividir `Explorador.tsx` (riesgo alto; mitigar manteniendo los contratos de props exactos y verificando en vivo carga GLB + selección de córnea/retina + eventos).
7. **Criterios de aceptación:**
   - En `/explorador/ojo` a `360×800`, el lienzo 3D es visible arriba sin scroll inicial y seleccionable desde lista y malla; escritorio `1280/1440 px` intacto.
   - `MisApuntes` opera con RHF, muestra `fieldErrors` junto al campo, conserva valores inválidos y mantiene categoría `null` = «Sin categoría» + papelera.
   - `0 px` overflow y controles táctiles accesibles en todas las rutas estudiantiles a `360/768/1280 px`.
   - Nuevas pruebas Vitest para `MisApuntes` (RHF + categoría opcional + errores) y regresión de `ExploradorVideos.test.tsx`, `CursoEstudianteVista.test.tsx` y `Perfil.test.tsx`.
8. **Pruebas necesarias:** Vitest + Playwright en vivo sobre entorno demo (`estudiante1.demo@demo.anatomix.cl`) en `360/768/1280 px` incluyendo carga GLB y resolución de práctica/apunte.
9. **Necesidad de Docker:** **Sí** (`compose.demo.yaml` o `compose.app.demo.yaml`) para probar GLB protegido, curso inscrito, apuntes, práctica y examen reales.
10. **MCP y skills recomendados:** `anatomix-frontend`, `anatomix-3d`, `anatomix-testing`, `anatomix-security`; Playwright.
11. **Modelo y nivel de razonamiento sugeridos:** modelo de codificación principal en razonamiento alto (por la delicadeza de Three.js/R3F y `contentEditable` + RHF).
12. **Condición de cierre:** experiencia estudiantil 100 % verificada en móvil y escritorio, `lint`/`typecheck`/`test`/`build` en verde, cero cambios en activos 3D o backend.

---

### Prompt 078 — Espacio docente responsive, CRUD obligatorio móvil y migración React Hook Form

1. **Número provisional:** `Prompt 078`.
2. **Objetivo:** eliminar los **9 desbordamientos** del espacio docente (`360 px` y `768 px`), cumplir el requisito académico obligatorio de **CRUD docente completo operable en móvil** (`O11`, §4.4.9, `O20`), completar la migración a **React Hook Form** en todos los formularios de negocio docentes y descomponer los monolitos de `features/docente/`.
3. **Alcance funcional:**
   - **Shell docente (`Docente.tsx`, `docente.css`):** cambiar `.docenteCuerpo` móvil a `grid-template-columns: minmax(0, 1fr)`, sustituir la barra horizontal truncada en móvil por `BarraLateralMovil` (drawer accesible con candados/estados visibles), normalizar paddings móviles (`16 px`) y resolver «Actividad reciente» según decisión aprobada.
   - **Cursos y wizard (`/docente/cursos`, `Cursos.tsx`, `FlujoCurso.tsx`, `cursos.css`):** corregir overflow `+13 px` apilando `.cursosTarjeta` en columna `<768 px` (eliminando compresión de título), fragmentar `cursos.css` (`5.485` líneas) por subvista y verificar los 5 pasos del wizard + `/invitar` + `/participantes` a `360 px`.
   - **Motor de preguntas y actividades (`ModalEditorPregunta.tsx`, `BibliotecaActividades.tsx`, `PracticasCurso.tsx`, `ExamenFinalCurso.tsx`):**
     - Migrar `ModalEditorPregunta` a `useForm` + `useFieldArray` (clave porque se reutiliza en Biblioteca, Prácticas, Examen y el futuro `/admin/actividades`).
     - Extraer formulario compartido de actividad con `useForm` para `BibliotecaActividades` y `PracticasCurso` (eliminando duplicación y mapeando `fieldErrors` + `@Version`/`409`).
     - Envolver y migrar `PasoExamenFinal` a `<form>` + `useForm` y corregir overflow `+140 px` en `/docente/actividades`.
   - **Estudiantes, Fichas asignadas y Papelera (`/docente/estudiantes`, `/docente/papelera`, `/docente/solicitud`):**
     - Corregir los desbordamientos críticos de tablas (`/docente/estudiantes` `+639 px` en 360 / `+231 px` en 768; `/docente/papelera` `+493 px` en 360 / `+85 px` en 768) mediante vista de **tarjetas apiladas en móvil (`<768 px`)** y tabla con contenedor acotado en tablet/escritorio.
     - Envolver y migrar el editor de `FichasAsignadasSeccion.tsx` a `<form>` + `useForm` (doble acción guardar borrador / publicar, sanitización, `@Version`, historial).
     - Corregir overflow `+30 px` en `/docente/solicitud`.
4. **Archivos o módulos afectados:** `src/features/docente/*` y `src/features/docente/preguntas/*`.
5. **Dependencias:** `Prompt 075` y `Prompt 076`.
6. **Riesgos:** complejidad alta del wizard de 5 etapas con estados sucios y control optimista `@Version` (mitigar preservando las interfaces de callback de `FlujoCurso` y escribiendo pruebas Vitest por formulario migrado).
7. **Criterios de aceptación:**
   - `0 px` overflow en `/docente`, `/docente/cursos` (+ wizard 5 pasos), `/docente/cursos/:id/invitar`, `/docente/cursos/:id/participantes`, `/docente/actividades`, `/docente/estudiantes` (+ modal fichas), `/docente/papelera` y `/docente/solicitud` en `360×800`, `768×1024`, `1280×800`.
   - CRUD completo operable en `360×800`: crear/editar/publicar/eliminar/restaurar curso, crear/editar/publicar actividad, y crear/editar/eliminar/restaurar ficha asignada a estudiante.
   - `ModalEditorPregunta`, `BibliotecaActividades`, `PracticasCurso`, `ExamenFinalCurso` y `FichasAsignadasSeccion` migrados a React Hook Form con `fieldErrors` junto al campo y preservación de entrada.
   - Nuevas pruebas Vitest para `ModalEditorPregunta` y `FichasAsignadasSeccion` (RHF + validaciones + 409).
8. **Pruebas necesarias:** Vitest + Playwright en vivo sobre entorno demo (`docente.demo@demo.anatomix.cl` y `solicitante.demo@demo.anatomix.cl`) en `360/768/1280 px` ejercitando CRUD móvil en recursos de prueba aislados.
9. **Necesidad de Docker:** **Sí** (`compose.demo.yaml` o `compose.app.demo.yaml`).
10. **MCP y skills recomendados:** `anatomix-frontend`, `anatomix-figma`, `anatomix-testing`, `anatomix-security`, `anatomix-code-review`; Figma MCP (si disponible) + Playwright.
11. **Modelo y nivel de razonamiento sugeridos:** modelo de codificación principal en razonamiento alto (incremento de mayor densidad funcional y riesgo).
12. **Condición de cierre:** `0 px` overflow en todas las rutas docentes, CRUD móvil demostrado, formularios en RHF, `lint`/`typecheck`/`test`/`build` en verde.

---

### Prompt 079 — Panel administrativo responsive e implementación completa de los 3 módulos pendientes

1. **Número provisional:** `Prompt 079`.
2. **Objetivo:** eliminar los **8 desbordamientos** del panel administrativo en móvil (`360 px`) y reemplazar los 3 placeholders `AdminProximamente` (`/admin/actividades`, `/admin/videos`, `/admin/papelera`) por implementaciones completas conectadas al backend real, con React Hook Form y control `@Version`.
3. **Alcance funcional:**
   - **Layout administrativo responsive (`AdminPanel.tsx`, `admin.css`):** añadir breakpoints `<1024 px` y `<640 px`, reemplazar el sidebar fijo `232 px` en móvil por `BarraLateralMovil` (drawer con badge de solicitudes pendientes), colapsar KPIs/accesos/filtros a 1 columna en `360 px` y adaptar tablas (`AdminVistaGeneral`, `AdminSolicitudes`, `AdminUsuarios`, `AdminAuditoria`) a tarjetas responsivas o tabla scrolleable acotada dentro de `minmax(0, 1fr)`.
   - **`AdminSolicitudes.tsx`:** migrar el modal de decisión (aprobar/rechazar/corrección) a `<form>` + `useForm` con validación junto al campo.
   - **Implementar `/admin/actividades` (`AdminActividades.tsx`):** listado paginado con búsqueda, filtro estado (`BORRADOR`/`PUBLICADA`/`ARCHIVADA`), filtro unidad y orden (`actualizadoEn`, `creadoEn`, `titulo`); modal crear/editar con RHF + `ModalEditorPregunta` compartido + selector de modelo/estructuras vía `GET /api/admin/catalogo`; transiciones `PUBLICAR`, `BORRADOR`, `ARCHIVAR`, `RESTAURAR` con `{version, accion}`; baja lógica `DELETE` con confirmación; manejo explícito de `409` y bloqueo de edición cuando `tieneIntentos` o estado != `BORRADOR`.
   - **Implementar `/admin/videos` (`AdminVideos.tsx`):** listado paginado con búsqueda, filtros estado/unidad/estructura y orden; vista previa embebida segura (`youtubeVideoId`); modal crear/editar con RHF (`AdminVideoIn`: título, descripción, unidad → modelo → estructura, enlace YouTube HTTPS, fuente, licencia, publicar al crear, `version`); transiciones `PATCH /estado` y baja lógica `DELETE`.
   - **Implementar `/admin/papelera` (`AdminPapelera.tsx`):** listado paginado polimórfico (`GET /api/admin/papelera`) con filtros `tipo` (`ACTIVIDAD_GENERAL`/`VIDEO_GENERAL`), búsqueda `q` y orden (`eliminadoEn`, `titulo`, `actualizadoEn`, `creadoEn`); acción «Restaurar a borrador» (`POST /api/admin/papelera/{tipo}/{id}/restaurar`) con confirmación y manejo de `409` por colisión de título; sin botones no respaldados por backend.
   - **Actualizar `AdminVistaGeneral.tsx`:** retirar las etiquetas «Próximamente» y textos temporales en las tarjetas de Actividades educativas y Videos educativos, y mostrar acceso directo a Papelera cuando `enPapelera > 0`. Retirar `AdminProximamente.tsx` si deja de tener consumidores.
4. **Archivos o módulos afectados:** `src/features/admin/*`, pruebas nuevas `src/features/admin/AdminModulos.test.tsx`.
5. **Dependencias:** `Prompt 075`, `Prompt 076` y `Prompt 078` (por la reutilización de `ModalEditorPregunta` en RHF).
6. **Riesgos:** desalineación con listas blancas `sort` o transiciones de estado del backend (mitigar ciñéndose estrictamente a la matriz verificada en [FRONTEND_AUDIT.md §7](FRONTEND_AUDIT.md#7-auditoría-de-los-tres-módulos-administrativos-pendientes)).
7. **Criterios de aceptación:**
   - `0 px` overflow en todas las 9 rutas `/admin/**` en `360×800`, `768×1024`, `1280×800`, `1440×900`.
   - Cero pantallas con «Próximamente» en el panel administrativo.
   - CRUD completo verificado en `/admin/actividades`, `/admin/videos` y restauración en `/admin/papelera`, con verificación de visibilidad inmediata de videos publicados en `/explorador/ojo` y actividades publicadas en `/actividades`, y trazabilidad real en `/admin/auditoria`.
   - Pruebas Vitest nuevas para los 3 módulos administrativos y `AdminSolicitudes`.
8. **Pruebas necesarias:** Vitest + Playwright en vivo sobre entorno demo (`admin.demo@demo.anatomix.cl`) en `360/768/1280 px` validando crear/editar/publicar/archivar/eliminar/restaurar y auditoría.
9. **Necesidad de Docker:** **Sí** (`compose.demo.yaml` o `compose.app.demo.yaml`).
10. **MCP y skills recomendados:** `anatomix-frontend`, `anatomix-testing`, `anatomix-security`, `anatomix-code-review`; Playwright.
11. **Modelo y nivel de razonamiento sugeridos:** modelo de codificación principal en razonamiento medio-alto.
12. **Condición de cierre:** 100 % de las rutas administrativas operativas y responsivas, `lint`/`typecheck`/`test`/`build` en verde, backend intacto.

---

### Prompt 080 — Optimización de bundles, validación integral multi-viewport, Lighthouse móvil y cierre EVA3

1. **Número provisional:** `Prompt 080`.
2. **Objetivo:** optimizar la distribución de chunks de producción, ejecutar la validación integral de regresión frontend + backend sobre Docker limpio (`compose.app.demo.yaml`), medir Lighthouse móvil final (`≥80` Accesibilidad y Buenas prácticas), verificar cumplimiento académico EVA3 y consolidar la documentación y capturas finales.
3. **Alcance funcional:**
   - **Optimización de bundles (`vite.config.ts`):** configurar `manualChunks` / `codeSplitting` limpio separando `vendor-react`, `vendor-three` (`three`, `@react-three/*`) y chunks diferidos por rol (`admin`, `docente`, `estudiante`, `explorador`) ya habilitados en P075, verificando que el chunk inicial `index-*.js` baje holgadamente por debajo de `500 kB` (objetivo `<200 kB` crudo / `<70 kB` gzip) y que Three.js nunca se descargue fuera de `/explorador/ojo`.
   - **Suite de verificación E2E Playwright multi-viewport:** ejecutar sobre el despliegue dockerizado real (`compose.app.demo.yaml`, `http://localhost:8090`) validando:
     - `0 px` de overflow horizontal en `360×800`, `768×1024`, `1280×800` y `1440×900` en todas las rutas públicas y autenticadas de los 4 perfiles.
     - 8 casos oficiales EVA3 (§5.7), CRUD docente completo en `360×800`, CRUD administrativo de actividades/videos/papelera y resiliencia MongoDB `503`.
     - `0` errores `pageerror` y `0` respuestas `≥500` inesperadas.
   - **Auditoría Lighthouse móvil definitiva:** medir sobre el build de producción servido por Nginx (`compose.app.demo.yaml`) en rutas públicas (`/`, `/catalogo`, `/login`) y rutas autenticadas representativas (documentando por separado el comportamiento de `/explorador/ojo` sin mezclar métricas), verificando **Accesibilidad ≥80** y **Buenas prácticas ≥80** (meta `O11`).
   - **Regresión completa de cierre:** `.\mvnw.cmd verify` (solo verificación sin tocar backend), `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
   - **Documentación final:** actualizar `docs/EVA3_VALIDATION.md` (cerrando §19), `docs/AI_LOG.md`, `README.md` y renovar capturas responsivas sanitizadas (`docs/images/`) para el informe académico formal `EVU3_GRUPO_APELLIDO_NOMBRE`.
4. **Archivos o módulos afectados:** `frontend/vite.config.ts`, `docs/EVA3_VALIDATION.md`, `docs/AI_LOG.md`, `README.md`, `docs/images/*` (solo capturas sanitizadas aprobadas).
5. **Dependencias:** `Prompt 075`–`Prompt 079` cerrados.
6. **Riesgos:** diferencias entre `vite dev` y Nginx en contenedor (`proxy_buffering`, cabeceras, rutas SPA) — mitigar probando íntegramente sobre `compose.app.demo.yaml` reconstruido.
7. **Criterios de aceptación:**
   - `npm run typecheck`, `npm run lint` (`0` errores/`0` warnings), `npm test` (`100 %`), `npm run build` (sin advertencias de chunks iniciales >500 kB) y `.\mvnw.cmd verify` (`75/75`) en verde.
   - `0 px` overflow en 100 % de las rutas medidas a `360/768/1280/1440 px`.
   - Lighthouse móvil ≥80 en Accesibilidad y Buenas prácticas sobre el despliegue real de producción.
   - `8/8` casos oficiales EVA3 y CRUD docente móvil comprobados con evidencia sanitizada.
   - Listo para autorización de commit, etiqueta `v0.2` y empaquetado ZIP limpio (`O35`).
8. **Pruebas necesarias:** suite completa backend (`mvnw verify`), suite completa frontend (`typecheck`, `lint`, `test`, `build`), Playwright multi-viewport en Docker, Lighthouse móvil y verificación de clon limpio / reconstrucción Docker.
9. **Necesidad de Docker:** **Sí** (`compose.app.demo.yaml`).
10. **MCP y skills recomendados:** `anatomix-frontend`, `anatomix-testing`, `anatomix-devops`, `anatomix-documentation`, `anatomix-code-review`; Playwright + Lighthouse.
11. **Modelo y nivel de razonamiento sugeridos:** modelo principal en razonamiento medio-alto.
12. **Condición de cierre:** checklist completo de `EVA3_VALIDATION.md` §18 y §19 cumplido en lo técnico/documental, esperando únicamente aprobación del propietario para commit, tag `v0.2` e informe Word/PDF final.
