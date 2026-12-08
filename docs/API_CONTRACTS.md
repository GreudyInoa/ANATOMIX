# Contratos REST Vigentes — ANATOMIX API (`1.0.0-eva3`)

## Compatibilidad educativa 079.2.4 (V18)

- **Regla educativa 3 (`CursoOut.versionReglaEducativa = 3`):** una práctica por cada modelo anatómico seleccionado en el curso (con `PracticaCursoIn.preguntasObjetivo` entre 1 y 20, expuesto en `PracticaCursoOut` y `ActividadDisponibleOut`). Se bloquea el avance docente al examen (`PUT /api/docente/cursos/{id}/examen`, `POST .../examen/preguntas`, `POST .../examen/finalizar`) y la publicación hasta completar las prácticas requeridas. Los cursos de versión 1 y 2 no compatibles conservan sus reglas.
- **Eliminación protegida:** nuevo endpoint `GET /api/docente/actividades/{id}/cursos-asociados` (`ActividadCursosAsociadosOut`: `totalCursos`, `cursosNoVisibles`, `conResultados`, `cursos`) restringido al docente propietario. `DELETE /api/docente/actividades/{id}` devuelve `409` si existen vínculos con cualquier curso (incluidos cursos en papelera) o intentos/respuestas registradas. En cursos de regla 3, `DELETE /api/docente/cursos/{id}/practicas/{actividadId}/eliminar` devuelve `409` (debe retirarse del curso y gestionarse desde la biblioteca).
- **Alternativas múltiples y puntuación parcial:** `PreguntaMotorOut` y `PracticaUnificadaDtos.PreguntaActivaOut` incorporan `cantidadRespuestasCorrectas` (sin exponer claves ni explicaciones durante intentos activos). Los intentos nuevos persisten `politica_puntuacion = 2` (proporcional a 2 decimales `HALF_UP`, sin penalizaciones negativas, máximo seleccionable igual a `cantidadRespuestasCorrectas`); los históricos conservan `politica_puntuacion = 1`.

## Compatibilidad educativa 079.2.2

`CursoOut` añade `versionReglaEducativa` (1 para cursos anteriores; 2 para cursos nuevos). Las rutas, métodos y cuerpos de entrada no cambian. En cursos de versión 2, `POST /api/docente/cursos/{id}/practicas` y `/practicas/asociar` rechazan una segunda práctica; la asociación acepta una sola actividad. El examen permite configuración y preguntas incompletas en borrador, admite hasta 20 preguntas y exige exactamente 20 válidas en `/examen/finalizar` y al pasar el curso a `PUBLICADO`. Los cursos de versión 1 mantienen su multiplicidad y umbrales anteriores. Los errores usan el contrato `ProblemDetail` existente.

- **Estado:** **Implementado y verificado** sobre `backend/` (24 `@RestController`, **132 operaciones REST**, **105 rutas únicas**, **14 dominios OpenAPI**).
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
- **Serialización estricta:** JSON UTF-8 sobre 61 archivos `record` DTO (`cl.anatomix.dto.*`) con Bean Validation (`ValidationMessages.properties` y `messages.properties` en español) y `spring.jackson.deserialization.fail-on-unknown-properties=true`. **Cero entidades JPA expuestas en JSON.**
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
- **Materiales educativos de curso (`POST`/`PUT .../recursos/archivos`):** `multipart/form-data`, PDF/PNG/JPG validados por magic bytes (`ValidadorArchivoMaterial`), máximo **10 MiB** (`spring.servlet.multipart.max-file-size=10MB`, `max-request-size=11MB`; borde Nginx `client_max_body_size 12m`), almacenados en volumen privado con descarga autenticada `no-store`.
- **Videos educativos (`YouTube`):** validación estricta de identificador y URL permitida (`ValidadorYoutube`).
- **Modelo anatómico Eye V1 (`GET /api/modelos/ojo/archivo`):** `model/gltf-binary`, `15.600.272` bytes, solo lectura desde directorio protegido fuera de `frontend/public/`.

---

## 2. Inventario de rutas por los 14 dominios OpenAPI (`104` rutas · `131` operaciones)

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
| `GET`, `POST` | `/api/docente/estudiantes/{inscripcionId}/fichas` | `D` propio | Listado paginado de fichas activas y creación a nombre del estudiante (`docenteId ≠ titularUsuarioId`, `@ContenidoEducativoValido`, sanitización HTML). |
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
- **Videos educativos generales (`6` ops, `A`):** `GET`/`POST /api/admin/videos`, `GET`/`PUT`/`DELETE /api/admin/videos/{id}`, `PATCH /api/admin/videos/{id}/estado`.

> **Aislamiento administrativo:** `ADMIN` no posee acceso a cursos privados docentes (`/api/docente/**` → `403` salvo que la cuenta tenga además `DOCENTE` y sea propietaria) ni a apuntes personales ajenos (`/api/me/apuntes/{id}` → `403`).
> **Estado de consumo UI (frente frontend):** `/admin`, `/admin/solicitudes`, `/admin/usuarios`, `/admin/catalogo`, `/admin/auditoria`, `/admin/actividades`, `/admin/videos` y `/admin/papelera` están conectados en la SPA. Los recorridos autenticados de administración con la cuenta demo siguen pendientes de verificación manual.
