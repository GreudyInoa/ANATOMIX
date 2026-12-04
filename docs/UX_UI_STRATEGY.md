# Estrategia UX/UI integral — Prompt 076.2

**Prioridad vigente 076.4:** proteger el escritorio original de `f453cb3`; usar Figma especialmente para móvil y adaptar tablet sin regresiones de escritorio. La jerarquía 076.3 queda sustituida; la galería 076.2 sigue rechazada.

**Estado tras Prompt 076.3:** propuestas visuales rechazadas por el propietario. Este documento y el [comparador visual de 12 propuestas](../design/ux-ui-076.2/index.html) se conservan solo como evidencia histórica y **no deben usarse como referencia de diseño**. La decisión vigente exige reproducir los frames originales de Figma. Los diagnósticos no verificados en vivo siguen siendo hipótesis, no defectos confirmados del producto actual.

## 1. Evidencia y alcance real

- **Código actual:** `frontend/src/app/App.tsx`, `router.tsx`, áreas `features/*`, componentes y CSS relevantes. Se revisaron `AGENTS.md`, `DECISIONS.md`, `FRONTEND_AUDIT.md`, `FRONTEND_REDESIGN_PLAN.md`, `CODE_QUALITY.md`, `EVA3_VALIDATION.md`, `REQUIREMENTS.md` y `API_CONTRACTS.md`; estos últimos fijan límites funcionales, no dan aprobación visual.
- **Guías locales aplicadas:** `anatomix-frontend`, `anatomix-figma`, `anatomix-testing`, `anatomix-code-review` y `anatomix-3d`. Se actualizaron solo sus criterios pertinentes para futuras etapas.
- **Evidencia renderizada anterior:** `output/prompt-076.1/` para vistas públicas a 360×800, 768×1024 y 1280×800; `output/prompt-074/` para muestras de estudiante, docente y administración a 360 px. Las capturas 074 son históricas y no demuestran el estado actual después de cambios locales.
- **Figma consultado mediante MCP, solo lectura:** archivo `L97lgJecBmppXw7ThA23RX`, páginas `3:2` y `4:2`; capturas de escritorio `3:57` (explorador), `569:1020` (mis cursos), `583:839` (docente), `13:114` (administración) y móvil `1226:575` (explorador), `1659:3968` (docente), `1618:3219` (solicitudes). Metadatos de ambas páginas permitieron localizar los estados de portada, catálogo, acceso, apuntes, cursos, actividades y errores. Las capas ocultas no se tratan como diseño visible.
- **Comprobación en vivo 076.2:** se abrió con Playwright CLI la galería local y se revisó su primera composición. El MCP específico de Playwright no estaba disponible; se usó el CLI instalado. La demo completa **no se pudo iniciar**: Docker Engine no está activo y no existe `infra/.env.app.demo` local. No se inició sesión ni se inspeccionaron en vivo los cuatro perfiles, ni se repitieron mediciones de 360×800, 768×1024 y 1280×800 en la aplicación actual. Las conclusiones sobre áreas privadas son diagnóstico de código, Figma y capturas históricas, sujeto a verificación.

**Criterio de lectura:** `H` = defecto visible en captura histórica; `C` = inferencia comprobable por código o estado de ruta; `F` = referencia observada en Figma; `P` = propuesta. Prioridad `P0` bloquea tarea o función esencial, `P1` afecta jerarquía/uso móvil, `P2` refinamiento. `P0` y `P1` de 074 requieren reconfirmación en demo actual. La ausencia de overflow no se usa como prueba de calidad visual.

## 2. Diagnóstico transversal

La aplicación conserva una identidad reconocible y operaciones funcionales, pero presenta exceso de contenedores y bordes con el mismo peso visual. En móvil, varias pantallas dejan la tarea principal debajo de navegación, títulos, KPI o filtros. El explorador coloca la lista antes del modelo; el panel administrativo histórico mantiene una barra lateral que consume casi todo el ancho. En la portada y el catálogo corregidos en 076.1 el contenido ya no se corta, pero el espacio útil y la jerarquía siguen sin satisfacer al propietario. El catálogo móvil dedica gran parte del primer pliegue a una sola tarjeta y controles de carrusel para unidades aún no disponibles. En formularios largos se mezclan ayuda, estado técnico y acción principal. El problema principal es decidir qué necesita ver el usuario *ahora* y dónde encontrar el resto.

