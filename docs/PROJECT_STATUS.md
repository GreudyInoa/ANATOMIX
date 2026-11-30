# Estado real del proyecto

## Prompt 054 · MongoDB `evento_exploracion` y fichas educativas asignadas · 29-11-2026

- **Infraestructura MongoDB autenticada (`infra/compose.yaml` + `infra/init-mongo.js`):** servicio `mongodb` (`mongo:8.0`) añadido a `anatomix-i12` en `127.0.0.1:57017:27017`, con volumen persistente `mongodb_data`, healthcheck real mediante `mongosh` y usuario de aplicación de privilegio mínimo `anatomix_mongo_app` (`readWrite` únicamente sobre la base `anatomix`), sin tocar `anatomix-i12-postgres-1` (`127.0.0.1:55432`) ni contenedores externos. Variables añadidas en `infra/.env.example`: `ANATOMIX_MONGO_PORT`, `ANATOMIX_MONGO_DB`, `ANATOMIX_MONGO_AUTH_DB`, `ANATOMIX_MONGO_ROOT_USER`, `ANATOMIX_MONGO_ROOT_PASSWORD`, `ANATOMIX_MONGO_USER`, `ANATOMIX_MONGO_APP_PASSWORD`, `ANATOMIX_MONGO_CONNECT_TIMEOUT_MS`, `ANATOMIX_MONGO_SOCKET_TIMEOUT_MS`, `ANATOMIX_MONGO_SELECTION_TIMEOUT_MS` y `ANATOMIX_MONGO_TLS` (`true` por defecto en `application-prod.properties`).
- **Persistencia documental desacoplada (`evento_exploracion`):** separación estricta `@EnableJpaRepositories` / `@EnableMongoRepositories`, `auto-index-creation=false` con aseguramiento controlado e índices reales verificados en MongoDB (`ux_evento_exploracion_evento_id`, `ix_evento_exploracion_unidad_fecha`, `ix_evento_exploracion_usuario_fecha`, `ix_evento_exploracion_sesion_fecha`). `POST /api/exploracion/eventos` registra únicamente eventos reales autenticados del visor 3D con `usuarioId` derivado en servidor, `sesionExploracionId` no sensible, deduplicación por `eventoId`, limitador de frecuencia y lista blanca estricta de metadatos. Ante indisponibilidad de MongoDB responde `503 Service Unavailable` (`ProblemDetail` `SERVICIO_DOCUMENTAL_NO_DISPONIBLE`); el explorador 3D continúa operativo sin redirigir a `/500` y muestra como máximo un aviso discreto por periodo de indisponibilidad.
- **Fichas educativas asignadas (Flyway `V15__fichas_asignadas.sql`):** entidad `FichaAsignada` heredando `JOINED` de `RecursoEducativo` (`tipo = 'FICHA_ASIGNADA'`) y bitácora `auditoria_ficha_asignada`. Distingue explícitamente `docenteId` (creador/actor) de `titularUsuarioId` (estudiante inscrito destinatario), sin mezclarse con `ApuntePersonal` ni alterar el cálculo de progreso del curso. Incluye segunda anotación personalizada Bean Validation `@ContenidoEducativoValido` (junto a `@ClaveValida`), sanitización HTML en servidor, control optimista `@Version` (`409`), baja lógica a papelera exclusiva de fichas y restauración estrictamente a `BORRADOR`. Integrada en `PurgaPapeleraServiceImpl` manteniendo `anatomix.papelera.purga-habilitada=false`.
- **Interfaz docente y estudiantil:** gestión docente compacta integrada dentro del modal `Ver detalle` de `Estudiantes` (`FichasAsignadasSeccion`) sin añadir entradas al menú lateral; consulta estudiantil de solo lectura en `Fichas asignadas` dentro del curso privado (`CursoEstudianteVista`), mostrando únicamente fichas `PUBLICADA` dirigidas al estudiante autenticado.
- **Verificación ejecutada:** `mvnw.cmd test "-Dtest=FichasYMongoEva2Tests,ModeloOjoTests"` aprobó 3/3 pruebas integrales sobre Testcontainers (`postgres:17.12-alpine` + `mongo:8.0`), cubriendo los 15 escenarios obligatorios de CRUD, permisos cruzados, validaciones, conflicto `@Version`, persistencia/índices MongoDB y pausa/recuperación real del contenedor documental; migración `V15` aplicada limpiamente en PostgreSQL local; comprobación en vivo de detención y restablecimiento de `anatomix-i12-mongodb-1` con `/api/estado` y frontend en `200`; `npm run build` (`tsc --noEmit && vite build`) aprobado sin errores. Limitaciones pendientes fuera de alcance: suite completa de regresión, auditoría móvil física y purga D18 mantenida desactivada por instrucción expresa.

## Prompts 038–041 · Cierre integral panel docente EVA2 · 28-11-2026

Implementado sin ejecución de terminal, compilación, suites ni purga (pendientes de revisión y validación por Codex):

- **Estudiantes (`/docente/estudiantes`):** módulo docente conectado a `GET /api/docente/estudiantes`, `GET /api/docente/estudiantes/{inscripcionId}` y `PATCH /api/docente/estudiantes/{inscripcionId}/estado`, reutilizando `InscripcionCurso`, `Usuario`, `Curso`, `CursoActividad`, `Actividad` e `IntentoActividad`. Muestra métricas reales (estudiantes únicos claramente distinguidos de inscripciones activas, cursos activos y aprobados), búsqueda/filtros, tabla paginada, progreso y examen real (o `Sin actividad registrada` / `No disponible`), modal de detalle y gestión acotada solo al estado de inscripción con `@Version` y propiedad estricta.
- **Papelera y purga definitiva D18 (`/docente/papelera`):** vista fiel con banner de 7 días, búsqueda, orden, conteo regresivo en días/horas/minutos, alerta próxima (< 24 h) y rechazo de restauración vencida (> 168 h) tanto en UI como en backend (`CursoServiceImpl.restaurar` con bloqueo pesimista). Se añadió migración `V11__papelera_auditoria_y_purga_d18.sql` (auditoría inmutable `auditoria_papelera_curso`, cola recuperable `archivo_pendiente_purga` e índice de vencimiento), propiedades programables `anatomix.papelera.*`, servicio transaccional idempotente `PurgaPapeleraServiceImpl` y tarea programada `PurgaPapeleraScheduler`. La purga borra solo dependencias exclusivas bottom-up, preserva usuarios/roles, catálogo anatómico, biblioteca/actividades reutilizables (sin borrarlas por quedar sin curso) y auditorías obligatorias, y coordina el borrado físico de archivos exclusivos post-commit con reintento recuperable.
- **Mi solicitud (`/docente/solicitud`):** diseño compacto fiel con tarjeta superior única de estado, tarjetas *Antecedentes enviados* y *Revisión administrativa*, conservación de los cinco estados (`Sin solicitud`, `Pendiente`, `Aprobada`, `Rechazada`, `Corrección requerida`), envío real multipart PNG con reenvío mediante nuevo expediente cuando aplica y respeto estricto de que `APROBADA` sin rol `DOCENTE` vigente no habilita herramientas.
- **Integración final del panel docente:** `Vista general` sustituye `No disponible` en Estudiantes por el conteo real de estudiantes únicos; todas las secciones principales del panel docente quedan conectadas sin destinos «Próximamente» ni cambios en navbar, logo, sidebar o pantallas aprobadas.

