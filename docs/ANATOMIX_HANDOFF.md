# ANATOMIX · traspaso para comenzar programación

**Estado al 27-11-2026:** la base React/Spring/PostgreSQL, identidad con sesión/CSRF, solicitud y aprobación docente, CRUD de actividades, portada/login/registro/catálogo y una vista previa Eye V1 review2 ya existen. El espacio docente actualizado está aprobado en Figma, pero todavía no está implementado; cursos, inscripciones, estudiantes y papelera siguen como contratos/ER propuestos. Este documento orienta una conversación nueva. Antes de actuar, leer [AGENTS](../AGENTS.md), [estado](PROJECT_STATUS.md), [decisiones](DECISIONS.md), [contratos](API_CONTRACTS.md), [ER](ER_PHYSICAL.md) y el contrato del incremento elegido. Los siete PDF originales en `docs/` son la fuente académica; precedencia: oficial > V11/decisiones posteriores aprobadas > anexos compatibles > Figma > recomendación técnica.

## Propósito y decisiones vigentes

Proyecto individual de Desarrollo de Software Web II para estudiantes de 1.º medio en Chile. La primera unidad es el **ojo humano**; la innovación evaluada es la actividad educativa con CRUD docente y uso estudiantil, vinculada a exploración anatómica. OF exige U2/U3, seguridad, propiedad, relaciones JPA, validadores, auditoría, transacciones y defensa; [REQUIREMENTS](REQUIREMENTS.md) traza O01–O36 y 37 HU.

- **Aprobado por el estudiante:** Java 21/Spring Boot 3, Maven Wrapper, React/TypeScript/Tailwind, PostgreSQL/MongoDB/JPA/Flyway, Docker Compose futuro; Spring Security con sesiones, cookie HttpOnly, CSRF y BCrypt; usuario permanente con roles/perfiles; registro público ESTUDIANTE, docencia tras aprobación administrativa y provisión inicial segura del admin; JPA `JOINED` en `RecursoEducativo`→Actividad/Ficha asignada; catálogo como destino general poslogin con retorno contextual interno; eliminación lógica, restauración a borrador, auditoría y WebXR experimental después del MVP. La ficha asignada conserva estudiante titular y docente actor real, sin suplantación ni acceso a apuntes privados.
- **Aún por concretar antes de cada flujo:** esquema físico exacto, OpenAPI/DTO/límites, duración de sesión, origen, provisión admin, reglas de unicidad/retención/restauración, corrección de preguntas/intentos y política de archivos. [ER_PHYSICAL](ER_PHYSICAL.md), [API_CONTRACTS](API_CONTRACTS.md) e [IDENTITY_AND_SECURITY](IDENTITY_AND_SECURITY.md) son bases revisables. No atribuir aprobación global de sus detalles.
- **Permanente:** archivos y GLB protegidos, puntajes en backend, roles y propiedad comprobados en Service, 401/403/404 correctos; actividad publicada no admite respuesta anónima. Mongo no participa en rollback SQL. WebXR y MediaPipe no bloquean el MVP.

## Entorno y repositorio

Raíz: `C:\Users\greud\Developer\ANATOMIX`, rama `main`, remoto `origin` en GitHub privado. El árbol contiene cambios locales acumulados de varios prompts; revisar `git status --short --branch` antes de actuar y no restaurar, descartar ni sobrescribir archivos del propietario. `frontend/` y `backend/` son proyectos ejecutables; `infra/` contiene soporte local; `design/` mantiene inventarios/evaluación 3D y `docs/` conserva PDF, contratos y evidencias. No hacer commit, push, publicación ni cambios remotos sin autorización expresa del nuevo encargo.

Las versiones y comprobaciones ejecutadas se encuentran en [decisiones](DECISIONS.md) y [estado](PROJECT_STATUS.md). Usar Maven Wrapper y los scripts npm presentes; no reinicializar proyectos ni actualizar familias de dependencias por defecto. Los activos 3D aceptados permanecen fuera de `frontend/public/` y el candidato review2 continúa sujeto a anatomía/licencia.

Herramientas verificadas en sesiones de preparación: MCP oficial de Figma (lectura), Playwright MCP (renders GLB en navegador), Context7 (documentación) y búsqueda web. Blender MCP no figuró entre las herramientas configuradas; evaluarlo solo si aporta una ventaja reproducible. Skills locales: `anatomix-3d`, `anatomix-backend`, `anatomix-code-review`, `anatomix-database`, `anatomix-devops`, `anatomix-documentation`, `anatomix-figma`, `anatomix-frontend`, `anatomix-security`, `anatomix-testing`. Consultar solo las relevantes al incremento. Las APIs y versiones cambian: contrastar con documentación actual.

## Figma y activo 3D

