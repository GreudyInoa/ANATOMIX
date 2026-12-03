# Propuesta P1: contratos REST

## Prompt 026A · Separación de acceso y operaciones docentes · 27-11-2026

El diseño aprobado separa **navegación informativa** de **operaciones docentes**. El shell del espacio docente, Vista general y Mi solicitud se ofrecen a una cuenta autenticada elegible aunque aún no tenga `DOCENTE`. Mis cursos, Actividades y Estudiantes pueden mostrar un estado bloqueado, pero no deben consultar datos privados ni invocar mutaciones. Las rutas `/api/docente/**` ejecutables conservan `hasAuthority('DOCENTE')`; cada Service comprueba además actor y propiedad. La aprobación administrativa sigue siendo la única operación que añade la capacidad a la misma UUID.

Contratos existentes reutilizables: `GET /api/auth/me`, `POST /api/solicitudes-docente`, `GET /api/me/solicitud-docente`, decisiones administrativas y CRUD de actividades. El frontend actual no integra esos recursos en el shell nuevo. `GET /api/me/solicitud-docente` devuelve 404 cuando no existe expediente; el futuro cliente debe traducirlo al estado «sin solicitud» o, si se aprueba, se definirá una respuesta de estado explícita antes de implementar.

Después de `RECHAZADA` o `CORRECCION_SOLICITADA`, el backend actual acepta otro `POST /api/solicitudes-docente` y conserva expedientes anteriores. Figma muestra «Corregir y reenviar», pero no existe endpoint para editar el mismo expediente ni vínculo explícito entre versiones. Ese detalle queda como **contrato propuesto pendiente de cierre**: reutilizar la creación de un expediente nuevo precargado en cliente o agregar una relación de corrección y una ruta específica. No se mutará una decisión administrativa histórica.

El comprobante ejecutable es PNG recodificado, máximo 2 MiB y 4 millones de píxeles. El texto de Figma indica PDF, JPG y PNG de hasta 10 MB. Mantener el contrato actual hasta aprobar MIME, inspección segura, almacenamiento, descarga, retención y pruebas de carga; el prototipo no amplía la API.

Las rutas de cursos, participantes, inscripciones, papelera y restauración de las tablas inferiores continúan **propuestas y no implementadas**. Para soportar la pantalla de papelera faltan, como mínimo, un listado paginado de cursos eliminados propios y una restauración con versión, propiedad, plazo/retención y manejo de colisión de título. La forma final de esas rutas se cerrará con el ER; no se considera aprobada por aparecer en Figma. El CRUD de cursos sí es obligatorio por `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf`, pp. 13 y 15.

## Prompt 009 · Vista previa local del ojo · 26-11-2026

`GET /api/modelos/ojo/manifest` devuelve el manifiesto JSON del candidato local; `GET /api/modelos/ojo/archivo` entrega exclusivamente `anatomix-eye-v1-review2.glb` como `model/gltf-binary`. Ambos requieren sesión, responden 401 al visitante, llevan `Cache-Control: no-store` y no admiten nombres ni rutas enviados por cliente. La carpeta se configura en servidor mediante `ANATOMIX_EYE_MODEL_DIR` / `anatomix.modelo.ojo.directorio`; por defecto apunta al espacio hermano `ANATOMIX-EYE-WORK` desde `backend/`. Si falta un archivo configurado, se devuelve 404. El modelo y el manifiesto permanecen fuera de Vite y Git. Es una vista previa, no aceptación final del activo.

## Rutas ejecutables del módulo educativo

Prompt 006 concreta únicamente la actividad `PUBLICA` del ojo. `GET /api/actividades/publicadas` y `GET /api/actividades/{id}` requieren sesión y entregan preguntas sin `correcta` ni explicación. `POST /api/actividades/{id}/intentos` recibe exactamente tres pares `{preguntaId,opcionId}`; responde 201 con puntaje, máximo y retroalimentación calculados en el servidor. Solo admite una entrega por cuenta y actividad; la repetición devuelve 409.

El docente aprobado utiliza `GET/POST /api/docente/actividades`, `GET/PUT/DELETE /api/docente/actividades/{id}` y `PATCH /api/docente/actividades/{id}/publicacion`. Los listados devuelven `PageDto`, aceptan `q,estado,page,size,sort` y solo muestran actividades propias. Crear devuelve 201/BORRADOR; editar exige `version`, borrador y ausencia de intentos; eliminar aplica baja lógica; publicar exige tres preguntas con cuatro alternativas y una correcta por pregunta. El servicio comprueba propiedad y estado además del filtro HTTP. Los endpoints de preguntas independientes propuestos más abajo no forman parte de este bloque: el editor envía el conjunto completo en `ActividadIn`. Las rutas de cursos y otros recursos siguen propuestas.

## Rutas ejecutables I1.2

