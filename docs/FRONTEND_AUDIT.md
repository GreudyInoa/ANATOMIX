# Auditoría Integral del Frontend — ANATOMIX (Prompt 074)

> **Prioridad 076.4:** preservar el escritorio original implementado en `f453cb3` y adaptar móvil con las referencias específicas de Figma. La recuperación y sus diferencias están documentadas en `output/prompt-076.4/REPORT.md`; los diagnósticos anteriores son históricos.

> **Lectura vigente tras 076.2 (04-12-2026):** este documento contiene líneas base históricas y deltas 075–076.1. El propietario rechazó visualmente tanto 076 como 076.1. La [estrategia UX/UI integral](UX_UI_STRATEGY.md) separa problemas observados, inferencias de código, referencias Figma y propuestas aún sin aprobar. La demo privada no pudo revalidarse en 076.2 porque Docker Engine estaba inactivo y faltaba `infra/.env.app.demo`; las cifras de overflow de 074 no deben presentarse como mediciones actuales.

- **Fecha de auditoría:** 03-12-2026 (`America/Santiago`).
- **Commit auditado (`HEAD`):** `b0f31f4a6dced94b85238e84c685c3612d1808be` (`main`, sincronizado con `origin/main`).
- **Alcance:** diagnóstico técnico, funcional, visual, responsive, arquitectónico y de rendimiento del frontend (`frontend/`). **No incluye implementación ni modificación de código productivo, contratos REST, migraciones Flyway ni modelo 3D.**
- **Estado del backend:** congelado funcionalmente tras el cierre del Prompt 073.1 (`75/75` pruebas, `78,54 %` JaCoCo servicios, `131` operaciones REST, `104` rutas, `14` dominios, Flyway `V1–V16`).
- **Referencias cruzadas:** [EVA3_VALIDATION.md](EVA3_VALIDATION.md) (§19), [CODE_QUALITY.md](CODE_QUALITY.md) (§5), [API_CONTRACTS.md](API_CONTRACTS.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DECISIONS.md](DECISIONS.md), [REQUIREMENTS.md](REQUIREMENTS.md), [EYE_V1_DISTRIBUTION.md](EYE_V1_DISTRIBUTION.md).

> [!IMPORTANT]
> Este documento separa explícitamente **evidencia comprobada en esta sesión**, **resultados históricos** (Prompt 073 / 073.1), **propuestas técnicas**, **decisiones aprobadas**, **decisiones pendientes**, **limitaciones** y **bloqueos**.

---

## 1. Estado inicial del repositorio, entorno y disponibilidad de herramientas

### 1.1 Repositorio Git (evidencia comprobada)
- **Rama activa:** `main` → `origin/main` (sin commits locales pendientes ni divergencia).
- **Hash `HEAD`:** `b0f31f4a6dced94b85238e84c685c3612d1808be` (coincidencia exacta con el commit de cierre del Prompt 073.1).
- **Árbol de trabajo inicial:** limpio (`nothing to commit, working tree clean`).

### 1.2 Versiones reales del entorno y dependencias (`frontend/package.json`)
| Componente | Versión comprobada | Observación |
|---|---|---|
| Node.js / npm | `v24.21.0` / `11.19.0` | Compatible con `engines.node: "^24.15.0"` |
| Java (JDK) | OpenJDK Temurin `21.0.12.1` LTS | Usado para ejecutar el backend JAR |
| Docker / Compose | `29.9.3` / `v5.7.1` | Operativo (Docker Desktop Windows) |
| React / React DOM | `19.3.1` | SPA sin router externo |
| TypeScript | `6.0.3` | Modo estricto (`strict: true`, `verbatimModuleSyntax: true`) |
| Vite / Vitest | `8.3.8` / `5.1.2` | Entorno de pruebas `jsdom: 31.0.1` |
| Tailwind CSS / plugin | `4.3.5` (`@tailwindcss/vite`) | Importado en `styles.css`; uso real mínimo fuera de `Portada` |
| React Hook Form | `7.92.0` | Instalado y usado parcialmente (ver §4) |
| Three.js / R3F / Drei | `0.187.0` / `9.8.2` / `10.7.9` | Cargado con `React.lazy` únicamente en `Explorador.tsx` |
| ESLint / `react-hooks` / `typescript-eslint` | `10.15.0` / `7.1.1` / `8.74.0` | `eslint-plugin-react-hooks` v7 activa reglas estrictas React 19 |
| Testing Library | `@testing-library/react 16.3.3`, `dom 10.4.2` | 7 archivos de prueba (`42` tests) |

### 1.3 Scripts disponibles (`frontend/package.json`)
- `dev`: `vite` (`localhost:5173`, proxy `/api`, `/swagger-ui*`, `/v3/api-docs` → `127.0.0.1:8080`)
- `typecheck`: `tsc --noEmit`
- `lint`: `eslint . --max-warnings 0`
- `test`: `vitest run`
- `build`: `npm run typecheck && vite build`

### 1.4 Servicios locales y disponibilidad de MCP / herramientas (bloqueos documentados)
- **PostgreSQL 17.12 y MongoDB 8.0:** contenedores habituales `anatomix-i12` verificados saludables (`55432`/`57017`) y detenidos intactos al cierre; para la auditoría funcional multiperfil sin alterar datos de desarrollo se ejecutó el entorno aislado oficial `infra/compose.demo.yaml` (`anatomix-demo`, `55433`/`57018`, `inicializar-demo --spring.profiles.active=demo`, `creados=24`, `3` eventos MongoDB), detenido al finalizar sin borrar volúmenes.
- **Skills locales leídas y aplicadas:** `anatomix-frontend`, `anatomix-figma`, `anatomix-testing`, `anatomix-code-review`, `anatomix-security`, `anatomix-documentation`, `anatomix-3d`, `anatomix-devops`.
- **Disponibilidad de MCP (limitación/bloqueo real de sesión):**
  - **Figma MCP:** **no disponible / no conectado** en esta sesión. No se inventó una comparación directa contra nodos en vivo de Figma; la auditoría visual (§5) se apoyó en las decisiones aprobadas en `docs/DECISIONS.md`, las capturas aprobadas del repositorio (`docs/images/*.png`), referencias locales (`design-references/`) y las capturas actuales obtenidas con Playwright.
  - **Context7 MCP:** **no disponible / no conectado** en esta sesión. Todas las observaciones de versión se basaron en `frontend/package.json`, `package-lock.json` y salidas reales de compilación/lint.
  - **Playwright MCP / Chrome DevTools MCP:** el subagente `browser` (`chrome_devtools`) falló por ausencia de depuración remota activa (`DevToolsActivePort ENOENT`). En su reemplazo legítimo, se ejecutó **Playwright** (`playwright` ya presente en la caché local de `npx`, sin instalar dependencias ni modificar el repositorio) y **Lighthouse CLI** (ya presente en la caché local de `npx`) sobre Google Chrome headless instalado en el equipo.

---

## 2. Inventario real del frontend (`frontend/src/`)

**Volumetría real verificada:** `54` archivos TypeScript/TSX productivos (`22.324` líneas), `7` archivos de prueba Vitest (`1.093` líneas, `42` pruebas), `21` archivos CSS (`17.055` líneas), `1` video estático en `frontend/public/media/anatomix-demo.mp4` (`6,49 MB`) y activos visuales en `frontend/src/assets/`.

### 2.1 Rutas implementadas y clasificación de estado real

