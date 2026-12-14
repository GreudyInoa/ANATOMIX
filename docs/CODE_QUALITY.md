# Auditoría de principios de diseño, arquitectura y calidad del código

## Addendum 083 · cierre definitivo post-081.1 y métricas reales (14/12/2026)

Tras la limpieza integral de comentarios (`081.1`: `548` archivos inspeccionados, `190` modificados, `802` comentarios redundantes eliminados, `240` bloques Javadoc simplificados, `0` divergencias léxicas/AST y `0` cambios en migraciones Flyway `V1–V28`), se re-ejecutaron todas las suites definitivas:

- **Backend (`.\mvnw.cmd verify` + `javadoc:javadoc`):** `117` pruebas (`115` aprobadas, `0` fallos, `0` errores, `2` omitidas por variables opt-in de fuentes externas), `0` advertencias `HHH90003004`, `0` errores/advertencias Javadoc. Cobertura JaCoCo real (`355` clases): **82,82 %** instrucciones / **83,77 %** líneas totales; **`cl.anatomix.service.impl`: 82,46 % instrucciones y 84,34 % líneas** (`81,11 %` / `83,35 %` sin `SemillaDemo*`), superando ampliamente el umbral académico `≥50 %`.
- **Frontend:** `npm run lint` (`0` errores, `0` advertencias), `npm run typecheck` (`EXIT 0`), `npm test` (`49/49` archivos, `237/237` pruebas aprobadas), `npm run build` (`EXIT 0`, conservando aviso de chunk diferido `Explorador` de `1.031,39 kB`).
- **Inventario estructural real (V28):** `26` `@RestController` (+ `PaginacionRest`, `0` repositorios de datos inyectados en controladores), `70` archivos DTO `record`, `28` interfaces `Service` + `40` clases en `service.impl`, `30` interfaces JPA Repository (+ `2` clases del fragmento `AuditoriaConsolidadaConsulta`) + `1` repositorio MongoDB, `35` `@Entity` JPA (`34` tablas + vista `@Immutable` `AuditoriaConsolidada`; `39` tablas base y `87` FKs en PostgreSQL `V1–V28`), `11` entidades con `@Version`, `97` `@Query` JPQL, `2` validadores `@Constraint` propios (`@ClaveValida`, `@ContenidoEducativoValido`), y `125` rutas / `155` operaciones OpenAPI 3.1.
- **Corrección de inventario de activos candidatos a eliminación (081 → 083):** la verificación de referencias CSS confirmó que `frontend/src/assets/perfil/persona.svg` **sí está referenciado activamente** en `frontend/src/app/registro.css` (junto con `escudo-verificado.svg`). Por tanto, los activos sin uso en `frontend/src/assets/perfil/` son **15** (no 16). Los cinco PNG de `catalogo/` y `portada/hero-anatomy.png` se recomiendan **conservar** como fuentes originales de procedencia y edición de los WebP. Ningún activo ha sido eliminado sin autorización expresa.

## Addendum 081 · auditoría técnica dirigida · 13/12/2026

Este addendum revisa el árbol local posterior a 080; las cifras de la auditoría 072 de abajo corresponden a su commit base y no se trasladan automáticamente al estado actual. No se eliminaron archivos, dependencias, pruebas, migraciones ni datos.

| Prioridad | Evidencia actual | Impacto y tratamiento |
|---|---|---|
| P0 | Sin defecto crítico confirmado en las superficies inspeccionadas de Security, almacenamiento privado, sanitización y resultados educativos. | La revisión estática no reemplaza la prueba funcional integral. |
| P1 | `App.tsx` aplaza `/actividades`, mientras las prácticas de cursos privados conservan CRUD docente e intentos estudiantiles. El PDF oficial `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf`, pp. físicas 4, 11 y 13–15, exige módulo de innovación con CRUD docente y uso estudiantil, sin exigir modalidad autónoma en el explorador. | El aplazamiento autónomo es compatible con el texto oficial si se demuestra el recorrido completo en cursos; queda pendiente la comprobación manual para la entrega. No se reactivó la modalidad autónoma. |
| P2 | `MedlinePlusService` e `InvestigacionEnfermedadesService` consultan `findAll()` para filtrar enfermedades/contenidos locales, incluso durante refrescos. | Riesgo de crecimiento del catálogo; medir cardinalidad y consultas antes de introducir paginación o índices. No se observó degradación medida. |
| P2 | `ARCHITECTURE.md`, `ER_PHYSICAL.md` y `EVA3_VALIDATION.md` contienen afirmaciones históricas de planificación o métricas de 03/12; el árbol local ya incluye V28. | Se añadieron avisos temporales para impedir que se interpreten como estado actual; conservar el historial y actualizar diagramas completos tras cierre del esquema. |
| P3 | La compilación anterior avisó del chunk diferido `Explorador` de 1.031,39 kB. `App.tsx` lo carga mediante `React.lazy`; `Explorador.tsx` importa Three.js, R3F y Drei. | Mantener carga diferida; no se demostró una mejora segura ni se atribuyó numéricamente el peso a una dependencia concreta. |

**Candidatos a eliminación sin autorización aplicada:** 16 activos rastreados de `frontend/src/assets/perfil/` (469.764 bytes; solo `escudo-verificado.svg` tiene import actual), cinco PNG rastreados de `frontend/src/assets/catalogo/` (2.899.530 bytes; se importan los WebP), y `frontend/src/assets/portada/hero-anatomy.png` (1.991.920 bytes; fuente del WebP importado). Los siete `*-figma.webp`/SVG sin seguimiento y `ActividadesGenerales.tsx` se conservan por procedencia y por la decisión de aplazar actividades autónomas. Los archivos GLB, fuentes, manifiestos, licencias, scripts, migraciones y pruebas están fuera de esta candidatura. No se identificó una dependencia de Maven o npm cuya eliminación esté demostrada.

La auditoría histórica de N+1 se contrastó con `CatalogoAnatomiaServiceImpl` y sus consultas por lote; fichas y papelera usan `Page`, y `AuditoriaConsolidadaConsultaImpl` limita la consulta en SQL. `PersistenciaYPaginacionEva3Tests` cubre esos recorridos con comprobaciones de consultas y paginación. La validación ejecutada para 081 y sus límites se registran en `AI_LOG.md`.

La ejecución dirigida de los seis casos de `PersistenciaYPaginacionEva3Tests` detectó una expectativa desactualizada: tras añadir V28, la actualización V15→V28 ejecuta 13 migraciones, no 12. Los otros cinco casos aprobaron. Se corrigió el nombre y el conteo del caso de migración, sin tocar su comprobación de integridad; su reejecución aislada aprobó (1/1). La suite completa no se repitió.

---

**Fecha de auditoría:** 02–03 de diciembre de 2026  
**Línea base auditada:** commit `88c108277a00f09bc9017217a0697e2b9d100232` (Prompt 072.1)  
**Alcance:** auditoría transversal de 19 aspectos de diseño, arquitectura, concurrencia, persistencia y pruebas sobre el código fuente real de ANATOMIX (backend Java 21 / Spring Boot 3.5.16 y revisión arquitectónica no invasiva del frontend React 19 / TypeScript), más 5 refactorizaciones acotadas verificadas mediante pruebas de regresión.

> [!NOTE]
> Este documento acompaña la defensa académica de EVA3. No sustituye el informe formal exigido por la rúbrica, ni atribuye patrones o propiedades que el código fuente real no demuestre. Evita deliberadamente puntajes porcentuales arbitrarios sobre SOLID y clasifica cada principio por evidencia verificable.

---

## 1. Contexto arquitectónico de ANATOMIX

ANATOMIX implementa una **arquitectura cliente-servidor** con un **frontend SPA** (`frontend/`: React 19, TypeScript, Tailwind CSS, React Hook Form, Three.js / React Three Fiber / Drei) y un **backend monolítico en capas** (`backend/`: Java 21, Spring Boot 3.5.16, Spring MVC, Spring Security, Spring Data JPA/Hibernate 6, Flyway `V1–V16` y Spring Data MongoDB).

```mermaid
flowchart LR
    UI["Cliente SPA (React + TypeScript + R3F)"] -->|"HTTPS/HTTP + Cookie HttpOnly + X-CSRF-TOKEN"| SEC["Spring Security (SeguridadHttp + ActualizarSesionFilter)"]
    SEC --> CTRL["Capa Web / REST (24 @RestController + DTO + Bean Validation)"]
    CTRL --> SVC["Capa de Aplicación (26 interfaces Service + ServiceImpl + @Transactional)"]
    SVC --> REPO["Capa de Persistencia (27 repositorios JPA + 1 repositorio MongoDB)"]
    SVC --> FS["Almacenamiento Privado (ModeloOjoService + AlmacenamientoMaterialesService)"]
    REPO --> PG[("PostgreSQL 17.12 (ACID, Flyway V1-V16)")]
    REPO --> MG[("MongoDB 8.0 (evento_exploracion, degradación controlada 503)")]
```

- **Persistencia políglota con fronteras claras:** PostgreSQL 17.12 es la única fuente de verdad transaccional (identidades, roles, solicitudes, cursos, inscripciones, actividades, prácticas, exámenes, intentos, apuntes, fichas asignadas y auditorías). MongoDB 8.0 almacena únicamente la colección no sensible `evento_exploracion` y degrada a HTTP `503` sin afectar el núcleo relacional.
- **Separación de conceptos arquitectónicos:** **Cliente-servidor** describe la distribución entre navegador y proceso backend; **arquitectura en capas** organiza el backend en `controller → service → repository → entity`; **Spring MVC** resuelve el enrutamiento HTTP, serialización JSON/DTO, validación y manejo global de errores (`@RestControllerAdvice`). **Docker Compose** es un mecanismo de empaquetado, aislamiento de redes y despliegue reproducible, no un patrón arquitectónico que sustituya MVC ni las capas.

