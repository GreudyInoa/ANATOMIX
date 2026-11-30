# Instrucciones de desarrollo de ANATOMIX
## Modo temporal de desarrollo acelerado — Prioridad del propietario

Debido a la proximidad de la entrega académica, se activa temporalmente una metodología de implementación rápida. Esta sección prevalece sobre las instrucciones de metodología, herramientas y verificación posteriores que resulten contradictorias.

- Implementar directamente la funcionalidad solicitada.
- Leer únicamente los archivos de código necesarios.
- No releer toda la documentación ni repetir auditorías anteriores.
- No activar Superpowers, brainstorming, writing-plans, TDD, subagentes, worktrees ni flujos extensos de planificación.
- No cargar skills adicionales salvo que sean imprescindibles u obligatorias.
- Consultar Figma MCP únicamente cuando falten referencias visuales necesarias.
- Consultar Context7 únicamente ante dudas técnicas relevantes.
- No ejecutar Playwright ni generar capturas automáticas.
- No ejecutar suites de pruebas automatizadas, Maven Verify, Lighthouse ni verificaciones completas sin autorización expresa. Informar si un cambio crítico requiere validación antes de considerarse terminado.
- No ejecutar repetidamente typecheck, lint y build. Reservar las comprobaciones para el cierre de módulos o cuando el propietario las solicite.
- Trabajar exclusivamente en escritorio por ahora. La adaptación móvil se pospone, pero continúa siendo un requisito académico pendiente.
- No crear documentos de planificación adicionales.
- Actualizar documentación y bitácora únicamente al cerrar módulos importantes.
- Entregar informes breves, indicando cambios realizados, archivos afectados y limitaciones reales.
- Detenerse cuando termine la implementación solicitada.
- No hacer commit ni push sin autorización.

Mantener íntegramente la arquitectura aprobada, las restricciones de seguridad, la autorización por rol y propiedad, la integridad de datos y las funcionalidades existentes.

La identidad del usuario es permanente. Las experiencias educativa y docente permanecen separadas. El login determina el destino de navegación, sin conceder permisos adicionales. El cierre de sesión devuelve a la portada pública.

Prioridad inmediata: CRUD de cursos, actividades educativas, estudiantes, explorador anatómico 3D y requisitos obligatorios del profesor.

No sacrificar funcionalidades esenciales por perfeccionamiento estético secundario. No declarar pruebas o validaciones que no se hayan realizado.

## Comentarios y limpieza del código

Regla permanente obligatoria en todos los incrementos futuros (tanto para Antigravity como para Codex):

- Priorizar código limpio, legible y autoexplicativo.
- No añadir comentarios que expliquen operaciones evidentes.
- No generar JavaDoc innecesario.
- No comentar getters, setters, atributos o métodos sencillos.
- No añadir comentarios redundantes sobre componentes React.
- No utilizar separadores decorativos extensos.
- No numerar artificialmente bloques de código mediante comentarios.
- No dejar explicaciones del proceso de implementación dentro del código.
- Utilizar nombres descriptivos para variables, clases, métodos y componentes.
- Conservar únicamente comentarios que expliquen decisiones complejas, seguridad, concurrencia, transacciones o comportamientos no evidentes.
- Conservar licencias, atribuciones y documentación obligatoria.
- Eliminar comentarios redundantes en los archivos intervenidos sin eliminar comentarios necesarios solo para reducir líneas.
- No realizar una limpieza masiva del repositorio.
- No modificar migraciones Flyway ya aplicadas.

## Contexto y fuentes

Proyecto académico individual de Desarrollo de Software Web II. ANATOMIX propone exploración anatómica 3D, contenido breve y actividades con retroalimentación para estudiantes de 1.º medio en Chile. La primera unidad es el ojo humano. El recurso principal de innovación evaluado es la actividad educativa con CRUD docente, vinculada a la exploración; el visor aislado no cubre ese requisito.

Prioridad: PDF oficial y rúbrica del profesor > actualización V11 y decisiones aprobadas > prototipo Figma > skills y recomendaciones. Los anexos V10/V9 solo complementan lo no sustituido por V11. Consultar [requisitos](docs/REQUIREMENTS.md), [arquitectura](docs/ARCHITECTURE.md) y [decisiones](docs/DECISIONS.md). Citar nombre de PDF y página física, contando desde 1. Ante contradicciones, documentarlas sin cambiar unilateralmente reglas funcionales.

## Arquitectura y organización