| Ruta | Perfil / Acceso | Componente principal | Estado real | Notas comprobadas |
|---|---|---|---|---|
| `/` | Público (Visitante; autenticado redirige a experiencia) | `Portada` (`App.tsx`) | **Implementada, con defectos** | Escritorio sólido; a `360×800` botón Login solapa marca, H1 recortado (`intera`) y CTAs cortados por `overflow: clip` |
| `/como-funciona` | Público | `ComoFunciona` (`App.tsx`) | **Implementada y verificada** | Video `/media/anatomix-demo.mp4`, `0 px` overflow en 360/768/1280 |
| `/catalogo` | Público y Estudiante | `Catalogo.tsx` | **Implementada y verificada** | Carrusel 3 posiciones y modal visitante; 2 tests en `Catalogo.test.tsx` desactualizados tras `NavbarEstudiante`; `ojo.png` pesa `1,48 MB` |
| `/login` | Público | `Acceso` (`App.tsx`) | **Implementada, con defectos** | RHF funcional con selector de experiencia D17; a `360×800` «Inicio» solapa «ANATOMIX» y el formulario queda bajo el primer pliegue |
| `/registro` | Público | `Acceso` (`App.tsx`) | **Implementada, con defectos** | RHF funcional con validación 12 chars / 72 bytes UTF-8; comparte cabecera móvil solapada con `/login` |
| `/explorador/ojo` | Autenticado (`educativa`) | `Explorador.tsx` (`React.lazy`) | **Implementada, con defectos móviles** | GLB protegido y 17 estructuras verificadas (`0 px` overflow); a `360×800` la lista de estructuras desplaza el visor 3D por debajo del primer pliegue |
| `/mis-cursos` | Estudiante (`educativa`) | `MisCursosEstudiante.tsx` | **Implementada y verificada** | Búsqueda, filtros, progreso real y modal de código; `0 px` overflow en 4 viewports |
| `/unirse` y `/unirse/:codigo` | Público/Estudiante | `InvitacionEstudiante.tsx` | **Implementada (parcialmente verificada)** | Validación de código, vista previa e inscripción; falta verificación E2E de flujos de error móvil |
| `/cursos/:cursoId` | Estudiante inscrito | `CursoEstudianteVista.tsx` | **Implementada y verificada** | Pestañas Resumen, Modelos, Materiales, Práctica, Examen y Fichas asignadas; `0 px` overflow; archivo monolítico (`1.171` líneas) |
| `/cursos/:cursoId/practica` | Estudiante inscrito | `PracticaUnificadaRunner.tsx` | **Implementada y verificada** | Práctica unificada D-Prompt 049; `0 px` overflow; 2 errores ESLint (`refs` y `set-state-in-effect`) |
| `/cursos/:cursoId/practicas/:actividadId` | Estudiante inscrito | `Redireccion` → `/practica` | **Implementada** | Redirección de compatibilidad a práctica unificada |
| `/cursos/:cursoId/examen` | Estudiante inscrito | `EvaluacionRunner.tsx` | **Implementada y verificada** | Temporizador servidor, reanudación y resultado compacto; `0 px` overflow; 3 errores ESLint |
| `/actividades` y `/actividades/:id` | Autenticado (`educativa`) | `ActividadesGenerales.tsx` / `EvaluacionRunner.tsx` | **Implementada** | Listado paginado y resolución de actividades públicas; 1 error ESLint en listado |
| `/apuntes` | Estudiante (`educativa`) | `MisApuntes.tsx` | **Implementada, con deuda técnica** | CRUD + categoría opcional/«Sin categoría» + papelera + sanitización HTML; `0 px` overflow; sin RHF ni mapeo `fieldErrors` por campo; 3 errores ESLint |
| `/perfil`, `/docente/perfil`, `/admin/perfil` | Autenticado (según experiencia) | `Perfil.tsx` | **Implementada y verificada** | Usa RHF en ambos modales (`EditarPerfil`, `CambiarPassword`); `0 px` overflow en 360/768/1280; `7/7` tests en verde |
| `/docente` | Autenticado (`docente`) | `EspacioDocente` / `VistaGeneral` (`Docente.tsx`) | **Implementada, con defectos** | Overflow `+59 px` a `360×800`; sección «Actividad reciente» estática sin endpoint; 1 error ESLint |
| `/docente/solicitud` y `/solicitar-docencia` | Autenticado (`docente`) | `MiSolicitud.tsx` | **Implementada, con defectos** | Usa RHF; overflow `+30 px` a `360×800`; 2 tests de `Docente.test.tsx` fallan por cambios de navegación/encabezado; dependencia circular con `Docente.tsx` |
| `/docente/cursos` | Docente aprobado | `Cursos.tsx` + `FlujoCurso.tsx` + `AnatomiaCurso.tsx` + `MaterialesCurso.tsx` + `PracticasCurso.tsx` + `ExamenFinalCurso.tsx` | **Implementada, con defectos** | Overflow `+13 px` a `360×800` y texto comprimido en tarjetas; 9 errores ESLint en `usarListado`; 4 monolitos >1.100 líneas; 2 formularios sin RHF |
| `/docente/cursos/:id/invitar` | Docente propietario | `InvitarCurso.tsx` | **Implementada (no verificada en 360 px en vivo)** | Código/enlace y regeneración; 1 error ESLint (`set-state-in-effect`) |
| `/docente/cursos/:id/participantes` | Docente propietario | `ParticipantesCurso.tsx` | **Implementada (no verificada en 360 px en vivo)** | Listado paginado de participantes; 1 error ESLint |
| `/docente/actividades` | Docente aprobado | `BibliotecaActividades.tsx` | **Implementada, con defectos** | Overflow `+140 px` a `360×800`; sin RHF; monolito de `1.217` líneas |
| `/docente/estudiantes` | Docente aprobado | `EstudiantesDocente.tsx` + `FichasAsignadasSeccion.tsx` | **Implementada, con defectos graves en responsive** | Overflow `+639 px` en `360×800`, `+231 px` en `768×1024` y `+1 px` en `1280×800`; `FichasAsignadasSeccion` sin `<form>` ni RHF; 3 errores ESLint |
| `/docente/papelera` | Docente aprobado | `PapeleraCursos.tsx` | **Implementada, con defectos graves en responsive** | Overflow `+493 px` en `360×800` y `+85 px` en `768×1024`; `papelera-cursos.css` tiene `0` media queries; 1 error ESLint |
| `/admin` | Administrador (`ADMIN`) | `AdminPanel.tsx` + `AdminVistaGeneral.tsx` | **Implementada, con defectos graves en responsive** | Overflow `+258 px` en `360×800` (`admin.css` sin media queries `<1120 px`); tarjetas de acceso rápido muestran «Próximamente» |
| `/admin/solicitudes` | Administrador (`ADMIN`) | `AdminSolicitudes.tsx` | **Implementada, con defectos en responsive** | Overflow `+125 px` en `360×800`; modal decisión sin `<form>`/RHF; 2 errores ESLint |
| `/admin/usuarios` | Administrador (`ADMIN`) | `AdminUsuarios.tsx` | **Implementada, con defectos en responsive** | Overflow `+30 px` en `360×800`; 1 error ESLint |
| `/admin/catalogo` | Administrador (`ADMIN`) | `AdminCatalogo.tsx` | **Implementada, con defectos en responsive** | Overflow `+184 px` en `360×800`; 1 error ESLint |
| `/admin/auditoria` | Administrador (`ADMIN`) | `AdminAuditoria.tsx` | **Implementada, con defectos en responsive** | Overflow `+34 px` en `360×800`; 1 error ESLint |
| `/admin/actividades` | Administrador (`ADMIN`) | `AdminActividades.tsx` (`AdminProximamente`) | **Pendiente (placeholder)** | Backend 100 % operativo; UI sin conectar; overflow `+147 px` a `360×800` |
| `/admin/videos` | Administrador (`ADMIN`) | `AdminVideos.tsx` (`AdminProximamente`) | **Pendiente (placeholder)** | Backend 100 % operativo; UI sin conectar; overflow `+147 px` a `360×800` |
| `/admin/papelera` | Administrador (`ADMIN`) | `AdminPapelera.tsx` (`AdminProximamente`) | **Pendiente (placeholder)** | Backend 100 % operativo; UI sin conectar; overflow `+147 px` a `360×800` |
| `/500` y fallback `404` | Todos | `ErrorPagina` (`App.tsx`) | **Implementada y verificada** | Páginas propias en español (`0 px` overflow); ver riesgo `503` en `api.ts` (§8) |

### 2.2 Inventario transversal de capas internas
- **Layouts y navegación compartida:** `App.tsx` (enrutador manual `useRuta`, guardas de experiencia `D17`, 6 wrappers de viewport distintos), `NavbarEstudiante.tsx`, `MarcaNavbar.tsx`, `PerfilMenu.tsx`, `EspacioDocente` (`Docente.tsx`), `PanelAdmin` (`AdminPanel.tsx`).
- **Componentes reutilizables reales:** solo `MarcaNavbar`, `PerfilBoton`, `NavbarEstudiante`, `NavbarPublicaEstudiante`, `AdminModal`, `AdminProximamente`, `VistaResultadoCompacto` y el subpaquete `features/docente/preguntas/` (`ModalEditorPregunta`, `ModalSelectorPregunta`, `RespuestaPreguntaInteractiva`, `IconosModalidad`, `motorPreguntas.ts`). No existe librería compartida de botones, inputs, modales, tablas, alertas ni paginación.
- **Hooks personalizados:** únicamente `useRuta()` en `App.tsx` y `usarListado()` (mal nombrado sin prefijo `use`) en `Cursos.tsx`.
- **Cliente HTTP y tipos:** centralizados íntegramente en `frontend/src/lib/api.ts` (`733` líneas). No existe carpeta `frontend/src/types/` ni `lib/errores.ts` / `lib/formato.ts`.
- **Carga diferida:** únicamente `Explorador.tsx` usa `React.lazy`. Los paneles `AdminPanel`, `EspacioDocente`, `BibliotecaActividades`, `CursoEstudianteVista`, `EvaluacionRunner` y `PracticaUnificadaRunner` se importan de forma síncrona en `App.tsx`.
- **Pruebas automatizadas (`7` archivos, `42` tests):** `App.test.tsx` (13), `Catalogo.test.tsx` (7), `Perfil.test.tsx` (7), `Docente.test.tsx` (6), `CursoEstudianteVista.test.tsx` (3), `ExploradorVideos.test.tsx` (3), `FichasAsignadasSeccion.test.tsx` (3). Cobertura nula en `Admin*`, `MisApuntes`, `FlujoCurso`, `MaterialesCurso`, `PracticasCurso`, `ExamenFinalCurso`, `BibliotecaActividades`, `EvaluacionRunner` y `PracticaUnificadaRunner`.

---

## 3. Línea base de calidad técnica (ejecución actual vs. histórica)

### 3.1 Tabla comparativa de comprobaciones

| Comprobación | Comando real | Línea base histórica (073) | Resultado actual (03-12-2026) | Variación |
|---|---|---|---|---|
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | `0` errores (`EXIT 0`) | **`0` errores (`EXIT 0`)** | Sin cambio |
| ESLint | `npm run lint` (`eslint . --max-warnings 0`) | `42` errores, `3` advertencias (`EXIT 1`) | **`42` errores, `3` advertencias (`EXIT 1`)** | Exacta |
| Vitest | `npm test` (`vitest run`) | `38/42` aprobadas, `4` fallos (`EXIT 1`) | **`38/42` aprobadas, `4` fallos (`EXIT 1`, `4,57 s`)** | Exacta |
| Build producción | `npm run build` (`tsc && vite build`) | `EXIT 0`, 2 chunks >500 kB (`840,70` / `1.048,24 kB`) | **`EXIT 0` (`643 ms`), `690` módulos, idénticos tamaños** | Exacta |

### 3.2 Diagnóstico detallado de ESLint (`42` errores, `3` advertencias)

| Regla ESLint | Cantidad | Archivos afectados | Causa sustentada en código | Impacto funcional | Propuesta de corrección | Prioridad / Incremento |
|---|---:|---|---|---|---|---|
| `react-hooks/rules-of-hooks` | **9 errores** | `features/docente/Cursos.tsx` (líneas 96–103, 115) | Hook personalizado nombrado `usarListado` en español en lugar de prefijo obligatorio `use*` (`useListado`). | Bajo hoy, pero rompe convenciones de React y análisis estático. | Renombrar a `useListadoCursos` (o extraer a hook compartido `useListadoPaginado`). | Alta · **P075** |
| `react-hooks/refs` | **4 errores** | `app/App.tsx` (91, 92), `features/evaluaciones/EvaluacionRunner.tsx` (77), `PracticaUnificadaRunner.tsx` (56) | Mutación de `ref.current = valor` directamente en el cuerpo del render. | Riesgo real en modo concurrente de React 19 (valores desincronizados si un render se descarta). | Sincronizar `ref.current` dentro de `useEffect` (o pasar el valor al handler). | Alta · **P075** |
| `react-hooks/set-state-in-effect` | **29 errores** | `App.tsx` (93), `NavbarEstudiante.tsx` (29), `AdminAuditoria.tsx` (82), `AdminCatalogo.tsx` (28), `AdminPanel.tsx` (63), `AdminSolicitudes.tsx` (79, 80), `AdminUsuarios.tsx` (65), `AdminVistaGeneral.tsx` (27), `MisApuntes.tsx` (79, 147, 151), `AnatomiaCurso.tsx` (195), `Docente.tsx` (181), `EstudiantesDocente.tsx` (184, 471), `FichasAsignadasSeccion.tsx` (124), `InvitarCurso.tsx` (126), `PapeleraCursos.tsx` (155), `ParticipantesCurso.tsx` (32), `CursoEstudianteVista.tsx` (117, 996), `InvitacionEstudiante.tsx` (61, 74), `MisCursosEstudiante.tsx` (61), `ActividadesGenerales.tsx` (31), `EvaluacionRunner.tsx` (155, 288), `PracticaUnificadaRunner.tsx` (112) | `eslint-plugin-react-hooks` `7.1.1` prohíbe `setState(...)` síncrono en el cuerpo de `useEffect` (patrones típicos: `setCargando(true)` antes de `fetch`, cerrar menús al cambiar `ruta`, inicializar borrador desde `sessionStorage`, o invocar `void cargar()` que llama `setCargando(true)` síncronamente). | Provoca renders en cascada innecesarios; no es error de lógica de negocio en la mayoría de los casos, pero bloquea el gate `lint`. | (1) Para estados derivados de `ruta` o props (`menuAbierto`, `expiracion`, `expandidos`), derivar o reiniciar en eventos/patrón `key` o estado comparado; (2) para cargas asíncronas, usar `useReducer`/estado inicial o invocar la carga desde una función `async` sin `setState` síncrono previo al `await` (o activar `cargando` en el evento que dispara el cambio de filtro/página). | Alta · **P075** |
| `react-hooks/exhaustive-deps` | **3 advertencias** | `ExamenFinalCurso.tsx` (607), `Explorador.tsx` (645, 696) | Expresiones `data?.manifest.structures || []` y `examen?.preguntas ?? []` fuera de `useMemo`; `emitirEvento` no memoizado en `useCallback`. | Posibles recomputaciones innecesarias y cierres obsoletos si cambia el contexto de curso en `Explorador`. | Envolver `structures`/`preguntasTotales` dentro de `useMemo` y estabilizar `emitirEvento` con `useCallback` / refs. | Media · **P075** |