### Pendientes del próximo bloque (fuera de este cierre)

Quedan explícitamente pendientes para el siguiente bloque de experiencia estudiantil, pública y consolidación:

- invitación pública y presentación previa del curso para visitantes/estudiantes;
- cursos privados e interior estudiantil completo;
- explorador 3D integrado al recorrido del curso;
- consumo estudiantil de materiales/videos;
- resolución estudiantil de prácticas y examen final dentro de cursos privados;
- consolidación de progreso y resultados estudiantiles reales derivados de dichas entregas;
- consistencia visual integral, adaptación móvil pendiente y revisión administrativa/verificación completa (compilación, tests, revisión de candidatos D18 antes de reinicio).

## Prompt 031 · perfil de cuenta y separación definitiva de experiencias · 27-11-2026

Implementado sin commit ni push:

- perfil personal y docente responsive basado en Figma D24/D24A/D24.3/D24.4/D24.5/D24.9 y 26A, con edición real, cambio de contraseña y confirmación de cierre;
- contexto no sensible `educativa|docente` elegido en login, persistente ante recarga/historial y eliminado al salir; guardas UX redirigen rutas incompatibles sin sustituir la autorización del backend;
- `GET/PUT /api/me` y `PATCH /api/me/password`, DTO, validación, servicio transaccional, BCrypt, unicidad de correo y pruebas HTTP;
- preferencias, privacidad y baja permanecen honestamente indisponibles; no hay persistencia ficticia.

Verificación final ejecutada: `mvn verify` aprobó 24 pruebas backend; Vitest aprobó 22 pruebas en cuatro archivos; typecheck, lint, build y `git diff --check` aprobaron. Playwright recorrió con una cuenta sintética el registro, ambos login, edición de perfil, cambio de contraseña, recarga, guardas de rutas y logout. Se inspeccionaron perfiles personal/docente y modales en 360, 768, 1280 y 1440 px, sin desbordamiento horizontal final. Capturas: `output/playwright/p031-*.png`. PostgreSQL quedó healthy y API/frontend respondieron 200. La política de revocar otras sesiones al cambiar contraseña sigue abierta; la sesión actual se conserva.

## Prompt 030 · Experiencias y perfil · 27-11-2026

El espacio docente conserva su navegación lateral y presenta en el navbar superior solo marca ANATOMIX y acceso directo al perfil. La marca vuelve a Vista general. La navegación educativa mantiene Inicio, Explorar y Actividades; el perfil ofrece un cambio explícito entre espacios sin alterar sesión ni permisos. Se retiró el menú desplegable del incremento anterior. Las páginas `/perfil` y `/docente/perfil` muestran nombre y acceso real de la sesión; el estado de solicitud en el perfil docente procede de la consulta existente. El contrato de sesión no incluye correo y no existen APIs de edición de perfil, por lo que esas acciones visuales de Figma no se presentan como funcionales.

La cabecera docente adopta las fórmulas fluidas de la portada y el catálogo, con degradado contextual. A 1440×900, las tres miden 1440×84 px; isotipo `(49,16) 52×52` y marca `(112,25) 184×34` tras ajustar la tipografía y altura de línea. La diferencia de color entre contextos es deliberada. En 1024×768, 1366×768, 1920×820 y 1920×1080 coincidieron las alturas, posiciones del isotipo y márgenes; las mediciones se obtuvieron con `getBoundingClientRect`.

El formulario docente se limitó a 1000 px. Se identificó una regla global `form label { margin: .8rem 0 }` que agregaba 128 px a las filas; se anuló solo para este formulario. A 1440×900 pasó de 675,6 a 547,6 px, con botón que termina en y=719,3; a 1920×820 termina en y=711,8. No se cambió el contrato PNG de 2 MiB. Las capturas reales están en `output/playwright/p030-*.png`. El espacio docente sigue pendiente de revisión visual del propietario.

Verificación: `typecheck`, lint, build y 18 pruebas Vitest aprobaron; `git diff --check` terminó sin errores. Playwright comprobó acceso previo y posterior a la aprobación con cuentas sintéticas, perfil, cambio de espacio, logout y ausencia de enlaces educativos en la cabecera docente. El carrusel no se modificó. El build conserva el aviso anterior por el tamaño del módulo 3D.

## Prompt 029 · Correcciones de autenticación y navegación · 27-11-2026

Se corrigió la reutilización de estado de React Hook Form entre registro y login remountando el formulario por ruta. El cambio de perfil en login limpia correo, contraseña y errores; conserva `autocomplete=email/current-password` para gestores externos. El perfil elegido determina la navegación: estudiante usa el destino interno validado por backend, docente abre `/docente` en Vista general. Se eliminó el aviso «Sesión iniciada». El retorno contextual del ojo permanece sujeto a las rutas permitidas y se consume al entrar.

Catálogo, shell docente y cabecera genérica usan un menú de perfil compartido con cierre real de sesión, Escape y clic exterior. El espacio docente está disponible como área informativa para cuentas autenticadas; las herramientas privadas continúan protegidas por rol. Los elementos laterales bloqueados ahora permiten abrir su explicación sin consultar los endpoints privados. Se compactaron contenido y formulario docente, manteniendo la cabecera de 84 px y el lateral de 282 px de Figma en escritorio. Las proporciones y el espacio docente siguen pendientes de aprobación visual del propietario.

Verificación: typecheck, lint, build y 17 pruebas Vitest en tres archivos aprobaron; `git diff --check` terminó sin errores. Playwright comprobó registro→login, cambio de perfil con campos vacíos, acceso docente sin aprobación y aprobado, bloqueo de cursos, menú de perfil, Escape y logout real. Se capturaron las cinco resoluciones solicitadas sin desbordamiento horizontal. Un perfil persistente de Chromium rellenó credenciales antiguas al llegar al login tras el registro; el cambio de perfil limpió ambos campos. Ese autocompletado externo no se atribuye a React ni al almacenamiento de ANATOMIX. El build conserva el aviso previo de tamaño del chunk del explorador. No hubo cambios de backend ni del modelo 3D.

## Prompt 028 · Nuevo espacio docente · 27-11-2026

