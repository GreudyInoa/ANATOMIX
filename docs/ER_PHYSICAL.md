# Modelo físico definitivo — PostgreSQL 17.12 (`Flyway V1–V28`) y MongoDB 8.0

## Estado físico vigente definitivo (cierre EVA3 · 14-12-2026)

> **Lectura vigente:** esta sección refleja el esquema real extraído y validado sobre PostgreSQL `17.12` (`Flyway V1–V28`, `spring.jpa.hibernate.ddl-auto=validate`) y MongoDB `8.0`. Las secciones posteriores («Propuesta histórica P1» y evolución previa) se conservan íntegras como trazabilidad documental.

### Diagramas definitivos actualizados a `V28`
- **ER relacional completo (39 tablas + 1 vista + 87 FKs):** [diagrama-entidad-relacion.png](images/diagrama-entidad-relacion.png) · fuente editable [diagrama-entidad-relacion.svg](diagrams/diagrama-entidad-relacion.svg)
- **ER relacional resumido para informe EVA3:** [diagrama-entidad-relacion-resumen.png](images/diagrama-entidad-relacion-resumen.png) · fuente editable [diagrama-entidad-relacion-resumen.svg](diagrams/diagrama-entidad-relacion-resumen.svg)
- **Esquema documental MongoDB (`evento_exploracion`):** [diagrama-mongodb.png](images/diagrama-mongodb.png) · fuente editable [diagrama-mongodb.svg](diagrams/diagrama-mongodb.svg)
- **Diagrama UML de clases del dominio (`cl.anatomix.entity`):** [diagrama-clases-dominio.png](images/diagrama-clases-dominio.png) · fuente editable [diagrama-clases-dominio.svg](diagrams/diagrama-clases-dominio.svg)

### Inventario físico PostgreSQL (`V1–V28`: 39 tablas base, 1 vista SQL, 87 FKs, 35 `@Entity`)

| Dominio | Tablas reales (`39`) y vista (`1`) | Rasgos clave de integridad |
|---|---|---|
| **Identidad, roles y solicitudes (`7`)** | `usuario`, `usuario_rol`, `perfil_estudiante`, `perfil_docente`, `solicitud_docente`, `documento_docente`, `provision_admin_inicial` | Identidad UUID permanente (`email_normalizado` único, `epoca_sesion`); `solicitud_docente` con `@Version` e índice parcial único de pendiente; `documento_docente` en `bytea` (`≤2 MiB` PNG recodificado); bloqueo de provisión única inicial. |
| **Catálogo anatómico y contenido (`5`)** | `unidad_anatomica`, `modelo_anatomico`, `estructura_anatomica`, `contenido_estructura` (`V26`), `enfermedad_anatomica` (`V27`) | `(modelo_id, mesh_key)` único; `contenido_estructura` con JSON educativo + procedencia y `@Version`; `enfermedad_anatomica` con respaldo MedlinePlus/Wikipedia. |
| **Herencia JPA `JOINED` (`5`) + N:M (`1`)** | Raíz `recurso_educativo` (`@Inheritance(JOINED)`, `@Version`, `AuditingEntityListener`) → subtipos `actividad` (+ `actividad_estructura`), `video_educativo` (`V23–V25`), `recurso_curso` (`V7`), `ficha_asignada` (`V15`) | PK=FK UUID con `ON DELETE CASCADE` desde la raíz; 4 subtipos comparten estado editorial, baja lógica, versión optimista y `getUnidadId()` polimórfico sin nulos masivos de `SINGLE_TABLE`. |
| **Cursos, inscripciones y ampliaciones (`7`)** | `curso`, `invitacion_curso`, `inscripcion_curso`, `solicitud_ampliacion_curso` (`V22`), `curso_actividad`, `curso_modelo`, `curso_modelo_estructura` | Entidades asociativas con atributos propios (`inscripcion_curso`, `curso_actividad`, `curso_modelo`); `curso` con `version_regla_educativa` (`V17`), `primera_publicacion_en`, `fecha_fin_general` (`V22`), `@Version` y auditoría JPA; `invitacion_curso` con `codigo_sha256` único. |
| **Evaluaciones, prácticas y apuntes (`9`)** | `pregunta`, `opcion_respuesta`, `intento_actividad`, `respuesta_intento`, `respuesta_intento_opcion`, `intento_practica_curso`, `respuesta_practica_curso` (`comprobada` en `V28`), `respuesta_practica_curso_opcion`, `apunte_personal` | Claves `correcta` protegidas en servidor; `intento_actividad`, `intento_practica_curso` y `apunte_personal` con `@Version`; `respuesta_practica_curso.comprobada` (`V28`) bloquea modificaciones tras comprobación individual y respalda el rechazo `409 COMPROBACIONES_PENDIENTES`. |
| **Auditoría, purga D18 y vista (`5` + `1` vista)** | `auditoria_admin`, `auditoria_ficha_asignada`, `auditoria_papelera_curso`, `auditoria_recuperacion_admin`, `archivo_pendiente_purga`, más vista `@Immutable` **`v_auditoria_consolidada`** (`V16`) | Bitácoras inmutables de actor, recurso, estado anterior/nuevo y fecha; cola recuperable de archivos post-commit (`@Version`); vista SQL consolidada de solo lectura para paginación administrativa sin N+1. |