### 3.3 Diagnóstico detallado de Vitest (`4` fallos de `42` pruebas)

| Archivo y prueba fallida | Tipo de fallo | Causa raíz exacta en código | Propuesta de corrección | Prioridad / Incremento |
|---|---|---|---|---|
| `Catalogo.test.tsx:62` — `conserva la navegación de sesión y abre el ojo para usuarios autenticados` | **Prueba desactualizada** | Espera `queryByRole('navigation')` igual a `null` y botón `Ir a mi perfil`. `Catalogo.tsx:131-132` evolucionó para renderizar `<NavbarEstudiante>` con `<nav aria-label="Navegación estudiantil">` (Catálogo, Mis cursos, Mis apuntes) y `<button aria-label="Menú de cuenta">`. | Actualizar la aserción para verificar `NavbarEstudiante`, ausencia de enlaces docentes, apertura de menú de cuenta → «Mi perfil» (`/perfil`) y clic en «Explorar» → `/explorador/ojo`. | Alta · **P075** |
| `Catalogo.test.tsx:74` — `ofrece el perfil al estudiante sin añadir enlaces docentes al navbar educativo` | **Prueba desactualizada** | Busca botón `Ir a mi perfil` y clase `.catalogoHeaderAutenticado`, reemplazados por `NavbarEstudiante` (`.estNavbar` y botón `Menú de cuenta`). | Actualizar la prueba al contrato real de `NavbarEstudiante` manteniendo la verificación de aislamiento de enlaces docentes. | Alta · **P075** |
| `Docente.test.tsx:20` — `limita una cuenta sin aprobación al proceso de solicitud docente` | **Prueba desactualizada / cambio de copy** | Monta `<App />` en `/docente` con `sesionEstudiante` sin `DOCENTE` y busca heading `Solicitud de acceso docente`. `Docente.tsx:212` muestra `VistaGeneral` con heading `Solicita acceso docente` (el heading `Solicitud de acceso docente` vive en `/docente/solicitud`, no en `/docente`). | Verificar explícitamente si la regla vigente (D026A) mantiene `VistaGeneral` en `/docente` con CTA hacia `/docente/solicitud` y alinear la aserción de la prueba (sin debilitar el chequeo de no llamar `/api/docente/actividades` y mostrar candado). | Alta · **P075** |
| `Docente.test.tsx:54` — `redirige al seguimiento si la solicitud está aprobada pero el rol docente ya no está vigente` | **Prueba desactualizada vs. comportamiento UI** | Monta `/docente/actividades` con solicitud `APROBADA` pero sin rol `DOCENTE` en `sesion.capacidades` y espera redirección automática a `/docente/solicitud` con heading `Aprobación registrada, acceso no disponible`. `Docente.tsx:151` renderiza `<AccesoNoVigente>` en la misma ruta (`/docente/actividades`) con heading `Aún no tienes acceso docente` y botón `Ir a Mi solicitud`. | Confirmar con el propietario si se prefiere mantener `<AccesoNoVigente>` (pantalla informativa bloqueada D026A) o restaurar redirección a `/docente/solicitud`; alinear código o prueba sin reducir la validación de seguridad. | Alta · **P075** |

---

## 4. Auditoría de formularios y React Hook Form (`O04`, `O08`)

> [!NOTE]
> **Corrección crítica sobre evidencia real vs. documentación histórica:** `docs/EVA3_VALIDATION.md` §19.2 afirmaba que `react-hook-form` se usaba únicamente en 2 formularios de `App.tsx` y listaba 10 archivos (16 `<form>`) pendientes. La inspección directa del código fuente demuestra que **5 archivos (8 formularios `<form>`) YA utilizan `useForm`** (`App.tsx`, `Perfil.tsx`, `MiSolicitud.tsx`, `FlujoCurso.tsx` y `MaterialesCurso.tsx`), mientras que **6 archivos con `<form>`**, **3 flujos de edición sin etiqueta `<form>`** y **2 módulos administrativos futuros** sí requieren evaluación/migración.

### 4.1 Formularios que YA usan `react-hook-form` (verificados en código)

| Archivo / Componente | Ruta y perfil | Estado RHF | `fieldErrors` / 409 | Observaciones |
|---|---|---|---|---|
| `app/App.tsx` (`Acceso` login y registro) | `/login`, `/registro` (Visitante) | `useForm` (2 `<form>`) | Mapea `fieldErrors` + 409 email en registro | Conserva entrada, previene doble envío (`isSubmitting`), accesible. |
| `features/perfil/Perfil.tsx` (`EditarPerfil`, `CambiarPassword`) | `/perfil`, `/docente/perfil`, `/admin/perfil` | `useForm` (2 `<form>`) | Mapea `fieldErrors` + 409 email + 400 clave actual | Completo y probado (`Perfil.test.tsx`). |
| `features/docente/MiSolicitud.tsx` (`FormularioSolicitudDocente`) | `/docente/solicitud` (Estudiante/Docente) | `useForm` (1 `<form>` reutilizado en alta y reenvío) | Mapea `fieldErrors` (`institucion`, `motivo`, `correoInstitucional`, `archivo`) | El archivo PNG se maneja con `useState` paralelo + `setError('archivo')`; funciona bien y está cubierto por `Docente.test.tsx`. |
| `features/docente/FlujoCurso.tsx` | `/docente/cursos` (Paso 1 wizard) | `useForm` + `useWatch` (1 `<form>`) | Mapea `fieldErrors` + maneja `@Version` / 409 | Sólido; revisar limpieza de estados sucios al modularizar. |
| `features/docente/MaterialesCurso.tsx` (`ModalArchivo`, `ModalVideo`) | `/docente/cursos` (Paso 3 wizard) | `useForm` + `useWatch` (2 `<form>`) | Mapea `fieldErrors` + `@Version` | Ya migrado a RHF (en `EVA3_VALIDATION.md` figuraba erróneamente como 4 `<form>` manuales). |

### 4.2 Formularios SIN `react-hook-form` (inventario completo real)

