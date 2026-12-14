# Instrucciones de desarrollo de ANATOMIX

**Análisis previo y corrección transversal de causa común (079.10.6.2):** antes de implementar o modificar cualquier pantalla en ANATOMIX, analizar su finalidad, contexto, estados posibles, navegación, utilidad real de cada elemento, coherencia con otras pantallas y escalabilidad futura; no introducir controles, textos, pantallas o comportamientos sin finalidad justificada. Cuando se detecte un problema en un componente o comportamiento compartido, revisar todas sus aplicaciones y corregir la causa común, evitando soluciones aisladas y duplicaciones. Reutilizar lo existente antes de crear componentes nuevos, sin modificar pantallas aprobadas sin justificación funcional ni ampliar innecesariamente el alcance de EVA3.

**Papelera compartida (079.9.7):** Administración y Docente reutilizan tabla, acciones, confirmaciones, notificaciones, paginación de cinco registros y formato de fecha de Chile. Restaurar devuelve a borrador; eliminar definitivamente exige confirmación, versión vigente y validación de permisos, propiedad y dependencias académicas. La retención docente es de 168 horas; la administrativa se configura por separado y no se debe inferir visualmente un plazo inexistente. Los archivos privados se limpian solo después de confirmar la transacción, mediante la cola recuperable. En la demo operativa, la purga automática está activa; el comando aislado de siembra mantiene la purga pausada durante su ejecución.

**Consistencia integral permanente:** antes de implementar o modificar cualquier pantalla de Administración, Docente, Estudiante, explorador o páginas públicas, revisar los equivalentes ya aprobados y reutilizar componentes, estilos, iconos, tokens, terminología, estados, validaciones y reglas de ciclo de vida. Justificar diferencias por necesidades funcionales reales; prevenir regresiones en consumidores de componentes compartidos. Aplicar minimalismo funcional con identidad ANATOMIX, permisos, contratos, requisitos académicos e historial protegido. No iniciar rediseños masivos fuera del incremento; registrar inconsistencias adicionales para su etapa correspondiente y la validación integral final.
**Navegación y formularios:** usar Volver en pantallas independientes, Salir del editor al abandonar editores de varios pasos y Anterior/Continuar entre pasos. Conservar filtros, paginación, contexto y datos introducidos. Los botones de navegación deben ser `type="button"`; un envío implícito del formulario nunca guarda ni publica. Guardar borrador conserva borrador, Guardar cambios conserva el estado vigente y Publicar requiere acción y confirmación explícitas. Usar `ModalAccesible` para confirmaciones internas, `beforeunload` solo al cerrar o recargar, notificaciones globales para resultados y protección de cambios sin guardar. Mantener versiones y validaciones del servidor.

**Reutilización transversal:** antes de crear un componente, comprobar si existe uno equivalente. Reutilizar componentes, estilos, variables, iconos y patrones aprobados; expresar diferencias legítimas mediante propiedades o variantes. Evitar copias visuales y CSS duplicado en todos los roles, sin refactorizaciones globales ajenas al incremento.
**Regla global de videos educativos (079.9.5.7):** los videos nuevos, YouTube o MP4, se asocian obligatoriamente al modelo anatómico completo. La unidad se deriva del modelo cuando la relación es inequívoca. No se crean asociaciones nuevas a estructuras; las relaciones históricas se conservan sin reasignación automática. El servidor valida esta regla y la colección educativa filtra por modelo.

Regla global de revelación progresiva: mostrar controles e información cuando sean pertinentes para la tarea, sin ocultar funcionalidades necesarias; conservar datos, accesibilidad y reglas de negocio.

## Aceptación provisional · Prompt 076.7

El propietario acepta provisionalmente el frontend actual para continuar el desarrollo funcional tras cerrar el incremento 076. La aprobación estética definitiva corresponde al rediseño integral posterior a la estabilización funcional. Esta aceptación no dispensa de corregir defectos de accesibilidad, navegación, adaptación a dispositivos ni funcionalidades académicas obligatorias. Las propuestas visuales rechazadas de 076.2 siguen sin ser referencia. La revisión estética definitiva no bloquea por sí sola el Prompt 077.