---

## 2. Matriz consolidada de los 19 aspectos auditados

| Principio | Estado inicial | Evidencia | Hallazgo | Corrección | Estado final | Prueba |
|---|---|---|---|---|---|---|
| **1. DRY** | Aplicado parcialmente | `MotorPreguntasServiceImpl`, `EvaluacionIntentoServiceImpl`, `PracticaUnificadaServiceImpl`, `InscripcionCursoServiceImpl`, `EstudianteDocenteServiceImpl`, 9 controladores REST | Reglas duplicadas de validación/calificación de opciones en borradores y práctica unificada; cálculo duplicado de progreso/examen entre vista estudiante y docente; `pagina(...)` repetido en 9 controladores | **R1** (`MotorPreguntasService`), **R3** (`CalculadoraProgresoCurso`), **R4** (`PaginacionRest`) y **R2** (`RecursoEducativo`) | Correctamente aplicado (con deuda menor documentada en guardas privadas de servicios) | `CalidadDisenoMotorYProgresoEva3Tests`, `PaginacionRestEva3Tests`, `AuditoriaSeguridadIntegridadEva3Tests`, `ExperienciaEstudiantilEva2Tests` |
| **2. KISS** | Aplicado parcialmente | `MotorPreguntasServiceImpl`, `ManejadorErrores`, `ValidadorHostDemo`, `SemillaDemoServiceImpl`, `InscripcionCursoServiceImpl` | Métodos largos y parsing repetitivo en controladores y servicios de resumen; complejidad esencial justificada en seguridad, concurrencia y purga D18 | **R1**, **R3** y **R4** redujeron `205` líneas netas y simplificaron `EvaluacionIntentoServiceImpl`, `PracticaUnificadaServiceImpl`, `InscripcionCursoServiceImpl`, `EstudianteDocenteServiceImpl` y 9 controladores | Aplicado parcialmente (servicios de agregación extensos pero cohesivos) | `CalidadDisenoMotorYProgresoEva3Tests`, `PaginacionRestEva3Tests`, `PersistenciaYPaginacionEva3Tests` |
| **3. YAGNI** | Aplicado parcialmente | `pom.xml`, `Actividad.java`, `CursoServiceImpl.java`, `LimitadorIntentosInvitacion.java`, `EvaluacionIntentoService.java` | Sin dependencias ociosas en `pom.xml`, pero existía método muerto `Actividad.publicar(boolean)` y parámetro muerto `eliminado` en `CursoServiceImpl.propio(...)`; `verificarPermitido`/`registrarFallo` quedan cubiertos solo por pruebas | **R2** eliminó `Actividad.publicar(boolean)`; **R5** simplificó `CursoServiceImpl.propioActivo(...)` eliminando rama inalcanzable | Correctamente aplicado (métodos residuales de compatibilidad documentados) | `CalidadDisenoMotorYProgresoEva3Tests`, `ActividadTests`, `RollbackYPurgaD18Eva2Tests` |
| **4. SRP** | Aplicado parcialmente | 24 controladores, 26 servicios, `ValidadorHostDemo`, `SemillaDemoServiceImpl`, `InscripcionCursoServiceImpl`, `AdminPanelServiceImpl` | Controladores acotados a HTTP y validadores especializados; `SemillaDemoServiceImpl` (1349 líneas, 25 dependencias) concentra orquestación CLI y generación PNG sintética; `InscripcionCursoServiceImpl` mezcla acceso estudiantil con fórmulas de progreso | **R3** extrajo el cálculo puro de progreso y aprobación a `CalculadoraProgresoCurso`; **R4** extrajo paginación a `PaginacionRest`; `SemillaDemoServiceImpl` se conserva intacto por riesgo/alcance EVA3 | Aplicado parcialmente (mejora futura documentada para orquestador demo) | `CalidadDisenoMotorYProgresoEva3Tests`, `SemillaDemoEva3Tests`, `SemillaDemoRecuperacionParcialEva3Tests` |
| **5. OCP** | Aplicado parcialmente | `TipoPregunta`, `MotorPreguntasService`, `RecursoEducativo`, `ModeloOjoServiceImpl` (manifiesto JSON), `AdminPanelServiceImpl` | `AdminPanelServiceImpl.extraerUnidadId()` usaba cascada `instanceof`; `MotorPreguntasServiceImpl` usa ramificación directa sobre 2 valores del enum `TipoPregunta` (adecuado al alcance actual) | **R2** incorporó `RecursoEducativo.getUnidadId()` polimórfico y eliminó el `instanceof` de `AdminPanelServiceImpl`; **R1** centralizó el punto de extensión del motor | Aplicado parcialmente (adecuado sin sobreingeniería) | `CalidadDisenoMotorYProgresoEva3Tests`, `AdminPanelEva2Tests`, `PersistenciaYPaginacionEva3Tests` |
| **6. LSP** | Aplicado parcialmente | `RecursoEducativo` (`JOINED`) → `Actividad`, `VideoEducativo`, `RecursoCurso`, `FichaAsignada`; `RecursoEducativoRepository` | La raíz `JOINED` solo exponía getters; cada subtipo reimplementaba baja lógica, `tocar` y restauración con nombres y reglas propios, y faltaba contrato polimórfico para `unidadId` | **R2** promovió constantes de estado, `tocar`, `marcarEliminado`, `restaurarABorrador` y `getUnidadId()` a `RecursoEducativo`, respetando invariantes en `RecursoCurso.eliminar` | Correctamente aplicado | `CalidadDisenoMotorYProgresoEva3Tests`, `AdminPanelEva2Tests`, `FichasYMongoEva2Tests` |
| **7. ISP** | Correctamente aplicado | 26 interfaces de servicio (1–10 métodos), `AuditoriaConsolidadaRepository`, `RecursoEducativoRepository`, `UsuarioRepository` | Repositorios de solo lectura extienden `Repository<T, UUID>` (no `JpaRepository`), impidiendo mutaciones sobre vistas o consultas polimórficas; interfaces de servicio cohesivas (`IdentidadService` separado de `ProvisionAdminService`) | Sin división artificial necesaria; nuevos métodos de **R1** cohesivos con `MotorPreguntasService` | Correctamente aplicado | `PersistenciaYPaginacionEva3Tests`, `AuditoriaSeguridadIntegridadEva3Tests` |
| **8. DIP** | Correctamente aplicado (alcance en capas) | Controladores dependen de interfaces `cl.anatomix.service.*`; `EventoExploracionServiceImpl` y `LimitadorVentanaDeslizante` inyectan `Clock`; `ValidadorHostDemo` inyecta `ResolvedorDns` | Cero dependencias circulares; inyección por constructor en toda la aplicación; servicios dependen directamente de interfaces Spring Data (aceptable en arquitectura en capas aprobada, sin forzar hexagonal) | Sin cambios estructurales; nuevas colaboraciones (`MotorPreguntasService`) respetan abstracción de interfaz | Correctamente aplicado | `LimitadoresFrecuenciaEva3Tests`, `ValidadorHostDemoTests`, `RollbackLimitesTransaccionalesEva3Tests` |
| **9. SoC** | Correctamente aplicado | `controller/`, `service/`, `repository/`, `entity/`, `dto/`, `security/`, `validation/`, `exception/`, `config/` | Cero controladores inyectan repositorios ni abren `@Transactional`; cero servicios dependen de `HttpServletRequest`/`ResponseEntity`; entidades nunca salen en JSON. Detalle menor: `AuditorAware` reside en `ConfiguracionMongo` pese a alimentar JPA | **R4** mantuvo validación de `sort` en capa HTTP (`PaginacionRest`); **R5** eliminó cadenas mágicas de estado en servicios | Correctamente aplicado | `OpenApiYSwaggerEva3Tests`, `DisponibilidadTests`, `AutenticacionTests` |
| **10. Clean Code** | Aplicado parcialmente | Todo `backend/src/main/java/cl/anatomix/` | Cadenas mágicas (`"PUBLICADO"`, `"DISPONIBLE"`) en `FichaAsignadaServiceImpl` y `EventoExploracionServiceImpl`; doble consulta `docenteVigente()` por petición en `FichaAsignadaServiceImpl`; método muerto `Actividad.publicar(boolean)` y parámetro muerto `eliminado` en `CursoServiceImpl` | **R2** y **R5** eliminaron código muerto, cadenas mágicas y la doble consulta `docenteVigente` en `FichaAsignadaServiceImpl`; Javadoc `0` advertencias | Correctamente aplicado (deuda menor documentada en servicios extensos) | `CalidadDisenoMotorYProgresoEva3Tests`, `FichasYMongoEva2Tests`, `javadoc:javadoc` |
| **11. MVC y arquitectura en capas** | Correctamente aplicado | Flujos verificados en código real: autenticación (`AuthController`), CRUD recurso (`ActividadController` / `FichaAsignadaDocenteController`), entrega de evaluación (`EvaluacionIntentoController`) | Correspondencia fiel con `ARCHITECTURE.md`: SPA React → filtro Security → RestController → Service → Repository → PostgreSQL/MongoDB; `ProblemDetail` RFC 9457 global | Sin cambios de arquitectura; flujos documentados con clases y métodos reales en §4.11 | Correctamente aplicado | `AutenticacionTests`, `ActividadTests`, `ExperienciaEstudiantilEva2Tests`, `AuditoriaSeguridadIntegridadEva3Tests` |
| **12. Repository y DTO** | Correctamente aplicado | 27 repositorios JPA (`@Query` JPQL, proyecciones `InscripcionEstudianteFila`/`InscripcionDocenteFila`/`ParticipanteCursoOut`, `CriteriaBuilder` en `AuditoriaConsolidadaConsultaImpl`), 1 repositorio MongoDB, `record` DTOs con Bean Validation | Solo 1 consulta SQL nativa justificada en repositorios (`UsuarioRepository.insertarSiDisponible` con `ON CONFLICT DO NOTHING`) y borrado bottom-up en `PurgaPapeleraServiceImpl`; `0` avisos `HHH90003004`; `fail-on-unknown-properties=true` | Sin cambios en repositorios ni contratos DTO; 131 operaciones y 104 rutas OpenAPI conservadas | Correctamente aplicado | `PersistenciaYPaginacionEva3Tests`, `OpenApiYSwaggerEva3Tests` |
| **13. Inyección de dependencias** | Correctamente aplicado | Constructores únicos en todos los controladores, servicios y componentes; `@Autowired` solo donde existen constructores sobrecargados para `Clock` (`EventoExploracionServiceImpl`, `LimitadorIntentosInvitacion`); `@PersistenceContext` en fragmento JPA `AuditoriaConsolidadaConsultaImpl` | Sin inyección por campos `@Autowired` en código productivo; `proxyBeanMethods = false` en configuraciones `@Bean`; cero ciclos de dependencias | Sin cambios necesarios | Correctamente aplicado | Arranque completo de los 25 conjuntos de pruebas (`75/75`) |
| **14. Defensa en profundidad** | Correctamente aplicado | `SeguridadHttp` (`anyRequest().denyAll()`, CSRF solo cabecera, CORS por origen), `ActualizarSesionFilter`, `@PreAuthorize`, verificación de cuenta activa + rol + propiedad en servicios, Bean Validation + 2 anotaciones propias, constraints SQL `V1–V16`, sanitización HTML, `ComprobantePng`, `ValidadorArchivoMaterial`, `LimitadorVentanaDeslizante`, auditorías | Todas las fronteras cuentan con controles complementarios; las correcciones de 072 y 072.1 permanecen intactas | **R5** preservó la verificación docente activa sin debilitar fronteras, eliminando únicamente la lectura repetida dentro del mismo método | Correctamente aplicado | `AutenticacionTests`, `SolicitudDocenteTests`, `AuditoriaSeguridadIntegridadEva3Tests`, `LimitadoresFrecuenciaEva3Tests` |
| **15. Fail Fast** | Correctamente aplicado | `ConfiguracionPersistencia` (`BeanFactoryPostProcessor` exige `ANATOMIX_DB_PASSWORD`), `SemillaDemoServiceImpl.validarEntornoSeguro()` + `ValidadorHostDemo`, validaciones previas a escritura de disco en `RecursoCursoServiceImpl`, `LimitadorVentanaDeslizante` fail-closed | Precondiciones, versión inicial `0`, autorización, archivo y entorno demo se validan antes de escrituras costosas; degradación controlada en MongoDB (`503`) claramente separada | Conservado íntegramente; **R4** valida `sort` antes de invocar la capa de servicio | Correctamente aplicado | `SemillaDemoRechazo*Eva3Tests`, `ValidadorHostDemoTests`, `FichasYMongoEva2Tests`, `PaginacionRestEva3Tests` |
| **16. Transacciones ACID** | Correctamente aplicado | `@Transactional(readOnly = true)` a nivel de clase y `@Transactional` en mutaciones; `RollbackLimitesTransaccionalesEva3Tests`; `TransactionSynchronizationManager` para disco en `RecursoCursoServiceImpl`; `ArchivoPendientePurga` en D18 | Límites transaccionales verificados sin transacción externa en pruebas; separación honesta entre PostgreSQL ACID, MongoDB desacoplado y compensación en sistema de archivos | Conservado íntegramente en todas las refactorizaciones | Correctamente aplicado | `RollbackLimitesTransaccionalesEva3Tests`, `RollbackYPurgaD18Eva2Tests`, `FichasYMongoEva2Tests` |
| **17. Idempotencia** | Correctamente aplicado | `SemillaDemoServiceImpl` (convergente ante interrupciones parciales), `EventoExploracionServiceImpl` (`ux_evento_exploracion_evento_id` + `DuplicateKeyException` → `duplicado=true`), `FichaAsignadaServiceImpl.eliminarLogicamente()`, `InscripcionCursoServiceImpl.inscribirse()` (re-inscripción activa devuelve `200`/`yaExistia=true`), `EvaluacionIntentoServiceImpl.iniciarOReanudar()` | Distingue correctamente operaciones idempotentes (reintentos seguros) de operaciones que rechazan duplicados (`409` en doble entrega de evaluación o título duplicado) | Conservado íntegramente | Correctamente aplicado | `SemillaDemoEva3Tests`, `SemillaDemoRecuperacionParcialEva3Tests`, `FichasYMongoEva2Tests`, `AuditoriaSeguridadIntegridadEva3Tests` |
| **18. Control de concurrencia** | Correctamente aplicado | `@Version` en 9 entidades (`RecursoEducativo`, `Curso`, `ApuntePersonal`, `IntentoActividad`, `IntentoPracticaCurso`, `InscripcionCurso`, `InvitacionCurso`, `SolicitudDocente`, `ArchivoPendientePurga`); `@Lock(PESSIMISTIC_WRITE)` en 4 repositorios; `ON CONFLICT DO NOTHING`; `LimitadorVentanaDeslizante` con `ConcurrentHashMap.compute` y reserva atómica | Cubre concurrencia optimista, pesimista, restricciones de unicidad SQL y limitación de ráfagas en memoria (limitación documentada: por JVM) | Conservado íntegramente | Correctamente aplicado | `LimitadoresFrecuenciaEva3Tests`, `AuditoriaSeguridadIntegridadEva3Tests`, `RollbackYPurgaD18Eva2Tests` |
| **19. Calidad de pruebas automatizadas** | Aplicado parcialmente → Correctamente aplicado | 69 pruebas base (integración Testcontainers PostgreSQL/MongoDB + unitarias de limitadores y `ValidadorHostDemo`) + 6 nuevas unitarias = **75 pruebas** | Suite sólida en integración HTTP/seguridad/rollback/paginación, pero carecía de pruebas unitarias directas del motor de preguntas aislado, del cálculo unificado de progreso/examen, del contrato LSP de `RecursoEducativo` y de la validación de `sort` | Se añadieron `CalidadDisenoMotorYProgresoEva3Tests` (4) y `PaginacionRestEva3Tests` (2) con aserciones de negocio positivas y negativas | Correctamente aplicado (cobertura frontend/Playwright fuera de este alcance) | `.\mvnw.cmd verify`: **75/75** aprobadas, `0` fallos, `0` errores |