| # | Archivo / Componente | Ruta y perfil | Propósito | Gestión actual | Campos y validaciones | API y `@Version` | `fieldErrors` / Errores | Doble envío / Conservación | Clasificación y estrategia | Dificultad / Incremento |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `features/apuntes/MisApuntes.tsx` | `/apuntes` (Estudiante) | Crear/editar apunte personal enriquecido | `useState` + `contentEditable` DOM ref (`<form>`) | `titulo` (obligatorio, ≤200), `categoria` (opcional/`null`), `contenido` HTML sanitizado | `POST/PUT /api/me/apuntes`, envía `version`, maneja `409` | **Defecto:** NO mapea `ProblemDetail.fieldErrors` por campo; solo muestra un error global `errorEditor` | `guardando` bloquea botón; conserva entrada | **Formulario de negocio obligatorio.** Migrar a `useForm` + `Controller` (o sincronización controlada del editor enriquecido) y mapear `fieldErrors`. | Media · **P077** |
| 2 | `features/docente/preguntas/ModalEditorPregunta.tsx` | Modales en Biblioteca, Prácticas, Examen y futuro Admin | Crear/editar pregunta (`ALTERNATIVAS` / `VERDADERO_FALSO`) | `useState` + `validarPreguntaBorrador` (`<form>`) | `enunciado` (≤1000), `puntos` (>0), `seleccionMultiple`, `opciones[2..6]` (texto ≤500 + ≥1 correcta), `explicacion` (≤2000) | Callback al padre (valida contra reglas `MotorPreguntas`) | Errores locales por campo y opción; `errorExterno` global | `guardando` bloquea controles; conserva datos | **Formulario núcleo reutilizado en 4 módulos.** Migrar a `useForm` + `useFieldArray` para `opciones`. | Media-Alta · **P078** (reutilizado en P079) |
| 3 | `features/docente/BibliotecaActividades.tsx` (`ModalEditorActividad`) | `/docente/actividades` (Docente) | Crear/editar actividad reutilizable | `useState` + `enviandoRef` (`<form>`) | `titulo` (≤200), `descripcion` (≤2000), `modeloId`, `estructuraIds[]`, `preguntas[1..20]` | `POST/PUT /api/docente/actividades`, envía `version` | Mapea `titulo`, `descripcion`, `preguntas*`; falta aviso explícito guiado de recarga ante `409` | `enviandoRef` + `enviando`; conserva datos | **Formulario de negocio obligatorio (`O02`, `O04`).** Migrar a `useForm` durante el rediseño docente. | Media · **P078** |
| 4 | `features/docente/PracticasCurso.tsx` (`ModalEditorPractica`) | `/docente/cursos` (Paso 4, Docente) | Crear/editar práctica vinculada al curso | `useState` + `enviandoRef` (`<form>`) | `titulo`, `descripcion`, `modeloId`, `estructuraIds[]`, `preguntas[1..20]` | `POST/PUT /api/docente/cursos/{id}/practicas`, envía `version` | Mapea solo `titulo` y `descripcion` (omite `preguntas*`) | `enviandoRef` + `enviando`; conserva datos | **Formulario de negocio.** Migrar a `useForm` compartiendo editor base de actividad con `BibliotecaActividades`. | Media · **P078** |
| 5 | `features/docente/ExamenFinalCurso.tsx` (`PasoExamenFinal`) | `/docente/cursos` (Paso 5, Docente) | Configurar parámetros del examen final | `useState` (**sin `<form>`**, usa `useImperativeHandle`) | `titulo`, `instrucciones`, `sinLimiteTiempo`, `tiempoLimiteMinutos` (5–180), `intentosPermitidos` (1–10), `porcentajeAprobacion` (1–100) | `PUT /api/docente/cursos/{id}/examen`, envía `version` | Mapea validaciones cliente; revisar mapeo completo de `fieldErrors` | `guardandoConfig`; conserva datos | **Formulario de negocio.** Envolver en `<form>` semántico y migrar a `useForm` conservando guardado imperativo del wizard. | Media · **P078** |
| 6 | `features/docente/FichasAsignadasSeccion.tsx` | `/docente/estudiantes` (modal detalle, Docente) | Crear/editar ficha educativa asignada a estudiante (`O20`) | `useState` (**sin `<form>`**, botones `onClick`) | `titulo` (3–200), `contenido` (5–12.000 chars visibles, sanitizado), `unidadId`, `estructuraId` | `POST /api/docente/estudiantes/{id}/fichas`, `PUT /api/docente/fichas/{id}` + `version`, `PATCH .../publicacion` | Mapea `fieldErrors` a `erroresCampo` | `guardandoEditor`; conserva datos | **Formulario de negocio obligatorio (`O20`, EVA3).** Envolver en `<form>` semántico y migrar a `useForm` con doble acción (borrador / publicar). | Media · **P078** |
| 7 | `features/admin/AdminSolicitudes.tsx` (modal decisión) | `/admin/solicitudes` (Admin) | Aprobar, rechazar o pedir corrección de solicitud docente | `useState` (**sin `<form>`**, 1 `textarea`) | `motivoDecision` (opcional en aprobar, obligatorio en rechazar/corrección, ≤2000) | `POST /api/admin/solicitudes-docente/{id}/{aprobar\|rechazar\|correccion}` | Muestra error general en alerta modal | `procesando`; conserva texto | **Formulario ligero de decisión.** Conviene envolver en `<form>` con `useForm` al rediseñar `/admin/solicitudes` (bajo esfuerzo, mejora accesibilidad `Enter`/errores junto al campo). | Baja · **P079** |
| 8 | `features/estudiantes/InvitacionEstudiante.tsx` | `/unirse` (Estudiante) | Barra de consulta de código de invitación | `useState` (`<form>`) | `entradaCodigo` (1 input texto, normalizado a mayúsculas, 4–32 chars) | Navega a `/unirse/:codigo` → `GET /api/invitaciones/{codigo}` | Error local junto al campo | No es mutación directa | **Control simple de búsqueda/consulta.** No requiere obligatoriamente RHF (aunque puede migrarse trivialmente si se estandarizan inputs). | Muy baja · Opcional en **P077** |
| 9 | `features/estudiantes/MisCursosEstudiante.tsx` (modal código) | `/mis-cursos` (Estudiante) | Modal rápido para ingresar código de curso | `useState` (`<form>`) | `codigo` (1 input texto, 4–32 chars) | Navega a `/unirse/:codigo` | Error local junto al campo | No es mutación directa | **Control simple de consulta.** Igual que #8; unificar componente con `InvitacionEstudiante`. | Muy baja · Opcional en **P077** |
| 10 | `features/admin/AdminActividades.tsx` *(pendiente)* | `/admin/actividades` (Admin) | CRUD de actividades generales | Inexistente (`AdminProximamente`) | `ActividadIn` (`titulo`, `descripcion`, `tipoPractica`, `modeloId`, `estructuraIds`, `version`, `preguntas`) | `POST/PUT /api/admin/actividades` | Deberá mapear `fieldErrors` y `409` | Deberá usar `isSubmitting` | **Nuevo formulario nativo con `useForm`** reutilizando `ModalEditorPregunta` ya migrado en P078. | Media · **P079** |
| 11 | `features/admin/AdminVideos.tsx` *(pendiente)* | `/admin/videos` (Admin) | CRUD de videos educativos generales | Inexistente (`AdminProximamente`) | `AdminVideoIn` (`titulo`, `descripcion`, `unidadId`, `modeloId`, `estructuraId`, `urlExterna`, `fuente`, `licencia`, `publicar`, `version`) | `POST/PUT /api/admin/videos` | Deberá mapear `fieldErrors`, validación YouTube y `409` | Deberá usar `isSubmitting` | **Nuevo formulario nativo con `useForm`** en P079. | Media · **P079** |

**Principio de migración sin ruptura:** ningún formulario altera los DTOs ni contratos REST existentes; todos deben consumir un helper unificado `aplicarErroresFormulario(error, setError, camposPermitidos)` que mapee `ProblemDetail.fieldErrors` y mantenga intacta la entrada del usuario y el campo `version` ante `409 CONFLICTO`.

---

## 5. Auditoría visual y comparación con referencias del proyecto

### 5.1 Limitación declarada respecto a Figma MCP
El servidor **Figma MCP no estuvo disponible** en esta sesión, por lo que no se consultaron nodos en vivo del archivo `L97lgJecBmppXw7ThA23RX`. La comparación visual se sustentó exclusivamente en evidencia real accesible: decisiones visuales aprobadas en `docs/DECISIONS.md` (Prompts 006, 009, 026A, 030), capturas aprobadas de escritorio (`docs/images/*.png`), referencias visuales locales (`design-references/`) y capturas reales actuales a `360×800` generadas en esta sesión.

### 5.2 Identidad visual aprobada que se debe preservar
- **Paleta:** fondo azul marino oscuro (`#070d29`, `#080f2c`, `#11194a`), acentos violeta (`#883eff`, `#b24bfb`, `#9d42ff`) y cian (`#31d6ed`, `#4de9ff`), texto principal `#f5f7ff`, texto secundario `#c1cbe5` / `#d6daf4`.
- **Tipografía:** `Inter` (`AnatomixInter` local `.woff2` 400/600/700 en `src/assets/fonts/`).
- **Superficies y estilo:** tarjetas redondeadas con borde translúcido luminoso discreto, curvas decorativas sutiles, portada con representación anatómica de torso humano (`hero-anatomy.png`), explorador 3D amplio y limpio.
- **Criterios permanentes aprobados (`DECISIONS.md` Prompts 026A y 030):** en escritorio, a igual viewport, la navbar conserva altura, isotipo, marca y márgenes coherentes (`--anatomix-nav-*`), con degradado contextual; portada, login, registro, catálogo y carrusel aprobados en escritorio quedan protegidos frente a regresiones visuales.

### 5.3 Inconsistencias visuales y de sistema de diseño detectadas en el código real
1. **Ausencia de design tokens centralizados:** los colores, radios, sombras, tipografías y paddings se repiten hardcoded a lo largo de `21` archivos CSS (`17.055` líneas totales), generando ligeras derivas entre estudiante (`est*`), apuntes (`ap*`), docente (`docente*`/`cursos*`/`bibAct*`/`estDoc*`/`pap*`/`sol*`) y administración (`admin*`).
2. **Coexistencia desordenada de Tailwind v4 y CSS monolítico:** Tailwind está configurado (`@import "tailwindcss"`), pero el 98 % del styling usa CSS artesanal (`cursos.css` solo suma `5.485` líneas = `122 kB`), y `styles.css` contiene estilos legados de fase inicial (`.hero`, `.orbita`, `.iris`, `.visualTemporal`, `.cabecera`, `.ojo`) que conviven con las vistas definitivas.
3. **Componentes UI duplicados con estética divergente:** existen al menos **4 implementaciones distintas de modal** (`<dialog>` en `Catalogo`/`Cursos`/`ModalEditorPregunta`, portal `div.estModalFondo` en `NavbarEstudiante`/`MisCursosEstudiante`, `div.perfilModalCapa` en `Perfil`, `AdminModal` en `Admin`), **4 implementaciones de menú de cuenta**, **5 estilos de paginador** y **3 sistemas de badges/alertas**.
4. **Brecha crítica entre escritorio y móvil (`360 px`):** las vistas de escritorio están visualmente pulidas (`docs/images/*-desktop.png`), pero en móvil (`360×800`) el diseño colapsa en portada, login/registro, explorador 3D, todas las pantallas docentes con tabla/cabecera y todo el panel administrativo (ver §6).
5. **Discrepancias históricas registradas que requieren decisión explícita (ver §11):**
   - Comprobante de solicitud docente: Figma mostraba PDF/JPG/PNG hasta 10 MB; el contrato backend vigente acepta solo PNG ≤ 2 MiB y ≤ 4 Mpx (`DECISIONS.md` Prompt 026A). **Prevalece el contrato backend congelado.**
   - Sección «Actividad reciente» en `/docente` (`Docente.tsx:249-255`): muestra tarjeta fija «Sin actividad reciente disponible» sin respaldo de endpoint.
   - Tarjetas de acceso rápido en `AdminVistaGeneral.tsx`: muestran etiqueta «Próximamente» en Actividades y Videos (deben activarse al implementar los módulos en P079).

---

## 6. Auditoría responsive real mediante Playwright (`103` verificaciones)

Se ejecutó Playwright con Chromium headless (WebGL habilitado) contra la aplicación real (`http://localhost:5173` + backend `demo` en `:8080` sobre `anatomix_demo`), verificando **4 perfiles**, **31 vistas/estados** y **`103` combinaciones ruta × viewport** (`360×800`, `768×1024`, `1280×800` y `1440×900`). Estas `103` verificaciones corresponden estrictamente a **inspecciones de layout, desbordamiento horizontal, controles táctiles y errores de consola/red por viewport**, y **no** equivalen a `103` pruebas funcionales E2E completas.

### 6.1 Resumen cuantitativo comprobado
- **Combinaciones verificadas:** `103` (`0` errores JS `pageerror`, `0` respuestas HTTP ≥400 inesperadas; los `48` mensajes de consola registrados corresponden exclusivamente al `401` esperado de `GET /api/auth/me` en rutas sin sesión).
- **Combinaciones con desbordamiento horizontal (`scrollWidth > innerWidth`):** **`17 / 103`** (**9 en Docente** y **8 en Admin**).
- **Combinaciones con `overflow = 0 px` pero defectos visuales/UX severos a `360×800`:** **`/` (Portada)**, **`/login`**, **`/registro`** y **`/explorador/ojo`**.

### 6.2 Tabla completa de los 17 desbordamientos horizontales detectados