## Prioridad visual vigente · Prompt 076.4

Prompt 076.4 prevalece sobre 076.3: proteger el diseño de escritorio implementado antes de 076 (checkpoint f453cb3); usar Figma especialmente para móvil y adaptar tablet entre ambas referencias. No sustituir imágenes, fondos, layouts o componentes aprobados sin autorización expresa. Aislar cambios responsive y comprobar regresiones de escritorio. Mantener funciones y mejoras técnicas; la aceptación de cambios visuales importantes corresponde al propietario.

## Minimalismo funcional y simplicidad · directriz transversal del propietario

**Refinamiento 079.9.4.1:** en cada editor, mantener visible la tarea principal y plegar solo información secundaria; eliminar pasos, clics, indicadores y contenedores que no aporten valor, reutilizando componentes y evitando consultas redundantes sin perder accesibilidad ni reglas de negocio.

**Regla global de secciones plegables:** todas comienzan cerradas al acceder a una pantalla. Solo se abren automáticamente ante errores de validación o flujos que requieran consultar o completar su contenido. Plegarlas conserva los datos introducidos y la tarea principal permanece visible.

**Ampliación permanente del Prompt 079.2.1:** aplicar minimalismo visual, funcional y arquitectónico a las experiencias pública, estudiantil, docente y administrativa. Antes de conservar o añadir una función, comprobar su valor educativo, duplicación, posibilidad de automatización, coherencia con la plataforma y comportamiento al crecer. No trasladar decisiones técnicas innecesarias al usuario ni reducir requisitos académicos, seguridad o integridad de datos por simplificar.

Antes de añadir o conservar una interfaz, ruta, componente o función, comprobar qué problema concreto resuelve, si es necesario, intuitivo y exigido por los requisitos académicos, si duplica algo existente y si puede resolverse de forma más sencilla o mostrarse solo cuando sea útil. Priorizar navegación simple, textos breves, jerarquía clara, acciones principales reconocibles, coherencia y composiciones específicas para escritorio, tablet y móvil. Reducir decoración, bordes, brillos y degradados innecesarios sin perder identidad, accesibilidad, seguridad ni funciones obligatorias. Las decisiones previas de diseño y planificación pueden revisarse con evidencia; el rediseño integral espera a la estabilización funcional y aprobación del propietario.
**Directriz permanente del Prompt 079.2.6 (Minimalismo funcional + identidad visual de ANATOMIX):** el minimalismo debe reducir elementos innecesarios, no eliminar la personalidad visual del producto. Combinar minimalismo funcional con la identidad propia de ANATOMIX: fondo azul oscuro con degradados violetas y cian visibles, líneas curvas y formas luminosas decorativas detrás del contenido, iluminación ambiental en esquinas y laterales, navbar superior diferenciado con su línea inferior característica, superficies azul marino con matices violetas, acentos violetas y cian, indicadores verticales característicos, efectos luminosos controlados, coherencia entre pantallas, accesibilidad y adaptación responsive. Implementar el fondo característico en el layout compartido de cada experiencia (aplicable también a los futuros rediseños administrativo, estudiantil y público), evitando fondos planos y apagados o excesos de neón.

**Directriz permanente del Prompt 079.3.2 (Notificaciones flotantes vs. mensajes persistentes):** las confirmaciones y notificaciones transitorias deben mostrarse mediante el sistema compartido de notificaciones flotantes (`NotificacionesProvider` / `useNotificaciones`), desaparecer automáticamente (4 s por defecto), permitir cierre manual y no alterar la distribución ni desplazar el contenido de las pantallas. Los mensajes que requieren una acción o contienen información imprescindible (errores de validación, requisitos pendientes, bloqueos, confirmaciones destructivas en modal, permisos, estados de carga, retroalimentación educativa y resultados académicos) deben permanecer visibles según su contexto. Aplica a todos los próximos incrementos y roles.