El contrato exacto y comprobable del incremento se describe en [Identidad y seguridad](IDENTITY_AND_SECURITY.md#contrato-de-implementación-i12-25-11-2026). Las rutas restantes de este documento siguen como propuestas. En I1.2, `POST /api/auth/registro` devuelve 201 con `{usuarioId}`, `Location` no se emite; el usuario inicia sesión por separado. `POST /api/auth/login` acepta `{email,password,retorno?}` y responde `{usuarioId,nombre,capacidades,destino}`. `GET /api/auth/me` responde los tres primeros campos. `POST /api/auth/logout` devuelve 204. `GET /api/auth/csrf` responde `{headerName,token}`. La respuesta de login consume el destino contextual. El cliente React lo descarta tras usarlo, sin enviar una redirección al servidor.

La solicitud es multipart, con parte JSON `datos` y parte PNG `archivo`. `POST /api/solicitudes-docente` devuelve 201, `Location: /api/me/solicitud-docente` y DTO con `id,solicitanteId,institucion,motivo,correoInstitucional,estado,creadoEn,decididoPor,decididoEn,motivoDecision`. `GET /api/me/solicitud-docente` devuelve la más reciente. Las rutas administrativas GET lista, GET detalle, GET documento y POST `aprobar`, `rechazar`, `correccion` funcionan. La lista usa `estado,q,page,size,sort` y `PageDto`. El documento se sirve como `image/png` con `Cache-Control: no-store`. Cada POST de decisión recibe `{motivo}`. Las salidas de errores son `application/problem+json`.

El OpenAPI generado en `/v3/api-docs` se expone al administrador autenticado y refleja solo los controladores presentes. El esquema de cookie de sesión y la cabecera CSRF requieren un token de `GET /api/auth/csrf`; el cliente renueva el token tras login. Las rutas futuras quedan reservadas por la política de seguridad.

**Estado:** identidad/solicitud, actividad del ojo y vista previa protegida del modelo tienen rutas ejecutables descritas arriba; cursos, inscripciones, ficha asignada, historial y otros contratos inferiores siguen como propuesta. Consolidación de API V11 pp. 1–9, HU pp. 1, 3–7 y OF pp. 5, 11, 13–15. Los endpoints con marca **N** completan vacíos de V11 y requieren aprobación de contrato. La tabla define métodos por separado donde los PDF los agrupaban. `U` = autenticado, `E` = capacidad estudiante, `D` = docente aprobado, `A` = admin real; `propio`/`curso`/`inscrito` son verificaciones de Service con identidad de sesión. `—` = sin cuerpo. Las rutas `/api/me` no autorizan a un docente a leer apuntes de otro.

El modelo futuro [ANATOMIX Eye V1](ANATOMIX_EYE_V1_STRATEGY.md) tendrá un manifiesto por órgano. Su entrega y versionado exactos aún son contrato por cerrar: `ModeloOut`/`EstructuraOut` deben corresponder a `meshKey` comprobados del GLB, y el archivo/manifest protegido debe seguir la misma autorización. No anunciar corte, explosión o selección de partes hasta que el activo acepte esos modos. No se añade aquí una ruta definitiva por inferencia.

## Convenciones que aplican a todas las rutas

- JSON UTF-8 salvo `GET .../archivo` y comprobantes privados. DTO separados de entidades. UUID en rutas; IDs enviados no sustituyen identidad de sesión. Campos desconocidos de seguridad (`rol`, `actorId`, `titularId` en registro/intentos) se rechazan, no se ignoran. DTO de lectura no incluye hash, ruta privada, opción correcta previa a entrega, respuesta escrita ajena ni comprobante.
- Respuestas: 200 para lectura/actualización con DTO; 201 + Location para creación; 204 para logout/baja sin cuerpo; 400 para sintaxis/Bean Validation con errores por campo; 401 sin sesión; 403 sin rol, propiedad o inscripción; 404 inexistente; 409 para duplicado, transición inválida, intento ya entregado o versión obsoleta; 413/415 para archivo demasiado grande/tipo inválido según política aprobada; 500/503/504 solo según fallo real. El uso de 409 y 503 es propuesta de contrato. No prometer 500 ante cualquier validación.
- `ProblemDetail`: `type` interno estable, `title`/`detail` en español, `status`, `instance`, `code` estable, `fieldErrors` como lista `{field,message}` para 400, `traceId` opaco. Nunca incluir stack trace, valores privados o existencia de recurso ajeno más allá del 403 requerido por OF. Errores CSRF 403 con código `CSRF_INVALIDO`; sesión vencida 401.
- Listados: `page` base 0, `size` acotado por servidor (propuesta 1–50), `sort` solo lista permitida por recurso; salida `PageDto<T> {items,page,size,totalElements,totalPages}`. No aceptar sort por columna arbitraria. Búsqueda `q` normalizada y límite propuesto de longitud antes de fijar números. Cambiar filtros no rompe propiedad. Todas las consultas listadas son `@Transactional(readOnly=true)`.
- Mutaciones: `@Transactional` en Service, actor tomado de sesión, control de propietario/inscripción, validadores y auditoría. `version` en DTO de actualización de recurso principal, curso y apunte; comparar con `@Version`, 409 ante conflicto. Las respuestas 201/200 se emiten tras commit. No iniciar una transacción SQL para un log Mongo opcional.
- Formatos/límites exactos de nombre, texto, archivos, paginación y valores de enum son propuestas del [ER](ER_PHYSICAL.md) hasta aprobación. React Hook Form presenta los `fieldErrors` junto al campo y conserva entrada. OpenAPI/springdoc será el contrato ejecutable al iniciar backend.

## DTO comunes y de dominio

| DTO | Campos propuestos y restricciones |
|---|---|
| `RegistroIn` | `nombre`, `email`, `password`; obligatorios, email válido; sin rol ni ID de actor |
| `LoginIn` | `email`, `password`; obligatorios; CSRF requerido |
| `SesionOut` | `usuarioId`, `nombre`, `capacidades`, `csrfRefreshRequired`; no token de sesión en JSON |
| `CsrfOut` | `headerName`, `token`; no secreto de sesión |
| `PerfilIn/Out` | nombre/email válidos y preferencias permitidas; salida sin hash; cambio de correo puede requerir reautenticación, política pendiente |
| `ActividadIn/Out` | título, descripción, modo PUBLICA/CURSO, unidad/estructura/curso opcionales según modo; estado derivado por servicio; salida incluye ID, versión, autor, fechas y preguntas visibles según rol |
| `PreguntaIn/Out` | enunciado, tipo, puntos, orden, opciones; validación de pertenencia y de cuatro alternativas para la mini actividad inicial; `correcta` solo en DTO de edición docente |
| `IntentoActividadIn/Out` | entrada `respuestas:[{preguntaId,opcionId}]`; servidor ignora/rechaza puntaje o usuario aportado; salida puntuación/feedback tras entrega, nunca clave antes |
| `ApunteIn/Out` | título/contenido obligatorios, `categoriaAnatomica` y `estructuraId` opcionales, `version` para editar; salida dueño propio y fechas |
| `CursoIn/Out` | título, descripción, fechas/duración, versión; invitación aleatoria se genera en servidor y se muestra solo al crear/rotar al dueño, se conserva un digest para búsqueda |
| `EvaluacionIn/Out` | tipo PRACTICA/EXAMEN, preguntas, puntos e intentos permitidos; salida para estudiante oculta clave y respuestas de otros |
| `SolicitudDocenteIn/Out` | institución, motivo, correo institucional y comprobante privado; salida estado/fechas, no ruta física |
| `RecursoDelegadoIn/Out` **N** | título, contenido, tipoMaterial y `inscripcionId` de curso propio; salida `titularUsuarioId`, `actorUltimoCambioId`, estado y versión. Ningún campo permite suplantar autor de examen |

Los nombres restantes son DTO específicos, siempre separados de entidades JPA: `UnidadOut` (ID, nombre, estado), `CategoriaOut` (código, etiqueta), `ModeloOut` (ID, versión, licencia, estado), `EstructuraOut` (ID, meshKey, nombre, modelo), `RecursoOut` (ID, tipo, metadatos visibles), `ActividadPublicaOut` (preguntas sin clave) y `ActividadDocenteOut`/`PreguntaDocenteOut` (edición y versión). `CursoEstudianteOut`, `CursoDocenteOut`, `EvaluacionDocenteOut`, `VideoDocenteOut`, `MaterialOut`, `InscripcionOut` y `ParticipanteOut` exponen solo datos permitidos al actor; ningún listado incorpora rutas privadas ni comprobantes.

`VideoIn` y `MaterialIn` declaran título, fuente/archivo, tipo, licencia y metadatos permitidos; `PublicacionIn` contiene transición solicitada y versión. `IntentoEvaluacionIn` contiene respuestas referidas a preguntas/opciones; `IntentoEvaluacionOut`, `ResultadoOut` y `ResultadoDocenteOut` incluyen estado, puntaje y feedback según momento y rol. `CorreccionIn` contiene respuesta evaluada, puntaje y comentario, con versión; `DecisionDocenteIn` contiene motivo/comentario según acción; `CambioOut` expone fecha, actor, tipo de cambio y campos auditables filtrados. `PasswordIn` contiene contraseña actual/nueva; `PreferenciasIn/Out`, `PrivacidadOut` y `ConfirmacionBajaIn` solo datos propios, y `CodigoInvitacionIn` solo código. `RecursoRestauradoOut` contiene ID, estado y versión. Los límites de longitud, MIME y valores exactos se fijan tras aprobar el ER y la política de archivos.

## Público, autenticación y anatomía

| Método y ruta | Acceso/propiedad; entrada → salida | Validación y resultado especial | Fuente |
|---|---|---|---|
| GET `/api/unidades` | público; `page,size,sort,estado` → `PageDto<UnidadOut>` | Solo metadatos; 200 | API p. 6 |
| GET `/api/categorias-anatomicas` | público; — → `Lista<CategoriaOut>` | Categorías controladas, no requieren modelo disponible; 200 | API p. 3 |
| GET `/api/auth/csrf` **N** | público/sesión; — → CsrfOut | 200; token renovado tras login/logout | P1 seguridad |
| POST `/api/auth/registro` | público; RegistroIn → SesionOut | 201; 400 rol enviado, 409 email duplicado; propuesta: iniciar sesión al registrar y renovar CSRF | API pp. 1, 6 |
| POST `/api/auth/login` | público; LoginIn → SesionOut | 200, 401 credenciales; nueva sesión y CSRF | API pp. 1, 6 |
| GET `/api/auth/me` **N** | U; — → SesionOut | 200/401; autoridades desde servidor | P1 seguridad |
| POST `/api/auth/logout` | U; — → — | 204; invalidar sesión; CSRF | API pp. 1, 6 |
| GET `/api/unidades/{id}/modelos` | U; `page,size,sort` → `PageDto<ModeloOut>` | 200/404; sin ruta privada | API p. 6 |
| GET `/api/modelos/{id}/archivo` | U; — → binario GLB | 200/404; Content-Type y tamaño; controlar autorización y cache | API p. 6 |
| GET `/api/modelos/{id}/estructuras` | U; `page,size,sort` → `PageDto<EstructuraOut>` | 200/404; meshKey cotejado con modelo | API p. 6 |
| GET `/api/estructuras/{id}/recursos` | U; `page,size,sort,tipo` → `PageDto<RecursoOut>` | 200/404; video/archivo autorizado | API p. 6 |

`ModeloOut` incluye ID, versión, autor/licencia y estado, no `ruta_privada`. `EstructuraOut` contiene meshKey, nombre, función/datos y referencia de modelo; patología se clasifica editorialmente, no se asigna por texto de Figma. El endpoint de archivo puede necesitar cabeceras Range para GLB grande; decidir con activo real, sin publicarlo en carpeta estática.

## Actividad estudiantil y apuntes

| Método y ruta | Acceso/propiedad; entrada → salida | Validación y resultado especial | Fuente |
|---|---|---|---|
| GET `/api/actividades/publicadas` | U; `q,page,size,sort,unidadId` → `PageDto<ActividadPublicaOut>` | 200; solo publicadas, curso privado exige inscripción | API p. 6 |
| GET `/api/actividades/{id}` | U; — → ActividadPublicaOut | 200/403/404; preguntas sin clave ni respuesta ajena | API p. 6 |
| POST `/api/actividades/{id}/intentos` | U; IntentoActividadIn → IntentoActividadOut | 201; actividad publicada, usuario desde sesión, preguntas/opciones válidas; corrección y guardado transaccional, 409 doble entrega | API p. 6 |
| GET `/api/me` **I** | U propio; — → PerfilOut | 200; UUID, nombre, correo normalizado y capacidades propias | API p. 7; Prompt 031 |
| PUT `/api/me` **I** | U propio; PerfilIn → PerfilOut | 200/400/409 email duplicado; nombre y correo se normalizan en servidor | API p. 7; Prompt 031 |
| DELETE `/api/me` | U propio; ConfirmacionBajaIn → — | 204; reautenticación previa por definir; baja conforme retención | API p. 7 |
| PATCH `/api/me/password` **I** | U propio; PasswordIn → — | 204; contraseña actual, nueva válida, BCrypt; conserva sesión actual; revocación de otras sesiones pendiente | API p. 7; Prompt 031 |
| GET `/api/me/preferencias` | U propio; — → PreferenciasOut | 200 | API p. 7 |
| PATCH `/api/me/preferencias` | U propio; PreferenciasIn → PreferenciasOut | 200; solo notificaciones por correo | API p. 7 |
| GET `/api/me/privacidad` | U propio; — → PrivacidadOut | 200; solo datos propios | API p. 7 |
| GET `/api/me/apuntes` | E propio; `q,categoria,page,size,sort` → `PageDto<ApunteOut>` | 200; incluir Sin categoría vía filtro nulo acordado | API pp. 3, 7 |
| POST `/api/me/apuntes` | E propio; ApunteIn → ApunteOut | 201; categoría null permitida, no dueño enviado | API pp. 3, 7 |
| GET `/api/me/apuntes/{id}` | E propio; — → ApunteOut | 200/403 ajeno/404 ausente | API pp. 3, 7 |
| PUT `/api/me/apuntes/{id}` | E propio; ApunteIn+version → ApunteOut | 200/400/403/409 versión | API pp. 3, 7 |
| DELETE `/api/me/apuntes/{id}` | E propio; — → — | 204/403; baja lógica y confirmación UI | API pp. 3, 7 |

El cliente confirma antes de DELETE, pero Spring no confía en la confirmación como permiso. La entrega de actividad en un POST único es la opción mínima coherente con API V11; si el producto exige guardar progreso por pregunta, diseñar nuevas rutas/estados antes de implementarlas. Un intento anónimo nunca se crea. La visualización de feedback completo antes/después se ajusta a la política educativa; las claves se protegen hasta el momento autorizado.

## Solicitud, cursos e inscripción

| Método y ruta | Acceso/propiedad; entrada → salida | Validación y resultado especial | Fuente |
|---|---|---|---|
| POST `/api/solicitudes-docente` | U propio; SolicitudDocenteIn + archivo → SolicitudDocenteOut | 201; campos/archivo válidos, no rol automático, 409 solicitud abierta | API p. 7 |
| GET `/api/me/solicitud-docente` | U propio; — → SolicitudDocenteOut | 200/404; no documento físico | API p. 7 |
| GET `/api/me/inscripciones` | E propio; `page,size,sort,estado` → `PageDto<InscripcionOut>` | 200 | API p. 7 |
| POST `/api/me/inscripciones` | E propio; CodigoInvitacionIn → InscripcionOut | 201/400/409; código válido, curso ACTIVO, no duplicar | API p. 7 |
| GET `/api/me/cursos/{id}` | E inscrito; — → CursoEstudianteOut | 200/403/404; inscripción ACTIVA | API p. 7 |
| POST `/api/me/evaluaciones/{id}/intentos` | E inscrito; IntentoEvaluacionIn → IntentoEvaluacionOut | 201; límites, puntaje servidor, transacción; 409 doble entrega | API p. 7 |
| GET `/api/me/evaluaciones/{id}/resultados` | E propio e inscrito; `page,size,sort` → `PageDto<ResultadoOut>` | 200/403; resultados propios según política de publicación | API p. 7 |

`CodigoInvitacionIn` contiene código temporal de invitación, no identidad de otro estudiante. `IntentoEvaluacionIn` contiene respuestas, nunca `puntaje` o `estudianteId` confiables. La solicitud docente ejecutable usa `multipart/form-data`, PNG de 2 MiB, recodificación y `bytea`; cualquier ampliación a otros MIME o tamaños requiere un contrato nuevo antes de exponerla.

## Gestión docente

| Método y ruta | Acceso/propiedad; entrada → salida | Validación y resultado especial | Fuente |
|---|---|---|---|
| GET `/api/docente/actividades` | D; `q,estado,page,size,sort` → `PageDto<ActividadDocenteOut>` | 200; solo propias | API p. 8 |
| POST `/api/docente/actividades` | D; ActividadIn → ActividadDocenteOut | 201; crear BORRADOR, no duplicado según regla aprobada | API p. 8 |
| GET `/api/docente/actividades/{id}` | D dueño; — → ActividadDocenteOut | 200/403/404 | API p. 8 |
| PUT `/api/docente/actividades/{id}` | D dueño; ActividadIn+version → ActividadDocenteOut | 200/400/403/409; no editar estado por campo libre | API p. 8 |
| DELETE `/api/docente/actividades/{id}` | D dueño; — → — | 204; baja lógica, historial y versión | API p. 8 |
| PATCH `/api/docente/actividades/{id}/publicacion` | D dueño; PublicacionIn → ActividadDocenteOut | 200/409 transición inválida; preguntas válidas para publicar | API p. 8 |
| POST `/api/docente/actividades/{id}/preguntas` | D dueño; PreguntaIn → PreguntaDocenteOut | 201; puntos/opciones válidos; actividad editable | API p. 8 |
| PUT `/api/docente/actividades/{id}/preguntas/{preguntaId}` **N** | D dueño; PreguntaIn → PreguntaDocenteOut | 200/403/409; pregunta pertenece a actividad y versión de raíz | API p. 8, ID faltante |
| DELETE `/api/docente/actividades/{id}/preguntas/{preguntaId}` **N** | D dueño; — → — | 204/403/409; sin romper intentos previos: archivar versión o impedir si hay entregas | API p. 8, ID faltante |
| GET `/api/docente/videos` | D; `q,page,size,sort,estado` → `PageDto<VideoDocenteOut>` | 200; propios | API p. 8 |
| POST `/api/docente/videos` | D; VideoIn → VideoDocenteOut | 201; URL/archivo/MIME/licencia revisados | API p. 8 |
| GET `/api/docente/videos/{id}` | D dueño; — → VideoDocenteOut | 200/403/404 | API p. 8 |
| PUT `/api/docente/videos/{id}` | D dueño; VideoIn → VideoDocenteOut | 200/400/403 | API p. 8 |
| DELETE `/api/docente/videos/{id}` | D dueño; — → — | 204; baja lógica | API p. 8 |
| GET `/api/docente/cursos` | D; `q,estado,page,size,sort` → `PageDto<CursoDocenteOut>` | 200; propios | API p. 8 |
| POST `/api/docente/cursos` | D; CursoIn → CursoDocenteOut | 201; código generado servidor, BORRADOR | API p. 8 |
| GET `/api/docente/cursos/{id}` | D dueño; — → CursoDocenteOut | 200/403/404 | API p. 8 |
| PUT `/api/docente/cursos/{id}` | D dueño; CursoIn+version → CursoDocenteOut | 200/400/403/409 | API p. 8 |
| DELETE `/api/docente/cursos/{id}` | D dueño; — → — | 204; baja lógica, sin borrar inscripciones/resultados | API p. 8 |
| POST `/api/docente/cursos/{id}/materiales` | D dueño; MaterialIn/archivo → MaterialOut | 201/413/415; curso válido, contenido privado | API p. 8 |
| GET `/api/docente/cursos/{id}/evaluaciones` | D dueño; `page,size,sort,estado` → `PageDto<EvaluacionDocenteOut>` | 200 | API p. 8 |
| POST `/api/docente/cursos/{id}/evaluaciones` | D dueño; EvaluacionIn → EvaluacionDocenteOut | 201; puntos/estado válidos | API p. 8 |
| PUT `/api/docente/evaluaciones/{id}` | D dueño del curso; EvaluacionIn → EvaluacionDocenteOut | 200/400/403/409; preguntas consistentes | API p. 8 |
| GET `/api/docente/cursos/{id}/participantes` | D dueño; `page,size,sort,estado` → `PageDto<ParticipanteOut>` | 200; solo inscritos de curso propio | API p. 8 |
| GET `/api/docente/evaluaciones/{id}/resultados` | D dueño; `page,size,sort` → `PageDto<ResultadoDocenteOut>` | 200; solo curso propio | API p. 8 |
| PUT `/api/docente/evaluaciones/{id}/resultados/{intentoId}` **N** | D dueño; CorreccionIn → ResultadoDocenteOut | 200/403/409; corregir respuesta escrita pendiente, actor auditado | API p. 8, acción sin ruta |
| POST `/api/docente/papelera/{tipo}/{id}/restaurar` | D dueño; — → RecursoRestauradoOut | 200/403/409; tipo permitido, plazo/estado/colisión según política; nunca restaura recurso ajeno | API p. 8 |
| GET `/api/docente/historial` **N** | D dueño; `tipo,id,page,size,sort` → `PageDto<CambioOut>` | 200/403; no secretos; historial de sus recursos | OF p. 14, API p. 9 solo admin |

Para resultados y cambios se conserva `actorUsuarioId` distinto del `titularUsuarioId` cuando el docente actúa en nombre de alguien. `PublicacionIn` permite transición explícita, no aceptar cualquier string o estado client-side. Restauración vuelve a BORRADOR según propuesta ER, su plazo requiere aprobación. El estado PUBLICADA no autoriza acceso anónimo.

## Ficha de estudio asignada al estudiante — propuesta N

Rutas nuevas sobre una inscripción del curso propio: permiten cumplir OF §§5.1/5.7 sin atribuir al estudiante una acción que hizo el docente. El estudiante puede leer la ficha desde su curso; **no** se abre permiso sobre `ApuntePersonal`. En cada ruta docente: `D` y curso propio, inscripción del mismo curso, titular = inscrito, estado ACTIVA al crear/editar; restauración puede operar tras baja según política de inscripción. Transacción SQL guarda ficha + `registro_cambio` con actor real.

| Método y ruta | Entrada → salida | Condiciones y códigos |
|---|---|---|
| GET `/api/docente/cursos/{cursoId}/inscripciones/{inscripcionId}/fichas` **N** | `page,size,sort,estado` → `PageDto<RecursoDelegadoOut>` | 200/403/404; docente dueño e inscripción del curso |
| POST `/api/docente/cursos/{cursoId}/inscripciones/{inscripcionId}/fichas` **N** | RecursoDelegadoIn → RecursoDelegadoOut | 201/400/403/409; titular inferido de inscripción, actor sesión |
| GET `/api/docente/cursos/{cursoId}/inscripciones/{inscripcionId}/fichas/{id}` **N** | — → RecursoDelegadoOut | 200/403/404; asociación exacta |
| PUT `/api/docente/cursos/{cursoId}/inscripciones/{inscripcionId}/fichas/{id}` **N** | RecursoDelegadoIn+version → RecursoDelegadoOut | 200/400/403/409; auditoría/versionado |
| PATCH `/api/docente/cursos/{cursoId}/inscripciones/{inscripcionId}/fichas/{id}/publicacion` **N** | PublicacionIn → RecursoDelegadoOut | 200/403/409; BORRADOR→PUBLICADA o PUBLICADA→BORRADOR, versión y actor auditados |
| DELETE `/api/docente/cursos/{cursoId}/inscripciones/{inscripcionId}/fichas/{id}` **N** | — → — | 204/403/409; baja lógica y confirmación UI |
| POST `/api/docente/cursos/{cursoId}/inscripciones/{inscripcionId}/fichas/{id}/restaurar` **N** | — → RecursoDelegadoOut | 200/403/409; colisión/plazo/estado aprobados |
| GET `/api/me/cursos/{cursoId}/fichas` **N** | `page,size,sort` → `PageDto<RecursoDelegadoOut>` | 200/403; sesión, curso ACTIVO e inscripción ACTIVA; solo PUBLICADA del titular |
| GET `/api/me/cursos/{cursoId}/fichas/{id}` **N** | — → RecursoDelegadoOut | 200/403/404; titular inscrito, curso ACTIVO y ficha PUBLICADA |

Crear ficha en BORRADOR; el docente la publica mediante la ruta explícita. Restaurar vuelve a BORRADOR y requiere publicación de nuevo, para no exponer contenido involuntariamente. Pantallas necesarias: en panel docente, curso → participantes → ficha asignada por estudiante, listado, formulario, detalle, control de publicación, confirmación de baja y papelera/restauración; en estudiante, curso → fichas recibidas, solo lectura. Cubrir 360/768/1280 px. El docente no envía examen o respuesta en nombre del estudiante ni consulta sus apuntes privados.

## Revisión administrativa

| Método y ruta | Acceso/propiedad; entrada → salida | Validación y resultado especial | Fuente |
|---|---|---|---|
| GET `/api/admin/solicitudes-docente` | A; `estado,page,size,sort` → `PageDto<SolicitudDocenteOut>` | 200; solo administrador real | API p. 9 |
| GET `/api/admin/solicitudes-docente/{id}` | A; — → SolicitudDocenteOut | 200/404 | API p. 9 |
| GET `/api/admin/solicitudes-docente/{id}/documento` | A; — → binario privado | 200/404; no URL física ni cache pública | API p. 9 |
| POST `/api/admin/solicitudes-docente/{id}/aprobar` | A; DecisionDocenteIn → SolicitudDocenteOut | 200/409; estado PENDIENTE/CORRECCION resuelta, transacción rol+perfil+historial | API p. 9 |
| POST `/api/admin/solicitudes-docente/{id}/rechazar` | A; DecisionDocenteIn → SolicitudDocenteOut | 200/400/409; motivo obligatorio, historial | API p. 9 |
| POST `/api/admin/solicitudes-docente/{id}/correccion` | A; DecisionDocenteIn → SolicitudDocenteOut | 200/400/409; mensaje de corrección y estado | API p. 9 |
| GET `/api/admin/auditoria` | A; `tipo,id,actor,page,size,sort` → `PageDto<CambioOut>` | 200; datos filtrados, sin secretos ni comprobantes | API p. 9 |

Una solicitud APROBADA/RECHAZADA no se resuelve dos veces. El administrador debe estar provisionado fuera del registro público. `DecisionDocenteIn` no contiene rol libre: la acción determina el cambio permitido.

## Rutas y comportamientos todavía sujetos a aprobación

1. Esquema de identidad A/B y topología de sesiones/CSRF; registro inicia sesión o exige login; expiración y cierre de otras sesiones.
2. Recurso delegado, sus pantallas y rutas **N**; una entidad de apoyo distinta podría cumplir el mismo caso oficial si conserva titular/actor separados.
3. Identificadores individuales de pregunta, edición de evaluaciones con respuestas previas, política de corrección y revisión; la salida `GET resultados` no define cómo se corrige manualmente.
4. Regla exacta de publicación/retirada, edición de actividades con intentos, plazo de restauración, colisiones y códigos 409.
5. Contratos finales de archivo/tamaño/licencia, categorías, filtros, límites, invitaciones, privacidad y acceso a historial.

No se genera OpenAPI ejecutable en P1. Antes de implementar cada grupo, aprobar estos campos/rutas y traducirlos a OpenAPI con pruebas de contrato y de permisos. La tabla es una propuesta revisable, no una afirmación de endpoints funcionando.

## Contratos implementados — Práctica unificada del curso y Mis apuntes (Prompts 044–049)

| Método y ruta | Acceso; entrada → salida | Reglas y códigos |
|---|---|---|
| GET `/api/me/cursos/{cursoId}/practica/resumen` | E con inscripción `ACTIVA` en curso `PUBLICADO` → `PracticaUnificadaDtos.ResumenOut` | 200/403/404; agrega preguntas de todas las prácticas activas del curso, estado global, historial unificado e historial individual previo conservado |
| POST `/api/me/cursos/{cursoId}/practica/intentos/iniciar` | E inscrito → `PracticaUnificadaDtos.ActivoOut` | 200/403/404/409; reanuda intento `INICIADO` existente o crea nuevo snapshot de preguntas ordenadas globalmente |
| PUT `/api/me/cursos/{cursoId}/practica/intentos/{intentoId}/respuestas` | E titular del intento; `GuardarRespuestasIn` → `GuardarRespuestasOut` | 200/400/403/404/409; guardado de borrador con control de `@Version` |
| POST `/api/me/cursos/{cursoId}/practica/intentos/{intentoId}/entregar` | E titular del intento; `EntregarIntentoIn` → `PracticaUnificadaDtos.ResultadoOut` | 200/400/403/404/409; calcula puntaje y porcentaje global ponderado en backend, rechaza doble entrega (409) |
| GET `/api/me/cursos/{cursoId}/practica/intentos/{intentoId}/resultado` | E titular del intento → `PracticaUnificadaDtos.ResultadoOut` | 200/403/404/409; solo intentos `ENTREGADO` del estudiante y curso exactos |
| GET/POST/PUT/DELETE `/api/me/apuntes` y `/api/me/apuntes/{id}/restaurar` | E autenticado (nunca visible para docentes ni otros usuarios) → `ApunteOut` | 200/201/204/400/403/404/409; sanitización HTML estricta por lista blanca en servidor, baja lógica y papelera personal |

## Contratos implementados — MongoDB `evento_exploracion` y Fichas educativas asignadas (Prompt 054)

| Método y ruta | Acceso y propiedad; entrada → salida | Validación, auditoría y comportamiento ante fallos |
|---|---|---|
| POST `/api/exploracion/eventos` | Sesión autenticada + CSRF; `EventoExploracionIn` → `EventoExploracionOut` | `201` al insertar evento nuevo; `200` idempotente si `eventoId` ya existe; `400` ante tipo/estructura/metadatos fuera de lista blanca; `401` anónimo; `403` sin CSRF o sin permiso sobre `cursoId`; `429` ante exceso de frecuencia; `503` (`ProblemDetail` `SERVICIO_DOCUMENTAL_NO_DISPONIBLE`) si MongoDB no responde, sin invalidar sesión ni afectar PostgreSQL |
| GET `/api/docente/estudiantes/{inscripcionId}/fichas` | `DOCENTE` dueño del curso de la inscripción → `List<FichaDocenteResumenOut>` | `200/401/403/404`; lista fichas activas (`BORRADOR` y `PUBLICADA`) dirigidas al estudiante inscrito |
| GET `/api/docente/estudiantes/{inscripcionId}/fichas/papelera` | `DOCENTE` dueño del curso de la inscripción → `List<FichaDocenteResumenOut>` | `200/401/403/404`; papelera exclusiva de fichas asignadas (`ELIMINADA`), independiente de la papelera de cursos D18 |
| POST `/api/docente/estudiantes/{inscripcionId}/fichas` | `DOCENTE` dueño del curso con inscripción `ACTIVA`; `FichaAsignadaCrearIn` → `FichaDocenteDetalleOut` | `201/400/401/403/404`; valida `@ContenidoEducativoValido`, sanitiza HTML en servidor, separa `docenteId` (creador/actor) de `titularUsuarioId` (estudiante destinatario) y registra evento `CREADA` (y `PUBLICADA` si `publicar=true`) |
| GET `/api/docente/fichas/{fichaId}` | `DOCENTE` propietario de la ficha → `FichaDocenteDetalleOut` | `200/401/403/404`; incluye contenido sanitizado e historial `auditoria_ficha_asignada` |
| PUT `/api/docente/fichas/{fichaId}` | `DOCENTE` propietario; `FichaAsignadaEditarIn` (`version` obligatoria) → `FichaDocenteDetalleOut` | `200/400/401/403/404/409`; control optimista `@Version`, sanitización XSS y auditoría `EDITADA` |
| PATCH `/api/docente/fichas/{fichaId}/publicacion` | `DOCENTE` propietario; `FichaAsignadaPublicarIn` (`publicar`, `version`) → `FichaDocenteDetalleOut` | `200/400/401/403/404/409`; alterna `BORRADOR` ↔ `PUBLICADA` con auditoría `PUBLICADA`/`DESPUBLICADA` |
| DELETE `/api/docente/fichas/{fichaId}?version={v}` | `DOCENTE` propietario → vacío | `204/401/403/404/409`; baja lógica a `ELIMINADA` con `eliminado_en` y auditoría `ELIMINADA_LOGICA` |
| POST `/api/docente/fichas/{fichaId}/restaurar` | `DOCENTE` propietario; `FichaAsignadaVersionIn` opcional → `FichaDocenteDetalleOut` | `200/401/403/404/409`; restaura estrictamente a `BORRADOR` (nunca republica automáticamente) y audita `RESTAURADA_BORRADOR` |
| GET `/api/me/cursos/{cursoId}/fichas` | Estudiante con inscripción `ACTIVA` en curso `PUBLICADO` → `List<FichaEstudianteResumenOut>` | `200/401/403`; devuelve únicamente fichas `PUBLICADA` cuyo `titularUsuarioId` coincide con la sesión |
| GET `/api/me/cursos/{cursoId}/fichas/{fichaId}` | Estudiante titular con inscripción `ACTIVA` en curso `PUBLICADO` → `FichaEstudianteDetalleOut` | `200/401/403/404`; solo lectura de fichas `PUBLICADA` propias; devuelve `403` si pertenece a otro estudiante del curso y `404` si está en `BORRADOR` o `ELIMINADA` |

## Actualización post-EVA2 — Paginación real y optimización JPA (Prompt 067 · 01-12-2026)

Cambios posteriores a la entrega EVA2 (commit `168a67c`) para sustituir listados sin paginación o paginados en memoria por paginación real en PostgreSQL mediante Spring Data JPA `Pageable` y `PageDto<T>`:

| Método y ruta | Parámetros admitidos y ordenamiento permitido | Respuesta y reglas |
|---|---|---|
| GET `/api/docente/estudiantes/{inscripcionId}/fichas` | `q`, `estado` (`BORRADOR`\|`PUBLICADA`), `page` (def. `0`), `size` (def. `10`, máx. `50`), `sort` (`actualizadoEn`\|`creadoEn`\|`titulo`\|`estado`, `asc`\|`desc`, def. `actualizadoEn,desc`) | `PageDto<FichaDocenteResumenOut>` (antes `List`); desempate determinista por `id ASC`; propiedad verificada antes de paginar |
| GET `/api/docente/estudiantes/{inscripcionId}/fichas/papelera` | `q`, `page` (def. `0`), `size` (def. `10`, máx. `50`), `sort` (`eliminadoEn`\|`actualizadoEn`\|`creadoEn`\|`titulo`, `asc`\|`desc`, def. `eliminadoEn,desc`) | `PageDto<FichaDocenteResumenOut>` (antes `List`); `eliminadoEn` con `NULLS LAST` + `id ASC`; solo fichas `ELIMINADA` |
| GET `/api/me/cursos/{cursoId}/fichas` | `q`, `page` (def. `0`), `size` (def. `10`, máx. `50`), `sort` (`actualizadoEn`\|`creadoEn`\|`titulo`, `asc`\|`desc`, def. `actualizadoEn,desc`) | `PageDto<FichaEstudianteResumenOut>` (antes `List`); exige curso `PUBLICADO` e inscripción `ACTIVA`; solo fichas `PUBLICADA` propias |
| GET `/api/videos/publicados` | `unidadId`, `estructuraId`, `estructuraMeshKey`, `soloGenerales` (def. `false`), `q`, `page` (def. `0`), `size` (def. `12`, máx. `50`), `sort` (`actualizadoEn`\|`creadoEn`\|`titulo`, `asc`\|`desc`, def. `actualizadoEn,desc`) | `PageDto<AdminDtos.VideoOut>` (antes `List`); exige sesión autenticada; solo videos `PUBLICADA`; permite filtrado por estructura (`estructuraMeshKey`) o generales de la unidad (`soloGenerales=true`) con paginación progresiva en el explorador |
| GET `/api/admin/papelera` | `tipo` (`ACTIVIDAD_GENERAL`\|`VIDEO_GENERAL`), `q`, `page` (def. `0`), `size` (def. `12`, máx. `50`), `sort` (`eliminadoEn`\|`titulo`\|`actualizadoEn`\|`creadoEn`, `asc`\|`desc`, def. `eliminadoEn,desc`) | `PageDto<AdminDtos.PapeleraItemOut>` (contrato conservado, ahora paginado en PostgreSQL sobre `RecursoEducativo` con `JOINED`) |
| GET `/api/admin/auditoria` | `q`, `accion`, `recursoTipo`, `actorId`, `desde`, `hasta`, `page` (def. `0`), `size` (def. `15`, máx. `50`), `sort` (`ocurridoEn`\|`accion`\|`recursoTipo`, `asc`\|`desc`, def. `ocurridoEn,desc`) | `PageDto<AdminDtos.AuditoriaItemOut>` (contrato conservado, ahora paginado en PostgreSQL sobre la vista `v_auditoria_consolidada`) |
| GET `/api/docente/catalogo-anatomia` y GET `/api/admin/catalogo` | Sin cambios de parámetros | Contratos `CatalogoAnatomiaOut` y `AdminDtos.CatalogoAdminOut` conservados; consultas SQL acotadas (`O(1)`) sin N+1 |

## Contrato OpenAPI 3.1 y Swagger UI (Prompt 069 · 02-12-2026)

El backend publica la especificación ejecutable **ANATOMIX API REST** (`version: 1.0.0-eva3`, OpenAPI 3.1) e integra Swagger UI mediante `springdoc-openapi-starter-webmvc-ui:2.8.17` (en sustitución de `springdoc-openapi-starter-webmvc-api`, sin duplicación de artefactos):

- **Rutas y control de acceso (`SeguridadHttp`):** `/v3/api-docs`, `/v3/api-docs/**`, `/v3/api-docs.yaml`, `/swagger-ui.html` y `/swagger-ui/**` exigen sesión autenticada revalidada por `ActualizarSesionFilter` y autoridad `ADMIN` (`401` anónimo, `403` `ESTUDIANTE`/`DOCENTE` sin `ADMIN`, `404` para `ADMIN` cuando está deshabilitado en `prod`).
- **Activación explícita por entorno:** `springdoc.api-docs.enabled=${ANATOMIX_OPENAPI_ENABLED:true}` y `springdoc.swagger-ui.enabled=${ANATOMIX_SWAGGER_UI_ENABLED:true}` en `application.properties`; ambos quedan en `false` por defecto en `application-prod.properties`.
- **Configuración de Swagger UI:** `persist-authorization=false` (nunca persiste tokens en `localStorage`), `with-credentials=true`, `display-request-duration=true`, `filter=true`, `operations-sorter=alpha`, `try-it-out-enabled=true`. En desarrollo local, `frontend/vite.config.ts` proxya `/swagger-ui.html`, `/swagger-ui` y `/v3/api-docs` a `http://127.0.0.1:8080` para reutilizar la cookie HttpOnly `JSESSIONID` sin cruzar orígenes.
- **Esquemas de seguridad OpenAPI (`ContratoOpenApi`):**
  - `sesion`: `apiKey` en cookie `JSESSIONID` (HttpOnly, gestionada automáticamente por el navegador).
  - `csrf`: `apiKey` en cabecera `X-CSRF-TOKEN` aplicada a **todos** los métodos mutables (`POST`, `PUT`, `PATCH`, `DELETE`), obtenida desde `GET /api/auth/csrf` y renovada tras cada `login`/`logout`.
- **Esquemas transversales y cobertura:** `Problema` (RFC 9457 `ProblemDetail`: `type`, `title`, `status`, `detail`, `instance`, `code`, `traceId` obligatorios y `fieldErrors` como arreglo de `ErrorCampo`), `ErrorCampo` (`field`, `message`), `PageDto<T>` (`items`, `page`, `size`, `totalElements`, `totalPages`), binarios (`model/gltf-binary`, `image/png`, `application/pdf`, `image/jpeg`), `multipart/form-data` y códigos reales (`200`, `201`, `204` sin cuerpo, `400`, `401`, `403`, `404`, `409`, `413`, `415`, `429`, `500` en descargas de E/S binaria y `503` en MongoDB). Todas las respuestas `4xx`/`5xx` de los 131 endpoints declaran estrictamente `Content-Type: application/problem+json` con `$ref: #/components/schemas/Problema`.
- **Inventario documentado:** **24 controladores REST y 131 endpoints** agrupados en los 14 dominios funcionales (`Estado del sistema`, `Autenticación y perfil`, `Catálogo anatómico`, `Modelo 3D`, `Exploración y eventos`, `Apuntes personales`, `Cursos`, `Inscripciones e invitaciones`, `Actividades`, `Prácticas y evaluaciones`, `Materiales educativos`, `Fichas asignadas`, `Solicitudes docentes` y `Administración`), sin exposición de entidades JPA ni campos internos sensibles (`passwordHash`, `rutaPrivada`, `rutaAlmacenamiento`, `epocaSesion`, `documentoPng`, `codigoHash`).

## Fortalecimiento de contratos y seguridad (Prompts 072 y 072.1 · 02-12-2026)

- **Alineación retrocompatible de `POST /api/actividades/{id}/intentos`:** mantiene la ruta, la restricción de entrega única pública (`409`) y el inventario OpenAPI intacto (**131 operaciones**, **104 rutas**, **14 dominios**), ampliando `IntentoActividadIn` de 3 preguntas fijas a `1..20` preguntas y admitiendo `opcionId` (selección única legada) o `opcionIds` (selección múltiple/unificada, excluyentes por pregunta). Delega calificación y validaciones a `MotorPreguntasService.corregirRespuestas` (igualdad exacta del conjunto de opciones correctas sin puntuación parcial), persiste `puntajeMaximo` y `aprobado` compatibles con `/api/evaluaciones/{id}/intentos/{intentoId}/resultado`, y documenta en `/v3/api-docs` `opcionIds` en `RespuestaIn` y `opcionesCorrectasIds` junto a `opcionCorrectaId` en `RespuestaOut`.
- **Autorización `@PreAuthorize` y errores `ConstraintViolationException`:** `ManejadorErrores` reenvía `AccessDeniedException` hacia `ExceptionTranslationFilter` (garantizando `403 ACCESO_DENEGADO` / `401` `application/problem+json` RFC 9457 en vez de `500` cuando falla seguridad de métodos, p. ej. `ADMIN` o `DOCENTE` exclusivo sin rol `ESTUDIANTE` sobre `/api/me/solicitud-docente`, `/api/me/apuntes` o `/api/me/inscripciones`) y reporta `fieldErrors` en español desde `ValidationMessages.properties` ante violaciones `@Validated` en parámetros (`size`, `page`).
- **Limitación de frecuencia `429` acotada y atómica:** `POST /api/exploracion/eventos`, `GET /api/invitaciones/{codigo}` y `POST /api/me/inscripciones` conservan `429 DEMASIADOS_INTENTOS` (`application/problem+json`) con aislamiento por usuario, tope global de 10 000 claves sin expulsar ventanas activas (*fail-closed*) y reserva atómica de intentos que elimina condiciones de carrera concurrentes.