[Archivo Figma](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX?node-id=3-3); [referencia de nodos](FIGMA_REFERENCE.md). El propietario confirma **156 pantallas de escritorio, 167 móviles y 323 totales**, y una comprobación estructural de 2.600 acciones; la reproducción interactiva completa sigue pendiente. Prompt 026A consultó por MCP los 15 nodos principales del espacio docente sin modificar Figma. Mantener estética azul oscuro/violeta/cian, Inter, navbar consistente, degradado contextual y resplandores discretos. Desktop First ordena el trabajo, pero el CRUD móvil sigue obligatorio.

[Evaluación 3D](ASSET_3D_EVALUATION.md), [manifiesto](../design/assets/3d/provenance.json) y [mapa propuesto](../design/assets/3d/mesh-map-proposal.csv): HRA ojo derecho femenino v1.3 (CC BY 4.0, 20.697.640 B, 23 mallas) y OrganUI/BodyParts3D (CC BY-SA 2.1 Japón para modelo, 3.947.432 B, 21 mallas) fueron descargados, inspeccionados y renderizados por separado. **Decisión vigente:** construir ANATOMIX Eye V1 con HRA como posible base, OrganUI/BodyParts3D solo si pieza y derechos son compatibles, y geometrías/materiales propios cuando convenga. No se fusionaron fuentes. HRA carece de nervio óptico en el GLB; ambos candidatos carecen de texturas de imagen y registran 11/35 errores glTF de normales respectivamente. Pupila y anatomía requieren revisión. NIH 3D 3DPX-020963 versión 2 apunta a HRA v1.2; se revisó la ficha, no se descargó copia. Los GLB locales se ignoran en Git. No hay `.blend`, corte anatómico ni rendimiento físico medido.

Ruta futura de activos: preservar original/autor/licencia/hash por pieza; instalar una versión oficial compatible de Blender solo en una tarea futura autorizada, usar `bpy`, colecciones y `.blend` editable; validar landmarks, mallas/UV/PBR/transparencia, nombres `meshKey`, centros y vectores; crear corte geométrico real y separación por capas anatómicamente revisada; exportar GLB, optimizar con glTF Transform si conserva selección, validar con glTF Validator, renderizar, probar en dispositivo físico y conservar atribución/cambios. El visor Three.js/R3F/Drei usará manifiesto genérico con órgano, archivo, estructuras, transformaciones, grupos, materiales, cámara, modos y procedencia; el contrato exacto está en [la estrategia](ANATOMIX_EYE_V1_STRATEGY.md). El explorador definitivo espera un activo aceptado; catálogo, identidad y CRUD pueden avanzar sin fingir selección 3D.

## Incrementos y primer objetivo

1. **Espacio docente y estados de acceso:** construir el shell Desktop First y separar navegación informativa de operaciones autorizadas.
2. **Solicitud integrada:** reutilizar el backend, mostrar sus estados y cerrar corrección/reenvío y política de comprobantes.
3. **Cursos y papelera:** cerrar DTO/ER y luego implementar CRUD, baja lógica y restauración; es requisito U3 conforme al PDF oficial pp. 13–15.
4. **Actividades:** integrar el CRUD ya existente dentro del shell sin duplicar negocio.
5. **Estudiantes e inscripciones:** limitar listados y acciones a cursos propios.
6. **Explorador 3D:** continuar el refinamiento sujeto a anatomía y licencia.
7. **Móvil y cierre:** completar CRUD móvil y validar 360/768/1280.

**Primer incremento recomendado:** shell docente + estados de acceso. Debe reutilizar `/api/auth/me`, mantener `/api/docente/**` protegido y no crear todavía cursos. Aceptación documental previa: decidir elegibilidad, respuesta «sin solicitud» y navegación exacta; aceptación funcional posterior: cuenta autenticada sin `DOCENTE` ve Vista general/Mi solicitud y bloqueos, pero recibe 403 si intenta operaciones; una cuenta aprobada conserva UUID y accede a sus módulos.

## Primer prompt sugerido para Codex

> Continúa ANATOMIX desde `docs/ANATOMIX_HANDOFF.md`. Revisa Git y conserva todos los cambios locales. Implementa solo el shell del espacio docente y sus estados de acceso aprobados: Vista general y Mi solicitud para usuarios autenticados elegibles, módulos informativos bloqueados antes de `DOCENTE` y navegación Desktop First, reutilizando sesión y contratos existentes. Mantén `/api/docente/**`, datos privados y mutaciones protegidos por rol y propiedad; no implementes aún cursos, inscripciones ni cambios de comprobantes. Protege las pantallas ya aprobadas, añade pruebas de 401/403 y del estado previo/posterior a aprobación, y documenta límites. No edites Figma/PDF ni hagas commit/push sin autorización.

Al empezar la conversación nueva, comprobar fecha, versiones, disponibilidad de herramientas y estado de Git; las validaciones documentales previas no sustituyen pruebas de código futuro. Ver [PROJECT_STATUS](PROJECT_STATUS.md) para límites reales y [AI_LOG](AI_LOG.md) para actividad acreditable.