---

## 3. Análisis detallado de los 19 aspectos (con evidencias del código)

### 3.1 DRY (*Don't Repeat Yourself*)

- **Fortalezas observadas:**
  - `LimitadorVentanaDeslizante` unifica el control de frecuencia de `EventoExploracionServiceImpl` y `LimitadorIntentosInvitacion`.
  - `ManejadorErrores` + `Problemas` centralizan toda la generación de respuestas RFC 9457 (`application/problem+json`).
  - `SanitizadorApunteHtml`, `ValidadorYoutube`, `ValidadorArchivoMaterial`, `ComprobantePng` y `CodigosInvitacion` encapsulan reglas de seguridad reutilizadas por múltiples módulos.
- **Incumplimientos confirmados y corregidos:**
  1. **Motor de evaluación fragmentado:** `EvaluacionIntentoServiceImpl.construirBorrador()` duplicaba la validación de pertenencia de preguntas/opciones de `MotorPreguntasServiceImpl`, y `PracticaUnificadaServiceImpl` duplicaba tanto `validarOpciones()` como la regla crítica de corrección exacta (`!correctasIds.isEmpty() && marcadas.equals(correctasIds)`). Corregido en **R1**.
  2. **Progreso de curso y aprobación de examen duplicados:** `InscripcionCursoServiceImpl` (vista estudiante) y `EstudianteDocenteServiceImpl` (vista docente) mantenían copias paralelas de `calcularProgreso()`, `evaluarExamen()`, constantes de estado y `UMBRAL_DEFECTO = 70`, y cuatro servicios duplicaban el cálculo de porcentaje entero. Corregido en **R3**.
  3. **Paginación/ordenamiento en controladores:** 9 controladores REST repetían `sort.split(",", -1)` y la validación contra lista blanca. Corregido en **R4**.
  4. **Ciclo de vida común en subclases `JOINED`:** `Actividad`, `VideoEducativo`, `RecursoCurso` y `FichaAsignada` repetían `tocar(UUID)`, constantes de estado, baja lógica y `restaurarABorrador(UUID)`. Corregido en **R2**.
