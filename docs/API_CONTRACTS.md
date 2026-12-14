# Contratos REST Vigentes — ANATOMIX API (`1.0.0-eva3`)

**Retorno seguro tras autenticación (080):** `POST /api/auth/login` admite `retorno` solo para rutas estudiantiles existentes: `/catalogo`, `/perfil`, `/explorador/ojo`, `/mis-cursos`, `/apuntes`, `/unirse` (con código opcional), `/cursos/{uuid}`, `/cursos/{uuid}/practica`, `/cursos/{uuid}/examen` y `/actividades/{uuid}` (esta última conserva una pantalla de aplazamiento). Las secciones de curso `materiales`, `fichas` y `exploracion` no son rutas independientes. El retorno a pantallas docentes y administrativas se valida en el cliente por clasificación y rol después del login; no se envía al parámetro `retorno` del servidor.

**Videos por modelo (079.9.5.7):** `POST /api/admin/videos` y `POST /api/admin/videos/local` requieren `modeloId` de un modelo utilizable perteneciente a `unidadId`; `estructuraId` debe ser `null`. En `PUT` se preservan asociaciones históricas si permanecen sin cambios; no se permite crear vínculos a estructuras ni quitar el modelo de un video ya asociado. `GET /api/videos/publicados` acepta `modeloId` opcional para filtrar la colección de un modelo.

**Edición de videos administrativos (079.9.6.22):** `PUT /api/admin/videos/{id}`, `PUT /api/admin/videos/{id}/local` y `PUT /api/admin/videos/{id}/archivo?version=N` requieren estado `BORRADOR` y versión vigente. Si el recurso está publicado o archivado, responden `409` antes de modificar metadatos o archivos. Para editar, primero se confirma `PATCH /api/admin/videos/{id}/estado` con `accion=BORRADOR`; después de guardar puede publicarse nuevamente con `accion=PUBLICAR`.

## Compatibilidad educativa 079.2.4 (V18)

- **Regla educativa 3 (`CursoOut.versionReglaEducativa = 3`):** una práctica por cada modelo anatómico seleccionado en el curso (con `PracticaCursoIn.preguntasObjetivo` entre 1 y 20, expuesto en `PracticaCursoOut` y `ActividadDisponibleOut`). Se bloquea el avance docente al examen (`PUT /api/docente/cursos/{id}/examen`, `POST .../examen/preguntas`, `POST .../examen/finalizar`) y la publicación hasta completar las prácticas requeridas. Los cursos de versión 1 y 2 no compatibles conservan sus reglas.
- **Eliminación protegida:** nuevo endpoint `GET /api/docente/actividades/{id}/cursos-asociados` (`ActividadCursosAsociadosOut`: `totalCursos`, `cursosNoVisibles`, `conResultados`, `cursos`) restringido al docente propietario. `DELETE /api/docente/actividades/{id}` devuelve `409` si existen vínculos con cualquier curso (incluidos cursos en papelera) o intentos/respuestas registradas. En cursos de regla 3, `DELETE /api/docente/cursos/{id}/practicas/{actividadId}/eliminar` devuelve `409` (debe retirarse del curso y gestionarse desde la biblioteca).
- **Alternativas múltiples y puntuación parcial:** `PreguntaMotorOut` y `PracticaUnificadaDtos.PreguntaActivaOut` incorporan `cantidadRespuestasCorrectas` (sin exponer claves ni explicaciones durante intentos activos). Los intentos nuevos persisten `politica_puntuacion = 2` (proporcional a 2 decimales `HALF_UP`, sin penalizaciones negativas, máximo seleccionable igual a `cantidadRespuestasCorrectas`); los históricos conservan `politica_puntuacion = 1`.

## Compatibilidad educativa 079.2.2

`CursoOut` añade `versionReglaEducativa` (1 para cursos anteriores; 2 para cursos nuevos). Las rutas, métodos y cuerpos de entrada no cambian. En cursos de versión 2, `POST /api/docente/cursos/{id}/practicas` y `/practicas/asociar` rechazan una segunda práctica; la asociación acepta una sola actividad. El examen permite configuración y preguntas incompletas en borrador, admite hasta 20 preguntas y exige exactamente 20 válidas en `/examen/finalizar` y al pasar el curso a `PUBLICADO`. Los cursos de versión 1 mantienen su multiplicidad y umbrales anteriores. Los errores usan el contrato `ProblemDetail` existente.

- **Estado:** **Implementado y verificado** sobre `backend/` (26 `@RestController`, **155 operaciones REST**, **125 rutas únicas**, **14 dominios OpenAPI** — incluye `POST /api/me/cursos/{cursoId}/practica/intentos/{intentoId}/preguntas/{preguntaId}/comprobar` de `079.10.6.5`).
- **Fuente ejecutable:** especificación OpenAPI 3.1 en `GET /v3/api-docs` e interfaz Swagger UI en `/swagger-ui/index.html` (restringidos estrictamente a sesión con autoridad `ADMIN`, deshabilitados por defecto en `application-prod.properties`).
- **Referencia de validación:** [EVA3_VALIDATION.md](EVA3_VALIDATION.md) y [CODE_QUALITY.md](CODE_QUALITY.md).

> [!NOTE]
> Este documento consolida el contrato real implementado del backend al cierre de su etapa de desarrollo activo, sustituyendo el borrador histórico de planificación P1/V11. No duplica íntegramente los esquemas DTO generados automáticamente por `springdoc-openapi-starter-webmvc-ui:2.8.17`.

---

## 1. Convenciones transversales, seguridad y errores