- Monorepo: `frontend/`, `backend/`, `docs/`, `design/`, `infra/` y `.agents/skills/`.
- Stack aprobado: Java 21, Spring Boot 3.x, Maven Wrapper, React, TypeScript, Tailwind, React Hook Form, Three.js/React Three Fiber/Drei, PostgreSQL/JPA/Flyway, Spring Security, MongoDB y Docker Compose. Fijar versiones compatibles al iniciar cada proyecto; no actualizar de familia sin justificarlo.
- Backend: paquetes por capa `controller`, `dto`, `service` (interfaces), `service/impl`, `repository`, `entity`, `security`, `validation`, `exception`, `config`. Los controladores delegan en servicios; nunca inyectan repositorios. El negocio, permisos, puntuación y transacciones pertenecen a Spring.
- Frontend: `app` para router/proveedores, `features` por capacidad, `components` compartidos, `lib` para HTTP/utilidades y `types` para contratos. Separar escena 3D, selección y contenido educativo. No publicar GLB protegidos en `public/`.
- No exponer entidades JPA en JSON. Usar DTO, Bean Validation, `ProblemDetail`, mensajes en español y OpenAPI con springdoc. Listados con búsqueda, filtros, `Pageable` y orden; evitar N+1 y SQL nativo injustificado.
- Mantener las 22 entidades de V11 como inventario conceptual. **Decisión posterior aprobada:** `Usuario` permanente con roles/perfiles; herencia `JOINED` en `RecursoEducativo`→Actividad/Ficha asignada. El diccionario de [ER físico](docs/ER_PHYSICAL.md) y las rutas de [API](docs/API_CONTRACTS.md) aún contienen detalles por cerrar; ver [revisión de coherencia](docs/TECHNICAL_CONSISTENCY.md). No crear tablas para pantallas o variables de Figma.

## Convenciones

Código y nombres técnicos claros; conservar los nombres de dominio documentados. Clases Java en PascalCase, métodos/variables en camelCase, constantes en UPPER_SNAKE_CASE; componentes React en PascalCase, hooks con prefijo `use`. TypeScript estricto al configurarlo, sin `any` injustificado. Identificadores REST en español, sin tildes y con rutas aprobadas. Seguir `.editorconfig`; documentar controladores y servicios con Javadoc útil. Preferir inyección por constructor y cambios pequeños, sin dependencias innecesarias.

## Acceso y datos

- Portada y catálogo públicos. Explorador, GLB, fichas, preguntas e intentos requieren autenticación. Una actividad publicada no admite respuesta anónima. Cursos privados exigen inscripción activa o permiso docente correspondiente.
- Registro público crea capacidad ESTUDIANTE sin privilegios docentes o administrativos. Docente requiere aprobación y conserva la misma cuenta; administrador se provisiona de manera controlada, con procedimiento operativo pendiente. Nunca trasladar el botón administrativo demo de Figma a un acceso real.
- Verificar rol y propiedad en el servicio además de rutas/métodos. Responder 401 sin autenticación, 403 sin permiso y 404 si el recurso no existe. No revelar claves correctas antes de responder; calcular y guardar puntajes en backend.
- **Aprobado:** sesiones Spring Security con cookie HttpOnly, Secure en producción, SameSite, CSRF y BCrypt. CORS limitado al origen autorizado; no desactivar seguridad para resolver errores. Catálogo es destino general tras login, con retorno contextual interno seguro de un solo uso.
- Secretos solo fuera del repositorio. No registrar contraseñas, tokens, documentos docentes ni datos personales en logs, capturas o ejemplos. Usar datos sintéticos y mínimos; prever privacidad del público escolar.
- Archivos privados con autorización, tipo/tamaño/origen/licencia comprobados. Categoría de apuntes opcional: `null` equivale a «Sin categoría». PostgreSQL es fuente transaccional; MongoDB se limita a eventos de exploración no sensibles; Flyway versiona el esquema aprobado.
- U3: baja lógica y restauración, auditoría con actor/fechas e historial, `@Version`, transacciones en servicios, consultas `readOnly` y rollback comprobado. La ficha asignada distingue docente actor de estudiante titular y no abre apuntes privados. No asumir atomicidad conjunta entre PostgreSQL y MongoDB.

## Herramientas y skills

Leer las skills locales relevantes, sin cargar todas para cada tarea: `anatomix-frontend`, `anatomix-backend`, `anatomix-database`, `anatomix-security`, `anatomix-3d`, `anatomix-testing`, `anatomix-devops`, `anatomix-figma`, `anatomix-documentation` y `anatomix-code-review`. Son guías subordinadas a las fuentes y al alcance del usuario. No instalar skills ni modificar las globales sin necesidad autorizada.