**Directriz permanente del Prompt 079.4.2 (Evaluación crítica UX y coherencia funcional):** antes de intervenir cualquier pantalla (Docente, Administrador, Estudiante o experiencia pública), evaluar críticamente su propósito, la necesidad real de cada elemento, coherencia funcional, lógica de navegación, reglas educativas/de negocio, persistencia real de configuraciones, consistencia entre pantallas, escalabilidad ante nuevos modelos anatómicos, seguridad, protección del historial académico, accesibilidad y responsive. No conservar controles, estados o etiquetas únicamente porque ya existan ni esperar a que el propietario detecte incoherencias: identificar problemas y proponer soluciones razonadas de forma proactiva, verificando dependencias y requisitos académicos obligatorios antes de eliminar o cambiar reglas.

**Directrices globales UX consolidadas (Prompt 079.4.7 — Docente, Administrador, Estudiante y experiencia pública):**
1. Evaluar funcionalmente toda pantalla antes de rediseñarla.
2. Los avisos temporales y confirmaciones usan notificaciones flotantes (`NotificacionesProvider` / `useNotificaciones`, 4 s, cierre manual, sin desplazar contenido).
3. Los errores que requieren corrección permanecen visibles en su contexto (junto al campo o dentro del modal).
4. Los modales usan mensajes breves, claros y legibles, sin recuadros redundantes.
5. Los nombres de recursos (actividades, cursos) se muestran sin comillas angulares innecesarias, destacados en negrita o línea propia.
6. Deshabilitado (`cursor: not-allowed`, sin spinner) y procesando (`aria-busy="true"`, `cursor: progress`) son estados estrictamente separados.
7. Las actividades vinculadas a uno o más cursos no se editan desde Mi biblioteca (candado en UI + bloqueo `409` en backend).
8. Las operaciones deben ofrecer recorridos directos para resolver conflictos (ej. renombrar dentro del mismo modal de guardado) sin pasos innecesarios.
9. Ninguna acción rechazada (publicación, avance, mutación) puede quedar sin una explicación comprensible; las validaciones se recalculan dinámicamente al cambiar el contenido y los controles equivalentes mantienen consistencia visual entre pasos y pantallas.
10. **Escalabilidad anatómica obligatoria (Prompt 079.4.9):** ANATOMIX es una plataforma multi-órgano; el ojo humano es únicamente el primer modelo disponible. Toda validación, mensaje, requisito educativo o flujo anatómico debe ser genérico por identificador persistente de modelo y catálogo dinámico, sin nombres de órganos codificados en la lógica (hardcoding) fuera de los componentes/recursos anatómicos específicos.
11. **Consistencia tipográfica de encabezados (Prompt 079.4.11 / 079.9.3.1):** los encabezados principales del mismo nivel jerárquico deben mantener exactamente la misma familia, tamaño, peso, interlineado, espaciado, color, márgenes, barra decorativa y estilo de subtítulo en toda ANATOMIX (Docente, Administrador y futuras experiencias), reutilizando `encabezado-docente.css` (`EncabezadoDocente` / `AdminEncabezado`) sin aproximaciones independientes y comprobando estilos computados.
12. **Ciclo de vida educativo de cursos y ampliaciones individuales (Prompt 079.4.11):** la duración en semanas fija un plazo general desde la primera publicación efectiva (`primera_publicacion_en` / `fecha_fin_general`), validado en el servidor sin reiniciarse al volver a borrador ni al restaurar. Al vencer, el curso pasa a `Finalizado` (nunca a papelera ni eliminación automática), conserva acceso de lectura, resultados y progreso para inscritos y bloquea nuevas inscripciones, invitaciones y nuevos intentos (permitiendo cerrar intentos iniciados válidamente dentro de su temporizador). Las ampliaciones de plazo son estrictamente individuales por inscripción, pueden solicitarse por el estudiante (sin duplicadas pendientes ni ampliación automática) y ser aprobadas, rechazadas o concedidas directamente por el docente propietario sin reiniciar intentos consumidos ni alterar otros estudiantes.
13. **Interacción estable, selectores buscables, editores visuales y fechas en español de Chile (Prompt 079.5.2 / 079.5.3):** (a) las animaciones nunca deben perjudicar la respuesta de los controles ni provocar desplazamientos horizontales (`scrollbar-gutter: stable`, `overflow-anchor: none`); (b) los selectores extensos deben ofrecer búsqueda, desplazamiento interno y apertura contenida dentro del viewport (`SelectorBuscable`); (c) los editores educativos deben usar herramientas visuales en lenguaje comprensible sin exponer HTML/Markdown ni etiquetas técnicas (`EditorEducativoVisual` + sanitización estricta); (d) el formato visual aprobado de fechas y horas es `DD/MM/AAAA` y **12 horas con AM/PM** (`hh:mm a. m.` / `p. m.`), ofreciendo edición manual por segmentos sincronizada con calendario y reloj visuales (`SelectorFechaHora`) y validación inmediata junto al campo, aplicándose progresivamente a futuros módulos.
14. **Protección académica, datos básicos editables y coherencia de cuenta (Prompt 079.7 / 079.7.1):** un curso con estudiantes inscritos, historial académico (incluso tras cancelar inscripciones) o `Finalizado` no puede regresar a borrador, enviarse a la papelera ni ser purgado automáticamente, y bloquea cambios en modelos anatómicos, prácticas, examen final y eliminación/sustitución de materiales o asociaciones anatómicas protegidas (`409 Conflict`, bloqueo pesimista `bloquearPorId`). En cursos publicados vigentes se permite modificar todos los datos básicos (nombre, descripción y duración en semanas, recalculando `fecha_fin_general` desde `primera_publicacion_en` sin reiniciar publicaciones, sin admitir fechas vencidas ni reducciones con intentos en curso y conservando ampliaciones individuales), añadir materiales/videos y editar su título/descripción. Las restricciones de negocio usan notificaciones flotantes ámbar (`useNotificaciones()`) reservando rojo para errores reales de ejecución. La cuenta docente usa `MenuUsuarioDocente`, `PerfilDocente` (sin botón Volver), `ModalMiSolicitudDocente` (`.axDocModal`) para docentes aprobados y cambio voluntario de contraseña (distinto de recuperación de contraseña olvidada), sin opciones simuladas.
15. **Autenticidad de datos en pantallas funcionales (Prompt 079.9.1.1):** toda información dinámica presentada por ANATOMIX debe proceder de fuentes auténticas y verificables del sistema (PostgreSQL, MongoDB o servicios backend legítimos). Los datos simulados quedan estrictamente limitados a pruebas automatizadas y prototipos identificados. Ninguna pantalla funcional podrá sustituir información ausente o errores de conexión por estadísticas, usuarios, acontecimientos o resultados inventados; los valores cero deben reflejar consultas exitosas y los errores deben mostrarse explícitamente con reintento cuando corresponda.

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
- Diseñar escritorio, tablet y móvil cuando el propietario lo solicite expresamente. El Prompt 076.3 autoriza implementar las vistas públicas según los frames originales de Figma y prevalece sobre la espera indicada para 076.2.
- No crear documentos de planificación adicionales.
- Actualizar documentación y bitácora únicamente al cerrar módulos importantes.
- Entregar informes breves, indicando cambios realizados, archivos afectados y limitaciones reales.
- Detenerse cuando termine la implementación solicitada.
- No hacer commit ni push sin autorización.