| Perfil y ruta | Viewport | `scrollWidth` | `innerWidth` | Desbordamiento | Elemento / causa CSS responsable |
|---|---|---:|---:|---:|---|
| Docente `/docente` | `360×800` | `419 px` | `360 px` | **`+59 px`** | `.docenteCuerpo` usa `grid-template-columns: 1fr` (no `minmax(0, 1fr)`) bajo `900 px` + `.docenteGeneralMetricas` fija 3 columnas sin apilar + `.docenteContenidoGeneral` conserva padding horizontal `38/40 px` |
| Docente `/docente/cursos` | `360×800` | `373 px` | `360 px` | **`+13 px`** *(coincide 100 % con 073)* | `.docenteContenido.docenteContenidoCursos` mantiene `padding: 22px 38px 36px 40px` (`78 px` laterales) sin media query `<900 px`, y `.cursosVista .cursosTarjeta` es `display: flex` en fila sin `flex-direction: column` móvil, comprimiendo `.cursosTexto` a ~15 px (título letra por línea `Ó/p/t/i`) y empujando `.cursosAcciones` (`flex-shrink: 0`) fuera del viewport |
| Docente `/docente/actividades` | `360×800` | `500 px` | `360 px` | **`+140 px`** | `header.bibActCabecera` (`464 px` en flex sin wrap) + `button.bibActNuevaBtn` (`164 px`) y grilla `.bibActFiltros` expanden el track `1fr` de `.docenteCuerpo` |
| Docente `/docente/estudiantes` | `360×800` | `999 px` | `360 px` | **`+639 px`** | `table.estDocTabla` (`977 px`, columnas con `min-width: 190px`/`138px`) dentro de `.docenteCuerpo { grid-template-columns: 1fr }` expande todo el grid; tarjetas KPI (`repeat(3, ...)`) y filtros tampoco colapsan antes de `640 px` |
| Docente `/docente/estudiantes` | `768×1024` | `999 px` | `768 px` | **`+231 px`** | Misma expansión del grid `1fr` por `table.estDocTabla` (`977 px`) en tablet |
| Docente `/docente/estudiantes` | `1280×800` | `1281 px` | `1280 px` | **`+1 px`** | Desajuste subpíxel/borde del contenedor de tabla a `1280 px` |
| Docente `/docente/papelera` | `360×800` | `853 px` | `360 px` | **`+493 px`** | `table.papTabla` (`833 px`, columnas `min-width: 240px`/`205px`) y **`papelera-cursos.css` tiene `0` `@media` queries**; expande el track `1fr` |
| Docente `/docente/papelera` | `768×1024` | `853 px` | `768 px` | **`+85 px`** | Misma causa en tablet (`833 px` > ancho disponible) |
| Docente `/docente/solicitud` | `360×800` | `390 px` | `360 px` | **`+30 px`** | `header.solEncabezado` y `article.solBannerEstado` (`354 px` + padding lateral `36 px` de `.docenteContenidoCompacto`) sin ajuste `<960 px` |
| Admin `/admin` | `360×800` | `618 px` | `360 px` | **`+258 px`** *(coincide 100 % con 073)* | `admin.css` **carece por completo de `@media` queries `< 1120 px`**: `.adminCuerpo` mantiene fijo `grid-template-columns: 232px minmax(0, 1fr)` (sidebar lateral permanente ocupando 65 % del viewport) + `padding: 20px 24px` + grids de 2 columnas + `table.adminTabla` (`729 px`) |
| Admin `/admin/solicitudes` | `360×800` | `485 px` | `360 px` | **`+125 px`** | Sidebar fijo `232 px` + `table.adminTabla` (`897 px`) sin colapso móvil ni drawer |
| Admin `/admin/usuarios` | `360×800` | `390 px` | `360 px` | **`+30 px`** | Sidebar fijo `232 px` + `table.adminTabla` (`932 px`) |
| Admin `/admin/catalogo` | `360×800` | `544 px` | `360 px` | **`+184 px`** | Sidebar fijo `232 px` + bloques `code` y `header.adminEncabezado` sin quiebre móvil |
| Admin `/admin/auditoria` | `360×800` | `394 px` | `360 px` | **`+34 px`** | Sidebar fijo `232 px` + filtros de 2 columnas + `table.adminTabla` (`845 px`) |
| Admin `/admin/actividades` | `360×800` | `507 px` | `360 px` | **`+147 px`** | Sidebar fijo `232 px` + `header.adminEncabezado` (`251 px`) + paddings |
| Admin `/admin/videos` | `360×800` | `507 px` | `360 px` | **`+147 px`** | Idéntica causa estructural de `admin.css` |
| Admin `/admin/papelera` | `360×800` | `507 px` | `360 px` | **`+147 px`** | Idéntica causa estructural de `admin.css` |

### 6.3 Defectos responsive graves SIN desbordamiento global (`scrollWidth === innerWidth`)
1. **Portada `/` (`360×800`, evidencia visual confirmada):** `.portadaCanvas` aplica `overflow: clip`, ocultando un colapso severo: el botón «Iniciar sesión» (`width: clamp(170px, ...)`) solapa «ANATOMIX», la cápsula «Aprende anatomía en 3D» (`width: clamp(325px, ...)`) se recorta a la derecha, la palabra «interactiva» se corta a «intera» por la grilla de 2 columnas y `padding-left: 64px`, el torso superpone el texto y los botones CTA principales quedan fuera de la pantalla recortados.
2. **Login `/login` y Registro `/registro` (`360×800`, evidencia visual confirmada):** en la cabecera `.loginHeader`, el enlace «Inicio» se superpone sobre la palabra «ANATOMIX», y el bloque introductorio `.loginIntroduccion` ocupa casi 700 px verticales, empujando toda la tarjeta de inicio de sesión/registro por debajo del primer pliegue.
3. **Explorador 3D `/explorador/ojo` (`360×800`, evidencia visual confirmada):** el contenedor apila las secciones en orden DOM (cabecera → acordeón de 17 estructuras → canvas 3D → panel informativo), por lo que el modelo 3D (`328×421 px`) queda completamente fuera del primer pantallazo (`800 px` ocupados por la lista).
4. **Áreas táctiles reducidas (`<36 px`) a `360×800`:** indicadores del carrusel en `/catalogo` (`16×16 px`), botones de barra de formato en `/apuntes` (`32×30 px`), ítems de estructura en `/explorador/ojo` (`32 px` de alto), botones de icono en `/docente/actividades` y `/docente/estudiantes` (`34×34 px`), y botones compactos «Ver detalle»/«Revisar» en `/admin/*` (`32 px` de alto).
5. **Navegación lateral docente en móvil (`docente.css`):** bajo `900 px` convierte el sidebar en una tira horizontal con `overflow-x: auto` donde solo caben ~1,7 ítems visibles («Vista general» y «Mis cursos»), ocultando «Actividades», «Estudiantes», «Papelera» y «Mi solicitud» sin indicador claro ni drawer accesible.

### 6.4 Rutas verificadas sin overflow y rutas no verificadas en vivo
- **Verificadas con `0 px` de overflow en todos sus viewports medidos:** `/`, `/como-funciona`, `/catalogo`, `/catalogo` (modal visitante), `/login`, `/registro`, `/no-existe-074` (404), `/explorador/ojo`, `/mis-cursos`, `/apuntes`, `/actividades`, `/perfil`, `/cursos/:id`, `/cursos/:id/practica`, `/cursos/:id/examen`, `/docente/perfil`, `/docente/cursos` (wizard paso 1), `/admin/perfil`, y todas las rutas de `/admin/**` en `768×1024`, `1280×800` y `1440×900`.
- **No verificadas individualmente en vivo en 360 px (quedan cubiertas en la matriz de pruebas de P077–P080):** `/unirse/:codigo`, `/actividades/:id`, `/docente/cursos/:id/invitar`, `/docente/cursos/:id/participantes`, pasos 2–5 internos del wizard docente y modales de edición internos (`ModalEditorPregunta`, `FichasAsignadasSeccion`, `AdminSolicitudes` decisión).

---

## 7. Auditoría de los tres módulos administrativos pendientes

Todos los endpoints, DTOs, reglas de estado, control de versión optimista (`@Version`) y auditoría están **100 % implementados y probados en el backend** (`AdminActividadesController`, `AdminVideosController`, `AdminPanelController`, `AdminDtos`, `AdminActividadServiceImpl`, `AdminVideoServiceImpl`). Incluso `frontend/src/lib/api.ts` ya declara los tipos `Actividad`, `ActividadIn`, `AdminVideo`, `AdminVideoIn`, `AdminPapeleraItem` y `AdminCatalogo`.

### 7.1 Matriz de correspondencia Backend ↔ Interfaz necesaria ↔ Estado actual

| Módulo UI | Endpoints backend reales (todos `ADMIN` + CSRF en mutaciones) | Filtros, paginación y `sort` admitidos | Reglas de negocio / estados / auditoría | Interfaz necesaria | Estado UI actual |
|---|---|---|---|---|---|
| **`/admin/actividades`** (`AdminActividades.tsx`) | `GET /api/admin/actividades`<br>`POST /api/admin/actividades` (`201`)<br>`GET /api/admin/actividades/{id}`<br>`PUT /api/admin/actividades/{id}`<br>`PATCH /api/admin/actividades/{id}/estado`<br>`DELETE /api/admin/actividades/{id}` (`204`) | `q`, `estado` (`BORRADOR`, `PUBLICADA`, `ARCHIVADA`), `unidadId`, `page` (0+), `size` (1–50, def 10), `sort` (`actualizadoEn`, `creadoEn`, `titulo`) | Solo actividades generales (`ORIGEN_ADMIN`, `MODO_PUBLICA`, `cursoId=null`). `POST` exige `version=0`, crea en `BORRADOR`. `PUT` exige `BORRADOR` sin intentos previos y `version` vigente (`409` en conflicto o título duplicado). `PATCH /estado` recibe `{version, accion}` con acciones `PUBLICAR` (≥1 pregunta válida), `BORRADOR` (desde publicada), `ARCHIVAR` (desde borrador/publicada), `RESTAURAR` (desde archivada → borrador). `DELETE` baja lógica a papelera. Todo audita en `auditoria_admin`. | Listado paginado responsive (tabla escritorio / tarjetas móvil), buscador, filtros estado/unidad y orden, modal/vista de creación y edición con RHF + `ModalEditorPregunta` compartido + selector de modelo/estructuras desde `GET /api/admin/catalogo`, acciones de estado con confirmación y manejo de `409`, confirmación de baja lógica. Actualizar tarjeta en `AdminVistaGeneral.tsx`. | **Placeholder (`AdminProximamente`)** |
| **`/admin/videos`** (`AdminVideos.tsx`) | `GET /api/admin/videos`<br>`POST /api/admin/videos` (`201`)<br>`GET /api/admin/videos/{id}`<br>`PUT /api/admin/videos/{id}`<br>`PATCH /api/admin/videos/{id}/estado`<br>`DELETE /api/admin/videos/{id}` (`204`) | `q`, `estado` (`BORRADOR`, `PUBLICADA`, `ARCHIVADA`), `unidadId`, `estructuraId`, `page` (0+), `size` (1–50, def 10), `sort` (`actualizadoEn`, `creadoEn`, `titulo`) | Valida URL HTTPS YouTube (`ValidadorYoutube`), unidad `DISPONIBLE` y modelo/estructura coherentes. `VideoIn` incluye `publicar: boolean` opcional al crear y `version` obligatoria (`0` al crear). `PATCH /estado` recibe `{version, accion}` (`PUBLICAR`, `BORRADOR`, `ARCHIVAR`, `RESTAURAR`). `DELETE` baja lógica. Videos publicados alimentan inmediatamente `GET /api/videos/publicados` en el explorador 3D. Todo audita en `auditoria_admin`. | Listado paginado responsive con miniatura/vista previa segura (`youtubeVideoId` en `adminVideoFrame`), filtros texto/estado/unidad/estructura y orden, formulario modal RHF (`AdminVideoIn`) con cascada unidad → modelo → estructura vía `GET /api/admin/catalogo`, acciones publicar/retirar/archivar/restaurar archivo, baja lógica con confirmación y manejo de `409`. Actualizar tarjeta en `AdminVistaGeneral.tsx`. | **Placeholder (`AdminProximamente`)** |
| **`/admin/papelera`** (`AdminPapelera.tsx`) | `GET /api/admin/papelera`<br>`POST /api/admin/papelera/{tipo}/{id}/restaurar` | `tipo` (`ACTIVIDAD_GENERAL`, `VIDEO_GENERAL`), `q`, `page` (0+), `size` (1–50, def 12), `sort` (`eliminadoEn`, `titulo`, `actualizadoEn`, `creadoEn`) | Paginación polimórfica JPQL sobre `RecursoEducativo` (`ACTIVIDAD_GENERAL` y `VIDEO_GENERAL` con `cursoId IS NULL`, nunca recursos privados de docentes). Restauración exige tipo válido, regresa estrictamente a `BORRADOR`, valida colisión de título activo (`409`) y audita. **No existe purga física administrativa** en el contrato (no inventar botón «Eliminar permanentemente»). | Listado paginado responsive con filtro por tipo (`Todos` / `Actividades generales` / `Videos generales`), búsqueda por título y orden, badges de tipo/unidad/actor/fecha, botón «Restaurar a borrador» con confirmación, feedback claro ante `409` por colisión de título y refresco del contador `enPapelera`. | **Placeholder (`AdminProximamente`)** |