- **Concurrencia optimista (`@Version` en `11` entidades):** `RecursoEducativo` (y sus 4 subtipos `JOINED`), `Curso`, `ApuntePersonal`, `ContenidoEstructura`, `InscripcionCurso`, `SolicitudAmpliacionCurso`, `InvitacionCurso`, `SolicitudDocente`, `IntentoActividad`, `IntentoPracticaCurso` y `ArchivoPendientePurga`.
- **Migraciones Flyway aplicadas e inmutables (`V1–V28`):** `V1` identidad/solicitudes, `V2` actividades ojo, `V3` cursos, `V4` recuperación admin, `V5–V6` duración y anatomía múltiple, `V7` materiales/videos, `V8` prácticas curso, `V9` examen final/motor, `V10` invitaciones/inscripciones, `V11` papelera/auditoría/purga D18, `V12` apuntes/intentos curso, `V13` práctica unificada, `V14` panel admin, `V15` fichas asignadas, `V16` índices y vista `v_auditoria_consolidada`, `V17` regla educativa, `V18` prácticas por modelo y objetivo, `V19–V21` biblioteca reutilizable, origen y unicidad de títulos, `V22` ciclo de vida y ampliaciones individuales, `V23–V25` videos locales MP4 y campos opcionales, `V26` contenido educativo anatómico, `V27` enfermedades MedlinePlus, y **`V28__practica_comprobacion_individual.sql`** (`respuesta_practica_curso.comprobada`).

### Esquema documental MongoDB 8.0 (`evento_exploracion`) y aclaración de índices
- **Base y colección reales:** base `anatomix` (en demo aislada: `anatomix_demo`), colección única `evento_exploracion`, usuario de privilegio mínimo `anatomix_mongo_app` (`readWrite`), mapeada a `EventoExploracionDocument` (`13` campos: `_id`, `eventoId`, `usuarioId`, `sesionExploracionId`, `unidadId`, `organoSlug`, `modeloVersion`, `estructuraMeshKey`, `cursoId`, `tipoEvento`, `ocurridoEn`, `versionEsquema`, `metadatos`).
- **Aclaración de índices (pruebas vs. demo):** `application.properties` fija `spring.data.mongodb.auto-index-creation=false` (sin creación implícita por anotaciones). En su lugar, los **4 índices de aplicación** (`ux_evento_exploracion_evento_id` único, `ix_evento_exploracion_unidad_fecha`, `ix_evento_exploracion_usuario_fecha` e `ix_evento_exploracion_sesion_fecha`) se crean de forma sincronizada tanto en `infra/init-mongo.js` (Docker Compose) como en `EventoExploracionServiceImpl.crearIndicesDeclarados()` (`@EventListener(ApplicationReadyEvent.class)` y reintento bajo demanda). La inspección directa vía `mongosh` sobre `anatomix-app-demo-mongodb-demo-1` y la aserción de `FichasYMongoEva2Tests` confirman **cero discrepancias**: existen los mismos **5 índices** (`_id_` automático + los 4 índices declarados).
- **Resiliencia:** cualquier caída de MongoDB devuelve `HTTP 503` (`ProblemDetail` con `code: "SERVICIO_DOCUMENTAL_NO_DISPONIBLE"`) sin afectar sesiones, visor 3D ni PostgreSQL, y se recupera automáticamente al restablecerse el servicio (`HTTP 201` nuevo / `HTTP 200 duplicado=true`).

---

## Propuesta histórica P1 y evolución previa (25–27/11/2026 · trazabilidad)

> Las secciones siguientes se conservan como registro histórico de diseño y evolución incremental del esquema.

## Estado de implementación frente al espacio docente · 27-11-2026

Flyway V1 implementa identidad, roles, perfiles y solicitudes; V2 implementa `recurso_educativo` limitado por `CHECK` al tipo `ACTIVIDAD`, preguntas, opciones, intentos y respuestas. El diccionario de cursos, inscripciones, recursos delegados, auditoría y restauración que sigue en este documento continúa como **propuesta no migrada**. No existen todavía entidades JPA, repositorios, servicios, controladores ni tablas ejecutables de curso/inscripción.

El espacio docente aprobado no cambia por sí solo el modelo físico. Antes del CRUD de cursos deben cerrarse: estados y transiciones, campos/duración, propiedad, invitación, asociación de inscripción, baja lógica, plazo y efecto de restauración, colisiones de título, versión optimista, historial y retención. La papelera de Figma requiere consultas que incluyan eliminados propios sin debilitar los filtros normales. El CRUD completo de cursos y recursos y la restauración son obligaciones oficiales de Unidad 3 (`Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf`, pp. 13–15), aunque sus columnas exactas no estén aprobadas.

## Esquema ejecutado del módulo educativo

Flyway V2 añade `unidad_anatomica` con la fila sintética fija del ojo, `recurso_educativo` y `actividad` con herencia JPA `JOINED`, `pregunta`, `opcion_respuesta`, `intento_actividad` y `respuesta_intento`. V1 no se modifica. El recurso tiene estado BORRADOR/PUBLICADA/ELIMINADA, propietario docente, fechas, `@Version` y baja lógica. Una restricción parcial impide títulos activos repetidos por docente; el intento es único por cuenta y actividad. Las claves de respuestas solo salen en el detalle docente o después de entregar. Esta V2 se limita al modo público del ojo; las columnas de curso, estructura, historial y otros subtipos descritos abajo continúan como propuesta posterior.

## Esquema ejecutado en I1.2