### 1.1 Autenticación, sesiones, CSRF y CORS
- **Sesión HTTP en servidor (`SeguridadHttp` + `ActualizarSesionFilter`):** cookie `JSESSIONID` con `HttpOnly=true`, `SameSite=Lax`, `Secure=true` en `application-prod.properties` (`ANATOMIX_COOKIE_SECURE=false` en local HTTP), expiración de `30m`, rotación de identificador de sesión en `POST /api/auth/login` (`request.changeSessionId()`) y revalidación de cuenta activa, roles vigentes y `epocaSesion` en cada solicitud.
- **CSRF obligatorio por cabecera:** `HttpSessionCsrfTokenRepository` + `XorCsrfTokenRequestAttributeHandler` exigido exclusivamente en cabecera `X-CSRF-TOKEN` para toda mutación (`POST`, `PUT`, `PATCH`, `DELETE`). Token obtenido vía `GET /api/auth/csrf` y renovado tras `login` o `logout`. Ausencia o invalidez → `403 application/problem+json` con `code: "CSRF_INVALIDO"`.
- **CORS y cierre por defecto:** CORS limitado al origen único configurado en `anatomix.origen` con credenciales habilitadas (`allowCredentials=true`) y política `anyRequest().denyAll()`.
- **Autorización en profundidad:** filtro HTTP (`SeguridadHttp`), seguridad por método (`@PreAuthorize` en servicios administrativos) y validación de cuenta activa, rol vigente, propiedad (`docenteId`/`estudianteUsuarioId`) e inscripción `ACTIVA` en cada servicio.
- **Decisiones conservadas:** `D17` (cambio de contraseña en `PATCH /api/me/password` conserva sesiones concurrentes; `recuperar-admin` sí revoca todas mediante `epocaSesion`) y `D18` (cursos en papelera con retención de `168 h` y purga automática deshabilitada por defecto).

### 1.2 Formato de datos, DTOs y paginación
- **Serialización estricta:** JSON UTF-8 sobre 70 archivos `record` DTO (`cl.anatomix.dto.*`) con Bean Validation (`ValidationMessages.properties` y `messages.properties` en español) y `spring.jackson.deserialization.fail-on-unknown-properties=true`. **Cero entidades JPA expuestas en JSON.**
- **Paginación unificada (`PageDto<T>` + `PaginacionRest`):** parámetros `page` (base `0`, `@Min(0)`), `size` (acotado por servidor, máximo `50`) y `sort` (`campo,asc|desc`) validado estrictamente contra lista blanca por recurso (criterios fuera de lista blanca → HTTP `400`), con desempate determinista `id ASC` y paginación real SQL en PostgreSQL (`0` avisos `HHH90003004`).
- **Control de caché:** respuestas sensibles, binarios protegidos (GLB, comprobantes PNG, materiales privados) y evaluaciones incluyen `Cache-Control: no-store`.

### 1.3 Respuestas de error (`ProblemDetail` RFC 9457)
Toda respuesta `4xx`/`5xx` se serializa como `application/problem+json` mediante `ManejadorErrores` (`@RestControllerAdvice`) y `Problemas`, sin stack traces ni datos privados:

```json
{
  "type": "urn:anatomix:error:ENTRADA_INVALIDA",
  "title": "Solicitud inválida",
  "status": 400,
  "detail": "Revisa los datos enviados.",
  "instance": "/api/auth/registro",
  "code": "ENTRADA_INVALIDA",
  "traceId": "00000000-0000-4000-8000-000000000001",
  "fieldErrors": [{ "field": "password", "message": "La contraseña debe tener entre 12 caracteres y 72 bytes UTF-8." }]
}
```

| Código HTTP | Código interno (`code`) | Uso real verificado |
|---|---|---|
| `200` / `201` / `204` | — | Lectura/actualización (`200`), creación (`201`, con `Location` donde aplica), logout/baja lógica/cambio clave (`204`) |
| `400` | `ENTRADA_INVALIDA` | Bean Validation (`@ClaveValida`, `@ContenidoEducativoValido`), `sort` inválido, JSON malformado o campo desconocido |
| `401` | `AUTENTICACION_REQUERIDA` | Sin sesión válida o credenciales incorrectas |
| `403` | `ACCESO_DENEGADO` / `CSRF_INVALIDO` | Sin autoridad (`DOCENTE`/`ADMIN`), recurso ajeno, inscripción inactiva o token CSRF inválido |
| `404` | `RECURSO_NO_ENCONTRADO` | Identificador inexistente o ruta sin controlador |
| `409` | `CONFLICTO` | Email/título duplicado, conflicto de `@Version`, transición de estado inválida o intento ya entregado |
| `413` | `ARCHIVO_DEMASIADO_GRANDE` | Archivo supera límite configurado (o `413` en borde Nginx >12 MiB) |
| `415` | `FORMATO_NO_ADMITIDO` | Tipo MIME / magic bytes no permitidos |
| `429` | `DEMASIADOS_INTENTOS` | Limitador de ventana deslizante (`LimitadorVentanaDeslizante`): eventos 3D (40/10 s) o invitaciones (10/10 min) |
| `500` | `ERROR_INTERNO` | Fallo inesperado no controlado |
| `503` | `SERVICIO_DOCUMENTAL_NO_DISPONIBLE` | Indisponibilidad temporal de MongoDB en `/api/exploracion/eventos` sin afectar PostgreSQL |