**Bloqueos contractuales detectados en backend:** **ninguno (`0`)**. Todas las operaciones necesarias para los 3 módulos están respaldadas por endpoints reales y verificados.

---

## 8. Auditoría de arquitectura y mantenibilidad frontend

### 8.1 Componentes monolíticos con múltiples responsabilidades (>700 líneas)
| Archivo | Líneas | Responsabilidades mezcladas | Recomendación de descomposición |
|---|---:|---|---|
| `features/explorador/Explorador.tsx` | `1.589` | Escena Three.js/R3F, shaders/stencils de corte, cámara/orbit, carga GLB, panel de estructuras, panel educativo, modales (enfermedades, video, VR, ampliado), eventos MongoDB | Separar escena 3D (`EscenaOjo3D.tsx`), carga/estado (`useModeloOjo.ts`), panel de estructuras, panel educativo y modales, **sin alterar contratos ni mallas**. |
| `features/docente/PracticasCurso.tsx` | `1.534` | Listado de prácticas, asociación desde biblioteca, drag-and-drop de orden, modal CRUD completo y modales de confirmación | Extraer modal de creación/edición (compartido con `BibliotecaActividades`), selector de biblioteca y lista reordenable. |
| `features/docente/ExamenFinalCurso.tsx` | `1.324` | Configuración del examen, lista/orden de preguntas, vista previa local, modales de confirmación e integración imperativa con `FlujoCurso` | Separar `FormularioConfigExamen.tsx` (RHF), `ListaPreguntasExamen.tsx` y `ModalPreviewPregunta.tsx`. |
| `features/docente/BibliotecaActividades.tsx` | `1.217` | Listado paginado, filtros, tarjeta/menú contextual, modal editor completo y vista previa | Reutilizar el editor de actividades con `PracticasCurso` y `AdminActividades`; extraer tarjeta y filtros. |
| `features/estudiantes/CursoEstudianteVista.tsx` | `1.171` | 6 pestañas (resumen, modelos, materiales con descarga protegida, práctica, examen, fichas asignadas con modal lectura) | Separar un subcomponente por pestaña + modal de lectura de ficha. |
| `features/docente/MaterialesCurso.tsx` | `1.160` | Listado, filtros, modal archivo multipart (RHF), modal video YouTube (RHF), preview y confirmaciones | Extraer `ModalMaterialArchivo.tsx` y `ModalMaterialVideo.tsx`. |
| `features/docente/FichasAsignadasSeccion.tsx` | `869` | Listado activas/papelera, editor con toolbar HTML, modal detalle con historial inmutable y confirmaciones | Separar `ModalEditorFicha.tsx` (RHF) y `ModalDetalleFicha.tsx`. |
| `features/apuntes/MisApuntes.tsx` | `814` | Sidebar de categorías/búsqueda, editor `contentEditable` con toolbar, papelera y 3 modales | Extraer `BarraApuntes.tsx`, `EditorApunte.tsx` (RHF) y modales. |
| `features/evaluaciones/EvaluacionRunner.tsx` | `783` | Resumen, runner interactivo, autoguardado debounced, temporizador sincronizado con reloj servidor y vista resultado | Extraer hook `useTemporizadorServidor` y `useAutoguardadoIntento` (compartible con `PracticaUnificadaRunner.tsx`, `675` líneas). |
| `features/docente/EstudiantesDocente.tsx` | `728` | KPIs, filtros, tabla, modal detalle académico y toggle de estado | Extraer `ModalDetalleEstudiante.tsx` y tabla/tarjetas responsive. |
| `features/docente/cursos.css` | `5.485` | Estilos concatenados de 7 vistas/pasos distintos del espacio docente | Fragmentar por módulo y migrar patrones comunes a tokens/utilidades compartidas. |

### 8.2 Duplicaciones, acoplamientos y código muerto comprobado
- **Dependencia circular comprobada (`1`):** `features/docente/Docente.tsx <-> features/docente/MiSolicitud.tsx` (intercambio mutuo de `type SolicitudDocente` y componente `MiSolicitud`). Solución trivial: mover `SolicitudDocente` a `types/docente.ts`.
- **Helpers duplicados:**
  - `textoError` / `mensaje` repetidos en **25 archivos** distintos.
  - Formateadores de fecha (`fechaCorta`, `formatearFecha`, `formatearFechaPartes`, `formatearFechaHora`, `fecha`) repetidos en al menos **8 archivos**.
  - `formatearTamano(bytes)` duplicado idénticamente en `MaterialesCurso.tsx:53` y `CursoEstudianteVista.tsx:23`.
- **Tipos DTO duplicados en `lib/api.ts`:** `CatalogoAnatomia` (línea 460) vs. `CatalogoAnatomiaDocente` (línea 612); `Pregunta`/`Opcion` (líneas 2–3) vs. `PreguntaMotorOut`/`PreguntaMotorOpcionOut` (líneas 448–449) vs. `PracticaPregunta`/`PracticaOpcion` (líneas 453–454).
- **Activos estáticos no referenciados comprobados (código/recursos muertos en `src/assets/`):**
  - `src/assets/docente/docente-laptop.png` (`1.566.723` bytes)
  - `src/assets/docente/docente-carpetas.png` (`1.099.889` bytes)
  - `src/assets/docente/docente-actividades.png` (`356.007` bytes)
  - `src/assets/docente/docente-escudo.png` (`355.774` bytes)
  - `src/assets/perfil/salir.png` (`739` bytes)
  - Total: **`3,38 MB`** de imágenes sin referencia en el repositorio (Vite las excluye de `dist/`, pero contaminan `src/assets/`).
- **Estilos legados en `src/app/styles.css`:** clases `.hero`, `.heroImagen`, `.visualTemporal`, `.orbita`, `.iris`, `.arco`, `.ojo` de la maqueta inicial sin uso en las pantallas vigentes.

### 8.3 Auditoría específica de `frontend/src/lib/api.ts` (`733` líneas)
- **Composición actual:** `691` líneas de tipos DTO de 12 dominios + `41` líneas de cliente HTTP (`api()`, `ApiError`, `borrarCsrf`).
- **Hallazgos críticos en el cliente HTTP:**
  1. **Riesgo con HTTP `503` (MongoDB degradado):** la línea `723` ejecuta `if (res.status >= 500 && location.pathname !== '/500') history.pushState(null, '', '/500')`. Hoy `exploracionEventos.ts` evita este problema solo porque usa `fetch()` directo fuera de `api()`. Cualquier futuro consumidor que pase por `api()` y reciba `503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE` sería redirigido abruptamente a `/500`. Conviene aceptar una opción `redirigirEn500?: boolean` o excluir `503` con código `SERVICIO_DOCUMENTAL_NO_DISPONIBLE`.
  2. **Tipo `Problema` incompleto:** solo declara `{ detail?, fieldErrors? }` y omite `code`, `status`, `title`, `traceId`. Por eso la línea `722` recurre a `JSON.stringify(problema).includes('CSRF_INVALIDO')` en vez de `problema.code === 'CSRF_INVALIDO'`.
  3. **Descargas binarias fuera del cliente HTTP:** `AdminSolicitudes.tsx:105` (comprobante PNG) y `Explorador.tsx:614,617` (manifiesto y GLB) usan `fetch()` directo sin pasar por un helper centralizado de descarga autenticada/manejo `401`.
  4. **Propuesta justificada de separación (sin librerías nuevas):**
     - `src/lib/http.ts` (o `src/lib/api.ts` acotado): `api()`, `apiBlob()`/`apiArrayBuffer()`, gestión CSRF centralizada compartida con `exploracionEventos.ts`, manejo `401` (`EVENTO_SESION_EXPIRADA`), `403 CSRF_INVALIDO` con reintento limpio opcional y `ProblemDetail` tipado.
     - `src/lib/errores.ts`: `ApiError`, `Problema`, `textoError()`, `aplicarErroresFormulario()`.
     - `src/lib/formato.ts`: formateo de fechas (`es-CL`), tamaños de archivo y tiempos.
     - `src/types/`: `auth.ts`, `catalogo.ts`, `cursos.ts`, `evaluaciones.ts`, `apuntes.ts`, `fichas.ts`, `admin.ts`, `comun.ts` (`Pagina<T>`), manteniendo re-exports temporales en `lib/api.ts` durante la transición para cero ruptura.

---

## 9. Protección del explorador anatómico 3D (`ANATOMIX Eye V1`)