No conviene eliminar actividades, resultados, filtros, contenidos anatómicos ni controles del profesor para ganar espacio. Cada área necesita acceso progresivo a esas funciones, con un destino y estado claros.

## 3. Inventario y diagnóstico por pantalla

Cada fila registra la tarea/acción principal, la información imprescindible y la complementaria o decorativa, un problema y su prioridad. `Bajo demanda` significa acceso visible y operable mediante menú, panel, sección o diálogo; no supresión de la función. Los riesgos comunes son foco perdido al abrir paneles, objetivos táctiles pequeños, contraste insuficiente y estados anunciados solo por color. Dependencias transversales: navegación por experiencia, estados de carga/error, componente de diálogo, filtros y confirmación.

### Público y acceso

| Ruta/estado · evidencia | Tarea y acción primaria | Imprescindible / bajo demanda | Problema y dirección por dispositivo |
|---|---|---|---|
| `/` · H/F | Entender valor y explorar | Promesa breve, figura, CTA / explicación y adornos | **P1:** 076.1 mantiene titular y figura extensos; móvil pide CTA temprano y luz contenida. Tablet puede dividir imagen y texto; escritorio conserva inmersión. |
| `/catalogo` · H/F | Elegir unidad; explorar ojo | Ojo disponible, estado y CTA / futuras unidades | **P1:** carrusel móvil y hueco inferior compiten con unidad única; lista disponible primero, futuras plegadas. Escritorio puede conservar carrusel si comunica estados. |
| `/como-funciona` · H/C | Comprender uso; reproducir demo | Pasos y video / texto adicional | **P2:** revisar longitud y peso del video en móvil; evitar cabecera y bloque introductorio repetidos. |
| `/login` · H/F | Entrar | Experiencia elegida, correo, clave, error / promoción | **P1:** reducir espacio introductorio; campos y acción en primer recorrido. Conservar retorno contextual interno seguro y selector docente/estudiante. |
| `/registro` · H/F | Crear cuenta estudiante | Campos, reglas de clave, error y CTA / explicación larga | **P1:** mostrar validación junto a campo; registro docente no debe conceder rol. Móvil de una columna; escritorio puede incluir contexto visual. |
| Acceso requerido · H/F | Elegir inicio de sesión o regreso | Motivo, ruta segura, CTA / ilustración | **P1:** hacer explícito el destino y la posibilidad de volver; foco al mensaje. |
| Sesión expirada · C | Reingresar y recuperar contexto | Motivo, CTA, retorno válido / detalles técnicos | **P1:** validar estado `expiracion` de login y evitar bucles o pérdida del trabajo no guardado. Sin captura en vivo. |
| Acceso denegado (403) · C/F | Volver a sección autorizada | Motivo legible y salida / códigos internos | **P1:** no prometer acceso; diferencia entre sin permiso y no encontrado. Sin captura en vivo actual. |
| 404 / `/500` · H/C/F | Recuperarse; volver | Mensaje corto, navegación segura / ilustración | **P2:** acciones coherentes entre tamaños; error de API debe preservar contexto cuando sea posible. |

### Exploración anatómica

| Vista/estado · evidencia | Tarea y acción primaria | Imprescindible / bajo demanda | Problema y dirección por dispositivo |
|---|---|---|---|
| `/explorador/ojo` inicial · H/F | Observar modelo; seleccionar | Visor real, instrucción y controles básicos / ayuda y VR | **P0:** en 074 móvil la lista precedía al visor. Proponer visor primero y panel inferior; confirmar con GLB real. Escritorio: visor central y panel lateral. |
| Categorías y lista de 17 estructuras · C/F | Seleccionar por nombre | Lista textual accesible, selección / grupos cerrados | **P1:** mantener alternativa de teclado y lectores; panel inferior móvil con búsqueda o categorías si la longitud lo exige. No limitar a chips de ejemplo de la maqueta. |
| Estructura seleccionada / contexto · C/F | Leer función y explorar | Nombre correcto y función / datos, enfermedades, videos | **P1:** sincronizar selección de malla y lista; no atribuir patologías generales a una estructura específica. Tablet: visor y ficha alternable. |
| Controles de vista, capas, separación, ampliación y VR · C/F | Manipular modelo | Girar/zoom/restablecer; controles válidos según modelo / opciones avanzadas | **P1:** agrupar controles secundarios; no sugerir separación/capas cuando GLB no lo soporte. VR continúa experimental. |
| Video contextual / apuntes contextuales · C/F | Ver recurso o anotar | Recurso vinculado y acción accesible / detalles complementarios | **P1:** panel o diálogo sin tapar permanentemente el visor; conservar autorización sobre notas y medios. |
| Carga, error, sin WebXR y alternativa textual · C | Entender estado y continuar | Indicador, reintento y lista textual / diagnóstico | **P0:** validar sin GLB, sin WebXR y con fallo Mongo `503`; la maqueta visual no demuestra estos casos. |