Flyway `V1__identidad_y_solicitudes.sql` crea `usuario`, `usuario_rol`, `perfil_estudiante`, `solicitud_docente`, `documento_docente`, `perfil_docente` y `provision_admin_inicial`. Todos los identificadores de cuenta y solicitud son UUID. El correo canónico es único en PostgreSQL. `usuario_rol` usa PK compuesta `(usuario_id, rol)`, los perfiles tienen PK/FK `usuario_id` y el documento tiene PK/FK `solicitud_id`. La aprobación conserva la misma cuenta y agrega rol y perfil. La tabla de provisión permite una sola creación inicial con bloqueo de fila.

Las solicitudes tienen estado limitado por CHECK y una sola pendiente por solicitante mediante índice parcial. Se indexan búsqueda por estado/fecha y solicitante/fecha. La decisión conserva actor y fecha, con versión JPA. El PNG privado recodificado se guarda en `bytea`, entre 1 y 2 MiB. PostgreSQL mantiene la transacción de solicitud, documento, decisión y concesión. Hibernate usa `validate`. Las columnas detalladas se encuentran en la migración, que es la fuente ejecutable para I1.2. El resto de tablas de este documento continúa como diseño.

**Estado: alternativa B y uso de Flyway aprobados el 25-11-2026; esquema físico detallado aún propuesto, sin migraciones ni BD creada.** Fuente conceptual: BD pp. 1–7; OF pp. 6, 13–15; API pp. 1, 7–9. Se conservan las 22 entidades V11 como inventario. Tipos, claves, índices, límites y políticas de las tablas siguientes requieren cierre antes del DDL; no atribuir su aprobación a la decisión de herencia.

El manifiesto genérico de órgano (`ANATOMIX_EYE_V1_STRATEGY.md`, *archivo histórico en `ANATOMIX-ARCHIVE`*; distribución vigente en [EYE_V1_DISTRIBUTION.md](EYE_V1_DISTRIBUTION.md)) es metadato del activo, no una nueva tabla aprobada. `ModeloAnatomico` identifica versión y procedencia; `EstructuraAnatomica` conserva la correspondencia de `meshKey` reales por modelo y contenido educativo. Aceptar Eye V1 exige contrastar esa correspondencia con el GLB exportado; no crear registros de mallas supuestas a partir de los candidatos.

## La decisión de herencia

| Alternativa | Identidad y permisos | Promoción de estudiante a docente | Efectos |
|---|---|---|---|
| **A. V11 JOINED** | `usuario` base; `estudiante` y `docente` subtipos hermanos, PK=FK | Una entidad JPA cargada como Estudiante no se convierte en Docente ni suele ser ambos subtipos a la vez. Una fila `docente` adicional con la misma PK crearía una combinación que el polimorfismo JPA no modela limpiamente. Reemplazar subtipo puede romper relaciones a `estudiante` | Conserva mapa V11, pero requiere mecanismo de capacidades distinto, migración compleja o renunciar a simultaneidad. No se recomienda crear una segunda cuenta: perdería identidad/historial |
| **B. Aprobada como enfoque** | `usuario` permanente + `usuario_rol`; `perfil_estudiante` y `perfil_docente` opcionales, ambos con PK=FK a usuario, pero **no** subtipos JPA. `perfil_admin` no es necesario; rol controlado | Aprobar añade rol DOCENTE y perfil docente al mismo usuario; apuntes/inscripciones e historial referencian siempre `usuario.id` y permanecen | Cambia herencia V11. La jerarquía `recurso_educativo` JOINED → `actividad` y `recurso_delegado` quedó aprobada como enfoque; requiere remodelar referencias V11 y cerrar columnas/consultas |