Se implementó un shell docente Desktop First reutilizable en `/docente`, accesible solo tras autenticación, con navbar, lateral, Vista general, Mis cursos, Actividades, Estudiantes, Papelera y Mi solicitud. Las capacidades se obtienen de `/api/auth/me`; la solicitud se consulta con `GET /api/me/solicitud-docente`. Las cuentas sin `DOCENTE` ven información y estados reales, pero no montan el listado privado de actividades ni habilitan acciones de gestión. Una aprobación histórica tampoco habilita herramientas si la capacidad `DOCENTE` ya no está vigente.

El formulario existente se trasladó al shell y conserva multipart, CSRF, mensajes del backend y PNG de hasta 2 MiB. Se añadió validación cliente coherente de tipo/tamaño y declaración de veracidad. Los estados PENDIENTE, RECHAZADA, CORRECCION_SOLICITADA y APROBADA muestran los datos y el motivo administrativo disponibles. No se implementó edición/reenvío del mismo expediente: la interfaz declara que la API vigente no admite esa operación. Las cuentas sin capacidad ESTUDIANTE muestran el bloqueo de elegibilidad y no reciben privilegios adicionales.

El CRUD de actividades existente se reutiliza dentro del shell para `DOCENTE`. Cursos, estudiantes y papelera se presentan como capacidades técnicas pendientes, sin estadísticas ni filas simuladas; «Crear curso» permanece deshabilitado incluso para un docente hasta el incremento correspondiente. No se añadieron endpoints, migraciones ni cambios de autorización backend.

### Verificación real

| Comprobación | Resultado |
|---|---|
| TDD/Vitest | Cuatro pruebas nuevas fallaron primero contra las rutas anteriores y aprobaron tras la implementación. Suite final: 16 pruebas en tres archivos, cero fallos. |
| Frontend | `typecheck`, ESLint sin advertencias y build Vite aprobaron. El build mantiene el aviso previo por el chunk grande del explorador 3D. |
| Backend | `mvnw.cmd clean verify` aprobó 22 pruebas y empaquetó el JAR. El primer intento había aprobado tests, pero no pudo reemplazar el JAR abierto; se detuvo solo ese proceso, se repitió y finalizó con `BUILD SUCCESS`. |
| Playwright | Se recorrieron visitante, cuenta ESTUDIANTE sin solicitud, envío multipart real, consulta PENDIENTE, denegación backend 403, cuenta sintética con `DOCENTE` vigente y actividades reutilizadas. Portada, login, registro y catálogo conservaron sus encabezados y no tuvieron desbordamiento horizontal a 1024 px. Los únicos errores de consola de esas pantallas fueron 401 esperados de `/api/auth/me` para el visitante. |
| Viewports | 1024×768, 1366×768, 1440×900, 1920×820 y 1920×1080 se capturaron sin desplazamiento horizontal. La primera revisión visual detectó que a 1024 px el contenido saltaba bajo el lateral por una columna incompleta; se corrigió a `230px minmax(0,1fr)` y se repitió la captura. |

Evidencias locales: `output/playwright/docente-*.png`, `docente-formulario-integrado-1440x900.png`, `docente-solicitud-pendiente-1440x900.png` y `docente-aprobado-actividades-1440x900.png`. Para el estado aprobado se creó exclusivamente información sintética local, se presentó una solicitud real y se promovió esa cuenta identificada en una transacción de la BD de desarrollo; ninguna cuenta real fue modificada.

### Diferencias y pendientes

Figma muestra PDF/JPG/PNG de hasta 10 MB y un flujo de corregir/reexpedir; el producto continúa limitado intencionalmente a PNG de 2 MiB y no ofrece edición del expediente. El diseño de cursos anticipa creación y papelera, pero ambas operaciones siguen deshabilitadas porque no existe su backend. La adaptación móvil completa, CRUD de cursos, inscripciones, estudiantes y restauración quedan fuera de Prompt 028. La aceptación visual del propietario sigue pendiente; no hubo commit, push, edición de Figma, PDF ni modelo 3D.

Al cierre, `anatomix-i12-postgres-1` quedó saludable en `127.0.0.1:55432`, el backend respondió 401 esperado en `/api/auth/me` anónimo desde `127.0.0.1:8080` y Vite respondió 200 en `http://localhost:5173`. Los tres servicios se dejaron activos para revisión.

## Prompt 026A · Actualización técnica del espacio docente · 27-11-2026

Incremento exclusivamente documental y de comprobación. Se conservaron los cambios locales acumulados y no se modificaron frontend, backend, infraestructura, activos 3D, Figma ni PDF. El árbol inicial estaba en `main...origin/main`, con modificaciones locales en código y documentación y archivos nuevos de los prompts anteriores; no había cambios preparados para commit. La lista exacta se conserva en el informe de cierre y debe volver a comprobarse al terminar.

### Estado contrastado

| Nivel | Evidencia actual |
|---|---|
| Implementado y contrastado en código | Sesión Spring Security, cookie de sesión, CSRF por cabecera, CORS de origen único, BCrypt, registro sin roles, login/logout, relevo de capacidades, solicitud docente, revisión administrativa y concesión de `DOCENTE` a la misma cuenta. V1/V2 de Flyway cubren identidad/solicitudes y actividad del ojo. El CRUD de actividades protege rol y propiedad en HTTP/Service, pagina listados, aplica baja lógica y calcula puntaje en backend. |
| Implementado en frontend, aún fuera del nuevo diseño | Formulario autónomo `/solicitar-docencia`; panel básico de actividades solo para `DOCENTE`; administración básica de solicitudes. No existe el shell aprobado del espacio docente ni sus estados informativos previos al rol. |
| Diseño aprobado | Espacio docente accesible a autenticados elegibles; Vista general y Mi solicitud previas a aprobación; módulos bloqueados informativos; estados de solicitud; gestión de cursos, actividades, estudiantes y papelera; lateral escritorio, menú móvil y criterios visuales permanentes. |
| Contrato propuesto | Separar rutas informativas autenticadas de operaciones protegidas; reutilizar identidad/solicitud/actividad existentes; cursos propios con baja lógica, papelera, restauración, inscripción y participantes. Las rutas y columnas físicas de cursos continúan sujetas a cierre antes de migrar. |
| Pendiente de implementación | Shell docente, consulta integrada de estado, corrección/reenvío en UI, cursos, inscripciones, estudiantes, papelera/restauración de cursos, adaptación del CRUD de actividades al shell y CRUD móvil completo. |
| Pendiente de validación | Reproducción completa de las 2.600 acciones informadas por el propietario; política de comprobantes frente a PDF/JPG/PNG de hasta 10 MB; reglas de elegibilidad previas al rol; retención/purga y colisiones al restaurar; pruebas a 360/768/1280 del nuevo espacio. |

El backend acepta hoy un comprobante PNG de máximo 2 MiB y 4 millones de píxeles, lo recodifica y lo guarda privado en PostgreSQL. Figma muestra PDF, JPG o PNG de hasta 10 MB. No se cambió el contrato: ampliar formatos o tamaño requiere decisión de privacidad/seguridad, validación de contenido y pruebas de almacenamiento. Tras `CORRECCION_SOLICITADA` o `RECHAZADA`, el servicio permite presentar otro expediente y las pruebas existentes conservan las decisiones previas; no hay endpoint dedicado para editar/reexpedir el mismo ID ni frontend que precargue la corrección.