### Estudiante

| Ruta/estado · evidencia | Tarea y acción primaria | Imprescindible / bajo demanda | Problema y dirección por dispositivo |
|---|---|---|---|
| `/mis-cursos` · H/F | Continuar curso | Curso, progreso y siguiente paso / filtros y código | **P1:** priorizar continuidad sobre formulario de unión; invitar/unirse mediante acción reconocible. |
| `/unirse` y `/unirse/:codigo` · C | Validar invitación; inscribirse | Curso, vigencia, CTA y error / explicación | **P1:** distinguir código inválido, revocado, límite y curso no disponible; no revelar cursos privados indebidos. |
| `/cursos/:id` resumen · H/F | Ubicar siguiente actividad | Progreso, siguiente tarea / resto de módulos | **P1:** seis pestañas y múltiples métricas compiten; móvil con secciones compactas y estado. Tablet dos columnas. |
| Curso: modelos, materiales y videos · C/F | Consultar contenidos | Recurso, tipo y acceso / metadatos | **P1:** agrupar por tarea con descarga autorizada; no convertir contenido completo en miniaturas opacas. |
| Curso: fichas asignadas · C | Leer ficha propia | Título, contenido, estado / historial | **P0:** conservar titular estudiante y docente actor; no abrir apuntes privados. UX de solo lectura clara. |
| `/cursos/:id/practica` y ruta legada `/practicas/:actividadId` · C/F | Responder y recibir retroalimentación | Pregunta, opciones, progreso y guardar / ayuda | **P1:** una pregunta por foco móvil; ruta legada redirige a práctica unificada. No revelar clave antes de responder. |
| `/cursos/:id/examen` y resultados · C/F | Completar/reanudar evaluación | Pregunta, tiempo de servidor, intentos, entrega / detalles | **P0:** temporizador y confirmación visibles sin tapar respuestas; resultado legible y puntaje del backend. |
| `/actividades`, `/actividades/:id` · C/F | Elegir/resolver actividad general | Título, estado y pregunta / filtros | **P1:** distinguir listado y runner; una actividad publicada requiere sesión. |
| `/apuntes` lista/editor/papelera · H/F | Buscar, crear, editar, restaurar | Notas y acción nueva / categorías y papelera | **P1:** demasiados filtros y bordes sobre lista. Editor móvil de pantalla completa; preservar `null` = «Sin categoría», conflictos `409` y contenido ingresado. |
| `/perfil` · C/F | Revisar/editar cuenta | Identidad, edición y clave / preferencias no disponibles | **P2:** distinguir disponible de referencia Figma; no prometer eliminación/privacidad que D17 no implementó. |

### Docente