La alternativa B evita que una persona pierda sus datos al enseñar. Los permisos se derivan de `usuario_rol` y la aprobación, no de la presencia aislada de una fila de perfil. Mantener historial con `actor_usuario_id` y `titular_usuario_id`, sin cambiar IDs. La jerarquía de recursos solo es coherente si ambos comparten identidad editorial, estado, versión y auditoría; **no** meter Curso o ApuntePersonal en ella por obligación artificial. `Actividad` y `RecursoDelegado` son los subtipos aprobados como enfoque; sus atributos exactos siguen propuestos. La alternativa A queda documentada como comparación histórica, no como opción activa para migrar. [Hibernate explica el costo y normalización de JOINED](https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html#entity-inheritance-joined-table).

## Convenciones físicas propuestas

Todas las PK son `uuid` (generados en backend) y todas las FK son `uuid`; `timestamptz` en UTC. IDs internos no se tratan como autorización. Campos de auditoría comunes en tablas mutables de negocio: `creado_en timestamptz NOT NULL`, `creado_por uuid NULL FK usuario`, `actualizado_en timestamptz NOT NULL`, `actualizado_por uuid NULL FK usuario`; permitir NULL de actor solo para semillas/proceso y registrar `origen` en historial. `version bigint NOT NULL DEFAULT 0 CHECK(version>=0)` en `recurso_educativo`, `curso` y `apunte_personal`; Actividad hereda la versión del recurso base. `eliminado_en timestamptz NULL`, `eliminado_por uuid NULL FK usuario` solo en tablas con baja lógica. No usar borrado físico de cuentas mientras existan intentos, auditoría o obligaciones de retención. `NOT NULL` se indica como `!`, FK como `→`, opcional como `?`. Columnas de auditoría y versión se sobreentienden donde se señalan; un borrador de migración deberá expandirlas explícitamente.

### Identidad y acceso — base V11 adaptada a B

| Tabla (entidad V11) | Atributos propios, además de PK/auditoría | Claves, reglas e índices |
|---|---|---|
| `usuario` (Usuario) | `email varchar(254)!`, `email_normalizado varchar(254)!`, `password_hash varchar(100)!`, `nombre varchar(160)!`, `estado varchar(20)!`, `notificaciones_email boolean! DEFAULT false` | UNIQUE `email_normalizado`; CHECK estado ACTIVO/BLOQUEADO/ELIMINADO; email normalizado por servicio y BD; índice `(estado)` solo si consulta lo requiere |
| `perfil_estudiante` (Estudiante) | `usuario_id!` PK→usuario, `nivel varchar(80)?` | 1:0..1 usuario; no entidad heredada en B; mantener relación a la misma cuenta |
| `perfil_docente` (Docente) | `usuario_id!` PK→usuario, `institucion varchar(180)?`, `aprobado_en timestamptz!`, `solicitud_aprobada_id uuid!`→solicitud_docente | 1:0..1 usuario; UNIQUE solicitud aprobada; la transacción de aprobación inserta perfil y rol |
| `usuario_rol` (**nueva B**) | `usuario_id!`→usuario, `rol varchar(20)!`, `concedido_en timestamptz!`, `concedido_por uuid?`→usuario | PK `(usuario_id, rol)`; CHECK rol ESTUDIANTE/DOCENTE/ADMIN; DOCENTE requiere aprobación por servicio y transacción, no por registro público |
| `solicitud_docente` (SolicitudDocente) | `solicitante_id!`→usuario, `institucion varchar(180)!`, `motivo text!`, `correo_institucional varchar(254)!`, `estado varchar(25)!`, `decidido_por uuid?`→usuario, `decidido_en timestamptz?`, `motivo_decision text?` | CHECK estado PENDIENTE/CORRECCION_SOLICITADA/APROBADA/RECHAZADA; CHECK de par decidido_por/decidido_en; índice `(estado, creado_en DESC)`, `(solicitante_id, creado_en DESC)`; una solicitud abierta por usuario mediante índice parcial propuesto |
| `documento_docente` (DocumentoDocente) | `solicitud_id!`→solicitud_docente, `ruta_privada varchar(500)!`, `mime varchar(100)!`, `bytes bigint!`, `sha256 char(64)!`, `nombre_original varchar(255)?` | CHECK bytes>0; índice `(solicitud_id)`; cardinalidad 1:N propuesta por correcciones, con acceso administrativo; nunca URL pública |

### Anatomía, actividad y respuesta — base V11

| Tabla | Atributos propios | Claves, reglas e índices |
|---|---|---|
| `unidad_anatomica` | `nombre varchar(160)!`, `slug varchar(160)!`, `estado varchar(20)!`, `descripcion text?` | UNIQUE slug; CHECK estado DISPONIBLE/PROXIMAMENTE; índice estado |
| `modelo_anatomico` | `unidad_id!`→unidad_anatomica, `ruta_privada varchar(500)!`, `formato varchar(10)!`, `autor varchar(200)!`, `licencia varchar(200)!`, `version_activo varchar(80)!`, `bytes bigint!`, `sha256 char(64)!`, `estado varchar(20)!` | CHECK formato GLB/GLTF y bytes>0; UNIQUE `(unidad_id, version_activo)`; índice unidad/estado; metadatos no acreditan licencia válida |
| `estructura_anatomica` | `modelo_id!`→modelo_anatomico, `mesh_key varchar(180)!`, `nombre varchar(160)!`, `funcion text?`, `datos_clave text?`, `orden integer!` | UNIQUE `(modelo_id, mesh_key)`; CHECK orden>=0; índice modelo/orden; validar meshKey contra GLB real antes de semilla |
| `recurso_multimedia` | `estructura_id?`→estructura_anatomica, `curso_id?`→curso, `tipo varchar(20)!`, `ruta_privada varchar(500)?`, `url_externa varchar(1000)?`, `fuente varchar(300)!`, `licencia varchar(200)?`, `mime varchar(100)?`, `bytes bigint?`, `estado varchar(20)!` | CHECK exactamente una de estructura_id/curso_id; CHECK exactamente una de ruta/url; bytes>0 si existe; índices estructura, curso y estado; validar URL/archivo en servicio |
| `recurso_educativo` (**nueva B, raíz JOINED**) | `tipo varchar(24)!`, `titulo varchar(200)!`, `descripcion text!`, `estado varchar(20)!`, `docente_usuario_id!`→usuario, `curso_id?`→curso, `version!`, `eliminado_en?`, `eliminado_por?` | CHECK tipo ACTIVIDAD/DELEGADO; CHECK estado BORRADOR/PUBLICADA/ARCHIVADA/ELIMINADA; índices `(docente_usuario_id, estado, actualizado_en DESC)` y `(curso_id, estado)`; `@Version` aquí |
| `actividad` (Actividad subtipo B) | `id!` PK→recurso_educativo, `unidad_id?`→unidad_anatomica, `estructura_id?`→estructura_anatomica, `modo varchar(20)!` | CHECK modo PUBLICA/CURSO; servicio garantiza curso_id si modo CURSO; índice unidad, estructura; no exponer claves de opciones |
| `pregunta` | `actividad_id?`→actividad, `evaluacion_id?`→evaluacion_curso, `enunciado text!`, `tipo varchar(20)!`, `explicacion text?`, `puntos numeric(8,2)!`, `orden integer!`, `imagen_recurso_id?`→recurso_multimedia | CHECK exactamente un dueño; puntos>=0, orden>=0; índice `(actividad_id,orden)`, `(evaluacion_id,orden)`; validación de opciones/tipo en servicio |
| `opcion_respuesta` | `pregunta_id!`→pregunta, `texto text!`, `orden integer!`, `correcta boolean!` | UNIQUE `(pregunta_id,orden)`; CHECK orden>=0; índice pregunta; `correcta` solo en DTO interno/postentrega autorizado |
| `intento_actividad` | `usuario_id!`→usuario, `actividad_id!`→actividad, `estado varchar(20)!`, `iniciado_en timestamptz!`, `entregado_en?`, `puntaje numeric(10,2)?` | CHECK estado INICIADO/ENTREGADO/EN_REVISION/CORREGIDO y puntaje>=0; índices `(usuario_id,iniciado_en DESC)`, `(actividad_id,entregado_en DESC)`; usuario se toma de sesión |
| `respuesta_intento` | `intento_id!`→intento_actividad, `pregunta_id!`→pregunta, `opcion_id?`→opcion_respuesta, `correcta boolean?`, `puntos numeric(8,2)?`, `observacion text?` | UNIQUE `(intento_id,pregunta_id)`; CHECK puntos>=0; índice pregunta; servicio garantiza opción de la pregunta y actividad del intento |

### Apuntes, cursos y evaluación — base V11 más recurso delegado

| Tabla | Atributos propios | Claves, reglas e índices |
|---|---|---|
| `apunte_personal` | `estudiante_usuario_id!`→usuario, `titulo varchar(200)!`, `contenido text!`, `categoria_anatomica varchar(80)?`, `estructura_id?`→estructura_anatomica, `eliminado_en?`, `eliminado_por?`, `version!` | CHECK `length(trim(titulo))>0`, contenido no vacío; índice `(estudiante_usuario_id, actualizado_en DESC)` parcial `eliminado_en IS NULL`; índice `(estudiante_usuario_id,categoria_anatomica)`; NULL = Sin categoría |
| `curso` | `docente_usuario_id!`→usuario, `titulo varchar(200)!`, `descripcion text?`, `duracion_semanas integer?`, `inicio date?`, `fin date?`, `codigo_invitacion_digest char(64)!`, `estado varchar(20)!`, `eliminado_en?`, `eliminado_por?`, `version!` | UNIQUE digest del código; CHECK duración>0 si existe, fin>=inicio, estado BORRADOR/ACTIVO/FINALIZADO/ELIMINADO; índice `(docente_usuario_id, estado, actualizado_en DESC)`; no registrar código plano |
| `inscripcion` | `estudiante_usuario_id!`→usuario, `curso_id!`→curso, `fecha timestamptz!`, `avance numeric(5,2)! DEFAULT 0`, `estado varchar(20)!` | UNIQUE `(estudiante_usuario_id,curso_id)`; CHECK avance BETWEEN 0 AND 100; CHECK estado ACTIVA/CANCELADA/FINALIZADA; índice `(curso_id,estado)`; entidad asociativa con atributos propios |
| `evaluacion_curso` | `curso_id!`→curso, `tipo varchar(20)!`, `titulo varchar(200)!`, `estado varchar(20)!`, `puntaje_max numeric(8,2)!`, `intentos_permitidos integer!` | CHECK tipo PRACTICA/EXAMEN; estado BORRADOR/PUBLICADA/CERRADA; puntaje_max>=0, intentos_permitidos>0; índice `(curso_id,estado)` |
| `intento_evaluacion` | `evaluacion_id!`→evaluacion_curso, `inscripcion_id!`→inscripcion, `estado varchar(20)!`, `inicio timestamptz!`, `entrega timestamptz?`, `puntaje numeric(10,2)?`, `revisado_por?`→usuario | CHECK puntaje>=0 y estado INICIADO/ENTREGADO/EN_REVISION/CORREGIDO; índice `(inscripcion_id,inicio DESC)`, `(evaluacion_id,entrega DESC)`; servicio verifica curso de inscripción = curso de evaluación |
| `respuesta_evaluacion` | `intento_id!`→intento_evaluacion, `pregunta_id!`→pregunta, `opcion_id?`→opcion_respuesta, `texto_respuesta text?`, `puntos numeric(8,2)?`, `observacion text?`, `corregido_por?`→usuario | UNIQUE `(intento_id,pregunta_id)`; CHECK puntos>=0, opción/texto según tipo; índice pregunta; servicio verifica pregunta de evaluación correcta |
| `progreso_curso` | `inscripcion_id!`→inscripcion, `unidad_id?`→unidad_anatomica, `estructura_id?`→estructura_anatomica, `avance numeric(5,2)!`, `actualizado_en!` | CHECK un nivel de progreso y avance BETWEEN 0 AND 100; UNIQUE propuesto `(inscripcion_id,unidad_id,estructura_id)` necesita tratar NULL de manera explícita mediante índices parciales o `NULLS NOT DISTINCT` según versión PostgreSQL; índice inscripción |
| `registro_cambio` | `actor_usuario_id?`→usuario, `titular_usuario_id?`→usuario, `recurso_tipo varchar(40)!`, `recurso_id uuid!`, `accion varchar(30)!`, `antes jsonb?`, `despues jsonb?`, `fecha timestamptz!`, `origen varchar(20)!` | Índice `(recurso_tipo,recurso_id,fecha DESC)`, `(actor_usuario_id,fecha DESC)`; `antes/despues` solo campos permitidos, nunca secretos, respuestas ni documentos. FK polimórfica recurso_tipo/id no la puede asegurar FK simple; validar servicio y conservar registro aun tras baja lógica |
| `recurso_delegado` (**nueva B**) | `id!` PK→recurso_educativo, `inscripcion_id!`→inscripcion, `titular_usuario_id!`→usuario, `tipo_material varchar(20)!`, `contenido text!` | CHECK tipo_material FICHA/GUIA/RECURSO; índices `(inscripcion_id)` y `(titular_usuario_id)`; estado se filtra al unir raíz, no puede indexarse en esta tabla. Servicio verifica titular = estudiante de inscripción y curso/docente de raíz = inscripción/propietario. No es un apunte privado ni una respuesta de examen |

La combinación de FK y CHECK de una fila **no** garantiza reglas entre tablas, como que `opcion_respuesta.pregunta_id` pertenezca al mismo intento, o que el docente sea dueño del curso. Esas reglas se validan en Service con transacción y pruebas de integración; se valorarán claves compuestas/constraints adicionales si el esquema aprobado las necesita. Los índices propuestos se confirman con consultas y `EXPLAIN` al existir datos; no se crea un índice por cada columna sin uso demostrado. Los `CHECK` de estados se sincronizan con enums y migraciones. [PostgreSQL documenta restricciones e índices parciales](https://www.postgresql.org/docs/current/ddl-constraints.html).

La invitación se propone como código aleatorio de alta entropía generado por servidor; se guarda `SHA-256(código)` para búsqueda por digest y unicidad, y el código original se muestra al docente solo al crearlo/rotarlo. No usar BCrypt salteado para una búsqueda por índice ni códigos cortos previsibles. Si el producto necesita recuperar el mismo código después, decidir mecanismo distinto antes de aprobar el contrato.

## Cardinalidades y diagrama

`Usuario` 1:N intentos/apuntes/solicitudes y 1:N roles; 1:0..1 perfiles. `Docente` 1:N cursos/actividades. `Curso` 1:N inscripciones; `Estudiante` N:M cursos mediante `Inscripcion` con fecha/avance. `Unidad` 1:N modelos; `Modelo` 1:N estructuras. `Actividad` 1:N preguntas; `Pregunta` 1:N opciones; `Intento` 1:N respuestas. `Curso` 1:N evaluaciones; `Evaluacion` 1:N intentos y preguntas. Recurso educativo es raíz JOINED con una fila subtipo por recurso.

```mermaid
erDiagram
    USUARIO ||--o{ USUARIO_ROL : tiene
    USUARIO ||--o| PERFIL_ESTUDIANTE : perfil
    USUARIO ||--o| PERFIL_DOCENTE : perfil
    USUARIO ||--o{ SOLICITUD_DOCENTE : solicita
    SOLICITUD_DOCENTE ||--o{ DOCUMENTO_DOCENTE : adjunta
    USUARIO ||--o{ APUNTE_PERSONAL : posee
    USUARIO ||--o{ CURSO : imparte
    USUARIO ||--o{ RECURSO_EDUCATIVO : crea
    UNIDAD_ANATOMICA ||--o{ MODELO_ANATOMICO : ofrece
    MODELO_ANATOMICO ||--o{ ESTRUCTURA_ANATOMICA : contiene
    ESTRUCTURA_ANATOMICA ||--o{ RECURSO_MULTIMEDIA : contextualiza
    CURSO ||--o{ RECURSO_MULTIMEDIA : incluye
    RECURSO_EDUCATIVO ||--o| ACTIVIDAD : subtipo
    RECURSO_EDUCATIVO ||--o| RECURSO_DELEGADO : subtipo
    ACTIVIDAD ||--o{ PREGUNTA : incluye
    EVALUACION_CURSO ||--o{ PREGUNTA : incluye
    PREGUNTA ||--o{ OPCION_RESPUESTA : ofrece
    ACTIVIDAD ||--o{ INTENTO_ACTIVIDAD : recibe
    USUARIO ||--o{ INTENTO_ACTIVIDAD : realiza
    INTENTO_ACTIVIDAD ||--o{ RESPUESTA_INTENTO : contiene
    CURSO ||--o{ INSCRIPCION : registra
    USUARIO ||--o{ INSCRIPCION : cursa
    CURSO ||--o{ EVALUACION_CURSO : evalua
    EVALUACION_CURSO ||--o{ INTENTO_EVALUACION : recibe
    INSCRIPCION ||--o{ INTENTO_EVALUACION : realiza
    INTENTO_EVALUACION ||--o{ RESPUESTA_EVALUACION : contiene
    INSCRIPCION ||--o{ PROGRESO_CURSO : registra
    INSCRIPCION ||--o{ RECURSO_DELEGADO : recibe
    USUARIO ||--o{ REGISTRO_CAMBIO : actua
```

Las dos relaciones de `Pregunta` y `RecursoMultimedia` son alternativas exclusivas según los CHECK descritos; Mermaid solo muestra cardinalidad, no esa exclusión. `RegistroCambio` apunta a recursos por tipo+ID y requiere validación de aplicación; una FK directa a cada tabla no encaja con ese registro genérico.

## Estados, baja lógica y auditoría

Actividad: BORRADOR → PUBLICADA → ARCHIVADA; PUBLICADA → BORRADOR para retirar si la política lo permite; BORRADOR/ARCHIVADA/PUBLICADA → ELIMINADA solo por dueño con confirmación. **Recomiendo restaurar ELIMINADA a BORRADOR**, evitando exposición involuntaria. Curso: BORRADOR → ACTIVO → FINALIZADO, con baja a ELIMINADO y restauración a BORRADOR; inscripción permanece vinculada pero no da acceso si curso no ACTIVO. Apunte: baja lógica con `eliminado_en`, sin estado editorial. Plazo de recuperación y purga siguen sin definición oficial; no hardcodear días.

Índice único de actividad propuesto `(docente_usuario_id, lower(trim(titulo))) WHERE eliminado_en IS NULL`, si se aprueba unicidad por docente de actividad activa. En restauración, un título reutilizado crea 409 y exige resolver conflicto, sin sobrescribir. La unicidad de correo e inscripción sigue permanente incluso con baja lógica, salvo política posterior de anonimización. PostgreSQL permite [índices parciales únicos](https://www.postgresql.org/docs/current/indexes-partial.html); un CHECK no puede leer otras filas.

`RegistroCambio` conserva antes/después de campos públicos seleccionados, actor real y titular cuando aplique; no guardar `password_hash`, comprobantes, claves correctas, tokens ni contenido privado del apunte. El historial por sí solo no sustituye los cuatro campos Spring Data Auditing en entidades. Actualización compuesta de recurso, subtipo, estado e historial en una transacción SQL; si falla cualquier paso, rollback. Mongo no participa en ella. @Version en raíz de Actividad y en Curso/Apunte detecta ediciones obsoletas; 409 con versión esperada/actual solo si esa exposición no revela recurso ajeno.

Cascadas: `PERSIST` desde Actividad a preguntas/opciones en creación controlada y desde intento a respuestas dentro de la misma transacción; `REMOVE` solo de hijos efímeros no publicados si no hay intentos. No `REMOVE` desde Usuario, Curso, Actividad, Evaluación o Inscripción hacia datos históricos. FK con `ON DELETE RESTRICT` por defecto; para baja lógica no disparar borrado físico. Documentos docentes se eliminan/retienen según política legal y privacidad aún pendiente. Restaurar no recrea entidades hijas ni cambia su fecha original.

## Recurso delegado para el caso oficial U3

**Ficha de estudio asignada** (`recurso_delegado`), decisión posterior a V11: material de apoyo del curso para un estudiante inscrito. El docente dueño del curso crea/consulta/edita/publica/da de baja/restaura una ficha con título y contenido, dentro de su curso y dirigida a una inscripción ACTIVA. Creación y restauración dejan BORRADOR; solo PUBLICADA es visible al estudiante con curso/inscripción activos. `recurso_educativo.docente_usuario_id` identifica al editor/administrador; `recurso_delegado.titular_usuario_id` al estudiante; `registro_cambio.actor_usuario_id` conserva quién actuó. El estudiante la consulta en su curso, pero no se le atribuye haber escrito la ficha. No permite entregar exámenes, modificar respuestas ni leer apuntes personales. Si la inscripción se cancela, no se borra historial; el acceso del estudiante se corta hasta una nueva autorización. Pantallas futuras: listado de participantes del curso → detalle del estudiante → fichas asignadas → crear/editar/publicar/detalle/confirmar papelera/restaurar; móvil debe cubrir las operaciones obligatorias del docente. El enfoque de esta entidad fue aprobado; su UI, DTO y reglas exactas siguen abiertos; ver [API_CONTRACTS](API_CONTRACTS.md).

## MongoDB y caída parcial

Colección `evento_exploracion` propuesta: `_id ObjectId`, `evento_id UUID` único para idempotencia, `usuario_id UUID?` seudónimo o nulo según necesidad aprobada, `modelo_id UUID`, `estructura_id UUID?`, `tipo` permitido (abrir modelo, seleccionar estructura, cerrar), `ocurrido_en Date`, `expira_en Date`, `version_esquema integer`. No almacenar datos médicos, ubicación, webcam, texto libre, correo ni sesión. Índices: único `evento_id`; `(modelo_id, ocurrido_en desc)` y, solo si la consulta lo justifica, `(usuario_id, ocurrido_en desc)`; TTL en `expira_en` con `expireAfterSeconds:0` después de aprobar retención. El TTL borra en segundo plano, sin garantía de eliminación exacta al vencimiento: [MongoDB TTL](https://www.mongodb.com/docs/manual/core/index-ttl/).

El evento no es fuente de verdad para notas/progreso. Al caer Mongo, el visor, actividades, cursos y transacciones SQL siguen disponibles; se registra fallo técnico sin datos sensibles y se informa discretamente si el usuario intenta una función que depende de esos eventos. Recomiendo no bloquear la interacción ni prometer reintento duradero sin outbox. Si la rúbrica requiere demostrar una operación NoSQL visible, definir consulta de historial de exploración con estado temporalmente no disponible (503 ProblemDetail) y probar que el resto del producto responde. Reintento acotado con backoff solo si hay idempotencia; no crear una cola invisible no aprobada.

## Flyway propuesto

Flyway es opcional para proyecto individual (OF p. 7), pero se recomienda para reproducir el ER y evitar `ddl-auto: update`. Al aprobar B y el esquema: primera migración versionada crea identidad/roles, anatomía y recursos en orden de FK; las siguientes incorporan cursos, evaluación, auditoría e índices. Archivos `V1__...sql`, `V2__...sql` bajo `backend/src/main/resources/db/migration/`, **aún no creados**. Validar checksums y estado en CI/desarrollo; una migración aplicada es inmutable y un cambio posterior se hace con otra versión. En producción: migrar de forma controlada antes del arranque y `ddl-auto: validate`; nunca `clean` sobre datos. [Flyway validate](https://documentation.red-gate.com/flyway/reference/commands/validate).

## Aprobaciones que preceden al DDL

Herencia A/B; recurso delegado y permisos; unicidad de título/versión/restauración; documento docente 1:N o 1:1; categoría como texto controlado o tabla; retención/purga; estados/transiciones, corrección escrita, límites de campos y activos; política de eventos Mongo. Las columnas y tipos propuestos son para revisión, no valores aprobados del PDF.

## Implementación física aplicada — Flyway V15 y MongoDB `evento_exploracion` (Prompt 054)

### Relacional PostgreSQL (`V15__fichas_asignadas.sql`)

- **`recurso_educativo`:** amplía `CHECK` de `tipo` para admitir `'FICHA_ASIGNADA'` bajo herencia JPA `JOINED`, conservando `@Version`, auditoría JPA (`creado_en`, `actualizado_en`, `creado_por`, `actualizado_por`), `eliminado_en`, `docente_id` (docente creador/propietario), `unidad_id` opcional y `estado` (`BORRADOR`, `PUBLICADA`, `ELIMINADA`).
- **`ficha_asignada`:** clave primaria/foránea `id` → `recurso_educativo(id)`, `curso_id` → `curso(id)`, `inscripcion_id` → `inscripcion_curso(id)`, `titular_usuario_id` → `usuario(id)`, `estructura_id` opcional → `estructura_anatomica(id)` y `contenido TEXT NOT NULL` sanitizado. Índices compuestos para consulta docente por inscripción/estado y consulta estudiantil por `(curso_id, titular_usuario_id)` parcial sobre no eliminadas. Separada físicamente y en permisos de `apunte_personal`.
- **`auditoria_ficha_asignada`:** bitácora inmutable de cambios (`CREADA`, `EDITADA`, `PUBLICADA`, `DESPUBLICADA`, `ELIMINADA_LOGICA`, `RESTAURADA_BORRADOR`) con `actor_usuario_id`, `titular_usuario_id`, `curso_id`, `estado_anterior`, `estado_nuevo`, `detalle_cambio` y `ocurrido_en`.

### Documental MongoDB 8.0 (`evento_exploracion`)

- **Justificación NoSQL:** telemetría técnica de interacción 3D de alta frecuencia y metadatos variables acotados por tipo de acción (`modoVisual`, `aislada`, `ampliado`, `grupoAnatomico`, `tiempoCargaMs`, `duracionSegundos`, `origenSeleccion`), desacoplada de las transacciones ACID de PostgreSQL para que una caída documental nunca degrade cursos, evaluaciones, apuntes ni sesiones.
- **Campos persistidos:** `_id`, `eventoId` (UUID único idempotente), `usuarioId` (derivado exclusivamente de sesión autenticada), `sesionExploracionId` (UUID efímero de vista, nunca `JSESSIONID` ni CSRF), `unidadId`, `organoSlug`, `modeloVersion`, `estructuraMeshKey`, `cursoId` opcional validado, `tipoEvento`, `ocurridoEn` y `metadatos` validados por lista blanca sin datos personales.
- **Índices reales creados:** `ux_evento_exploracion_evento_id` (único), `ix_evento_exploracion_unidad_fecha` (`unidadId` ASC, `ocurridoEn` DESC), `ix_evento_exploracion_usuario_fecha` (`usuarioId` ASC, `ocurridoEn` DESC) e `ix_evento_exploracion_sesion_fecha` (`sesionExploracionId` ASC, `ocurridoEn` ASC).

## Evolución física consolidada — Migraciones Flyway `V1`–`V27` (cierre `079.9.10.1`)

El esquema PostgreSQL vigente se versiona íntegramente con **27 migraciones Flyway inmutables** en `backend/src/main/resources/db/migration/` (validadas hasta `V27` y probadas incrementalmente desde `V15` en `PersistenciaYPaginacionEva3Tests`):

- **`V1`–`V15`:** identidad, solicitudes docentes, catálogo y actividades del ojo, cursos docentes, materiales/videos, prácticas, examen final, invitaciones/inscripciones, papelera/auditoría/purga D18, apuntes personales, práctica unificada, panel administrativo EVA2 y fichas asignadas.
- **`V16`–`V22` (EVA3 y Docente `079.2`–`079.7`):** índices de rendimiento y vista `v_auditoria_consolidada` (`V16`), versión de regla educativa en cursos (`V17`), prácticas por modelo anatómico y objetivo de preguntas (`V18`), biblioteca reutilizable y copias (`V19`), origen de incorporación curso-actividad (`V20`), unicidad de títulos en biblioteca (`V21`) y ciclo de vida educativo con ampliaciones individuales de plazo (`V22`).
- **`V23`–`V27` (Administración `079.9`):** videos educativos locales MP4 con almacenamiento privado (`V23`), fuente de video opcional (`V24`), descripción de video opcional (`V25`), contenido educativo anatómico persistente por estructura (`V26`) y catálogo/asociación de enfermedades con soporte MedlinePlus (`V27`).