### 1.4 Límites de archivos y medios verificados
- **Comprobante de solicitud docente (`POST /api/solicitudes-docente`):** `multipart/form-data` (`datos` JSON + `archivo` PNG), máximo **2 MiB**, máximo **4 000 000 píxeles**, recodificado por `ComprobantePng` (eliminando metadatos) y almacenado en `bytea` en PostgreSQL.
- **Materiales educativos de curso (`POST`/`PUT .../recursos/archivos`):** `multipart/form-data`, PDF/PNG/JPG validados por magic bytes (`ValidadorArchivoMaterial`), máximo **10 MiB** (`anatomix.materiales.max-bytes=10485760` con límite global multipart `100MB`/`101MB` para soportar videos MP4 locales; borde Nginx `client_max_body_size 12m`), almacenados en volumen privado con descarga autenticada `no-store`.
- **Videos educativos (`YouTube` o MP4 local):** validación estricta de identificador y URL permitida (`ValidadorYoutube`) o archivo MP4 privado de hasta 100 MiB (`ValidadorMp4`).
- **Modelo anatómico Eye V1 (`GET /api/modelos/ojo/archivo`):** `model/gltf-binary`, `15.600.272` bytes, solo lectura desde directorio protegido fuera de `frontend/public/`.

---

## 2. Inventario de rutas por los 14 dominios OpenAPI (`125` rutas · `155` operaciones)

> El desglose base de las subsecciones 2.1–2.14 se complementa con las ampliaciones de Docente (`079.2`–`079.7`, como cursos asociados, ampliaciones de plazo y eliminación definitiva de papelera) y Administración (`079.9`, como videos locales MP4 y miniaturas, contenido educativo anatómico, búsqueda MedlinePlus, autocompletado asistido y eliminación definitiva administrativa) detalladas al inicio y al final de este documento, totalizando **125 rutas únicas** y **155 operaciones REST** verificadas por `OpenApiYSwaggerEva3Tests`.

Convenciones de acceso: **Público** (sin sesión), **Autenticado (`U`)**, **Estudiante propietario/inscrito (`E`)**, **Docente aprobado y propietario (`D`)**, **Administrador (`A`)**.

### 2.1 Estado del sistema (`1` operación) — `EstadoController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/estado` | Público | Verificación de salud y disponibilidad HTTP del backend (también admite `HEAD`). |

### 2.2 Autenticación y perfil (`8` operaciones) — `AuthController`, `PerfilController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/auth/csrf` | Público | Emite `{headerName, token}` CSRF asociado a la sesión actual. |
| `POST` | `/api/auth/registro` | Público | Crea cuenta estudiantil (`201`, BCrypt, `@ClaveValida`, sin rol privilegiado). |
| `POST` | `/api/auth/login` | Público | Autentica credenciales, rota `JSESSIONID` y retorna `{usuarioId, nombre, capacidades, destino}`. |
| `GET` | `/api/auth/me` | `U` | Retorna identidad y capacidades vigentes desde servidor. |
| `POST` | `/api/auth/logout` | `U` | Invalida sesión HTTP (`204`). |
| `GET`, `PUT` | `/api/me` | `U` propio | Consulta y edición de nombre/correo propio (unicidad normalizada). |
| `PATCH` | `/api/me/password` | `U` propio | Cambio de contraseña exigiendo clave actual (`204`, D17). |

> *Alcance D17:* `DELETE /api/me`, `/api/me/preferencias` y `/api/me/privacidad` de la propuesta P1 no están habilitados como endpoints mutables; la UI los marca explícitamente como no disponibles.

### 2.3 Catálogo anatómico (`2` operaciones) — `CatalogoAnatomiaController`, `AdminVideosController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/docente/catalogo-anatomia` | `D` | Catálogo jerárquico de unidades, modelos y estructuras (precarga en lote, sin N+1). |
| `GET` | `/api/videos/publicados` | `U` | Listado paginado (`PageDto`) de videos educativos publicados (filtrable por `unidadId`, `estructuraMeshKey`, `soloGenerales`). |

### 2.4 Modelo 3D (`2` operaciones) — `ModeloOjoController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/modelos/ojo/manifest` | `U` | Entrega manifiesto JSON oficial de `ANATOMIX Eye V1 1.1.0-review` (`no-store`). |
| `GET` | `/api/modelos/ojo/archivo` | `U` | Descarga binaria protegida del GLB (`model/gltf-binary`, `no-store`). |

### 2.5 Exploración y eventos (`1` operación) — `ExploracionEventosController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `POST` | `/api/exploracion/eventos` | `U` | Registra evento técnico no sensible en MongoDB `evento_exploracion` (`201` nuevo / `200 duplicado=true`, `429` límite 40/10 s, `503` si MongoDB cae). |

### 2.6 Apuntes personales (`6` operaciones) — `ApuntePersonalController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET`, `POST` | `/api/me/apuntes` | `E` propio | Listado paginado (`q`, `categoria` con `SIN_CATEGORIA`, `eliminados`) y creación con sanitización HTML (`@ContenidoEducativoValido`). |
| `GET`, `PUT`, `DELETE` | `/api/me/apuntes/{id}` | `E` propio | Detalle, edición con `@Version` y baja lógica (`204`). Acceso por otro estudiante → `403`. |
| `POST` | `/api/me/apuntes/{id}/restaurar` | `E` propio | Restaura apunte desde papelera personal (`200`). |

### 2.7 Cursos (`8` operaciones) — `CursoController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET`, `POST` | `/api/docente/cursos` | `D` propio | Listado paginado y creación de curso privado con anatomía configurable. |
| `GET` | `/api/docente/cursos/papelera` | `D` propio | Listado paginado de cursos eliminados lógicamente dentro del plazo D18 (`168 h`). |
| `GET`, `PUT`, `DELETE` | `/api/docente/cursos/{id}` | `D` propio | Detalle, edición con `@Version` y baja lógica hacia papelera (`204`, audita y revoca invitaciones). |
| `PATCH` | `/api/docente/cursos/{id}/estado` | `D` propio | Transición de estado editorial (`BORRADOR` ↔ `PUBLICADO`). |
| `POST` | `/api/docente/cursos/{id}/restaurar` | `D` propio | Restaura curso desde papelera a `BORRADOR` validando plazo D18 y versión (`@Lock(PESSIMISTIC_WRITE)`). |