| Ruta/estado · evidencia | Tarea y acción primaria | Imprescindible / bajo demanda | Problema y dirección por dispositivo |
|---|---|---|---|
| `/docente` general · C/F | Continuar enseñanza | Cursos/actividades y acciones / bienvenida, métricas | **P1:** bienvenida y actividad reciente estática consumen área; mostrar curso activo y tareas reales. |
| `/docente/solicitud`, `/solicitar-docencia` · C/F | Solicitar rol o consultar estado | Estado, formulario, comprobante / guía | **P1:** evitar confundir solicitud con permiso ya otorgado; errores junto a campo y estado pendiente persistente. |
| `/docente/cursos` · H/F | Encontrar, crear, editar, publicar | Lista, estado, CTA / filtros, estadísticas | **P1:** tarjetas y acciones densas; móvil con filas y menú de acciones; escritorio con tabla/lista según volumen. |
| Wizard paso 1 datos básicos · H/F | Crear borrador | Nombre, duración, guardar/siguiente / privacidad explicada | **P1:** el resumen técnico de pasos empuja campos y CTA; una etapa por foco móvil, guardado claro. |
| Wizard paso 2 anatomía · C/F | Vincular modelo/estructuras | Selección real y compatibilidad / modelos futuros | **P0:** no sugerir anatomía no disponible ni modificar `meshKeys`/Eye V1. |
| Wizard paso 3 materiales/videos · C/F | Asociar recursos | Tipo, archivo/enlace, estado / metadatos | **P1:** separar subida de archivo de enlace, validar origen/licencia; resumen bajo demanda. |
| Wizard paso 4 prácticas/preguntas · C/F | Configurar evaluación | Actividad, preguntas y validación / ayuda | **P0:** CRUD docente completo en 360 px. Modales de pregunta necesitan foco, lectura y acciones sin recorte. |
| Wizard paso 5 examen final · C/F | Definir evaluación | Preguntas, tiempo, intentos y aprobación / ayuda | **P0:** conservar reglas de servidor; editor paso a paso en móvil sin esconder configuración crítica. |
| `/docente/actividades` biblioteca/editor/preview · H/C | Buscar y gestionar actividades | Estado, título, nueva actividad / filtros y acciones | **P0:** captura 074 registró overflow; revalidar. Preguntas y vista previa deben seguir editables en móvil. |
| `/docente/estudiantes`, fichas · H/C | Consultar progreso/asignar ficha | Estudiante, curso, progreso, acción / historial y filtros | **P0:** captura 074 mostró contenido recortado; filas adaptables. Titular y actor deben diferenciarse. |
| `/docente/cursos/:id/participantes` · C/F | Revisar estudiantes/resultados | Identidad sintética, progreso / detalle | **P1:** tabla a lista móvil; evitar mostrar datos fuera del curso propio. |
| `/docente/cursos/:id/invitar` · C/F | Compartir invitación | Código, vigencia, copiar/regenerar / ayuda | **P1:** confirmación clara para regenerar; no publicar código en capturas finales. |
| `/docente/papelera` · H/F | Restaurar curso | Curso, plazo/estado y acción / detalles | **P0:** overflow histórico; lista móvil y confirmación sin alterar D18. |
| `/docente/perfil` · C/F | Editar cuenta | Identidad y campos / preferencias | **P2:** reutilizar perfil, conservar experiencia separada. |

### Administración

| Ruta/estado · evidencia | Tarea y acción primaria | Imprescindible / bajo demanda | Problema y dirección por dispositivo |
|---|---|---|---|
| `/admin` general · H/F | Priorizar pendientes | Solicitudes, accesos operativos / KPI secundarios | **P0:** sidebar 074 ocupaba casi todo el móvil. Menú compacto, solicitudes visibles; no dar apariencia operativa a placeholders. |
| `/admin/solicitudes` lista/detalle/decisión · H/F | Resolver solicitud | Estado, comprobante autorizado, motivo, decisión / historial | **P0:** listado y modal densos; tarjetas/listas compactas y diálogo con foco, validación y confirmación. |
| `/admin/usuarios` · H/C | Consultar roles y cuentas | Identidad mínima, estado, detalle / filtros | **P1:** tabla histórica recortada; tarjetas/filas en móvil y tabla en escritorio. No introducir elevación de roles desde la UI. |
| `/admin/auditoria` · H/C | Localizar evento | Actor, fecha, recurso, acción / detalle técnico | **P1:** filtros y tabla ocupan ancho; filtros desplegables y resumen por evento. |
| `/admin/catalogo` · C/F | Revisar catálogo | Unidad/modelo/estructura / metadatos | **P1:** árbol o lista compacta; no confundir catálogo de API con edición arbitraria de anatomía. |
| `/admin/actividades` · C/F | Futuro CRUD de actividad | **Placeholder actual** / referencia Figma AG02 y estados | **P0 funcional pendiente:** backend existe, UI no conectada. Propuesta de patrón, sin implementar en 076.2. |
| `/admin/videos` · C/F | Futuro CRUD de video | **Placeholder actual** / referencia Figma AG08 | **P0 funcional pendiente:** no presentar botón de gestión como operativo. |
| `/admin/papelera` · C/F | Futuro restaurar contenido | **Placeholder actual** / referencia Figma AG31 | **P0 funcional pendiente:** conservar transiciones y `409` futuros. |
| `/admin/perfil` · C | Gestionar cuenta | Identidad, edición y clave / preferencias | **P2:** mismo patrón de perfil con contexto administrativo, sin mezclar navegación docente. |

