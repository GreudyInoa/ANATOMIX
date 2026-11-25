# Revisión de coherencia técnica posterior a P1

**25-11-2026.** El estudiante aprobó sesión/CSRF/BCrypt, identidad permanente con roles y perfiles, `JOINED` en recursos educativos, ficha docente asignada, PostgreSQL/MongoDB/Flyway, catálogo como destino general con retorno contextual y WebXR después del MVP. Esta revisión comprueba que los documentos pueden orientar la implementación; **no** aprueba automáticamente cada columna, ruta, enum, límite o política aún abierta. No existe código de aplicación ni prueba de integración.

## Resultado por área

| Área | Coherencia actual y fuente | Decisión o prueba pendiente |
|---|---|---|
| Integridad y cardinalidad | [ER](ER_PHYSICAL.md) conserva 22 entidades V11 como inventario conceptual y añade `usuario_rol`, raíz `recurso_educativo` y `recurso_delegado`; PK/FK, `CHECK` de dueño exclusivo de pregunta y asociativa `inscripcion` con avance. `recurso_delegado` referencia inscripción y titular | La igualdad titular=estudiante inscrito y curso de ficha=curso de inscripción cruza tablas: verificarla en Service bajo transacción y probar IDs cruzados; decidir si se refuerza con claves compuestas en Flyway. Resolver `progreso_curso` con NULL, documento docente 1:N/1:1, retención y unicidades antes del DDL |
| Herencia JPA | `Usuario` no cambia de subtipo. Aprobar docencia inserta rol/perfil en la misma identidad; `Actividad` y `RecursoDelegado` comparten raíz editorial `JOINED`. Las FK de apuntes/intentos/inscripciones apuntan a `usuario.id` | Implementar `@Inheritance(JOINED)` solo para recursos y prueba de carga/persistencia de ambos subtipos. Verificar perfil docente y rol concedidos juntos; no duplicar usuario |
| Seguridad y propiedad | [Identidad](IDENTITY_AND_SECURITY.md) y [API](API_CONTRACTS.md) separan 401, 403, 404; sesión/CSRF, aprobación admin, dueño de apunte/curso/actividad y matrícula activa | Probar peticiones directas con ID ajeno, sesión caducada, CSRF inválido y curso no inscrito. Fijar duración, renovación, topología de origen, provisión admin y cierre de otras sesiones antes de desplegar |
| CRUD estudiante | Rutas `GET/POST/PUT/DELETE /api/me/apuntes`, categoría opcional y versión; borrado lógico e historial propio | Probar crear, leer, editar, baja y búsqueda con 403 ajeno; diseñar recuperación/retención de apuntes si se exige acceso del usuario a papelera |
| CRUD docente móvil | Actividades y cursos tienen listado, alta, detalle, edición, baja/publicación; rutas de restauración e historial. [Figma](FIGMA_REFERENCE.md) solo acredita inventario parcial | Diseñar y probar CRUD a 360/768/1280 px. Un aviso «usar escritorio» no cubre OF §4.5/§5.7. Confirmación de baja, filtros/página/orden, mensajes y errores junto al campo son obligatorios |
| Actuación delegada | Ficha asignada separa `titular_usuario_id` del `actor_usuario_id`; rutas docente restringidas a curso propio e inscripción; estudiante solo lee ficha propia PUBLICADA. Crear/restaurar deja BORRADOR y se propone una transición de publicación explícita | Crear, publicar, editar, dar de baja y restaurar en flujo real; impedir entrega de examen, modificación de respuesta o lectura de apunte privado por docente; cerrar contrato de la nueva ruta |
| Auditoría/restauración | Campos de creación/modificación, `RegistroCambio`, baja lógica y restauración a BORRADOR propuesta; `@Version` en recurso raíz/curso/apunte | Implementar `AuditorAware`, filtrar secretos, conservar actor real, comprobar historial anterior/posterior y conflicto 409. Plazo de recuperación, purga, colisiones y publicación tras restaurar requieren política final |
| Validadores | Bean Validation y errores `ProblemDetail` en español previstos | Proponer dos anotaciones propias: `@OpcionesDePreguntaValidas` (cuatro alternativas distintas y exactamente una correcta en mini actividad) y `@PuntajeEvaluacionCoherente` (suma de puntos consistente con máximo). Fijar reglas por tipo, `messages.properties`, DTO y pruebas; mantener UNIQUE/CHECK de BD para reglas persistentes |
| Transacciones | Mutaciones en Service; lecturas `readOnly`; intento/respuestas/avance e inserción de rol/perfil/decisión son operaciones compuestas SQL. Mongo solo telemetría | Prueba de fallo inducido deja cero escrituras SQL parciales; definir `rollbackFor` si se usan excepciones checked. No prometer rollback conjunto con Mongo; caída NoSQL informa sin derribar CRUD/visor |
| Activo 3D | Dos GLB reales inspeccionados y renderizados; [evaluación](ASSET_3D_EVALUATION.md) documenta mallas, licencias y fallos | Ninguno aceptado; no fijar `meshKey` productivo ni declarar selección/corte/explosión final hasta corregir y revisar el derivado |