### 2.8 Inscripciones e invitaciones (`11` operaciones) — `InscripcionCursoController`, `InvitacionCursoController`, `EstudianteDocenteController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/invitaciones/{codigo}` | `U` | Valida vista previa de código de invitación (limitador 10 fallos / 10 min → `429`). |
| `GET`, `POST` | `/api/me/inscripciones` | `E` propio | Listado de cursos inscritos con progreso unificado (`CalculadoraProgresoCurso`) e inscripción por código (idempotente `200`/`201`). |
| `GET` | `/api/me/cursos/{cursoId}` | `E` inscrito | Detalle completo del curso para estudiante con inscripción `ACTIVA` (progreso, prácticas, examen, materiales, anatomía). |
| `GET` | `/api/me/cursos/{cursoId}/recursos/{recursoId}/archivo` | `E` inscrito | Descarga autenticada `no-store` de material privado del curso. |
| `GET` | `/api/docente/cursos/{cursoId}/invitacion` | `D` propio | Consulta invitación activa vigente del curso. |
| `POST` | `/api/docente/cursos/{cursoId}/invitacion/regenerar` | `D` propio | Revoca invitación previa y emite nuevo código de alta entropía (hash SHA-256). |
| `GET` | `/api/docente/cursos/{cursoId}/participantes` | `D` propio | Listado paginado de participantes del curso. |
| `GET` | `/api/docente/estudiantes` | `D` propio | Seguimiento paginado de estudiantes en cursos propios con progreso coherente con la vista estudiantil. |
| `GET` | `/api/docente/estudiantes/{inscripcionId}` | `D` propio | Detalle académico del estudiante inscrito (sin abrir apuntes personales privados). |
| `PATCH` | `/api/docente/estudiantes/{inscripcionId}/estado` | `D` propio | Activa o cancela inscripción del estudiante. |

### 2.9 Actividades (`9` operaciones) — `ActividadController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET`, `POST` | `/api/docente/actividades` | `D` propio | Listado paginado y creación de actividad reutilizable en biblioteca docente. |
| `GET`, `PUT`, `DELETE` | `/api/docente/actividades/{id}` | `D` propio | Detalle completo (incluye claves), edición con `@Version` y baja lógica (`204`). |
| `PATCH` | `/api/docente/actividades/{id}/publicacion` | `D` propio | Publicación/retiro validando integridad de preguntas y opciones. |
| `GET` | `/api/actividades/publicadas` | `U` | Catálogo paginado de actividades públicas disponibles. |
| `GET` | `/api/actividades/{id}` | `U` | Detalle de actividad publicada sin revelar respuestas correctas ni explicaciones previas. |
| `POST` | `/api/actividades/{id}/intentos` | `U` | **Compatibilidad legado/directo:** entrega en un paso delegada íntegramente a `MotorPreguntasService`, coherente con `/api/evaluaciones/**`, persistiendo `puntajeMaximo` y `aprobado` sin revelar claves anticipadas. |

### 2.10 Prácticas y evaluaciones (`37` operaciones) — `PracticaCursoController`, `ExamenCursoController`, `EvaluacionIntentoController`, `PracticaUnificadaController`
- **Gestión docente de prácticas de curso (`10` ops, `D` propio):** `GET`/`POST /api/docente/cursos/{cursoId}/practicas`, `GET .../disponibles`, `POST .../asociar`, `GET`/`PUT`/`DELETE .../{actividadId}`, `DELETE .../{actividadId}/eliminar`, `PATCH .../{actividadId}/orden`, `PUT .../orden`.
- **Gestión docente de examen final (`7` ops, `D` propio):** `GET`/`PUT /api/docente/cursos/{cursoId}/examen`, `POST .../preguntas`, `PUT`/`DELETE .../preguntas/{preguntaId}`, `PUT .../preguntas/orden`, `POST .../finalizar`.
- **Resolución estudiantil de evaluaciones individuales (`15` ops, `U`/`E` inscrito):** trío de flujos (`resumen`, `intentos/iniciar`, `intentos/{intentoId}/respuestas`, `intentos/{intentoId}/entregar`, `intentos/{intentoId}/resultado`) bajo:
  - `/api/evaluaciones/{actividadId}/...` (actividades públicas)
  - `/api/me/cursos/{cursoId}/practicas/{actividadId}/...` (prácticas individuales)
  - `/api/me/cursos/{cursoId}/examen/...` (examen final con temporizador y ventana de gracia de `10 s`)
- **Práctica unificada de curso (`5` ops, `E` inscrito):** `GET /api/me/cursos/{cursoId}/practica/resumen`, `POST .../intentos/iniciar`, `PUT .../intentos/{intentoId}/respuestas`, `POST .../intentos/{intentoId}/entregar`, `GET .../intentos/{intentoId}/resultado`.

> **Integridad de calificación:** los 4 mecanismos de evaluación (`ActividadServiceImpl`, `EvaluacionIntentoServiceImpl` público/curso/examen y `PracticaUnificadaServiceImpl`) delegan validación de pertenencia y corrección determinista exacta en un punto único (`MotorPreguntasService`).