No existen `Curso`, `Inscripcion`, repositorios, servicios, controladores ni migraciones ejecutables para cursos. Tampoco existen listados de estudiantes, papelera de cursos o restauración. Las rutas de `API_CONTRACTS.md` y el diccionario de `ER_PHYSICAL.md` son propuestas. Esta brecha es prioritaria porque el CRUD docente de cursos y recursos, la acción en nombre del estudiante y la restauración son obligatorios en Unidad 3 (`Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf`, pp. 13–15).

### Figma consultado

Se abrió una sesión MCP de solo lectura y se consultó metadata de los 15 nodos señalados en el encargo: `1908:1937`, `1908:1730`, `974:1430`, `1011:1452`, `1915:1908`, `1918:1940`, `1918:1995`, `1918:2058`, `583:839`, `1918:3310`, `547:789`, `568:831`, `1918:4637`, `569:923` y `1928:6515`; además se solicitaron capturas de cinco muestras representativas. No se auditó el total de pantallas ni se modificó el archivo. El inventario de 156 escritorio, 167 móvil y 323 total, y la verificación estructural de 2.600 acciones sin solapamientos ni destinos inexistentes, se registran como información confirmada por el propietario; la reproducción interactiva completa sigue pendiente.

### Secuencia recomendada

1. Shell del espacio docente y estados de acceso, sin abrir operaciones protegidas.
2. Solicitud integrada, consulta de estado y resolución del contrato de corrección/reenvío.
3. CRUD de cursos con baja lógica, papelera y restauración.
4. Integración del CRUD de actividades existente.
5. Estudiantes e inscripciones.
6. Refinamiento del explorador 3D.
7. Adaptación móvil obligatoria y cierre académico.

El siguiente incremento recomendado es el primero: reutilizar sesión y `/api/auth/me`, definir la consulta mínima de estado docente y construir el shell Desktop First con rutas informativas. No debe comenzar el CRUD de cursos hasta cerrar sus DTO, estados, propiedad, restauración y migración.

## Prompt 027 · Optimización del movimiento del carrusel · 27-11-2026

Se modificó únicamente la animación del carrusel aprobado. La traza inicial de Chromium mostró un solo layout, pero el desenfoque animado de tarjetas completas mantuvo trabajo de actualización de estilo y prepintado durante la transición; además, desplazamiento/escala usaban una curva distinta de opacidad/desenfoque y los clics consecutivos reorientaban la transición activa. Se eliminó el filtro animado y la jerarquía lateral se conserva con `transform` y `opacity`; pista y tarjetas comparten 700 ms y `cubic-bezier(.4,0,.2,1)`. Las solicitudes rápidas se serializan mediante referencias y avanzan un tramo por cada `transitionend`, sin renderizados React por fotograma.

En trazas equivalentes de una transición a 1440×900, `UpdateLayoutTree` pasó de 94 eventos/35,22 ms a 12/2,34 ms y `PrePaint` de 117/30,34 ms a 35/1,45 ms; ambas conservaron un solo evento de layout. Estas métricas describen la traza local y no se presentan como FPS. Playwright comprobó 1→2→3 y 3→2→1 con dos pulsaciones rápidas, sin `transitioncancel`, y guardó cuatro capturas intermedias en `output/playwright/prompt027-*.png`. Con `prefers-reduced-motion: reduce`, Chromium calculó duración `0s` y los indicadores/Home respondieron de inmediato. La prueba focalizada `Catalogo.test.tsx` aprobó 6 casos; typecheck y lint aprobaron. Vite quedó activo. No hubo commit ni push.

## Prompt 026 · Refinamiento del catálogo · 27-11-2026

Se integraron las cinco ilustraciones PNG proporcionadas por el propietario, generadas con ChatGPT para ANATOMIX; su procedencia, dimensiones, transparencia y límite de uso decorativo están en `frontend/src/assets/catalogo/README.md`. Se ajustó el navbar a las fórmulas fluidas de la portada, se separaron los resplandores redondeados de cada tarjeta y se sustituyeron las vistas laterales estáticas por una pista continua con transición de 620 ms. El modal D02A se implementó con `dialog` nativo, fondo oscurecido y desenfocado, acciones de registro/login/cierre, Escape y restauración de foco. El registro conserva el retorno contextual al pasar al login; el resto de las pantallas aprobadas no recibió cambios visuales.

Playwright comprobó los tres estados y ambos sentidos de la transición con capturas intermedias, flechas, indicadores, teclado, pulsaciones consecutivas, cinco imágenes cargadas, módulos futuros sin acción, modal, registro/login y retorno contextual. Una prueba de Escape detectó que el foco quedaba en `body`; se retrasó la restauración hasta terminar el cierre nativo y la repetición devolvió el foco al botón «Explorar». Los siete tamaños de escritorio solicitados tuvieron ancho de documento igual al viewport, tarjetas principales y controles visibles. El GET anónimo del GLB protegido devolvió 401. Sin credenciales reutilizables documentadas, se creó una cuenta sintética en la BD local de desarrollo: registro→login conservó `/explorador/ojo`, la sesión ESTUDIANTE y el manifiesto protegido devolvieron 200, y la acción del catálogo autenticado entró directamente al explorador sin modal. No se registraron ni mostraron las credenciales. Portada, login y registro se inspeccionaron en navegador a 1440×900 sin desbordamiento horizontal. Las capturas reales están en `output/playwright/prompt026-*.png` y la aprobación visual permanece pendiente.

`npm run typecheck`, `npm run lint`, Vitest (11 pruebas en dos archivos) y `npm run build` aprobaron. El build informó un aviso no bloqueante por el chunk existente del explorador, superior a 500 kB. No se modificaron backend, modelo 3D ni Figma; no hubo commit ni push.

## Prompt 025 · Catálogo anatómico de escritorio · 26-11-2026

`/catalogo` reproduce la estructura del frame Figma `3:24` y recorre sus estados `116:53` y `116:119` con flechas, indicadores y teclado. El orden visible es ojo humano, corazón, oído, sistema respiratorio y sistema óseo. Solo el ojo ofrece acceso al explorador autenticado, con retorno contextual para visitantes; los demás módulos figuran como «Próximamente». La navegación conserva las opciones de sesión y rol. Se comprobaron 1024×768, 1366×768, 1440×900, 1600×700, 1920×820, 1920×1080, 2560×1440 y, adicionalmente, 360/768/1280 px sin desbordamiento horizontal. Typecheck, lint, 10 pruebas Vitest y build frontend aprobaron. Las capturas de navegador están en `output/playwright/`. Las cinco ilustraciones anatómicas están pendientes de originales autorizados; sus espacios y características constan en `frontend/src/assets/catalogo/README.md`. La revisión visual final corresponde al propietario. No se hizo commit ni push.