Mantener íntegramente la arquitectura aprobada, las restricciones de seguridad, la autorización por rol y propiedad, la integridad de datos y las funcionalidades existentes.

La identidad del usuario es permanente. Las experiencias educativa y docente permanecen separadas. El login determina el destino de navegación, sin conceder permisos adicionales. Todo cierre voluntario exitoso devuelve a la portada principal `/`, con independencia de roles, experiencia o ruta de origen.

Los indicadores de carga inicial aparecen solo si la operación se prolonga; las operaciones rápidas no deben producir mensajes fugaces. Mantener retroalimentación de mutaciones, errores y carga del modelo 3D sin rediseñar pantallas por esta regla.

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

Prioridad: PDF oficial y rúbrica del profesor > actualización V11 y decisiones aprobadas > prototipo Figma > skills y recomendaciones. Los anexos V10/V9 solo complementan lo no sustituido por V11. La documentación histórica de desarrollo (`REQUIREMENTS.md`, `ARCHITECTURE.md`, `DECISIONS.md` y bitácora IA) se conserva en el archivo histórico externo del proyecto; citar nombre de PDF y página física, contando desde 1. Ante contradicciones, documentarlas sin cambiar unilateralmente reglas funcionales.

## Arquitectura y organización

- Monorepo: `frontend/`, `backend/`, `assets/`, `infra/` y `.agents/skills/`.
- Stack aprobado: Java 21, Spring Boot 3.x, Maven Wrapper, React, TypeScript, Tailwind, React Hook Form, Three.js/React Three Fiber/Drei, PostgreSQL/JPA/Flyway, Spring Security, MongoDB y Docker Compose. Fijar versiones compatibles al iniciar cada proyecto; no actualizar de familia sin justificarlo.
- Backend: paquetes por capa `controller`, `dto`, `service` (interfaces), `service/impl`, `repository`, `entity`, `security`, `validation`, `exception`, `config`. Los controladores delegan en servicios; nunca inyectan repositorios. El negocio, permisos, puntuación y transacciones pertenecen a Spring.
- Frontend: `app` para router/proveedores, `features` por capacidad, `components` compartidos, `lib` para HTTP/utilidades y `types` para contratos. Separar escena 3D, selección y contenido educativo. No publicar GLB protegidos en `public/`.
- No exponer entidades JPA en JSON. Usar DTO, Bean Validation, `ProblemDetail`, mensajes en español y OpenAPI con springdoc. Listados con búsqueda, filtros, `Pageable` y orden; evitar N+1 y SQL nativo injustificado.
- Mantener las 22 entidades de V11 como inventario conceptual. **Decisión posterior aprobada:** `Usuario` permanente con roles/perfiles; herencia `JOINED` en `RecursoEducativo`→Actividad/Ficha asignada. Consultar el esquema Flyway vigente (`backend/src/main/resources/db/migration/`) y los contratos OpenAPI/DTO implementados. No crear tablas para pantallas o variables de Figma.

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