## 4. Composición por dispositivo

| Ancho | Composición propuesta | Regla de prioridad |
|---|---|---|
| 320 px | Columna única, 16 px laterales como referencia inicial; cabecera compacta, controles de ≥44 px, tipografía y nombres sin truncar acción. | Mostrar tarea y CTA; paneles inferiores con altura/scroll limitados y cierre accesible. Revisar teclado virtual. |
| 360–430 px | Columna única con navegación contextual breve, curso/actividad prioritario y listas sin marco duplicado. | Visor 3D visible antes de la lista; formularios con una acción principal; filtros y acciones de fila bajo demanda. |
| Tablet 768–1023 px | Dos columnas solo cuando la tarea se beneficia: visor + ficha, lista + detalle, contenido + herramientas. | No ampliar artificialmente tarjetas móviles ni conservar sidebar fijo estrecho. |
| Escritorio 1024–1439 px | Área de trabajo con navegación persistente cuando sea útil, panel de contexto y densidad moderada. | Diseñar para 1280×800 y 1366×768 al 100 %; acción y contenido visible sin gigantismo. |
| Escritorio amplio ≥1440 px | Ancho máximo de lectura y distribución equilibrada; visor puede expandirse. | Espacio negativo intencional, no bloques vacíos creados por anchos rígidos. |

La equivalencia entre dispositivos es funcional. Una barra inferior solo se considera en áreas con tres destinos frecuentes; el acceso docente/admin requiere validación de rutas y prioridades antes de adoptarla. En escritorio las secciones complejas pueden permanecer simultáneas; en móvil se ordenan por tarea, con contenido secundario recuperable.

## 5. Sistema visual propuesto, no aprobado

| Elemento | Regla propuesta |
|---|---|
| Color | Fondo azul oscuro e isotipo existentes; violeta para acción primaria/selección, cian para foco/información anatómica. Reservar rojo/ámbar/verde para estados. Comprobar contraste real. |
| Tipografía | Conservar Inter. Escala sugerida: 12–14 px apoyo, 14–16 px cuerpo, 20–26 px títulos móviles y 28–36 px títulos principales de escritorio. Texto funcional antes que eslogan. |
| Espaciado | Base 4 px, ritmo 8/12/16/24/32; 16–20 px laterales en móvil. Variar por densidad de tarea; no fijar alturas que corten texto. |
| Superficies | Una superficie principal por grupo funcional; filas simples para listados. Bordes de 1 px y radios ~10–16 px; brillo solo para estado/acción especial. Evitar tarjeta dentro de tarjeta. |
| Acciones | Primaria única por contexto, secundaria con contorno o texto, destructiva con confirmación. Estados hover/foco/activo/disabled/cargando claros sin depender solo de color. |
| Formularios | Etiqueta persistente, ayuda breve, error junto al campo, valores preservados, respuesta de guardado y conflictos. Wizard docente con progreso, guardado y salida claros. |
| Listados/tablas | Escritorio: tabla si facilita comparar columnas. Móvil: fila o tarjeta compacta con 2–3 datos esenciales y menú por elemento. Búsqueda visible cuando es frecuente; filtros en divulgación. Paginación con estado y controles legibles. |
| Navegación | Contexto de experiencia visible; cabecera compacta; destinos frecuentes persistentes cuando se justifique. Menú/drawer con foco, Escape, retorno y cierre. |
| Diálogos y paneles | Diálogo para decisiones/edición breve; pantalla completa móvil para editor largo; panel inferior para anatomía contextual. `aria-modal`, foco inicial/retorno, scroll interno y salida explícita. |
| Estados | Vacío con siguiente acción, carga con reserva de espacio, error con reintento si procede, confirmación de acción, suspensión de sesión con retorno seguro. Mantener mensajes en español. |