- **Similitud legítima conservada (no confundir con violación DRY):**
  - Las validaciones de rol/cuenta en servicios (`docenteVigente`, `estudianteActivo`, `adminVigente`) coexisten con `SeguridadHttp` y `@PreAuthorize` porque protegen fronteras distintas (defensa en profundidad). Asimismo, las proyecciones DTO de distintas vistas (`ActividadOut` vs `PracticaCursoOut`) tienen contratos independientes que evolucionan por motivos distintos.

### 3.2 KISS (*Keep It Simple, Stupid*)

- **Evidencia de simplicidad adecuada:** la arquitectura evita capas ceremoniales vacías (no introduce *mappers* MapStruct redundantes, buses de eventos ni arquitectura hexagonal artificial), usa `record` de Java 21 para DTOs inmutables y concentra reglas complejas donde realmente aportan valor (p. ej. `ValidadorHostDemo`, `LimitadorVentanaDeslizante`, `AuditoriaConsolidadaConsultaImpl`).
- **Oportunidades atendidas:** al eliminar el código repetido de validación de opciones, cálculo de porcentajes y parsing de `sort` (**R1, R3, R4**), se redujeron **205 líneas netas** (`+284 / -489` en archivos modificados) y se disminuyó el anidamiento en `EvaluacionIntentoServiceImpl`, `PracticaUnificadaServiceImpl`, `InscripcionCursoServiceImpl` y `EstudianteDocenteServiceImpl`.
- **Complejidad esencial conservada:** la renumeración en dos fases (`+500` + `flush`) en `ExamenCursoServiceImpl.normalizarOrdenSeguro()` y la reconciliación por `pregunta_id` en `IntentoActividad.reconciliarRespuestas()` son necesarias para respetar `UNIQUE(actividad_id, orden)` y `UNIQUE(intento_id, pregunta_id)` en PostgreSQL.

### 3.3 YAGNI (*You Aren't Gonna Need It*)

- **Dependencias (`backend/pom.xml`):** todas las dependencias declaradas (`web`, `data-jpa`, `data-mongodb`, `security`, `validation`, `flyway`, `postgresql`, `springdoc`, `testcontainers`, `jacoco`) tienen uso productivo o de prueba verificado. No existen Redis, mensajería, WebXR backend ni módulos especulativos.
- **Verificación de referencias antes de retirar código:**
  - `Actividad.publicar(boolean)` tenía **0 llamadores** en `src/main` y `src/test` (y además omitía `actualizadoPor`) → **eliminado en R2**.
  - `CursoServiceImpl.propio(UUID, UUID, boolean eliminado)` recibía siempre `false` en todos sus invocadores porque `restaurar()` bloquea directamente con `cursos.bloquearPorId(id)` → **parámetro y rama muerta eliminados en R5**.
  - `EvaluacionIntentoService.iniciar(UUID, UUID)` y `entregar(...)` sí son consumidos por `SemillaDemoServiceImpl` y `SemillaDemoRecuperacionParcialEva3Tests` → **conservados**.
  - `POST /api/actividades/{id}/intentos` forma parte del contrato OpenAPI, `API_CONTRACTS.md` y `ActividadTests` → **conservado**.
  - `LimitadorIntentosInvitacion.verificarPermitido()` y `registrarFallo()` quedaron sustituidos en producción por el par atómico `adquirirIntento()`/`liberarIntentoExitoso()`, pero se conservan porque tienen pruebas unitarias de contrato en `LimitadoresFrecuenciaEva3Tests`.

### 3.4 SRP (*Single Responsibility Principle*)

- **Aplicación sólida:** los 24 controladores REST delegan íntegramente la lógica de negocio; los validadores (`ComprobantePng`, `SanitizadorApunteHtml`, `ValidadorArchivoMaterial`, `ValidadorYoutube`, `ClaveValida`, `ContenidoEducativoValido`) y los componentes de seguridad (`SeguridadHttp`, `ActualizarSesionFilter`, `LimitadorVentanaDeslizante`, `CodigosInvitacion`) tienen responsabilidades bien acotadas.
- **Evaluación de servicios extensos (sin juzgar solo por número de líneas):**
  - `EvaluacionIntentoServiceImpl` (ahora ~633 líneas) y `PracticaUnificadaServiceImpl` (~581 líneas): responsabilidades cohesivas sobre el ciclo de vida de intentos, ahora más limpias tras delegar validación/calificación en `MotorPreguntasService` (**R1**) y porcentajes en `CalculadoraProgresoCurso` (**R3**).
  - `InscripcionCursoServiceImpl` (~746 líneas) y `EstudianteDocenteServiceImpl` (~598 líneas): consolidan datos de curso en lotes para evitar N+1; tras **R3**, el cálculo puro de progreso y aprobación ya no vive duplicado en ambos.
  - `PracticaCursoServiceImpl` (729 líneas), `AdminPanelServiceImpl` (496 líneas) y `FichaAsignadaServiceImpl` (648 líneas): cohesivos dentro de su módulo funcional.
  - `SemillaDemoServiceImpl` (1349 líneas, 25 colaboradores): ya extrajo `ValidadorHostDemo`, pero aún agrupa verificación de entorno, generación de comprobante PNG sintético (`Graphics2D`) y orquestación idempotente de 16 servicios. Se clasifica como **aplicado parcialmente (deuda técnica moderada)**: dividirlo en múltiples beans justo antes de EVA3 aporta bajo beneficio frente al riesgo de alterar la semilla ya probada con 95,11 % de cobertura; queda como mejora futura acotada.

### 3.5 OCP (*Open/Closed Principle*)

- **Mecanismos de extensión reales:**
  - El visor 3D consume un manifiesto JSON versionado (`ModeloOjoServiceImpl.resolverArchivoDesdeManifest()`), permitiendo incorporar órganos futuros sin reescribir la lógica de entrega segura.
  - La jerarquía `RecursoEducativo` (`JOINED`) soporta 4 subtipos persistentes (`Actividad`, `VideoEducativo`, `RecursoCurso`, `FichaAsignada`) sobre una tabla raíz común.
  - `RecursoEducativo.getUnidadId()` (**R2**) elimina el `instanceof` en cascada que obligaba a modificar `AdminPanelServiceImpl.extraerUnidadId()` ante nuevos subtipos.
- **Evaluación honesta:** `MotorPreguntasServiceImpl` utiliza ramificación directa sobre `TipoPregunta` (`ALTERNATIVAS`, `VERDADERO_FALSO`), y `AdminPanelServiceImpl.restaurarPapelera()` despacha por tipo `"ACTIVIDAD_GENERAL"` / `"VIDEO_GENERAL"`. Para exactamente dos variantes estables en el alcance EVA3, no se justifica introducir `Strategy`/`Factory` especulativos; si el proyecto agregara modalidades como respuesta abierta o relación de columnas, `MotorPreguntasService` sería el punto natural para introducir estrategias por `TipoPregunta`.

### 3.6 LSP (*Liskov Substitution Principle*)

- **Análisis real de la jerarquía `JOINED` (`RecursoEducativo`):**
  - El uso de `@Inheritance(strategy = InheritanceType.JOINED)` resuelve persistencia normalizada, pero no garantiza por sí solo LSP.
  - **Hallazgo inicial:** `RecursoEducativo` era una bolsa de campos protegidos con getters; cada subclase implementaba `tocar`, baja lógica y restauración de manera independiente y `AdminPanelServiceImpl` dependía de `instanceof` para extraer `unidadId`.
  - **Mejora aplicada (R2):** `RecursoEducativo` ahora define el contrato base común: constantes `ESTADO_*`, `getUnidadId()` polimórfico (sobrescrito con `@Override` por `Actividad`, `VideoEducativo` y `FichaAsignada`, devolviendo `null` en `RecursoCurso` que pertenece a un curso), `marcarEliminado(UUID)` y `restaurarABorrador(UUID)`.
  - **Verificación de invariantes:** todos los subtipos mantienen las postcondiciones de baja lógica (`estado = ELIMINADA`, `eliminadoEn != null`, `eliminadoPor = actor`, `actualizadoPor = actor`) y de restauración (`estado = BORRADOR`, `eliminadoEn = null`, `eliminadoPor = null`, `actualizadoPor = actor`). `RecursoCurso.eliminar(actor)` fortalece su postcondición específica limpiando `rutaPrivada` sin violar ninguna invariante de la superclase. `RecursoEducativoRepository.buscarPapeleraAdmin()` opera polimórficamente sobre `RecursoEducativo`.

### 3.7 ISP (*Interface Segregation Principle*)

- **Evidencia real:**
  - Las 26 interfaces en `cl.anatomix.service` tienen entre 1 y 10 métodos, todas altamente cohesivas por caso de uso. `IdentidadService` (operaciones HTTP de usuario) está segregado de `ProvisionAdminService` (CLI de provisión inicial) y `RecuperacionAdminService` (CLI de emergencia), aun cuando `IdentidadServiceImpl` implementa las dos primeras.
  - En repositorios, `AuditoriaConsolidadaRepository`, `RecursoEducativoRepository` y `UsuarioRepository` extienden `org.springframework.data.repository.Repository<T, UUID>` en lugar de `JpaRepository`, exponiendo exclusivamente las consultas autorizadas e impidiendo en tiempo de compilación llamadas a `deleteAll()` o `save()` sobre vistas de solo lectura (`v_auditoria_consolidada`).

### 3.8 DIP (*Dependency Inversion Principle*)