### 9.1 Mapa real de componentes y contratos verificados
- **Carga del GLB y manifiesto protegido (`Explorador.tsx:609-645`):** descarga autenticada (`credentials: 'same-origin'`) de `GET /api/modelos/ojo/manifest` y `GET /api/modelos/ojo/archivo` (`15.600.272` bytes), parseo vía `GLTFLoader().parseAsync(buffer, '')`, verificación estricta de integridad de `meshKeys` del manifiesto contra las mallas `Mesh` presentes en el GLB, y cálculo automático de esfera envolvente (`Box3`/`Sphere`). **Verificado en vivo con Playwright** (`canvas` renderizado, `0` errores JS).
- **Escena y modos visuales (`Explorador.tsx:178-580`):**
  - `Escena`: clonado seguro de escena, mapeo `meshKey → structureId`, selección por raycast (diferenciando drag de clic), resaltado emisivo, aislamiento (`isolated`), opacidad/transparencia (`opacity`), modo capas desplazadas (`DESPLAZAMIENTO_CAPAS`), modo corte anatómico con plano `PLANO_CORTE` y stencil caps (`COLORES_SECCION_SOLIDA`), y `OrbitControls` (rotar, paneo, zoom, reset).
  - Modos documentados presentes: `ensamblado`, `corte`, `capas`, `transparencia`, más visor ampliado (`ampliado`) y modal informativo de VR experimental (`modalVr`).
- **Contenido educativo y alternativas textuales:** desacoplado en `features/explorador/educacion.ts` (`316` líneas, 17 estructuras y catálogo de enfermedades oculares con distinción de patologías por estructura) e iconos en `IconosAnatomiaOjo.tsx`. La lista lateral agrupada en 4 acordeones ofrece selección 100 % operable por teclado/texto y lectura educativa incluso sin interacción sobre el lienzo WebGL.
- **Videos contextuales y apuntes:** `VideosEstructuraPanel.tsx` (`225` líneas, paginación progresiva sobre `GET /api/videos/publicados` por `estructuraMeshKey` con fallback a `soloGenerales=true`) y puente hacia `/apuntes` (`prepararApunteDesdeExplorador`).
- **Telemetría MongoDB desacoplada (`exploracionEventos.ts`, `144` líneas):** emite `INICIO_EXPLORACION`, `SELECCION_ESTRUCTURA`, `CAMBIO_MODO_VISUAL`, `AISLAMIENTO_ESTRUCTURA`, `APERTURA_VISOR_AMPLIADO`, `CIERRE_VISOR_AMPLIADO` y `FIN_EXPLORACION` (`keepalive`) con deduplicación 750 ms, máximo 3 en vuelo, timeout 3,5 s, reintento ante `403` CSRF y **degradación controlada ante `503`** (muestra aviso no bloqueante sin interrumpir el visor).

### 9.2 Estrategia de adaptación móvil sin comprometer escritorio ni activos 3D
- **Escritorio (`≥1024 px`):** conservar intacto el layout de 3 zonas (`Estructuras` izquierda | `Canvas 3D` central amplio `562×639 px` a 1280 / `641×729 px` a 1440 | `Información contextual` derecha).
- **Móvil (`360–860 px`):** invertir prioridad visual para colocar el **visor 3D arriba sobre el primer pliegue** (`~45–50 svh`, min `320 px`) con barra de controles compacta táctil (`≥44 px`), seguido inmediatamente por un panel con **2 pestañas conmutables** («Información» / «Estructuras (17)») o bottom-sheet colapsable, manteniendo intacta la accesibilidad por teclado y lectura textual.
- **Activos estrictamente intocables:** `assets/models/eye-v1/*`, GLB, `manifest.json`, `meshKey`, `ATTRIBUTION_AND_LICENSE.txt`, `provenance.json`, `SHA256SUMS.txt`. Mantener explícito que Eye V1 es una vista previa educativa sin validación clínica. WebXR y MediaPipe permanecen fuera de alcance EVA3.

---

## 10. Rendimiento, bundles y línea base Lighthouse móvil

### 10.1 Análisis del build de producción (`frontend/dist/` — `13,73 MB` totales)

| Recurso en `dist/` | Tamaño crudo | Tamaño gzip | Carga | Diagnóstico |
|---|---:|---:|---|---|
| `media/anatomix-demo.mp4` | `6.487,31 kB` | — | Bajo demanda (`/como-funciona`) | Aceptable (`preload="metadata"` + HTTP Range `206`). |
| `assets/hero-anatomy-*.png` | `1.991,92 kB` | — | Inicial en `/` | **Crítico para LCP móvil (`4,0 s`)**: convertir a WebP/AVIF optimizado (~120–200 kB) + `fetchpriority="high"`. |
| `assets/ojo-*.png` | `1.477,01 kB` | — | Inicial en `/catalogo` | **Crítico para LCP móvil en catálogo**: optimizar a WebP/AVIF + `loading="lazy"` en tarjetas no centrales. |
| `assets/Explorador-*.js` | `1.048,24 kB` | `278,84 kB` | Diferido (`React.lazy`) | Incluye `three` + `@react-three/fiber` + `@react-three/drei`; separar vendor `three` en chunk dedicado mejora cacheabilidad. |
| `assets/index-*.js` | `840,70 kB` | `211,99 kB` | **Inicial en TODAS las rutas** | **Supera umbral de `500 kB`:** empaqueta síncronamente todo `Admin*`, `Docente*`, `CursoEstudianteVista`, `EvaluacionRunner`, `PracticaUnificadaRunner` y `MisApuntes`, incluso para un visitante en `/`. |
| `assets/pulmones/corazon/oido/craneo/fondo-*.png` | `1.760,09 kB` (5 PNG) | — | `/catalogo` y `/perfil` | Convertir a WebP optimizado ahorraría >80 % del peso de imágenes. |
| `assets/index-*.css` | `300,82 kB` | `57,42 kB` | **Inicial en TODAS las rutas** | Carga `cursos.css` (`122 kB`) y `admin.css` (`31 kB`) incluso en la portada pública; `React.lazy` por área dividirá automáticamente este CSS en chunks por perfil. |
| `assets/Inter-*.woff2` (3 pesos) | `340,91 kB` | — | Fuentes locales | Correcto (`font-display: swap`). |
| `assets/Explorador-*.css` | `23,63 kB` | `5,74 kB` | Diferido | Correcto. |

### 10.2 Línea base Lighthouse móvil (ejecución real sobre `frontend/dist/`)
Medido el `03-12-2026` con Lighthouse móvil (`form-factor=mobile`, `preset=perf`) sobre `vite preview` sirviendo el build real de producción `frontend/dist/` (`http://127.0.0.1:4173`).

| Ruta pública medida | Performance | Accesibilidad *(meta ≥80)* | Buenas prácticas *(meta ≥80)* | SEO | LCP | CLS | TBT | Hallazgos clave |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `/` (Portada) | `81` | **`100`** | **`96`** | `83` | `4,0 s` | `0,002` | `60 ms` | LCP penalizado por `hero-anatomy.png` (`1,99 MB`) y `index.js` (`840 kB`); BP marca `errors-in-console` (llamada `GET /api/auth/me` sin proxy en `vite preview` / `401` anónimo). |
| `/catalogo` | `77` | **`100`** | **`96`** | `83` | `4,0 s` | `0,094` | `60 ms` | LCP penalizado por `ojo.png` (`1,48 MB`) y bundle inicial; leve CLS (`0,094`). |
| `/login` | `78` | **`100`** | **`96`** | `83` | `4,0 s` | `0,040` | `150 ms` | TBT mayor (`150 ms`) y LCP `4,0 s` por bundle JS/CSS inicial monolítico. |

> [!WARNING]
> **Alcance y limitación de la medición Lighthouse:** estos resultados corresponden **exclusivamente a rutas públicas** sobre `vite preview` y **no deben extrapolarse** a rutas autenticadas ni a `/explorador/ojo` (que descarga un GLB de `15,6 MB` y ejecuta WebGL). La validación Lighthouse móvil definitiva en el Prompt 080 deberá ejecutarse sobre el stack completo Nginx + Spring Boot (`compose.app.demo.yaml`), incluyendo rutas públicas y rutas autenticadas representativas.

---

## 11. Seguridad, contratos a preservar y decisiones que requieren aprobación

### 11.1 Invariantes no negociables en toda la etapa de rediseño
1. **Autenticación y CSRF:** sesiones Spring con cookie `JSESSIONID` `HttpOnly` + `credentials: 'same-origin'`, token CSRF solo en memoria vía `GET /api/auth/csrf` y cabecera `X-CSRF-TOKEN`, cero secretos/roles/tokens en `localStorage`.
2. **Autorización y separación de experiencias (`D17`):** `sessionStorage` (`anatomix-experiencia`) solo controla navegación UX; Spring Security y los servicios siguen siendo la única fuente de autorización y propiedad.
3. **Evaluaciones y datos académicos:** jamás calcular puntajes ni revelar claves antes de entregar en el cliente; preservar `@Version` en todas las mutaciones; mantener `PageDto<T>` y listas blancas `sort`.
4. **Resiliencia NoSQL y archivos protegidos:** no romper degradación controlada `503` en MongoDB; nunca publicar GLB ni materiales privados en `frontend/public/`.

### 11.2 Decisiones que requieren aprobación explícita antes o durante el rediseño
1. **Comportamiento de `/docente/actividades` cuando la solicitud figura `APROBADA` pero el rol `DOCENTE` no está vigente (`Docente.test.tsx:54`):** decidir si se mantiene el estado informativo `<AccesoNoVigente>` actual (coherente con Prompt 026A) o si se restaura la redirección automática a `/docente/solicitud` que exigía el test histórico.
2. **Sección «Actividad reciente» en `/docente` (`Docente.tsx:249-255`):** hoy muestra un cuadro estático vacío («Sin actividad reciente disponible») porque el backend congelado no expone un endpoint de actividad reciente docente. Decidir si se retira/reemplaza por accesos rápidos reales (Cursos, Biblioteca, Estudiantes, Papelera) o se mantiene el aviso neutro.
3. **Conversión de imágenes PNG a WebP en `frontend/src/assets/` (`hero-anatomy.png`, `catalogo/*.png`, `perfil/fondo.png`) y retiro de 5 PNG sin uso (`3,38 MB`):** confirmar autorización para optimizar los activos estáticos del frontend en P076/P080 (sin tocar el modelo 3D Eye V1 ni sus licencias).
4. **Eliminación de llamada `GET /api/auth/me` con `401` visible en consola en rutas 100 % públicas o aceptación del `401` estándar:** el `401` en `GET /api/auth/me` para visitantes impacta la auditoría `errors-in-console` de Lighthouse Best Practices (`96 → 100`), pero el backend está congelado y devolver `401` es parte del contrato actual; se recomienda **mantener el contrato backend intacto** y documentar ese `401` esperado (A11y=100 y BP=96 ya superan con holgura el mínimo ≥80).
5. **Revisión visual en Figma para pantallas móviles sin maqueta enlazada:** dado que Figma MCP no estuvo disponible en esta sesión, las adaptaciones móviles propuestas para los paneles docente y administrativo (drawer colapsable, tarjetas en lugar de tablas anchas y visor 3D prioritario sobre el primer pliegue) deberán contrastarse con Figma cuando el MCP vuelva a estar conectado o validarse visualmente por el propietario en cada incremento.