### 2.11 Materiales educativos (`8` operaciones) — `RecursoCursoController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/docente/cursos/{cursoId}/recursos` | `D` propio | Listado paginado de materiales (archivos y videos YouTube) del curso. |
| `GET`, `DELETE` | `/api/docente/cursos/{cursoId}/recursos/{recursoId}` | `D` propio | Detalle y baja lógica con gestión segura de archivo. |
| `POST` | `/api/docente/cursos/{cursoId}/recursos/videos` | `D` propio | Alta de video YouTube validado (`application/json`). |
| `PUT` | `/api/docente/cursos/{cursoId}/recursos/{recursoId}/video` | `D` propio | Edición de video YouTube con `@Version`. |
| `POST` | `/api/docente/cursos/{cursoId}/recursos/archivos` | `D` propio | Carga multipart de archivo privado (`≤10 MiB`, compensación en disco ante rollback). |
| `PUT` | `/api/docente/cursos/{cursoId}/recursos/{recursoId}/archivo` | `D` propio | Reemplazo/edición multipart con `@Version`. |
| `GET` | `/api/docente/cursos/{cursoId}/recursos/{recursoId}/archivo` | `D` propio | Descarga autenticada `no-store`. |

### 2.12 Fichas asignadas (`10` operaciones) — `FichaAsignadaDocenteController`, `FichaAsignadaEstudianteController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET`, `POST` | `/api/docente/estudiantes/{inscripcionId}/fichas` | `D` propio | Listado paginado de fichas activas y creación a nombre del estudiante (`docenteId â‰  titularUsuarioId`, `@ContenidoEducativoValido`, sanitización HTML). |
| `GET` | `/api/docente/estudiantes/{inscripcionId}/fichas/papelera` | `D` propio | Papelera lógica exclusiva de fichas del estudiante inscrito. |
| `GET`, `PUT`, `DELETE` | `/api/docente/fichas/{fichaId}` | `D` propio | Detalle (incluye `historial` inmutable de cambios con actor y fecha), edición con `@Version` y baja lógica (`204`). |
| `PATCH` | `/api/docente/fichas/{fichaId}/publicacion` | `D` propio | Publicar o retirar a borrador (auditado). |
| `POST` | `/api/docente/fichas/{fichaId}/restaurar` | `D` propio | Restaura ficha eliminada siempre a estado `BORRADOR` (auditado). |
| `GET` | `/api/me/cursos/{cursoId}/fichas` | `E` titular | Listado paginado de fichas `PUBLICADA` propias en el curso (solo lectura). |
| `GET` | `/api/me/cursos/{cursoId}/fichas/{fichaId}` | `E` titular | Detalle de ficha asignada publicada propia (sin acceso a borradores ni fichas ajenas). |

### 2.13 Solicitudes docentes (`2` operaciones) — `SolicitudDocenteController`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `POST` | `/api/solicitudes-docente` | `U` propio | Envío multipart (`datos` + comprobante PNG `≤2 MiB`); única solicitud pendiente por cuenta (`409` duplicada). |
| `GET` | `/api/me/solicitud-docente` | `U` propio | Consulta del expediente más reciente del solicitante (`404` si no existe). |

### 2.14 Administración (`26` operaciones) — `AdminPanelController`, `AdminSolicitudesController`, `AdminActividadesController`, `AdminVideosController`
- **Panel general y auditoría (`7` ops, `A`):** `GET /api/admin/resumen`, `GET /api/admin/usuarios`, `GET /api/admin/usuarios/{id}`, `GET /api/admin/catalogo`, `GET /api/admin/papelera` (paginación polimórfica JPQL sobre `RecursoEducativo`), `POST /api/admin/papelera/{tipo}/{id}/restaurar`, `GET /api/admin/auditoria` (paginación real sobre vista `v_auditoria_consolidada` `V16`).
- **Solicitudes docentes (`7` ops, `A`):** `GET /api/admin/solicitudes-docente/resumen`, `GET /api/admin/solicitudes-docente`, `GET .../{id}`, `GET .../{id}/documento` (`image/png`, `no-store`), `POST .../{id}/aprobar`, `POST .../{id}/rechazar`, `POST .../{id}/correccion`.
- **Actividades generales (`6` ops, `A`):** `GET`/`POST /api/admin/actividades`, `GET`/`PUT`/`DELETE /api/admin/actividades/{id}`, `PATCH /api/admin/actividades/{id}/estado`.
- **Videos educativos generales (`A`):** `GET`/`POST /api/admin/videos`, `GET`/`PUT`/`DELETE /api/admin/videos/{id}`, `PATCH /api/admin/videos/{id}/estado`. `POST /api/admin/videos/local` recibe `multipart/form-data` con `datos` JSON (`VideoLocalIn`) y `archivo` MP4; devuelve 201 con `VideoOut` (`archivoLocal`, `tamanoBytes`, sin ruta privada). `PUT /api/admin/videos/{id}/local` actualiza solo metadatos de un MP4 local con control de versión. `PUT /api/admin/videos/{id}/archivo?version=N` reemplaza el MP4 con control de versión. `GET /api/admin/videos/{id}/archivo` permite vista previa administrativa de recursos no eliminados. `GET /api/videos/{id}/archivo` exige sesión y estado `PUBLICADA`; ambos devuelven `video/mp4` y admiten `Range` (`206` o `416`). La sustitución encola el archivo anterior para limpieza diferida. La purga definitiva de videos eliminados tras la retención configurada depende de `anatomix.papelera.purga-habilitada`; los archivos encolados se reintentan aun si esa purga está desactivada.