- **Distinción entre DI y DIP:** usar Spring no basta para cumplir DIP; lo relevante es la dirección de las dependencias.
- **Evidencia real:**
  - Todos los controladores (alto nivel HTTP) dependen de interfaces `cl.anatomix.service.*`, nunca de clases `*Impl` ni de repositorios.
  - `EventoExploracionServiceImpl` y `LimitadorVentanaDeslizante` dependen de la abstracción `java.time.Clock` (no solo de `Instant.now()`), permitiendo pruebas deterministas de expiración de ventanas sin `Thread.sleep`.
  - `ValidadorHostDemo` define la interfaz funcional `ResolvedorDns` para desacoplar la validación de hosts de `InetAddress::getAllByName` en pruebas unitarias.
  - `IdentidadServiceImpl` y `RecuperacionAdminServiceImpl` dependen de las interfaces `PasswordEncoder` y `jakarta.validation.Validator`.
  - **Limitación aceptada por arquitectura aprobada:** los servicios `*Impl` dependen directamente de interfaces Spring Data (`*Repository`) y de `JdbcTemplate`/`MongoTemplate` donde corresponde; no se introduce arquitectura hexagonal ni puertos de repositorio redundantes por estar fuera del alcance aprobado.

### 3.9 SoC (*Separation of Concerns*)

- **Comprobación automatizada sobre el código real:**
  - **0** controladores inyectan repositorios, `EntityManager` ni `@Transactional`.
  - **0** servicios dependen de `HttpServletRequest`, `HttpServletResponse` ni `ResponseEntity`.
  - **0** entidades JPA se serializan directamente en respuestas JSON (todas las salidas son DTOs `record`).
  - La seguridad transversal vive en `cl.anatomix.security` (`SeguridadHttp`, `ActualizarSesionFilter`, `UsuarioDeAcceso`, `LimitadorVentanaDeslizante`, `LimitadorIntentosInvitacion`, `CodigosInvitacion`); el manejo de errores en `cl.anatomix.exception` (`ManejadorErrores`, `Problemas`).
- **Observación menor documentada:** el bean `AuditorAware<UUID> auditorActual()` está declarado en `ConfiguracionMongo.java` aunque es utilizado por `@EnableJpaAuditing` en `ConfiguracionPersistencia.java`. No produce defectos funcionales ni acoplamientos indebidos, pero conceptualmente pertenecería a `ConfiguracionPersistencia` en una limpieza posterior.

### 3.10 Clean Code

- **Fortalezas:** terminología de dominio consistente en español sin mezclar convenciones arbitrarias, nombres autoexplicativos, `record` inmutables para DTOs, manejo seguro de `Optional` y ausencia de `catch` vacíos que silencien fallos de negocio.
- **Correcciones realizadas:**
  - Eliminación de cadenas mágicas `"PUBLICADO"` (en `FichaAsignadaServiceImpl` y `EventoExploracionServiceImpl`) y `"DISPONIBLE"` (en `EventoExploracionServiceImpl`), sustituidas por `Curso.PUBLICADO` y `UnidadAnatomica.DISPONIBLE` (**R5**).
  - Eliminación de doble invocación a `docenteVigente(docenteActorId)` por petición en cinco métodos de `FichaAsignadaServiceImpl` (**R5**).
  - Eliminación de código muerto (`Actividad.publicar(boolean)` en **R2** y parámetro `eliminado` en `CursoServiceImpl` en **R5**).
  - Limpieza de duplicaciones en servicios de evaluación, progreso y controladores (**R1, R3, R4**).
  - `.\mvnw.cmd javadoc:javadoc` limpio: **`0` advertencias y `0` errores**.

### 3.11 MVC y arquitectura en capas (3 flujos reales verificados)

1. **Flujo 1 — Autenticación (`POST /api/auth/login`):**
   - **Cliente SPA (`frontend/src/lib/api.ts` + `App.tsx`):** obtiene CSRF en `GET /api/auth/csrf` y envía credenciales con `X-CSRF-TOKEN` y `credentials: 'same-origin'`.
   - **Filtros Security (`SeguridadHttp`):** valida origen CORS y token CSRF por cabecera (`XorCsrfTokenRequestAttributeHandler`).
   - **Controlador (`AuthController.entrar`):** invoca `AuthenticationManager.authenticate(...)` → `DaoAuthenticationProvider` → `UserDetailsService` → `IdentidadServiceImpl.buscarPorCorreo` → `UsuarioRepository.findByEmailNormalizado`; verifica BCrypt; rota `JSESSIONID` (`request.changeSessionId()`), fija `maxInactiveInterval`, limpia CSRF anterior, persiste `SecurityContext` en `HttpSessionSecurityContextRepository` y retorna `LoginOut` con destino interno validado.
2. **Flujo 2 — CRUD de recurso educativo (`POST /api/docente/actividades` y `PUT /api/docente/fichas/{fichaId}`):**
   - **Controlador (`ActividadController.crear` / `FichaAsignadaDocenteController.editar`):** aplica `@Valid` sobre `ActividadIn` / `FichaAsignadaEditarIn`, deriva el actor exclusivamente desde `Principal` y delega en la interfaz de servicio.
   - **Servicio (`ActividadServiceImpl.crear` / `FichaAsignadaServiceImpl.editar`):** abre `@Transactional`, verifica cuenta activa y rol `DOCENTE`, propiedad del recurso/curso, `@Version`, unicidad de título, anatomía válida y reglas de preguntas (`MotorPreguntasService`) o sanitización HTML (`SanitizadorApunteHtml`); persiste mediante `saveAndFlush` (y `AuditoriaFichaAsignada` en la misma transacción) y devuelve el DTO de salida (`ActividadOut` / `FichaDocenteDetalleOut`).
3. **Flujo 3 — Entrega de evaluación (`POST /api/me/cursos/{cursoId}/examen/{actividadId}/intentos/{intentoId}/entregar`):**
   - **Controlador (`EvaluacionIntentoController.entregarExamenCurso`):** valida `EntregarEvaluacionIn` y añade `Cache-Control: no-store`.
   - **Servicio (`EvaluacionIntentoServiceImpl.entregarEnContexto`):** abre `@Transactional`, valida sesión activa, rol `ESTUDIANTE`, inscripción `ACTIVA` en curso `PUBLICADO`, propiedad del intento, estado `INICIADO`, `@Version` y ventana de gracia de 10 s; delega calificación determinista exacta en `MotorPreguntasServiceImpl.corregirRespuestas()` → `evaluarPregunta()`, calcula porcentaje/aprobación con `CalculadoraProgresoCurso`, persiste con `IntentoActividadRepository.saveAndFlush()` y retorna `IntentoEvaluacionResultadoOut` aplicando la política de visibilidad de soluciones.

### 3.12 Patrones Repository y DTO

- **Repositorios:** 27 repositorios JPA (`cl.anatomix.repository`) y 1 repositorio MongoDB (`cl.anatomix.repository.mongo.EventoExploracionRepository`).
  - Combinan consultas derivadas, consultas `@Query` JPQL (más de 70 consultas distribuidas en 17 repositorios), proyecciones constructor-DTO (`InscripcionEstudianteFila`, `InscripcionDocenteFila`, `ParticipanteCursoOut`) y `CriteriaBuilder` tipado (`AuditoriaConsolidadaConsultaImpl`).
  - Solo 1 consulta SQL nativa en repositorios (`UsuarioRepository.insertarSiDisponible`: `INSERT ... ON CONFLICT (email_normalizado) DO NOTHING` para registro atómico sin filtrar datos en excepciones SQL).
  - Las optimizaciones del Prompt 067 se conservan íntegramente: precargas por lotes (`IN`), paginación real SQL en PostgreSQL y **`0` advertencias `HHH90003004`**.
- **DTOs:** todos los contratos de entrada y salida son `record` con Bean Validation, `spring.jackson.deserialization.fail-on-unknown-properties=true`, y `OpenApiYSwaggerEva3Tests` verifica los 131 endpoints, 104 rutas y 14 dominios sin exponer `passwordHash`, `rutaPrivada` ni claves correctas antes de entrega.

### 3.13 Inyección de dependencias

- Inyección por constructor en el 100 % de controladores, servicios y componentes de seguridad/configuración.
- Sin inyección por campo `@Autowired` en `src/main/java` (el único `@PersistenceContext` se encuentra en el fragmento personalizado Spring Data JPA `AuditoriaConsolidadaConsultaImpl`, patrón estándar del framework).
- Los dos `@Autowired` en constructores (`EventoExploracionServiceImpl` y `LimitadorIntentosInvitacion`) desambiguan el constructor principal de Spring frente al constructor sobrecargado con `Clock` para pruebas unitarias deterministas.
- Configuraciones anotadas con `@Configuration(proxyBeanMethods = false)` y sin ciclos de dependencias.

### 3.14 Defensa en profundidad