Figma oficial: <https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX?node-id=3-3>. Usar MCP para consultar nodos y capturas; editar solo por petición expresa. No confundir capas ocultas, imágenes o variables demo con funciones reales. Consultar [referencia visual](docs/FIGMA_REFERENCE.md).

Context7 sirve para verificar APIs y compatibilidad antes de cambios dependientes de versiones; usar documentación primaria si no basta y registrar limitaciones. Playwright sirve para comprobar interfaces reales cuando existan; una exploración MCP no sustituye pruebas persistentes ni pruebas físicas de WebXR.

## Calidad y entrega

Preservar fondo azul oscuro, violetas/cian, tipografía de la referencia, bordes redondeados y anatomía realista. Diseñar mobile-first y comprobar 360, 768 y 1280 px sin desplazamiento horizontal. El CRUD docente obligatorio debe funcionar en móvil. HTML semántico, teclado, foco visible, etiquetas, errores junto al campo y modales accesibles; proporcionar alternativa textual a la selección 3D. Seguir la [estrategia ANATOMIX Eye V1](docs/ANATOMIX_EYE_V1_STRATEGY.md): HRA como posible base, OrganUI/BodyParts3D como complementos solo si anatomía, técnica y licencia lo permiten; construir partes propias cuando sea necesario. El visor futuro usará un manifiesto genérico por órgano. Los GLB de [evaluación](docs/ASSET_3D_EVALUATION.md) no son definitivos; no inventar mallas, un corte anatómico ni rendimiento móvil. Mantener licencias y originales separados, y almacenar el activo aceptado fuera de `frontend/public/`.

Validar en cliente y servidor, conservar entradas inválidas y mostrar resultado de cada operación. Mantener validadores de unicidad y puntaje como propuestas hasta cerrar sus reglas. Proteger integridad con restricciones de BD además de validación.

Aplicar [estrategia de pruebas](docs/TESTING_STRATEGY.md): JUnit/Mockito, integración HTTP/seguridad/persistencia, Vitest/Testing Library y Playwright según el cambio. Meta individual: JaCoCo ≥50 % en servicios y Lighthouse móvil ≥80 en accesibilidad y buenas prácticas. No atribuir mediciones a Figma ni exigir herramientas de trío como requisito individual. Usar Maven Wrapper en Windows (`.\mvnw.cmd verify` desde backend) cuando exista; ejecutar comprobaciones proporcionadas al cambio.

Antes de editar, revisar Git y proteger trabajo existente. No borrar archivos ajenos ni revertir cambios del usuario. Conventional Commits cuando se autoricen commits; preservar historial real distribuido en tres semanas por parte. No fabricar fechas, entrevistas, pruebas, resultados, avances ni registros de IA. Push, publicación y cambios remotos requieren estar dentro del encargo. Nunca incluir secretos o artefactos de compilación.

Actualizar documentación, trazabilidad, estado y [bitácora IA](docs/AI_LOG.md) con actividades comprobables. La entrega académica requiere informe formal, fuentes APA 7 y evidencias reales; estos Markdown no reemplazan el informe. Una tarea termina cuando satisface sus criterios, se verificó lo aplicable, se revisó el diff y se informaron fallos y límites. WebXR es experimental y MediaPipe futuro, fuera del MVP.

## Densidad visual y dimensiones

Toda nueva pantalla de ANATOMIX debe utilizar dimensiones compactas, coherentes con las interfaces aprobadas. Priorizar 1440×900 y 1366×768 al 100 % de zoom. Evitar tarjetas sobredimensionadas, encabezados gigantes, botones innecesariamente grandes, información repetitiva y espacios verticales excesivos. Utilizar componentes reutilizables, desplegables y divulgación progresiva. No aplicar zoom CSS, transform: scale ni recortar contenido artificialmente para evitar desplazamientos. Conservar accesibilidad y futura adaptación móvil. Aplicar en incrementos posteriores sin modificar retroactivamente pantallas aprobadas.

## Estado y límite del cierre de planificación

Las decisiones principales de P1 y la estrategia híbrida Eye V1 quedaron aprobadas por el estudiante el 25-11-2026; no se aprobaron automáticamente todos los límites, columnas y rutas propuestos. Este cierre prepara documentación, evaluación de GLB y herramientas aisladas, con primer commit/push autorizado expresamente. No inicializa frontend/backend/BD, contenedores ni edita Figma/PDF. Una conversación posterior inicia programación por incrementos según [handoff](docs/ANATOMIX_HANDOFF.md), resolviendo primero los detalles de cada flujo. WebXR continúa después del MVP y MediaPipe fuera de él.