## Prompt 009 · Explorador de escritorio y Eye V1 en revisión · 26-11-2026

El explorador autenticado consume un manifiesto de 16 `meshKeys` y el GLB local mediante dos GET protegidos. Ofrece órbita, zoom, desplazamiento, restablecimiento, selección por lista/malla, ocultación, aislamiento, opacidad, restauración y acceso a las actividades existentes. La pupila aparece solo en la lista porque es una abertura. Carga, error y reintento se observaron en navegador. El componente 3D se carga diferidamente.

El candidato `ANATOMIX-EYE-WORK/exports/anatomix-eye-v1-review2.glb` (12.251.328 bytes, SHA-256 `87d5fb52d4ee8b25e6f03ddabe1683a69da9111170017844a305e92dcc0608f9`) conserva 16 mallas. `scripts/refine_eye.py` genera texturas propias de esclerótica e iris, suaviza normales, ajusta medios transparentes, oscurece capas interiores y modera el nervio esquemático. Conserva el `.blend` y GLB previos. glTF Validator 2.0.0-dev.3.10 informó cero incidencias. La vista previa no equivale a validación anatómica ni aceptación final. Persisten uniones visibles en el limbo, simplificación del nervio y diferencia con el corte visual de Figma; no existe corte anatómico geométrico ni modo explotado.

En navegador local se comprobaron 1280 y 1440 px, acceso anónimo 401 para manifiesto y archivo, y acceso autenticado 200 con 12.251.328 bytes y 16 estructuras. Una carga a 1440 px tardó 778 ms desde la navegación hasta aparecer el canvas; la solicitud del recurso GLB registró 53 ms en ese entorno local. No es medición de rendimiento móvil. No hubo errores JavaScript ni WebGL nuevos durante la navegación autenticada; Three emitió una advertencia de deprecación de `Clock`. Las capturas locales están en `output/playwright/` y permanecen fuera de Git mientras se revisa la distribución del derivado. `mvnw.cmd verify`: 22 pruebas aprobadas; `typecheck`, `lint`, Vitest (1 prueba) y build frontend aprobaron. No se midieron Lighthouse ni JaCoCo.

## Prompt 006 · Experiencia web y actividad del ojo · 25-11-2026

Incremento iniciado el 25 y comprobado para cierre el 26-11-2026. Flyway V2 añadió unidad del ojo, recurso `JOINED`→actividad, preguntas, alternativas, intentos y respuestas. El backend ofrece CRUD docente, búsqueda/filtro/paginación, publicación, baja lógica y entrega autenticada con corrección y persistencia en PostgreSQL. La interfaz ofrece portada, catálogo, acceso, sesión, solicitud/aprobación docente, panel/editor/detalle, actividad estudiantil y páginas 404/500. El explorador declara que el modelo 3D aún no está disponible. Se conservó V1 y la seguridad de I1.2. El hash y la referencia remota finales se informan desde Git después del cierre.

En PostgreSQL aislado, `ActividadTests` comprobó propietario, 401/403, borrador y publicación, duplicado, validaciones, listado, edición, entrega y persistencia. `mvnw verify` aprobó 21 pruebas en cinco clases y empaquetó el JAR. Playwright recorrió registro, solicitud docente con PNG sintético, aprobación administrativa, creación/edición/publicación, entrega con resultado 3/3, despublicación y confirmación de eliminación; la BD local conservó el intento tras `ELIMINADA`. Las evidencias publicables del CRUD de escritorio se guardaron en `docs/evidence/prompt006-*.png`. `typecheck`, `lint`, Vitest (1 prueba) y build del frontend aprobaron. La primera repetición de `verify` había aprobado tests pero no pudo renombrar el JAR abierto por el servidor de la comprobación visual; tras detener solo ese proceso, el ciclo completo aprobó.

El propietario priorizó Desktop First. La adaptación móvil específica y su verificación de cierre, incluido el caso 9 de `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf` §4.4 (p. 12), quedan pendientes. Los casos de formulario inválido con campos conservados y página 404 se observaron en navegador el 26-11-2026. Los PNG descargados desde Figma se retiraron porque no aportaban una licencia de redistribución comprobable; también se retiraron las capturas que los reproducían. La alternativa propia en CSS conserva la composición general y declara explícitamente que no representa anatomía. También permanecen el GLB real y la comprobación de cookie Secure bajo HTTPS real. La comprobación visual de escritorio se realizó en 1280 y 1440 px sin desplazamiento horizontal; no se midieron Lighthouse ni JaCoCo.

El cierre focalizado del 26-11-2026 volvió a ejecutar `ActividadTests`: aprobó propiedad, protección de borradores/eliminados, duplicados, búsqueda/filtro/paginación, ocultación de claves, puntaje y titular del intento persistido. Tras sustituir los activos se repitieron `typecheck`, `lint`, Vitest y build, todos aprobados. Playwright comprobó la visual temporal propia de portada y catálogo a 1280/1440 px, con ancho de documento igual al viewport; las nuevas capturas publicables usan exclusivamente HTML/CSS del proyecto.

## I1.2 · Identidad y persistencia · 25-11-2026

Se añadió PostgreSQL 17.12 Alpine en Compose `anatomix-i12`, conectado solo a loopback, con volumen persistente y healthcheck. Flyway V1 crea siete tablas de identidad y solicitud. Spring Data JPA usa Hibernate `validate`. El backend ofrece registro estudiantil, sesiones con BCrypt y CSRF, provisión administrativa local y revisión docente con PNG privado. El frontend continúa con la pantalla técnica.

La verificación inicial encontró HEAD, `origin/main` y la referencia remota `6df6a60b2f82d0e2cb079bbe8ec5ec94e65923d7`. Las marcas M de `ANATOMIX_HANDOFF.md` y `ANATOMIX_EYE_V1_STRATEGY.md` tenían contenido normalizado idéntico a HEAD. Esos documentos se conservaron. Docker tenía 14 contenedores preexistentes. El puerto 55432 estaba libre, y 54321–54327 pertenecían a otro proyecto. El daemon se desconectó durante una ejecución posterior y se recuperó al iniciar Docker Desktop. La prueba interrumpida por falta de daemon no constituye prueba de código aprobada.

El `verify` de implementación completó 18 pruebas HTTP/SQL y creó el JAR. El frontend pasó `npm ls --depth=0`, `typecheck`, `lint`, una prueba Vitest y el build de producción. Se confirmó que `DEBUG` estaba presente en el entorno de la terminal, por lo que la aplicación fija niveles conservadores para Spring Web, JDBC, Security e Hibernate. La prueba de caja negra `node infra/verificar-http.mjs` pasó con PostgreSQL propio y un JAR real. Comprobó registro, login, CSRF, solicitud, revisión, OpenAPI y logout con códigos HTTP. La base de desarrollo mantuvo una fila sintética y la versión Flyway 1 tras reiniciar el servicio; la tabla de comprobación se retiró después. Los tests usaron contenedores PostgreSQL separados y el backend tuvo 18 pruebas aprobadas antes del cierre.