ANATOMIX protege cada frontera con capas independientes y complementarias (sin eliminar controles bajo un uso indebido de DRY):
1. **Red / Proxy (Docker):** solo Nginx publica puerto al anfitrión (`127.0.0.1`); `backend`, `postgres` y `mongodb` residen en redes internas (`internal: true`).
2. **Filtros HTTP y Spring Security (`SeguridadHttp`, `ActualizarSesionFilter`):** cookie `JSESSIONID` `HttpOnly` + `SameSite=Lax` (+ `Secure` en `prod`), CSRF solo cabecera `X-CSRF-TOKEN`, CORS de origen único, revalidación de estado/roles/`epocaSesion` en cada petición y `anyRequest().denyAll()`.
3. **Seguridad por método:** `@PreAuthorize` en `AdminPanelServiceImpl`, `AdminActividadServiceImpl`, `AdminVideoServiceImpl` y `SolicitudDocenteServiceImpl`, con propagación correcta de `AccessDeniedException` en `ManejadorErrores` (`403 application/problem+json`).
4. **Autorización de dominio en servicios:** cuenta activa, rol vigente, propiedad (`docenteId`/`estudianteUsuarioId`) e inscripción `ACTIVA` en curso `PUBLICADO`.
5. **Validación y sanitización:** Bean Validation con mensajes en español (`ValidationMessages.properties`), dos validadores propios (`@ClaveValida`, `@ContenidoEducativoValido`), `SanitizadorApunteHtml`, `ComprobantePng` (recodificación real sin metadatos), `ValidadorArchivoMaterial` (magic bytes + tamaño) y `ValidadorYoutube`.
6. **Base de datos y limitadores:** restricciones `CHECK`, `UNIQUE`, índices parciales, `FK` y `ddl-auto=validate` en Flyway `V1–V16`, más `LimitadorVentanaDeslizante` fail-closed.

### 3.15 Fail Fast

- **Arranque:** `ConfiguracionPersistencia.verificarClaveDeConexion` (`BeanFactoryPostProcessor`) aborta de inmediato si falta `ANATOMIX_DB_PASSWORD`, antes de inicializar Flyway o abrir pools.
- **Entorno demo:** `SemillaDemoServiceImpl.validarEntornoSeguro()` ejecuta 5 salvaguardas simultáneas (ausencia de `prod`, perfil `demo`, bandera `ANATOMIX_DEMO_SEED_HABILITADA=SI`, purga D18 apagada, y `ValidadorHostDemo` + `current_database()` terminado en `_demo`) antes de escribir una sola fila.
- **Operaciones HTTP y archivos:** `PaginacionRest` rechaza `sort` fuera de lista blanca antes de llegar al servicio; `RecursoCursoServiceImpl` valida autorización, versión, anatomía y contenido del archivo antes de tocar el sistema de archivos; `LimitadorVentanaDeslizante` rechaza inmediatamente (`429`) al agotarse el cupo o la capacidad activa.
- **Distinción respecto a tolerancia a fallos:** MongoDB (`EventoExploracionServiceImpl`) aplica degradación controlada intencional (`503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE` sin derribar PostgreSQL ni el arranque de la aplicación).

### 3.16 Transacciones ACID

- **Atomicidad:** demostrada sin transacción externa en `RollbackLimitesTransaccionalesEva3Tests` (4 escenarios reales con `@MockitoSpyBean`: fallo al guardar `perfil_estudiante` revierte `usuario`/`usuario_rol`; fallo en `auditoria_admin` revierte aprobación docente; fallo en `auditoria_papelera_curso` revierte baja de curso y revocación de invitaciones; fallo en `recurso_curso` revierte SQL y elimina el `.bin` del disco).
- **Consistencia:** garantizada conjuntamente por reglas en servicio y restricciones SQL (`CHECK`, `UNIQUE`, `FK`, índices parciales) en `V1–V16`.
- **Aislamiento:** transacciones `@Transactional(readOnly = true)` por defecto en consultas y bloqueos pesimistas (`FOR UPDATE`) en operaciones críticas (`UsuarioRepository.bloquear`, `CursoRepository.bloquearPorId`, `SolicitudDocenteRepository.bloquear`, `ProvisionAdminRepository.bloquear`).
- **Durabilidad:** PostgreSQL 17.12 con volúmenes persistentes y `saveAndFlush` antes de emitir respuestas `200`/`201`.
- **Fronteras fuera de ACID:** PostgreSQL, MongoDB y el sistema de archivos **no** participan en una transacción distribuida 2PC. Para el sistema de archivos se usa compensación explícita (`TransactionSynchronizationManager` en `RecursoCursoServiceImpl` y cola persistente `ArchivoPendientePurga` en `PurgaPapeleraServiceImpl`). MongoDB se mantiene completamente desacoplado de las transacciones SQL.

### 3.17 Idempotencia

- **Operaciones idempotentes reales:**
  - `SemillaDemoServiceImpl.inicializar`: reejecutable sin duplicar registros ni sobrescribir contraseñas, y convergente tras interrupciones parciales (`SemillaDemoEva3Tests`, `SemillaDemoRecuperacionParcialEva3Tests`).
  - `EventoExploracionServiceImpl.registrar`: deduplicación por `eventoId` mediante índice único `ux_evento_exploracion_evento_id` (`DuplicateKeyException` devuelve `duplicado=true`, `FichasYMongoEva2Tests`).
  - `InscripcionCursoServiceImpl.inscribirse`: si el estudiante ya posee inscripción `ACTIVA` en el curso, retorna `200` con `yaExistia=true` sin duplicar fila.
  - `EvaluacionIntentoServiceImpl.iniciarOReanudar` y `PracticaUnificadaServiceImpl.iniciarOReanudar`: si existe un intento `INICIADO` vigente, lo reanuda sin crear uno nuevo.
  - `FichaAsignadaServiceImpl.eliminarLogicamente`: retornar sin error si ya estaba `ELIMINADA`.
- **Distinción frente a rechazo de duplicados:** las operaciones `POST` de creación de recursos o entrega definitiva de intentos (`ActividadServiceImpl.responder`, `EvaluacionIntentoServiceImpl.entregarEnContexto`, `SolicitudDocenteServiceImpl.presentar`) **no** son artificialmente idempotentes; rechazan repeticiones o conflictos con HTTP `409`.

### 3.18 Control de concurrencia

- **Bloqueo optimista (`@Version`):** presente en 9 entidades (`RecursoEducativo`, `Curso`, `ApuntePersonal`, `IntentoActividad`, `IntentoPracticaCurso`, `InscripcionCurso`, `InvitacionCurso`, `SolicitudDocente`, `ArchivoPendientePurga`), validado explícitamente contra la versión enviada por el cliente y reforzado capturando `OptimisticLockingFailureException` → HTTP `409`.
- **Bloqueo pesimista (`@Lock(LockModeType.PESSIMISTIC_WRITE)`):** en `CursoRepository.bloquearPorId` (serializa restauración docente frente a purga D18), `SolicitudDocenteRepository.bloquear` y `UsuarioRepository.bloquear` (serializa postulaciones, aprobaciones y cambios de clave) y `ProvisionAdminRepository.bloquear` (única provisión inicial).
- **Operaciones atómicas y unicidad SQL:** `UsuarioRepository.insertarSiDisponible` (`ON CONFLICT DO NOTHING`), índices únicos en intentos/inscripciones/títulos activos traducidos a `409`, `AtomicBoolean` en `PurgaPapeleraScheduler`, y `LimitadorVentanaDeslizante` con `ConcurrentHashMap.compute`/`computeIfPresent` y reserva atómica `adquirirIntento`/`liberarIntentoExitoso`.
- **Limitación documentada:** `LimitadorVentanaDeslizante` y `PurgaPapeleraScheduler.enEjecucion` operan en memoria local de JVM (suficiente para instancia única académica; un futuro despliegue horizontal requeriría coordinación externa).

### 3.19 Calidad de las pruebas automatizadas

- **Inventario real tras el incremento:** **75 pruebas** distribuidas en **24 clases ejecutables** (+ 3 clases base/auxiliares: `PostgresDePrueba`, `PruebasHttp`, `NavegadorDePrueba`):
  - **58 pruebas de integración real** contra contenedores efímeros Testcontainers (PostgreSQL 17.12 con Flyway `V1–V16` + MongoDB 8.0 en `FichasYMongoEva2Tests` y `SemillaDemo*`), verificando contratos HTTP completos, sesiones, CSRF, CORS, roles, propiedad, paginación SQL, ausencia de N+1/`HHH90003004`, rollback real, concurrencia de intentos y OpenAPI.
  - **17 pruebas unitarias puras** y rápidas: `LimitadoresFrecuenciaEva3Tests` (6), `ValidadorHostDemoTests` (5), `CalidadDisenoMotorYProgresoEva3Tests` (4) y `PaginacionRestEva3Tests` (2).
- **Cualidades verificadas:** nombres descriptivos en español, aislamiento por clase (`@DirtiesContext(AFTER_CLASS)` + contenedor PostgreSQL dedicado con contraseña aleatoria), datos sintéticos independientes (UUIDs/correos generados dinámicamente), casos positivos, negativos (`400`/`401`/`403`/`404`/`409`/`413`/`415`/`429`/`503`), casos límite, concurrencia con `ExecutorService`/`CountDownLatch` y rollback real sin transacción externa.
- **Limitación conocida:** las pruebas de integración son relativamente costosas en tiempo (~5,5 min con Testcontainers en Windows), y la suite frontend Vitest (4 fallos heredados) y Playwright móvil pertenecen a frentes independientes fuera de este incremento.

---

## 4. Refactorizaciones ejecutadas en el Prompt 072.2

### R1 — Unificación de validación de opciones y calificación determinista en `MotorPreguntasService`