## Ocho casos de la sección oficial 5.7

Fuente: [Proyecto EdTech, pp. 14–15](Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf). «Cubierto en diseño» significa que hay entidad/ruta/regla propuesta; **ningún caso se ejecutó**.

| Caso | Cobertura documental | Prueba futura necesaria |
|---|---|---|
| 1. Estudiante A crea, edita y elimina recurso propio | Apunte personal, Service dueño, API `/api/me/apuntes` | E2E y BD; confirmar baja y lectura propia |
| 2. A edita ID de B y recibe 403 | 403 por propiedad en Service | HTTP con dos sesiones y URL alterada |
| 3. Estudiante entra a ruta docente y recibe 403 | Capacidad DOCENTE concedida solo por admin | HTTP con cuenta estudiante antes/después de aprobación |
| 4. Docente crea recurso para estudiante, elimina y restaura | Ficha asignada y registro de actor/titular | E2E curso propio/inscripción y caso cruzado 403 |
| 5. Formulario viola validador personalizado y muestra español junto al campo | Dos anotaciones propuestas arriba; `fieldErrors` en `ProblemDetail` | Integración de Bean Validation/RHF y mensaje `messages.properties` |
| 6. Historial indica quién, qué y cuándo en último registro | `RegistroCambio` + AuditorAware + vista docente | Lectura autorizada después de edición; comprobar valor anterior/nuevo filtrado |
| 7. Mongo se detiene y operación que lo usa informa error sin caída total | Evento de exploración no esencial; 503 solo para función dependiente | Prueba de fallo Mongo con PostgreSQL/CRUD disponibles |
| 8. `mvn verify` con pruebas en verde | Estrategia en [TESTING_STRATEGY](TESTING_STRATEGY.md) | Crear proyectos y Maven Wrapper; ejecutar `./mvnw verify` y guardar salida real |

La rúbrica también exige al menos dos consultas JPQL, `Pageable` en listados, comparación ponderada de cuatro SGBD, perfiles por entorno, Compose, diagramas SQL/NoSQL, JaCoCo de servicios y entregables académicos; sus puertas están en [REQUIREMENTS](REQUIREMENTS.md) y [DEVELOPMENT_PLAN](DEVELOPMENT_PLAN.md). Los 37 HU se conservan; los flujos 3D y docente aún necesitan UI, backend y pruebas.

## Cambios posteriores frente a V11

1. La jerarquía `Usuario`→`Estudiante`/`Docente` de BD V11 se sustituye **en el diseño aprobado** por usuario permanente + roles/perfiles; se aplica `JOINED` a `RecursoEducativo`→Actividad/Ficha. Los PDF originales permanecen intactos.
2. La ficha asignada agrega una entidad y rutas porque API V11 no resuelve el caso oficial de actuar en nombre de un estudiante con actor real distinto.
3. Se elige sesión Spring/CSRF frente a la bifurcación JWT/sesión de V11, y catálogo como destino general sin perder retorno contextual seguro.
4. Flyway pasa de opcional académico a decisión de proyecto. Mongo sigue separado para eventos, sin promesa de transacción distribuida. WebXR permanece experimental después del MVP.

**Detalles todavía sin cerrar:** versión de Spring/React/librerías, duración de sesión, política de archivos y retención, límites de DTO, unicidad de título, cardinalidad de comprobantes, categoría controlada, ciclo de intentos/corrección escrita, política de publicación/restauración, contrato final OpenAPI y activo anatómico. El siguiente encargo puede diseñar/implementar incrementos independientes sin atribuir aprobación a esos detalles.