Al terminar la implementación previa al cierre, el contenedor `anatomix-i12-postgres-1` quedó detenido con el volumen conservado. Los 14 contenedores anteriores mantuvieron sus estados observados. Los servidores Java de esta comprobación terminaron. La prueba de cookie se realizó sobre HTTP local y verificó HttpOnly, SameSite=Lax y Path=/; la cookie Secure bajo HTTPS y la expiración de 30 minutos no se observaron en una sesión de larga duración. No se midieron JaCoCo ni Lighthouse para este bloque. La provisión administrativa se ejecutó con datos sintéticos en la prueba de caja negra y rechazó una repetición.

### Cierre revisado de I1.2

La revisión del propietario autorizó el cierre el 25-11-2026. Se confirmó que una sesión activa relee estado y capacidades desde PostgreSQL: bloquear la cuenta invalida la sesión y retirar DOCENTE elimina esa capacidad en la siguiente petición. Una solicitud PENDIENTE conserva solo ESTUDIANTE; la capacidad DOCENTE aparece únicamente después del commit de aprobación. El registro con campos `rol` o `authorities` se rechaza, y el comprobante docente devuelve 401 al anónimo, 403 al estudiante y 200 solo al ADMIN.

Una prueba aislada con `server.servlet.session.timeout=1s` detectó que la propiedad por sí sola no producía expiración en segundos bajo Tomcat. Se corrigió el login para aplicar ese mismo valor como intervalo efectivo de la sesión autenticada. La prueba repitió el flujo y obtuvo 401 después de la inactividad. La configuración normal continúa en 30 minutos. Las pruebas focalizadas finales aprobaron 9 casos de autenticación/expiración y 6 casos de solicitud docente. La comprobación HTTPS real continúa pendiente.

## I1.1 · Base ejecutable local · 25-11-2026

Implementación local para revisión del propietario. Al inicio, `main` y la referencia remota consultada con `git ls-remote origin refs/heads/main` coincidían en `5eea48976273fe2af54b426137d877d202f36b35`. Los tres directorios de implementación contenían únicamente `.gitkeep`. El árbol ya mostraba dos eliminaciones locales, `docs/ANATOMIX_HANDOFF.md` y `docs/ANATOMIX_EYE_V1_STRATEGY.md`. Se leyeron con `git show 5eea489:<ruta>` y se preservó ese estado.

| Verificación ejecutada | Resultado observado |
|---|---|
| Entorno de Windows | Temurin y javac 21.0.12.1, Node 24.21.0, npm 11.19.0, Git 2.55.0.windows.5, Docker CLI 29.9.3 y Docker Compose 5.7.1 |
| Wrapper y compilación en Windows y Linux | Apache Maven 3.10.2. El ciclo `verify` compiló con release 21, ejecutó cuatro pruebas HTTP con Tomcat en puerto aleatorio y produjo el JAR en ambos sistemas. Linux se comprobó en Ubuntu/WSL2 con Temurin 21.0.13.1 y una copia aislada de las fuentes |
| Resultado HTTP | El JAR arrancó en `127.0.0.1:8080`. `GET /api/estado` devolvió 200 y únicamente `{"estado":"disponible"}`. Las pruebas cubrieron 404 en español, 405 con cabecera `Allow` y 500 con detalle interno reservado. La ruta que induce el fallo existe solo en las pruebas y dio 404 en el JAR |
| Frontend en Windows | `npm install` generó el lockfile. `npm ci` reinstaló las dependencias. TypeScript estricto, ESLint con cero advertencias, Vitest/Testing Library (1 prueba) y el build de producción finalizaron correctamente |
| Pantalla en Playwright MCP | Vite sirvió en `127.0.0.1:5173`. Con ventana de 800 px de alto, el ancho de documento fue de 360, 768 y 1280 px respectivamente, igual al ancho de cada ventana. El navegador encontró título y mensaje, idioma `es-CL`, fondo calculado `rgb(7, 13, 41)` y cero errores de consola o página en la comprobación final |

La primera descarga Linux falló al contrastar el hash del ZIP con el TAR elegido por el wrapper cuando faltaba `unzip`. Se conservó el checksum, se proporcionó `unzip` de Ubuntu en el directorio temporal de la prueba y se verificó desde Linux. En la primera carga del frontend el navegador pidió un favicon inexistente. La página técnica declara un icono vacío y pasó la segunda comprobación.

En la auditoría de cierre, los dos documentos ya restaurados por el propietario coincidieron con `HEAD` y el índice por hash normalizado. Los archivos tienen 41 finales CRLF cada uno, convertidos a LF por `core.autocrlf=true` al calcular el blob. La marca `M` desapareció tras refrescar una copia del índice y se verificó que el índice real conservó su hash. Los documentos restaurados quedan fuera del conjunto propuesto para el commit.

La auditoría repitió `mvnw.cmd -B -ntp verify` en Windows y aprobó las cuatro pruebas HTTP. La inspección del JAR confirmó Spring MVC 6.2.19, Tomcat 10.1.55 y Jackson Databind 2.21.4, con el controlador de fallo confinado a pruebas. En el frontend pasaron `npm ci`, TypeScript, lint, Vitest con una prueba y el build. `npm audit` devolvió cero vulnerabilidades informadas por el registro. Para WSL y Playwright se conservan los resultados de la implementación inicial.