---

## 12. Evidencias generadas en el incremento 074

- Evidencia local sanitizada (fuera de Git, en `output/prompt-074/`):
  - `playwright-audit-074.json` (`103` verificaciones ruta × viewport sobre los 4 perfiles).
  - `lh-home.json`, `lh-catalogo.json`, `lh-login.json` (reportes Lighthouse móvil sobre `frontend/dist/`).
  - Capturas PNG representativas a `360×800` con datos 100 % sintéticos (`visitante-_-360.png`, `visitante-_catalogo-360.png`, `visitante-_login-360.png`, `estudiante-_explorador_ojo-360.png`, `docente-_docente_cursos-360.png`, `docente-wizard-360.png`, `docente-_docente_estudiantes-360.png`, `admin-_admin-360.png`).
- **Confirmación de integridad:** no se modificó ningún archivo de `backend/`, `frontend/src/`, `frontend/package.json`, `frontend/eslint.config.js`, `infra/`, migraciones Flyway `V1–V16` ni `assets/models/eye-v1/`.

---

## 13. Delta posterior a la estabilización técnica (Prompt 075 · 03-12-2026)

La línea base del Prompt 074 (§1–§12) se conserva íntegra como referencia histórica. Tras ejecutar el **Prompt 075** (estabilización transversal previa al rediseño visual), los indicadores técnicos cambiaron de la siguiente forma:

| Indicador | Línea base Prompt 074 | Estado post Prompt 075 |
|---|---|---|
| `npm run typecheck` | `0` errores | **`0` errores** |
| `npm run lint` (`--max-warnings 0`) | `42` errores, `3` advertencias | **`0` errores, `0` advertencias** |
| `npm test` (Vitest) | `38/42` aprobadas (`4` fallos) | **`57/57` aprobadas (`12` archivos)** |
| Dependencias circulares directas en `src/` | `1` (`Docente.tsx <-> MiSolicitud.tsx`) | **`0`** |
| Chunk inicial `index-*.js` | `840,70 kB` | **`308,24 kB`** (`93,70 kB` gzip; `-63,3 %`) |
| CSS inicial `index-*.css` | `300,82 kB` | **`53,92 kB`** (`13,71 kB` gzip; `-82,1 %`) |
| Chunk 3D `Explorador-*.js` (diferido) | `1.048,24 kB` | `1.048,40 kB` (`278,92 kB` gzip; no se descarga en `/` ni `/catalogo`) |
| Tamaño total `dist/` | `13,73 MB` | `13,73 MB` *(conversión WebP y retiro de PNG sin uso diferidos a P076/P080)* |

**Decisiones cerradas en §11.2 para el Prompt 075:** se mantuvo `<AccesoNoVigente>` para solicitudes aprobadas sin rol `DOCENTE` vigente (D026A), el estado vacío neutro en «Actividad reciente» docente, el `401` estándar en `GET /api/auth/me` para visitantes, el tratamiento específico de `503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE` sin silenciar otros `503`, y se difirieron las optimizaciones de activos estáticos y el rediseño responsive a los incrementos `Prompt 076`–`Prompt 080`.

---

## 14. Delta posterior al sistema visual compartido y rediseño público (Prompt 076 · 03-12-2026)

**Estado corregido por el propietario:** la conformidad geométrica y técnica descrita a continuación no supuso aceptación visual. El propietario rechazó el resultado del Prompt 076; la revisión 076.1 se documenta en §15 y sigue pendiente de aprobación visual expresa.

Se preservan íntegras las líneas base de los Prompts 074 (§1–§12) y 075 (§13, checkpoint local `f453cb3`). Tras ejecutar el **Prompt 076** (sin alterar `backend/`, `infra/`, migraciones `V1–V16`, `assets/models/eye-v1/`, `package.json` ni `eslint.config.js`):

- **Cierre focalizado del Prompt 075 (previo a `f453cb3`):**
  - Política HTTP: confirmado `credentials: 'same-origin'` frente a `b0f31f4`, `frontend/vite.config.ts` y `frontend/nginx/default.conf.template` (mismo origen en desarrollo y producción).
  - Resiliencia MongoDB: recepción real verificada de HTTP `503` con `code: "SERVICIO_DOCUMENTAL_NO_DISPONIBLE"` al detener `anatomix-demo-mongodb-demo-1`, distinguiendo el abort por timeout de `3,5 s` de `exploracionEventos.ts`, permanencia en `/explorador/ojo`, continuidad PostgreSQL (`200`) y recuperación (`201`).
  - Dependencias circulares: `0` ciclos directos y `0` ciclos transitivos sobre `67` módulos de `frontend/src/`.
- **Sistema visual y componentes compartidos:** tokens consolidados en `frontend/src/styles/tokens.css` y primitivas en `frontend/src/styles/ui.css`, junto a `ModalAccesible` (`<dialog>` nativo), `DrawerNavegacion` (drawer móvil reutilizable para futuros shells), `EstadoPantalla` y `CabeceraPublica`.
- **Vistas públicas responsive (`56/56` combinaciones en verde):** `/`, `/catalogo`, `/login`, `/registro`, `/como-funciona`, acceso requerido, `404` y `500` verificados a `320×700`, `360×800`, `390×844`, `768×1024`, `1024×768`, `1280×800` y `1440×900` con `0` desbordamientos horizontales, `0` solapamientos de cabecera y `0` controles recortados. Capturas comparables *before* y *after* guardadas en `output/prompt-076/`.
- **Optimización de imágenes públicas (WebP, conservando originales PNG):** `hero-anatomy` (`1.945,23 → 279,25 KiB`, `-85,6 %`), `ojo` (`1.442,40 → 123,90 KiB`, `-91,4 %`), `pulmones` (`423,70 → 84,67 KiB`, `-80,0 %`), `corazon` (`326,40 → 73,61 KiB`, `-77,4 %`), `oido` (`322,77 → 61,75 KiB`, `-80,9 %`), `craneo` (`316,31 → 51,82 KiB`, `-83,6 %`). Tamaño total de `dist/` reducido de **`13,73 MB` → `9,73 MB`** (`-29,1 %`).
- **Métricas técnicas y Lighthouse móvil (`vite preview` sobre `dist/`):**
  - `typecheck`: `0` errores · `lint`: `0` errores, `0` advertencias · Vitest: **`63/63` pruebas (`13` archivos)** · `index-*.js`: `311,56 kB` (`94,58 kB` gzip) · `index-*.css`: `57,82 kB` (`14,31 kB` gzip).
  - Lighthouse móvil: `/` (`Perf 81 / A11y 100 / BP 96 / SEO 83 / LCP 5,1 s / CLS 0`), `/catalogo` (`Perf 82 / A11y 100 / BP 96 / SEO 83 / LCP 4,9 s / CLS 0,001`), `/login` (`Perf 91 / A11y 100 / BP 96 / SEO 83 / LCP 3,4 s / CLS 0`).
- **Limitación visual documentada:** Figma MCP no estuvo conectado en esta sesión; las adaptaciones móviles se respaldaron en las vistas de escritorio aprobadas, `DECISIONS.md` y capturas *before*, dejando la validación estética móvil final sujeta a revisión del propietario.

## 15. Corrección visual pública (Prompt 076.1 · 03-12-2026)

El propietario rechazó la apariencia del Prompt 076 pese a sus comprobaciones geométricas. Se consultaron por Figma MCP las pantallas móviles `F01·01` (`1161:119`, portada), `F01·03` (`1162:218`, acceso requerido), `F01·04` (`1163:212`, login), `F01·05` (`1163:332`, registro) y `F03·01` (`1209:478`, catálogo). Se contrastaron con las capturas locales de `output/prompt-076/after/`. No se identificó una pantalla móvil independiente de «Cómo funciona» en el inventario consultado; su composición se corrigió con la directriz adaptativa aprobada y el contenido existente.

- **Problemas confirmados:** promoción antes del formulario y cabecera pública de dos filas en móvil, tarjeta del catálogo demasiado alta, gran separación entre navegación y video, insignia y título duplicados en acceso requerido, acciones redundantes y solapamiento de botones en portada tablet. En `320×700`, la marca y el login se solapaban aunque `overflowX` fuera `0`.
- **Corrección:** móvil prioriza título, anatomía y acciones en portada; login/registro muestran directamente los formularios y dejan la orientación docente bajo un desplegable; el catálogo conserva el carrusel aprobado con tarjeta compacta y dos tarjetas completas en tablet; «Cómo funciona» acerca el video a sus acciones; los estados públicos distinguen acción principal, alternativa y cancelación. La navegación pública usa una sola fila y menú accesible; a `320 px` el acceso a login pasa al menú. La etiqueta de la ruta `/catalogo` se unificó como «Explorar» en la navegación pública y estudiantil.
- **Corazón en escritorio:** el WebP local es válido y Chromium informó `naturalWidth: 640` para la imagen visible en `1280×800`; la nueva captura la muestra. La imagen ausente en la captura anterior es compatible con una captura antes de terminar la carga, sin evidencia de una ruta o recurso permanentemente roto.
- **Evidencia:** capturas de viewport en `output/prompt-076.1/` para las vistas afectadas en `360×800`, `768×1024` y `1280×800`, más catálogo en `320×700`; las capturas originales del Prompt 076 permanecen en `output/prompt-076/after/`. Se revisaron visualmente las nuevas capturas, incluido contenido visible inicialmente y equilibrio de composición.
- **Verificación técnica:** `npm.cmd run lint` sin errores ni advertencias; `npm.cmd run build` con TypeScript sin errores y build exitoso; Vitest `63/63` en `13` archivos. Playwright comprobó el menú móvil, la selección docente, el modal del ojo y las rutas públicas. La inspección usó Vite sin backend y simuló únicamente el `401` de `/api/auth/me` para representar a un visitante; no acredita los flujos autenticados, CSRF ni regresión privada en navegador. Los dos mensajes `401` de consola corresponden a esa respuesta simulada. No se repitió Lighthouse porque no se añadieron activos, dependencias ni cambios de carga inicial significativos.

La corrección **no constituye aprobación visual del propietario**. El Prompt 076 permanece abierto y el Prompt 077 no debe iniciarse hasta recibir aprobación visual expresa. No se hizo commit ni push.