Figma oficial: <https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX-%C2%B7-Prototipo-UX-UI-V1-%C2%B7-Desktop---M%C3%B3vil?node-id=3-2&t=dg39LhaA68KPAAmR-1>. Usar MCP para consultar nodos y capturas; editar solo por petición expresa. No confundir capas ocultas, imágenes o variables demo con funciones reales.

Context7 sirve para verificar APIs y compatibilidad antes de cambios dependientes de versiones; usar documentación primaria si no basta y registrar limitaciones. Playwright sirve para comprobar interfaces reales cuando existan; una exploración MCP no sustituye pruebas persistentes ni pruebas físicas de WebXR.

## Calidad y entrega

Preservar fondo azul oscuro, violetas/cian, tipografía de la referencia, bordes redondeados y anatomía realista. HTML semántico, teclado, foco visible, etiquetas, errores junto al campo y modales accesibles; proporcionar alternativa textual a la selección 3D. El modelo anatómico activo `ANATOMIX Eye V1 1.1.0-review` se distribuye fuera de `frontend/public/` según [LICENCIAS_Y_ATRIBUCIONES.md](LICENCIAS_Y_ATRIBUCIONES.md) y [assets/models/eye-v1/ATTRIBUTION_AND_LICENSE.txt](assets/models/eye-v1/ATTRIBUTION_AND_LICENSE.txt), manteniendo licencias y atribuciones separadas.

Validar en cliente y servidor, conservar entradas inválidas y mostrar resultado de cada operación. Proteger integridad con restricciones de BD además de validación.