O09 queda cubierto parcialmente en el backend por el manejador y las pruebas HTTP. Las páginas de error del producto, funcionalidades académicas, JaCoCo de servicios y Lighthouse móvil siguen pendientes. El siguiente bloque autorizado por separado revisará los contratos de persistencia y autenticación. [Ejecución](../README.md#entorno-y-ejecución) · [Versiones y compatibilidad](DECISIONS.md#selección-técnica-para-i11).

## Cierre definitivo de preparación · 25-11-2026

Las decisiones principales de P1 y la estrategia [ANATOMIX Eye V1](ANATOMIX_EYE_V1_STRATEGY.md) quedaron aprobadas. Eye V1 es **un plan de construcción híbrida condicional**, no un GLB construido ni validado. HRA y OrganUI siguen como candidatos inspeccionados por separado; el inventario, capturas y errores glTF se conservan en [ASSET_3D_EVALUATION](ASSET_3D_EVALUATION.md). El explorador genérico, Blender/bpy, `.blend`, corte anatómico, revisión experta y prueba móvil física quedan para desarrollo futuro. La aplicación, las BD y los contenedores no se inicializaron en este cierre.

Este documento se prepara antes del primer commit autorizado con mensaje `docs: complete ANATOMIX planning and development preparation`; su hash y estado remoto final deben consultarse en Git y en el informe de cierre. Los reportes [P1](evidence/p1-validation.json) y [handoff](evidence/handoff-validation.json) son validaciones **precommit** del árbol documental y candidatos locales. Los párrafos históricos inferiores describen cortes anteriores de la misma fecha; afirmaciones de «sin commit», «aprobación pendiente» o HRA como recomendación exclusiva allí no representan este estado vigente. Persisten la diferencia 282/274 de Figma, auditoría de navegación, apuntes y CRUD docente móvil, anatomía, errores glTF y rendimiento físico.

## Cierre de planificación y evaluación 3D · 25-11-2026

**Aprobados por el estudiante:** sesión Spring/CSRF/BCrypt, usuario permanente con roles/perfiles, `JOINED` en recursos educativos, ficha asignada, PostgreSQL/MongoDB/Flyway, catálogo tras login con retorno contextual y WebXR después del MVP. [DECISIONS](DECISIONS.md) registra que son decisiones posteriores a V11. [TECHNICAL_CONSISTENCY](TECHNICAL_CONSISTENCY.md) cubre integridad, permisos, validadores, rollback y ocho casos oficiales. Los detalles de columnas, rutas, políticas de retención, títulos y archivos siguen abiertos; no existe código de aplicación.

Se descargaron **dos GLB candidatos locales ignorados por Git**: HRA ojo derecho femenino v1.3 y OrganUI Eye. Ambos se inspeccionaron estructuralmente, validaron con hallazgos y renderizaron en un visor aislado; capturas, hashes, licencias y brechas en [ASSET_3D_EVALUATION](ASSET_3D_EVALUATION.md) y [manifiesto](../design/assets/3d/provenance.json). Se recomienda **adaptar HRA** como siguiente experimento. Ninguno está aceptado como modelo definitivo; no hay `.blend`, corte anatómico, medición móvil ni revisión experta. Blender no está instalado en PATH/ubicaciones habituales.

Figma permanece sin cambios. El inventario histórico de 282 y el recuento actual de 274 pantallas superiores son mediciones diferentes no reconciliadas. Navegación, apuntes y CRUD docente móvil se completan/verifican durante sus incrementos. [ANATOMIX_HANDOFF](ANATOMIX_HANDOFF.md) prepara la siguiente conversación de programación. No se inicializaron React, Spring Boot, BD o Docker en esta preparación. En este corte anterior aún no se había creado el primer commit; el estado final del cierre definitivo se consulta en Git. Las secciones «Actualización P1» y «fase 0» inferiores describen el estado de la sesión anterior y no sustituyen este cierre.

[Validación final](evidence/handoff-validation.json): 16 comprobaciones aprobadas, 0 fallidas; incluye hashes/tamaños de los dos GLB, capturas PNG, mallas propuestas, exclusiones Git, sintaxis de herramientas y escaneo de patrones de credenciales en texto candidato a Git. La [revalidación documental](evidence/p1-validation.json) registró 38 comprobaciones aprobadas, 0 fallidas y markdownlint sobre 29 archivos sin incidencias. El validador glTF **sí encontró** 11 errores HRA y 35 OrganUI; esa observación es un bloqueo de aceptación del activo, no un fallo ocultado por la validación documental.

## Registro histórico P1: cierre técnico propuesto antes de aprobación

Se añadieron [IDENTITY_AND_SECURITY](IDENTITY_AND_SECURITY.md), [ER_PHYSICAL](ER_PHYSICAL.md), [API_CONTRACTS](API_CONTRACTS.md) y [ASSET_3D_REQUIREMENTS](ASSET_3D_REQUIREMENTS.md). Son propuestas con alternativas y aprobación pendiente; el ER físico y la API no están implementados ni aprobados. Se recomienda identidad permanente con roles y herencia JOINED en recursos educativos, sesión con CSRF y ficha de estudio asignada como recurso docente para estudiante inscrito. La elección cambiaría partes de V11, por lo que no se aplicó al modelo fuente ni se escribieron migraciones.

`rg --files` no encontró GLB/GLTF/binarios de geometría en el repositorio. El inventario Figma anterior sigue siendo evidencia estructural, sin nueva auditoría visual ni cambios de diseño. Identidad/ER/contratos y activo 3D son puertas para implementar sus dependencias; las verificaciones de navegación y responsive se cierran en los incrementos respectivos antes de entregarlos. [Validación P1](evidence/p1-validation.json): 38 comprobaciones aprobadas, 0 fallidas; 24 archivos Markdown analizados por markdownlint sin incidencias. Es validación documental, no de aplicación ni de rendimiento 3D.

Fecha de revisión: 25-11-2026, America/Santiago. **Preparación documental realizada; habilitación para programar pendiente del cierre técnico.** No hay aplicación implementada. Todos los PDF pudieron leerse; no queda un documento crítico sin analizar. Continúan abiertas decisiones y revisiones que impiden presentar el proyecto como listo para implementar sin más trabajo.

## Entorno y estado inicial

Raíz comprobada: `C:\Users\greud\Developer\ANATOMIX`. Rama `main`, seguimiento local de `origin/main`, HEAD `30a5312` (Initial commit). Al empezar, solo README estaba versionado; `.agents/` y `docs/` ya existían sin seguimiento. No se hizo fetch: la comparación con origin usa la referencia local y no certifica el estado actual del servidor.

| Recurso | Resultado real |
|---|---|
| Java | Temurin OpenJDK 21.0.12.1 |
| Node/npm | v24.21.0 / 11.19.0 |
| Git | 2.55.0.windows.5 |
| Docker | CLI 29.9.3; no se probó daemon ni se iniciaron contenedores |
| Maven | Se usará Wrapper; no hay wrapper ni backend todavía. No se instaló Maven global |
| Python | Alias WindowsApps encontrado, pero no ejecutable: mensaje de Microsoft Store. `py`/`uv` no encontrados en PATH |
| Poppler | pdftotext/pdftoppm/pdfinfo no encontrados en PATH |
| Lectura PDF alternativa | PDF.js y @napi-rs/canvas instalados solo en tmp/phase0; extracción y render locales |
| Validadores | YAML y markdownlint-cli2 aislados en tmp/phase0; quick_validate.py oficial localizado, no ejecutable sin Python |
| MCP | Figma, Context7 y Playwright disponibles en el catálogo; Figma consultado realmente. Los otros dos no se presentan como probados de nuevo |

No se reinstalaron Java, Node, npm, Git o Docker; no se alteró PATH ni configuración Windows. La carpeta `tmp/` se ignora en Git y contiene únicamente herramientas/artefactos temporales de esta preparación. No es scaffold de la aplicación.

## Lectura y consulta

Los siete PDF se extrajeron por página y se leyeron íntegros, incluidos anexos históricos: OF 21, HU 15, BD 7, API 9, FIG 15, INF 9 y DEC 3; total 79. Nombres completos y páginas en [REQUIREMENTS](REQUIREMENTS.md). Hash SHA-256 inicial y número de caracteres por página en [manifiesto](evidence/pdf-manifest.json). Se renderizó la portada de cada PDF; se inspeccionaron visualmente la portada oficial y la primera página de BD. La revisión de contenido no se presenta como auditoría visual de las 79 páginas.

Se inspeccionaron visualmente tres capturas de Figma: inicio escritorio y explorador escritorio/móvil. Inventario: seis páginas, 125 pantallas superiores en escritorio, 149 móviles y una en reserva; 23 componentes superiores del sistema visual y 35 componentes/23 conjuntos en biblioteca. Ver [referencia y límites](FIGMA_REFERENCE.md). No se modificó Figma ni se reprodujo todo el prototipo.

## Skills verificadas y cambios justificados

Se encontraron las cinco skills globales de usuario: pdf, playwright, react-best-practices, security-best-practices y security-threat-model; además, skills de sistema y plugins expuestas por la sesión. Se comprobaron los diez directorios locales con SKILL.md, frontmatter YAML, nombre coincidente, descripción y cuerpo. No se modificó ninguna skill global ni se instalaron otras skills.

| Skill local | Ajuste por fuentes reales |
|---|---|
| anatomix-3d | Ojo/GLB protegidos, licencia/mallas, selección de córnea y alternativas; HU p. 1, API p. 6 |
| anatomix-backend | Service interfaz/implementación, DTO/ProblemDetail/OpenAPI, CRUD docente, JPQL/Pageable; OF pp. 5, 11 |
| anatomix-code-review | Prioridad de fuentes y revisión de obligaciones que la demo no prueba; OF pp. 11–15 |
| anatomix-database | 22 entidades/JOINED sin ER aprobado, categorías opcionales, eventos Mongo y límites transaccionales; BD pp. 1–7 |
| anatomix-devops | Estado sin proyectos, variables aún no definidas, perfiles/Compose futuros e historial auténtico; OF pp. 8, 13, 17 |
| anatomix-documentation | V11 disponible, páginas físicas, jerarquía e IA sin registros inventados; OF p. 8 y DEC p. 1 |
| anatomix-figma | Archivo e inventario actual, demo/funciones reales y revisión parcial; FIG p. 1 |
| anatomix-frontend | RHF, negocio en Spring, categoría opcional, CRUD móvil y medidas reales; OF pp. 5, 11 y HU pp. 1, 3 |
| anatomix-security | Matriz de acceso confirmada y autenticación pendiente; uso acotado de skill global según su disparador; API pp. 1, 5–9 |
| anatomix-testing | Casos U2/U3 y umbrales individuales, diferencia MCP/suite y WebXR físico; OF pp. 6, 11–15 |

Se retiraron instrucciones que trataban los PDF como pendientes de llegar. Validación estructural alternativa ejecutada; no se afirma prueba conductual independiente de agentes ni ejecución del validador Python oficial.

## Archivos preparados

Nuevos: `AGENTS.md`, `.gitignore`, `.editorconfig`, los ocho documentos REQUIREMENTS, ARCHITECTURE, DEVELOPMENT_PLAN, FIGMA_REFERENCE, TESTING_STRATEGY, AI_LOG, DECISIONS y PROJECT_STATUS; manifiesto y reporte de validación en `docs/evidence/`; inventario de Figma en `design/`; `.gitkeep` en frontend/backend/infra. README y las diez skills preexistentes se actualizaron. Los PDF se conservaron. No se creó `.env.example` porque los nombres de variables aún no están confirmados.

```text
ANATOMIX/
├── .agents/skills/       10 SKILL.md revisados
├── backend/.gitkeep
├── frontend/.gitkeep
├── infra/.gitkeep
├── design/figma-inventory-2026-11-25.json
├── docs/
│   ├── 7 PDF originales
│   ├── 8 documentos técnicos Markdown
│   └── evidence/         Manifiesto PDF y validación de fase 0
├── AGENTS.md
├── README.md
├── .gitignore
└── .editorconfig
```

## Validaciones de cierre

El resultado detallado se guarda en [phase0-validation.json](evidence/phase0-validation.json). Se ejecutó `node tmp/phase0/validate.mjs`: **38 comprobaciones satisfactorias y cero fallos**. Incluyen SHA-256 intacto en los siete PDF, texto en las 79 páginas, estructura/YAML de diez skills, enlaces locales, límites de páginas citadas, formato y exclusiones Git, ausencia de scaffold y conservación de HEAD/staging. La verificación numérica de páginas comprueba rangos, no sustituye la lectura de las fuentes.

Markdownlint se ejecutó mediante su entrada CLI declarada en package.json: 20 archivos revisados y cero incidencias; se desactivaron solo MD013 (longitud de línea) y MD060 (alineación de columnas de tabla). Python quick_validate.py no se ejecutó; se aplicó análisis YAML y comprobaciones locales equivalentes de estructura. El reporte conserva el comando y la salida reales. No se ejecutaron compilación, tests de aplicación, Lighthouse, Playwright, pruebas de BD ni WebXR, porque esos productos todavía no existen.

## Pendientes y bloqueos

No hay bloqueo de lectura de PDF ni de acceso al Figma consultado. Python/Poppler no disponibles se cubrieron con una alternativa aislada; no justifican afirmar ejecución del validador oficial Python. Falta la auditoría completa del prototipo y no se ha verificado el GLB definitivo.

Antes de programar, cerrar/aprobar ER físico, contratos e identidad conforme DEC p. 1. [DECISIONS](DECISIONS.md) recoge autenticación/admin/roles JOINED, unicidades/estados/retención, acción docente en nombre del estudiante y contratos incompletos. Revisar también retorno general de login, cobertura móvil/apuntes, enfermedades/córnea y diferencia del inventario Figma. No se tomó ninguna de esas decisiones funcionales unilateralmente.

Fichas completas, empatía/journey, bibliografía verificada y benchmark, matriz ponderada de cuatro SGBD, diagramas físicos, pruebas del MVP, cuotas reales de bitácora, historial en tres semanas, SUS y defensa siguen pendientes de sus fases. No se fabricaron entrevistas, resultados, notas, cobertura o avances.

La primera fase recomendada es **P1: cierre del diseño técnico**, empezando por identidad/roles, ER físico, contratos del flujo ojo→actividad/CRUD docente y validación del GLB. Después, P2 desarrolla un incremento usable del ojo y actividades conforme a la rúbrica. No se comienza programación en este encargo.

## Git al finalizar

Se conserva `main` y HEAD `30a5312`; README modificado y los nuevos directorios/archivos sin seguimiento. No hay cambios en staging, commits ni push de esta sesión. Los PDF y skills ya estaban sin seguimiento al inicio, aunque sus contenidos formen parte del resultado. El estado detallado final se confirma con `git status --short --branch`; `git diff` por sí solo no muestra archivos no rastreados.