- **Problema original:** `EvaluacionIntentoServiceImpl.construirBorrador()` y `PracticaUnificadaServiceImpl` (`validarOpciones()` y `entregar()`) replicaban la validación de pertenencia/cardinalidad de opciones y la regla de corrección exacta por igualdad de conjuntos ya implementada en `MotorPreguntasServiceImpl`.
- **Principio afectado:** DRY, OCP, SRP.
- **Archivos involucrados:** `MotorPreguntasService.java`, `MotorPreguntasServiceImpl.java`, `EvaluacionIntentoServiceImpl.java`, `PracticaUnificadaServiceImpl.java`.
- **Solución aplicada:** se incorporaron `ResultadoPregunta`, `validarOpcionesSeleccionadas(...)`, `evaluarPregunta(...)` y `construirBorradorRespuestas(...)` al contrato `MotorPreguntasService` y se delegaron desde `MotorPreguntasServiceImpl.corregirRespuestas()`, `EvaluacionIntentoServiceImpl.guardarRespuestas()` y `PracticaUnificadaServiceImpl` (`guardarRespuestas` y `entregar`).
- **Beneficio esperado:** punto único de verdad para validación y puntuación en los 4 flujos de evaluación del backend, eliminando riesgo de divergencia silenciosa.
- **Riesgos:** cambios sutiles en textos de mensajes `400` (mitigado conservando el mismo estado HTTP `400` y mensajes equivalentes en español).
- **Prueba de regresión:** `CalidadDisenoMotorYProgresoEva3Tests` (2 pruebas nuevas), `ExperienciaEstudiantilEva2Tests`, `AuditoriaSeguridadIntegridadEva3Tests`, `ActividadTests`.
- **Resultado observado:** `75/75` pruebas en verde; cobertura de `MotorPreguntasServiceImpl` en `85,38 %` líneas y `73,03 %` ramas.

```java
// Antes (PracticaUnificadaServiceImpl.entregar — regla de calificación duplicada inline)
List<OpcionRespuesta> elegidas = validarOpciones(pregunta, elegidasIds, true);
Set<UUID> marcadas = elegidas.stream().map(OpcionRespuesta::getId).collect(Collectors.toSet());
Set<UUID> correctasIds = pregunta.getOpciones().stream()
        .filter(OpcionRespuesta::isCorrecta).map(OpcionRespuesta::getId).collect(Collectors.toSet());
boolean esCorrecta = !correctasIds.isEmpty() && marcadas.equals(correctasIds);
BigDecimal puntosPregunta = esCorrecta ? pregunta.getPuntos() : BigDecimal.ZERO;

// Después (delegación única al motor común)
MotorPreguntasService.ResultadoPregunta evaluada = motorPreguntas.evaluarPregunta(
        pregunta, elegidasIds, true);
row.calificar(evaluada.seleccionadas(), evaluada.correcta(), evaluada.puntos());
```

### R2 — Consolidación del contrato polimórfico y ciclo de vida en `RecursoEducativo`

- **Problema original:** las 4 subclases `JOINED` duplicaban `tocar(UUID)`, constantes de estado, baja lógica y `restaurarABorrador(UUID)`; `Actividad` conservaba un overload muerto `publicar(boolean)`; y `AdminPanelServiceImpl.extraerUnidadId()` usaba `instanceof` en cascada.
- **Principio afectado:** LSP, DRY, OCP, YAGNI.
- **Archivos involucrados:** `RecursoEducativo.java`, `Actividad.java`, `VideoEducativo.java`, `RecursoCurso.java`, `FichaAsignada.java`, `AdminPanelServiceImpl.java`.
- **Solución aplicada:** se promovieron constantes `ESTADO_*`, `getUnidadId()`, `marcarEliminado(UUID)`, `restaurarABorrador(UUID)` y `tocar(UUID)` a `RecursoEducativo`; las subclases heredan/delegan ese comportamiento (anotando `@Override` en `getUnidadId()`), se eliminó `Actividad.publicar(boolean)` y se reemplazó `AdminPanelServiceImpl.extraerUnidadId()` por `r.getUnidadId()`.
- **Beneficio esperado:** refuerza la sustituibilidad LSP en la herencia `JOINED`, elimina 4 copias de lógica de auditoría/baja lógica y elimina `instanceof` innecesario en la papelera polimórfica.
- **Riesgos:** ninguno sobre el esquema BD (no se modifican anotaciones JPA ni migraciones `V1–V16`).
- **Prueba de regresión:** `CalidadDisenoMotorYProgresoEva3Tests.subtiposRecursoEducativoCumplenContratoPolimorficoLspDeUnidadYRestauracion`, `AdminPanelEva2Tests`, `FichasYMongoEva2Tests`, `ActividadTests`.
- **Resultado observado:** `75/75` pruebas en verde; `entity` alcanza `81,31 %` de cobertura de líneas.

### R3 — Centralización de cálculo de progreso de curso y aprobación de examen en `CalculadoraProgresoCurso`

- **Problema original:** `InscripcionCursoServiceImpl` y `EstudianteDocenteServiceImpl` duplicaban íntegramente `calcularProgreso()`, `evaluarExamen()`, constantes de estado y `UMBRAL_DEFECTO = 70`; además, cuatro servicios repetían la fórmula de porcentaje entero/decimal.
- **Principio afectado:** DRY, SRP.
- **Archivos involucrados:** `CalculadoraProgresoCurso.java` (nuevo, package-private), `InscripcionCursoServiceImpl.java`, `EstudianteDocenteServiceImpl.java`, `EvaluacionIntentoServiceImpl.java`, `PracticaUnificadaServiceImpl.java`.
- **Solución aplicada:** se extrajo `CalculadoraProgresoCurso` como clase pura sin estado con constantes canónicas y métodos deterministas reutilizados por los cuatro servicios.
- **Beneficio esperado:** garantiza que la vista del estudiante y el seguimiento docente muestren siempre exactamente el mismo estado de progreso, porcentaje y resultado de aprobación.
- **Riesgos:** ninguno de transacción o seguridad (lógica pura sin acceso a BD).
- **Prueba de regresión:** `CalidadDisenoMotorYProgresoEva3Tests.calculadoraProgresoCursoUnificaPorcentajesProgresoYAprobacionDeExamen`, `ExperienciaEstudiantilEva2Tests`, `PersistenciaYPaginacionEva3Tests`.
- **Resultado observado:** `75/75` pruebas en verde; `CalculadoraProgresoCurso` alcanza `98,18 %` de cobertura de líneas (`54/55`).

### R4 — Unificación de validación de paginación y `sort` en `PaginacionRest`

- **Problema original:** 9 controladores REST duplicaban el método privado `pagina(...)` con parsing de `sort.split(",", -1)` y validación contra listas blancas.
- **Principio afectado:** DRY, KISS, Fail Fast.
- **Archivos involucrados:** `PaginacionRest.java` (nuevo, package-private), `ActividadController.java`, `AdminActividadesController.java`, `AdminVideosController.java`, `ApuntePersonalController.java`, `CursoController.java`, `FichaAsignadaDocenteController.java`, `FichaAsignadaEstudianteController.java`, `PracticaCursoController.java`, `RecursoCursoController.java`.
- **Solución aplicada:** se creó `PaginacionRest` (`crear` y `crearConAlias`) y se delegó desde los 9 controladores manteniendo exactamente los mismos campos permitidos, `nullsLast` y desempates.
- **Beneficio esperado:** elimina ~70 líneas repetidas en la capa web y reduce el riesgo de inconsistencias al validar parámetros `sort`.
- **Riesgos:** alteración de ordenamiento o contratos OpenAPI (mitigado manteniendo las mismas listas blancas y verificado por `PersistenciaYPaginacionEva3Tests` y `OpenApiYSwaggerEva3Tests`).
- **Prueba de regresión:** `PaginacionRestEva3Tests` (2 pruebas nuevas), `PersistenciaYPaginacionEva3Tests`, `OpenApiYSwaggerEva3Tests`.
- **Resultado observado:** `75/75` pruebas en verde; cobertura de `cl.anatomix.controller` subió de `76,69 %` a `79,49 %` líneas (`PaginacionRest`: `96,00 %`).

### R5 — Limpieza puntual de código muerto, cadenas mágicas y doble consulta de actor

- **Problema original:** `CursoServiceImpl.propio(..., boolean eliminado)` recibía siempre `false`; `FichaAsignadaServiceImpl` y `EventoExploracionServiceImpl` usaban literales `"PUBLICADO"`/`"DISPONIBLE"` en lugar de constantes de entidad; y `FichaAsignadaServiceImpl` ejecutaba `docenteVigente(docenteActorId)` dos veces seguidas en cinco operaciones.
- **Principio afectado:** YAGNI, Clean Code.
- **Archivos involucrados:** `CursoServiceImpl.java`, `FichaAsignadaServiceImpl.java`, `EventoExploracionServiceImpl.java`.
- **Solución aplicada:** se simplificó `CursoServiceImpl.propioActivo(...)`, se sustituyeron literales por `Curso.PUBLICADO` y `UnidadAnatomica.DISPONIBLE`, y en `FichaAsignadaServiceImpl` se reutiliza la instancia `Usuario docente` ya validada al pasar a `verificarAccesoInscripcionDocente(...)`.
- **Beneficio esperado:** menor ruido cognitivo, menos consultas redundantes a `usuario` y mayor seguridad de refactorización sobre estados de entidad.
- **Riesgos:** ninguno; todas las verificaciones de rol activo y propiedad se mantienen intactas.
- **Prueba de regresión:** `FichasYMongoEva2Tests`, `RollbackYPurgaD18Eva2Tests`, `AuditoriaSeguridadIntegridadEva3Tests`.
- **Resultado observado:** `75/75` pruebas en verde.

---

## 5. Revisión arquitectónica no invasiva del frontend (para frente independiente)