Las maquetas usan imágenes WebP existentes como material ilustrativo. La imagen del ojo de catálogo **no representa la escena GLB real**; la aceptación del explorador exige revisar mallas, selección y accesibilidad en la aplicación.

## 6. Comparación visual y decisiones solicitadas

La galería local permite poner a la vista capturas previas y propuestas de **portada, catálogo, acceso, navegación, explorador, mis cursos, detalle, apuntes, docente general, wizard docente, admin general y solicitudes administrativas**. Su selector 320/390/768/1280 ajusta el ancho del lienzo propuesto; es exploración de composición, no prueba responsive del producto. Las capturas de áreas privadas son de 074 y pueden diferir del árbol local actual. En cada lámina se indica qué conservar, reducir o desplazar bajo demanda.

**Pedir aprobación de dirección antes de implementar:** (1) catálogo móvil como lista en vez de carrusel; (2) navegación inferior contextual; (3) visor primero y panel anatómico inferior; (4) curso estudiantil orientado al siguiente paso; (5) wizard docente una etapa por pantalla; (6) admin móvil con lista/tarjetas y menú; (7) nueva escala de densidad, brillo y superficies. Son propuestas; Figma permanece intacto. Las pantallas y funciones de escritorio aprobadas se contrastarán visualmente durante cada incremento.

## 7. Incrementos posteriores y criterios de aceptación

Mantener numeración. **076.2 termina con diagnóstico y propuesta. 076 permanece abierto** hasta aprobación visual y corrección de shell/público. `077` empieza después y se ocupa de estudiante/explorador; `078` de docente; `079` de admin; `080` de regresión integral. Dependencias: tokens y navegación → estados, formularios y paneles compartidos → áreas por rol → validación completa. No unir tres áreas en un rediseño masivo.

1. **076, revisión aprobada:** fijar patrón de cabecera, navegación, acciones, superficie, diálogo, estado y responsive público. Comparar 320/360/390/768/1280/1366/1440, teclado/foco, contenido del primer pliegue y tareas; conservar checks técnicos previos. No cerrar sin revisión del propietario.
2. **077, estudiante y 3D:** rutas de curso, actividades, apuntes, perfil y explorador; verificar GLB protegido, 17 estructuras, selección lista/malla, fallback textual, carga/error, videos y funcionalidad de examen. Vitest dirigido + Playwright demo por viewport. La geometría y licencias no cambian.
3. **078, docente:** cursos, wizard completo, preguntas, prácticas, exámenes, estudiantes/fichas, materiales, invitaciones, papelera y solicitud. CRUD móvil 360×800 completo con resultados y errores. Pruebas dirigidas y demo por rol/propiedad.
4. **079, administración:** reorganizar panel, solicitudes, usuarios, auditoría y catálogo; después implementar los tres módulos hoy placeholder con sus contratos existentes. Probar autorización, estados, `409`, restauración y trazabilidad en demo. Ningún placeholder se declara completo antes de ello.
5. **080, cierre:** comprobar rutas y estados con cuatro perfiles sintéticos a 360×800, 768×1024, 1280×800 y 1440×900; completar checks técnicos y Lighthouse según plan existente. Medir jerarquía, tarea, accesibilidad y funcionalidad además de overflow. Registrar limitaciones de WebXR físico.

**Puerta previa a implementación:** levantar demo aislada con credenciales suministradas fuera de Git, volver a inspeccionar los cuatro perfiles y comparar capturas actuales con la galería y Figma. No inventar resultados ni publicar datos de ejemplo sensibles. La decisión visual del propietario debe quedar registrada antes de modificar composición productiva.

## 8. Protección funcional

Mantener contratos REST, autorización por rol y propiedad, identidad permanente, retorno contextual seguro, sesión y CSRF, cookies HttpOnly, validación, cálculo de puntaje del backend, auditoría, Flyway `V1–V16`, persistencia y Eye V1 con sus geometrías, texturas, materiales, identificadores, licencias y atribuciones. La divulgación progresiva debe conservar acceso efectivo a todos los controles. Reutilizar cliente HTTP modular, tipos por dominio, carga diferida, WebP, tokens y componentes accesibles válidos de 075–076.1. No añadir dependencias para estas propuestas.