> **Aislamiento administrativo:** `ADMIN` no posee acceso a cursos privados docentes (`/api/docente/**` → `403` salvo que la cuenta tenga además `DOCENTE` y sea propietaria) ni a apuntes personales ajenos (`/api/me/apuntes/{id}` → `403`).
> **Estado de consumo UI (frente frontend):** `/admin`, `/admin/solicitudes`, `/admin/usuarios`, `/admin/catalogo`, `/admin/auditoria`, `/admin/actividades`, `/admin/videos` y `/admin/papelera` están conectados en la SPA. Todos los módulos administrativos (`/admin` a `/admin/perfil`) fueron verificados E2E en navegador Chrome/Playwright sobre entorno Docker aislado en los incrementos `082.3` y `083`.

**Videos educativos · fuente opcional (V24):** `VideoIn.fuente` y `VideoLocalIn.fuente` aceptan cadena vacía o ausencia del campo en creación y edición, tanto en borrador como publicación. La respuesta mantiene `fuente` como cadena; las atribuciones y licencias anteriores permanecen intactas al leerlas y se conservan en edición si se envían sin cambios.

**Videos educativos · descripción opcional (V25):** `VideoIn.descripcion` y `VideoLocalIn.descripcion` aceptan cadena vacía o campo omitido para YouTube y MP4, en creación y edición, borrador y publicación. El servidor normaliza la ausencia a `""`; `VideoOut.descripcion` permanece como cadena. Título y modelo anatómico siguen obligatorios para videos nuevos. Las descripciones históricas no se migran ni se borran.

**Flujo administrativo 079.9.5.16:** las pantallas de origen y video no persisten datos. En Información, `Guardar borrador` envía `publicar=false` al crear; `Publicar video` confirma antes de enviar `publicar=true`. En edición, `PUT` conserva el estado existente y la publicación posterior de borradores usa `PATCH /api/admin/videos/{id}/estado` con `accion=PUBLICAR` y `version` vigente. La carga local mantiene `multipart/form-data` (`datos` JSON y `archivo` MP4).

**Campos de `VideoLocalIn`:** `titulo`, `descripcion`, `unidadId`, `modeloId`, `estructuraId`, `fuente`, `licencia`, `publicar` y `version`. `urlExterna` pertenece exclusivamente a `VideoIn` (YouTube) y causa HTTP 400 si se incluye en `datos` multipart o en `PUT /api/admin/videos/{id}/local`, debido al rechazo global de campos desconocidos. `descripcion` y `fuente` pueden ser cadenas vacías.

**Miniaturas MP4 (079.9.5.18):** `GET /api/admin/videos/{id}/miniatura` exige administrador y video no eliminado; `GET /api/videos/{id}/miniatura` exige sesión y estado `PUBLICADA`. Respuesta `image/jpeg` o `404` cuando el MP4 no permite extraer un fotograma. La primera consulta autorizada genera y persiste el JPEG para archivos anteriores; reemplazo y purga retiran las miniaturas de versiones antiguas.
# Contenido educativo anatómico (079.9.6.2)

`GET /api/anatomia/modelos/{modeloId}/educacion` requiere sesión. Devuelve `estructuras`, indexadas por `meshKey`, con `nombre`, `capa`, `descripcion`, `funcion`, `datosClave[]`, `informacionAmpliada`, `relacionAnatomica` y `enfermedadesIds[]`; `enfermedades` contiene las fichas completas indexadas por identificador. El explorador obtiene todos sus textos educativos de esta respuesta. Un modelo inexistente devuelve 404 y un contenido incompleto, 409.

`GET /api/admin/catalogo/estructuras/{estructuraId}/educacion` requiere ADMIN y devuelve `{estructuraId, meshKey, contenido, version}`. `PUT` en la misma ruta recibe `{descripcion, funcion, datosClave, enfermedadesIds, version, sugerenciaId?}` y devuelve el detalle actualizado. Requiere ADMIN vigente y CSRF. Valida longitudes, enfermedades existentes y versión; responde 400 ante datos inválidos, 403 sin permiso, 404 si falta la estructura y 409 ante edición concurrente o contenido ausente. La edición no cambia UUID, `meshKey`, geometría ni asociaciones académicas.

`GET /api/admin/catalogo/enfermedades/buscar?q=...` requiere ADMIN activo y acepta de 3 a 80 caracteres. Devuelve `{resultados, relacionados, errorExterno}` con coincidencias locales y temas españoles verificados de MedlinePlus; cada resultado incluye `id`, `nombre`, `resumen`, `sinonimos`, `urlFuente`, `medlineplusId` y `externo`. Los candidatos nuevos usan temporalmente `id: "medlineplus:<id>"`. El `PUT` educativo admite esos identificadores solo si el servidor los obtuvo en una búsqueda vigente (24 h); crea la ficha externa y guarda su UUID interno en `enfermedadesIds`. Una selección sin búsqueda vigente devuelve 400. Las asociaciones se hacen efectivas únicamente al guardar y retirar una asociación no borra la ficha. Si falla MedlinePlus, `errorExterno` es `true` y se mantienen los resultados locales. El contrato educativo del explorador añade `fuente` y `urlFuente` solo a fichas externas; los campos históricos específicos son opcionales para estos temas.
## Identidad y revisión colectiva · 079.9.6.14 · 12/12/2026

`PUT /api/admin/catalogo/estructuras/{estructuraId}/educacion` recibe `{descripcion, funcion, datosClave, enfermedadesIds, version, sugerenciaId?}`. `nombre` deja de ser un campo de entrada y enviarlo devuelve 400 por propiedad desconocida. El nombre de las respuestas educativas y del contenido guardado siempre se obtiene de `estructura_anatomica.nombre`, sin escritura durante las consultas. Los demás campos de respuesta permanecen vigentes. Se conserva ADMIN activo, CSRF, versión optimista y procedencia por actor/estructura/versión (24 h).