Pruebas: JUnit/Mockito, integración HTTP/seguridad/persistencia con Testcontainers, Vitest/Testing Library y Playwright según el cambio. Meta individual: JaCoCo ≥50 % en servicios y Lighthouse móvil ≥80 en accesibilidad y buenas prácticas. Usar Maven Wrapper en Windows (`.\mvnw.cmd verify` desde backend) cuando exista; ejecutar comprobaciones proporcionadas al cambio.

Antes de editar, revisar Git y proteger trabajo existente. No borrar archivos ajenos ni revertir cambios del usuario. Conventional Commits cuando se autoricen commits; preservar historial real distribuido en tres semanas por parte. No fabricar fechas, entrevistas, pruebas, resultados, avances ni registros de IA. Push, publicación y cambios remotos requieren estar dentro del encargo. Nunca incluir secretos o artefactos de compilación.

Actualizar documentación, trazabilidad, estado y la bitácora IA (conservada en el archivo histórico externo) con actividades comprobables. La entrega académica requiere informe formal, fuentes APA 7 y evidencias reales; estos Markdown no reemplazan el informe. Una tarea termina cuando satisface sus criterios, se verificó lo aplicable, se revisó el diff y se informaron fallos y límites. WebXR es experimental y MediaPipe futuro, fuera del MVP.

## Densidad visual y dimensiones

Toda nueva pantalla de ANATOMIX debe utilizar dimensiones compactas, coherentes con las interfaces aprobadas. Priorizar 1440×900 y 1366×768 al 100 % de zoom. Evitar tarjetas sobredimensionadas, encabezados gigantes, botones innecesariamente grandes, información repetitiva y espacios verticales excesivos. Utilizar componentes reutilizables, desplegables y divulgación progresiva. No aplicar zoom CSS, transform: scale ni recortar contenido artificialmente para evitar desplazamientos. Conservar accesibilidad y futura adaptación móvil. Aplicar en incrementos posteriores sin modificar retroactivamente pantallas aprobadas.

## Diseño adaptativo móvil

La experiencia móvil debe ser deliberadamente más limpia, minimalista y compacta que la de escritorio. Diseñar la composición según la tarea, el espacio útil, la jerarquía visual y la facilidad de interacción de cada dispositivo; la equivalencia exigida es funcional, no de composición ni de cantidad de contenido visible a la vez.

Reducir textos promocionales, decoración, resplandores excesivos, contenedores redundantes y acciones secundarias siempre visibles. Mostrar lo necesario para la tarea actual y dejar el contenido complementario accesible bajo demanda mediante menús, paneles desplegables o diálogos. Conservar la identidad visual, la accesibilidad y todas las funciones. Tablet puede requerir una composición propia. El desplazamiento vertical es válido para contenido necesario; la ausencia de desbordamiento horizontal, por sí sola, no acredita calidad visual. Revisar también densidad, legibilidad, equilibrio, prioridad de acciones y contenido visible inicialmente.

**Decisión posterior del propietario (Prompt 076.3):** las propuestas visuales rechazadas de 076.2 (`UX_UI_STRATEGY.md`, archivado externamente) no son referencia de implementación. El prototipo original de Figma es la referencia visual principal para escritorio y móvil. Reproducir el frame correspondiente, conservar las funciones aprobadas después del prototipo y documentar las adaptaciones necesarias. En tablet, interpolar las referencias móvil y escritorio sin crear otra dirección estética. La matriz histórica de frames y rutas (`FIGMA_ROUTE_MATRIX_076_3.csv`, archivada externamente) registra la correspondencia y sus límites. El Prompt 076 se consolida localmente en 076.8 con aceptación visual provisional; la revisión estética definitiva queda para el rediseño integral y no bloquea 077.

## Estado de entrega

Las decisiones principales de arquitectura, persistencia políglota (PostgreSQL + MongoDB), seguridad y distribución del modelo Eye V1 están implementadas y documentadas en [README.md](README.md) y [LICENCIAS_Y_ATRIBUCIONES.md](LICENCIAS_Y_ATRIBUCIONES.md) (con registros históricos y bitácora IA preservados en el archivo histórico externo). WebXR continúa experimental y MediaPipe fuera del MVP.