Durante esta auditoría **no se modificó ningún archivo en `frontend/src/`** (tampoco se alteraron los errores heredados de ESLint/Vitest ni la adaptación móvil). La inspección estática detectó los siguientes hallazgos trasladables al frente independiente de frontend:

1. **SRP / KISS — Componentes monolíticos extensos:** seis vistas superan las 1.100 líneas (`Explorador.tsx` 1589, `PracticasCurso.tsx` 1534, `ExamenFinalCurso.tsx` 1324, `BibliotecaActividades.tsx` 1217, `CursoEstudianteVista.tsx` 1171, `MaterialesCurso.tsx` 1160), combinando estado de red, formularios, modales y presentación en un solo archivo. Se recomienda descomponerlos en subcomponentes y hooks por responsabilidad.
2. **SoC / SRP — Centralización excesiva en `frontend/src/lib/api.ts` (733 líneas):** concentra en un mismo archivo ~690 líneas de tipos DTO de todos los dominios y el cliente HTTP/CSRF (`api()`). Conviene separar `types/` por dominio conforme a `ARCHITECTURE.md` manteniendo `lib/api.ts` acotado al cliente HTTP y manejo CSRF/401.
3. **DRY — Utilidades repetidas:** helpers de presentación como `mensaje(error)` y formateadores de fecha se repiten en múltiples vistas (33 coincidencias entre `App.tsx`, `Perfil.tsx` y features). Conviene unificarlos en `frontend/src/lib/formato.ts` y `frontend/src/lib/errores.ts`.
4. **SoC — Enrutador manual en `App.tsx`:** `useRuta()` gestiona `history.pushState`/`popstate` manualmente junto con estado global de sesión y experiencia en 443 líneas; funciona de forma determinista y sin dependencias extra, pero extraer las rutas/guardas a un módulo `app/router.tsx` mejorará legibilidad y pruebas.
5. **Aspectos positivos confirmados:** la regla de seguridad se respeta (`App.tsx` usa guardas solo para UX, sin `localStorage` para sesión ni cálculo de calificaciones en cliente), `Explorador.tsx` ya separa el contenido educativo en `educacion.ts`, los eventos en `exploracionEventos.ts` y la carga diferida con `React.lazy`.

---

## 6. Resultados de verificación final

- **Pruebas automatizadas (`.\mvnw.cmd verify`):** **75/75 aprobadas** (`69` previas + `6` nuevas), `0` fallos, `0` errores, `0` omitidas.
- **Javadoc (`.\mvnw.cmd javadoc:javadoc`):** `BUILD SUCCESS`, **`0` advertencias**, **`0` errores**.
- **Hibernate:** **`0` advertencias `HHH90003004`**, `0` `WARN`/`ERROR` de Hibernate.

---

## 7. Actualización — Estabilización técnica transversal del frontend (Prompt 075 · 03-12-2026)

Sobre el frente independiente de frontend (manteniendo congelado `backend/` y sin modificar dependencias ni `eslint.config.js`), el Prompt 075 resolvió los hallazgos técnicos transversales de la sección 5:

- **Calidad estática y pruebas frontend:** `npm run typecheck` (`0` errores), `npm run lint` (`eslint . --max-warnings 0`: `42` errores y `3` advertencias → **`0` errores y `0` advertencias**), `npm test` (`38/42` → **`57/57` pruebas en `12` archivos**, incorporando pruebas unitarias de `lib/api.ts`, `lib/errores.ts`, `lib/formato.ts`, `app/router.tsx` y `EvaluacionRunner.tsx`).
- **Desacoplamiento HTTP, tipos y utilidades compartidas:** `frontend/src/lib/api.ts` se redujo de `733` a `95` líneas al extraer los contratos DTO por dominio a `frontend/src/types/` (`comun.ts`, `auth.ts`, `docente.ts`, `cursos.ts`, `evaluaciones.ts`, `apuntes.ts`, `fichas.ts`, `admin.ts`, `index.ts`), `frontend/src/lib/errores.ts` (`ApiError`, `textoError`, `aplicarErroresFormulario` y constantes `CSRF_INVALIDO`/`SERVICIO_DOCUMENTAL_NO_DISPONIBLE`) y `frontend/src/lib/formato.ts` (fechas `America/Santiago`, tamaños y temporizador), conservando re-exportaciones en `lib/api.ts` para compatibilidad y excluyendo `503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE` de la redirección a `/500`.
- **Dependencias circulares y enrutador:** se eliminó el ciclo `Docente.tsx <-> MiSolicitud.tsx` (`DIRECT_CYCLES=0`), se extrajo el enrutador History API y las guardas de experiencia `D17` a `frontend/src/app/router.tsx`, y se desacopló el borrador contextual de apuntes (`features/apuntes/borradorApunte.ts`) para evitar que `Explorador.tsx` arrastre `MisApuntes.tsx`.
- **Carga diferida por área (`React.lazy` + `Suspense`):** `index-*.js` bajó de `840,70 kB` a **`308,24 kB`** (`93,70 kB` gzip; `-63,3 %`) y `index-*.css` de `300,82 kB` a **`53,92 kB`** (`13,71 kB` gzip; `-82,1 %`), verificando en `vite preview` que las rutas públicas `/` y `/catalogo` no descargan `Explorador`, `AdminPanel`, `Docente`, `EvaluacionRunner` ni módulos privados.
- **Pendientes reservados para Prompt 076–080:** descomposición modular de las vistas extensas (`Explorador`, `PracticasCurso`, `ExamenFinalCurso`, `BibliotecaActividades`, `CursoEstudianteVista`, `MaterialesCurso`), rediseño visual/responsive, migración restante a React Hook Form y optimización de imágenes/activos.

---

## 8. Actualización — Sistema visual compartido y rediseño de vistas públicas (Prompt 076 · 03-12-2026)

Tras cerrar el checkpoint local del Prompt 075 (`f453cb3`), el Prompt 076 incorporó el sistema de tokens (`frontend/src/styles/tokens.css`, `ui.css`), cuatro componentes UI reutilizables con consumidores reales (`ModalAccesible`, `DrawerNavegacion`, `EstadoPantalla`, `CabeceraPublica`), navegación estudiantil móvil sin reapertura de menús en navegación atrás/adelante, adaptación mobile-first de todas las vistas públicas y optimización WebP de las 6 imágenes públicas principales (`dist/`: `13,73 MB → 9,73 MB`). Se mantiene `0` errores TypeScript, `0` errores/advertencias ESLint, **`63/63` pruebas Vitest (`13` archivos)**, `0` ciclos directos/transitivos y carga diferida intacta.
- **OpenAPI y Flyway:** **131 operaciones REST**, **104 rutas**, **14 dominios**, migraciones **V1–V16 intactas**.
- **Cobertura JaCoCo (`backend/target/site/jacoco/jacoco.csv`):**
  - **Total backend:** **78,59 % líneas** (`6633/8440`), **78,24 % instrucciones** (`34010/43468`), **57,22 % ramas** (`2025/3539`).
  - **`cl.anatomix.service.impl` (total):** **78,54 % líneas** (`4567/5815`), **77,38 % instrucciones** (`22279/28792`), **58,80 % ramas** (`1604/2728`) — ampliamente sobre el requisito mínimo de `50 %`.
  - **`cl.anatomix.service.impl` (excluyendo `SemillaDemoServiceImpl`):** **76,43 % líneas** (`3944/5160`), **74,62 % instrucciones** (`18586/24906`), **57,43 % ramas** (`1461/2544`).
  - **`cl.anatomix.controller`:** **79,49 % líneas** (`345/434`), **58,70 % ramas** (`27/46`).
  - **Componentes nuevos/refactorizados:** `CalculadoraProgresoCurso` **98,18 %**, `PaginacionRest` **96,00 %**, `MotorPreguntasServiceImpl` **85,38 %**.

---

## 7. Limitaciones reales y propuestas futuras (fuera de este incremento)

1. **Orquestador demo (`SemillaDemoServiceImpl`):** en un ciclo posterior puede separarse la generación del PNG sintético y los sub-ensambladores por dominio (identidad, cursos, evaluaciones, apuntes/fichas) para reducir su lista de dependencias de constructor sin alterar su idempotencia.
2. **Generación de códigos de invitación:** `CursoServiceImpl.asegurarInvitacionActiva()` e `InvitacionCursoServiceImpl.crearNuevaInvitacion()` comparten el bucle de reintentos con `CodigosInvitacion`; puede extraerse un helper interno compartido cuando se evolucione el módulo de invitaciones.
3. **Resolución de contexto anatómico en listados:** `ActividadServiceImpl.cargarContexto()` y `PracticaCursoServiceImpl.cargarContexto()` comparten un patrón similar de precarga en lote; si se incorpora un segundo órgano al catálogo, convendrá extraer un colaborador `CargadorContextoActividad`.
4. **Ubicación de `AuditorAware`:** trasladar el bean `auditorActual()` de `ConfiguracionMongo` a `ConfiguracionPersistencia` en una limpieza menor de configuración.
5. **Escalamiento multi-instancia:** sesiones en memoria, `LimitadorVentanaDeslizante` y `PurgaPapeleraScheduler` están diseñados para una única instancia JVM en el alcance académico actual.
6. **Frente frontend pendiente:** refactorización modular de vistas extensas, separación de `types/`, resolución de deuda heredada de ESLint/Vitest y adaptación móvil 360/768/1280 px.