El proceso colectivo reutiliza el inventario de `GET /api/admin/catalogo`, el detalle educativo y `POST .../estructuras/{estructuraId}/autocompletar`; no introduce endpoints ni nombres enviados por cliente. Consulta una estructura simultánea y conserva la versión previa de cada detalle. Ante 429 espera 10 s antes de reintentar (hasta dos reintentos por estructura); un fallo definitivo queda visible y no elimina otras propuestas. El fallo del respaldo anatómico MedlinePlus no interrumpe el proceso patológico independiente. Los campos sin sugerencia fiable y las enfermedades existentes se mantienen.

El cliente calcula diferencias y prepara aprobaciones inicialmente desmarcadas. Revisar y ajustar y Aplicar a revisión no hacen PUT ni crean fichas. Guardar seleccionadas llama al PUT existente solo para las estructuras expresamente aprobadas, con sus versiones originales y sugerencias correspondientes. No existe atomicidad de lote: cada estructura tiene su propia transacción, resultado y posible 409; las demás pueden guardarse correctamente. El conflicto requiere recargar y obtener una nueva sugerencia ligada a la versión actual, sin reaprobación automática.

Cancelar usa AbortController en la petición y las esperas del cliente, conserva resultados recibidos y detiene la cola. No equivale a interrumpir una llamada externa que el servidor ya inició; esa llamada conserva sus tiempos de espera y no persiste contenido. Salir o recargar descarta las propuestas pendientes tras la protección de salida; no se crean trabajos persistentes ni borradores automáticos.

# Autocompletado anatómico asistido (079.9.6.12)

`POST /api/admin/catalogo/estructuras/{estructuraId}/autocompletar` requiere sesión ADMIN activa y CSRF; no recibe nombres, URLs ni contenido del formulario. Responde `{id, descripcion, funcion, datosClave, enfermedades, fuentes, avisos}`. Los textos pueden ser `null` y las listas, vacías: el cliente conserva esos campos y añade las enfermedades verificadas a las selecciones actuales. Consultar no guarda fichas, asociaciones, contenido ni auditoría. El identificador anatómico, el nombre técnico y el contexto del modelo se resuelven exclusivamente en servidor.

`fuentes[]` contiene `{nombre, url, consultadoEn, revision, campos, adaptado}`. Para Wikipedia se registra una URL de revisión permanente; para MedlinePlus, URL oficial e identidad del tema en `revision`. El `PUT .../educacion` acepta adicionalmente `sugerenciaId` opcional. El servidor exige que pertenezca al actor, estructura y versión actuales y que no tenga más de 24 horas. Guarda automáticamente las fuentes de los campos aceptados, incluidas las modificaciones posteriores del administrador; resuelve los candidatos de enfermedades a sus identificadores internos en la misma transacción. No admite procedencias arbitrarias enviadas por el cliente. Las sugerencias sucesivas de la misma edición conservan la procedencia de campos previos no reemplazados.

El contenido educativo de lectura incorpora `fuentes[]` opcional dentro de cada estructura; las filas anteriores sin ese atributo siguen siendo válidas. Las atribuciones se muestran en administración y exploración, sin campos editables de licencia ni cambios de esquema. Los contratos previos conservan sus campos y la edición manual no requiere `sugerenciaId`.

Errores: `401` sin sesión, `403` sin ADMIN activo o CSRF válido, `404` estructura inexistente, `409` contenido ausente, versión concurrente o sugerencia no válida, `429` consulta simultánea o repetida antes de 10 segundos por actor, `503` fuente externa no disponible o limitada. La respuesta parcial informa sus límites en `avisos`; el cliente utiliza las notificaciones flotantes y mantiene los errores de guardado junto al formulario.
## Investigación complementaria de enfermedades · 12/12/2026

Se conserva el único `POST .../autocompletar` y el contrato de sugerencias. La investigación patológica se ejecuta aunque no se encuentre una ficha anatómica. Consulta MediaWiki y MedlinePlus por identidad y sinónimos, verifica candidatos nuevos y admite `wikipedia:<pageid>` como selección temporal cuando no hay ficha específica MedlinePlus, hay definición patológica, relación anatómica explícita y referencia médica identificable en el artículo. La coincidencia por búsqueda nunca basta.

El `PUT .../educacion` resuelve estos candidatos exclusivamente desde la caché de verificaciones del servidor (24 h), reutiliza fichas por identidad externa o nombre exacto y guarda un UUID interno. Las fichas Wikipedia usan `medlineplus_id = null`; su proveedor, pageid y revisión se conservan en el JSON existente. No se modifica V26/V27 ni se requiere migración. El refresco horario de Wikipedia verifica la identidad estable y el respaldo médico antes de actualizar; un fallo conserva la ficha anterior. MedlinePlus mantiene su propio refresco.

Un resultado incompleto o la caída de una fuente permite obtener resultados del otro proceso y mantener la edición manual. El formulario muestra una notificación breve y las atribuciones quedan accesibles en Fuentes, inicialmente plegado.

## Filtro opcional de modelo en recursos administrativos · 12/12/2026

GET /api/admin/actividades y GET /api/admin/videos admiten modeloId (UUID) opcional junto con estado, page, size y sort. La paginación y totalElements se calculan después de filtrar por modelo. Actividades conserva el aislamiento de recursos generales administrativos frente a actividades privadas docentes; ambos listados excluyen registros eliminados. Sin modeloId, se conserva el contrato anterior. El detalle del catálogo consulta estado=PUBLICADA, modeloId del modelo, page=0 y size=3.

# Papelera · ampliación 079.9.7

- `POST /api/docente/cursos/{id}/eliminar-definitivamente` con JSON `{ "version": número }`: solo docente propietario y curso en `ELIMINADO`; `204` al purgar. Responde `401/403` sin autorización, `404` ausente y `409` ante versión, estado o historial protegido. Conserva auditoría y encola archivos exclusivos.
- `POST /api/admin/papelera/{tipo}/{id}/eliminar-definitivamente` con JSON `{ "version": número }`, donde `tipo` es `ACTIVIDAD_GENERAL` o `VIDEO_GENERAL`: solo ADMIN vigente; `204` al purgar. Actividades privadas, de curso, con intentos o vínculos académicos quedan protegidas. Los videos MP4 se encolan para limpiar archivo y miniatura tras el commit. Los contratos de listado y restauración existentes permanecen disponibles.
- El listado de papeleras acepta `size=5` desde la interfaz. `GET /api/admin/papelera` conserva los órdenes `eliminadoEn` y `titulo` en ambos sentidos y añade `sort=vencimiento,asc`: videos por vencimiento ascendente y recursos sin vencimiento al final. Cada `PapeleraItemOut` añade `expiraEn` (ISO 8601, nullable), calculado para videos como `eliminadoEn + anatomix.papelera.admin-video-retencion-horas` usando la configuración efectiva del servidor; las actividades devuelven `null` porque no tienen purga automática. Los clientes anteriores pueden ignorar el campo nuevo. La restauración administrativa sigue permitida después del vencimiento si el recurso permanece en papelera; el vencimiento determina la elegibilidad para purga, no bloquea la restauración.

# Auditoría administrativa · minimización 079.9.8

- `GET /api/admin/auditoria` mantiene filtros `q`, `accion`, `recursoTipo`, `desde`, `hasta`, paginación y contrato de solo lectura. La interfaz consulta `size=5`. Las operaciones de papelera de cursos privados docentes no se incluyen ni son localizables por búsqueda en esta API, aunque siguen conservadas en `auditoria_papelera_curso` y la vista consolidada interna.
- Solo se exponen eventos automáticos de mantenimiento de cursos (`PURGADO_D18` y `ERROR_PURGA_D18` con `actorSistema=SCHEDULER_D18`). Su proyección administrativa conserva fecha, acción y tipo, pero devuelve `actorId`, `actorNombre`, `recursoId`, `estadoAnterior` y `observacion` como `null`, `actorSistema=Sistema` y `recursoNombre=Curso docente`. La misma minimización se aplica a `actividadReciente` de `GET /api/admin/resumen` por compatibilidad, aunque Inicio ya no la utiliza.
- La purga automática de videos registra `VIDEO_PURGADO` con actor de sistema, mientras la eliminación definitiva manual conserva actor administrador. Esta distinción permite etiquetas comprensibles sin inferir un motivo inexistente.
- Las nuevas eliminaciones definitivas de videos y actividades (`VIDEO_PURGADO`, `ACTIVIDAD_PURGADA`) exponen `estadoNuevo=PURGADO` en `AuditoriaItemOut`. La vista conserva `null` en eventos históricos; la interfaz puede presentar «Eliminado» para esos dos códigos de operación sin modificar los registros almacenados. Otros eventos con `estadoNuevo=null` continúan sin estado posterior.

# Práctica estudiantil · comprobación individual 079.10.6.2

- `POST /api/me/cursos/{cursoId}/practica/intentos/{intentoId}/preguntas/{preguntaId}/comprobar`: requiere estudiante inscrito propietario del intento en estado `INICIADO` y JSON `{ "version": número, "opcionIds": [UUID, ...] }`. Evalúa la pregunta en el servidor (incluyendo puntuación parcial), persiste `comprobada = true` en `respuesta_practica_curso` (migración `V28`), incrementa `@Version` y devuelve `ComprobarPreguntaOut` (`correcta`, `parcialmenteCorrecta`, `puntosObtenidos`, `puntosMaximos`, `opcionesSeleccionadasIds`, `opcionesCorrectasIds`, `opcionesCorrectasTextos`, `explicacion`, `version`, `guardadoEn`).
- Una pregunta ya comprobada no puede modificarse ni recomprobarse dentro del mismo intento (`409 Conflict` en `comprobar`; `PUT .../respuestas` y `POST .../entregar` preservan la selección y puntaje persistidos).
- `PracticaUnificadaDtos.ActivoOut` incorpora `comprobadas` (`Map<UUID, ComprobarPreguntaOut>`) para restaurar el estado bloqueado y la retroalimentación al reanudar o recargar. Los exámenes finales (`/api/me/cursos/{cursoId}/examen/**`) no exponen comprobación individual ni revelan soluciones antes de la entrega.
- **Entrega con preguntas pendientes (079.10.6.3 / 079.10.6.5):** `POST /api/me/cursos/{cursoId}/practica/intentos/{intentoId}/entregar` rechaza con HTTP `409 Conflict` (`ProblemDetail` con `code: "COMPROBACIONES_PENDIENTES"`, `comprobacionesPendientes`, `primerIndicePendiente`) cuando existe al menos una pregunta con selección válida sin comprobar (ya sea persistida o recibida en el payload), manteniendo el intento `INICIADO` y recuperable. Cuando todas las preguntas respondidas están comprobadas, tanto práctica como examen (`POST /api/me/cursos/{cursoId}/examen/{actividadId}/intentos/{intentoId}/entregar`) admiten preguntas realmente omitidas (puntuadas `0.00`). Los exámenes finales nunca exigen comprobación previa.
