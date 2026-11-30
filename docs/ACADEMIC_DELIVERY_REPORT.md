# Informe Académico Consolidado y Matriz de Cumplimiento — ANATOMIX

> Documento técnico de respaldo para la entrega académica individual (modalidad individual, 10–15 páginas sin anexos) de **Desarrollo de Software Web II**. Todos los resultados, métricas y registros consignados corresponden a ejecuciones reales verificadas en el repositorio.

## 1. Matriz de cumplimiento oficial (modalidad individual)

Clasificación estricta basada en evidencia real:

| Requisito oficial | Estado | Evidencia concreta verificada |
|---|---|---|
| CRUD estudiantil con propiedad y baja lógica | **Cumplido y verificado** | `ApuntePersonal` (`/api/me/apuntes`), sanitización HTML en servidor, papelera y restauración (`ExperienciaEstudiantilEva2Tests`). |
| CRUD docente (recurso de innovación + cursos) | **Cumplido y verificado** | Cursos privados, biblioteca de actividades, prácticas, exámenes, materiales/videos (`ActividadTests`, `ExperienciaEstudiantilEva2Tests`, `RollbackYPurgaD18Eva2Tests`). |
| Recurso docente a nombre del estudiante sin suplantación | **Cumplido y verificado** | `FichaAsignada` heredando `JOINED` de `RecursoEducativo`, `docenteId` ≠ `titularUsuarioId`, solo lectura estudiantil, baja lógica y restauración a `BORRADOR` (`FichasYMongoEva2Tests`). |
| Eliminación lógica y restauración | **Cumplido y verificado** | Apuntes, cursos (papelera 168 h D18) y fichas asignadas (papelera propia); purga D18 probada en entorno aislado (`RollbackYPurgaD18Eva2Tests`). |
| Autorización por rol y propiedad (`401`/`403`) | **Cumplido y verificado** | Spring Security + verificación en capa `service`; aislamiento estudiante-estudiante y docente-docente comprobado en `ActividadTests`, `ExperienciaEstudiantilEva2Tests` y `FichasYMongoEva2Tests`. |
| PostgreSQL 17 + Flyway + `ddl-auto=validate` | **Cumplido y verificado** | Docker Compose `anatomix-i12-postgres-1`, migraciones `V1`–`V15`, HikariCP configurado (`maximum-pool-size=10`, `connection-timeout=5000`, `idle-timeout=300000`). |
| MongoDB 8.0 autenticado + índices + tolerancia `503` | **Cumplido y verificado** | `anatomix-i12-mongodb-1`, usuario mínimo `anatomix_mongo_app`, colección `evento_exploracion` con 4 índices reales y prueba de caída/reconexión (`FichasYMongoEva2Tests`). |
| Modelo JPA (≥7 entidades, herencia `JOINED`, 1:N, N:M) | **Cumplido y verificado** | >20 entidades JPA; jerarquía `JOINED` en `RecursoEducativo` → `Actividad` / `FichaAsignada`; entidades asociativas `InscripcionCurso`, `CursoActividad`, `CursoModelo`, etc. |
| ≥2 validadores personalizados con anotación `@Constraint` | **Cumplido y verificado** | `@ClaveValida` y `@ContenidoEducativoValido` + Bean Validation en español (`ProblemDetail` con `fieldErrors`). |
| Auditoría JPA e historial de cambios | **Cumplido y verificado** | `@EnableJpaAuditing`, `AuditorAware<UUID>`, `auditoria_admin`, `auditoria_papelera_curso`, `auditoria_ficha_asignada` y vistas de historial docente/admin. |
| Transacciones, `@Version` y rollback probado | **Cumplido y verificado** | `@Transactional` / `readOnly = true`, conflicto `409` en `ExperienciaEstudiantilEva2Tests` y `FichasYMongoEva2Tests`, rollback físico real en `RollbackYPurgaD18Eva2Tests`. |
| Ocho casos oficiales (§5.7) | **Cumplido y verificado** | 8/8 casos cubiertos por pruebas HTTP reales con Testcontainers. |
| Cobertura JaCoCo ≥50 % en capa `service` | **Cumplido y verificado** | `cl.anatomix.service.impl`: **64,73 % líneas** (`3.340/5.160`), **61,58 % instrucciones** (`15.474/25.129`). |
| `mvnw verify` sin omitir pruebas | **Cumplido y verificado** | **33/33** pruebas aprobadas, `0` fallos, `0` errores, `0` omitidas (`BUILD SUCCESS`). |
| Lighthouse móvil (Accesibilidad ≥80, Buenas prácticas ≥80) | **Cumplido y verificado** | Build de producción `frontend/dist`: Portada, Catálogo y Login con **Accesibilidad 100** y **Buenas prácticas 96**. |
| Diseño responsive (360–1440 px sin overflow horizontal) | **Parcial (emulación pública verificada)** | Adaptación CSS/drawers aplicada en toda la SPA; **24/24** comprobaciones Playwright en 6 viewports sobre vistas públicas (`0` overflow). Pendiente prueba manual/dispositivo físico en flujos autenticados. |
| Matriz ponderada ≥4 SGBD (2 SQL + 2 NoSQL) | **Cumplido y verificado** | PostgreSQL (4,85), MongoDB (4,30), MySQL (3,95) y Redis (3,25) en [DECISIONS.md](DECISIONS.md). |
| Provisión administrativa segura sin clave fija | **Cumplido y verificado** | CLI `provisionar-admin` (un solo uso) y `recuperar-admin` (interactivo auditado). |
| Bitácora IA (≥10 registros y ≥3 errores corregidos) | **Cumplido y verificado** | [AI_LOG.md](AI_LOG.md) documenta más de 12 registros reales y errores concretos detectados y corregidos. |

## 2. Estructura del informe final (10–15 páginas sin anexos)

### 2.1 Contexto, problema y propuesta educativa
ANATOMIX responde a la dificultad de visualizar relaciones anatómicas tridimensionales en 1.º medio en Chile mediante un visor 3D del ojo humano integrado a cursos privados, evaluaciones y retroalimentación docente individualizada (fichas asignadas). La hipótesis de mejora del aprendizaje queda definida como línea de evaluación empírica posterior y no se presenta como resultado medido.

### 2.2 Arquitectura del sistema y seguridad
Arquitectura en capas estricta (`controller` → `service`/`service/impl` → `repository` → `entity`, con DTOs validados y `ProblemDetail` RFC 9457). Ningún controlador inyecta repositorios ni expone entidades JPA. Seguridad basada en sesiones Spring Security (`HttpOnly`, `SameSite=Lax`, `Secure` en producción), CSRF obligatorio (`X-CSRF-TOKEN`), BCrypt, CORS restringido al origen autorizado y doble verificación de rol y propiedad en capa de servicio.

### 2.3 Persistencia políglota, herencia `JOINED` y matriz de cuatro SGBD
- **PostgreSQL 17.12** concentra los datos transaccionales ACID versionados por Flyway (`V1`–`V15`) y validados por Hibernate (`ddl-auto=validate`).
- **MongoDB 8.0** almacena exclusivamente `evento_exploracion` con metadatos flexibles validados por lista blanca e independencia ante fallos (`HTTP 503` sin comprometer transacciones relacionales).
- La matriz ponderada completa (PostgreSQL 4,85 / MongoDB 4,30 / MySQL 3,95 / Redis 3,25) y la justificación de `JOINED` frente a `SINGLE_TABLE` y `TABLE_PER_CLASS` constan en [DECISIONS.md](DECISIONS.md).

### 2.4 Validaciones, auditoría, transacciones y decisión D18
- Validadores personalizados `@ClaveValida` y `@ContenidoEducativoValido`, sanitización HTML en servidor (`SanitizadorApunteHtml`) y validación binaria de PNG/PDF/imágenes/YouTube.
- Auditoría JPA (`@CreatedBy`, `@CreatedDate`, `@LastModifiedBy`, `@LastModifiedDate`) complementada con bitácoras inmutables (`auditoria_admin`, `auditoria_papelera_curso`, `auditoria_ficha_asignada`).
- Transacciones `@Transactional` con rollback comprobado físicamente en PostgreSQL y política D18 de retención de cursos en papelera por 168 horas antes de purga definitiva controlada (`ANATOMIX_PAPELERA_PURGA_HABILITADA=false` en desarrollo).

### 2.5 Resultados de verificación y métricas reales
- **Pruebas automatizadas:** `33/33` pruebas HTTP y de persistencia sobre Testcontainers (`ActividadTests`, `AdminPanelEva2Tests`, `AutenticacionTests`, `DisponibilidadTests`, `ExperienciaEstudiantilEva2Tests`, `FichasYMongoEva2Tests`, `ModeloOjoTests`, `RollbackYPurgaD18Eva2Tests`, `SesionExpiracionTests`, `SolicitudDocenteTests`).
- **JaCoCo (capa `service`):** `64,73 %` líneas y `61,58 %` instrucciones.
- **Lighthouse móvil (`frontend/dist`):** `100` en Accesibilidad y `96` en Buenas prácticas en portada, catálogo y login.
- **Playwright:** `24/24` verificaciones sin desbordamiento horizontal en `360×800`, `390×844`, `430×932`, `768×1024`, `1280×800` y `1440×900`.

### 2.6 Pendientes que debe completar el propietario en el documento Word/PDF final
- Portada institucional, resumen ejecutivo e índice formal según plantilla de la asignatura.
- Inserción de capturas seleccionadas desde `output/playwright/p055-*.png` y capturas de los flujos autenticados con cuenta propia del propietario.
- Reflexión personal de cierre del estudiante.

## 3. Referencias (APA 7)

- Creative Commons. (2013). *Attribution 4.0 International (CC BY 4.0)*. https://creativecommons.org/licenses/by/4.0/
- HuBMAP Consortium. (2024). *Human Reference Atlas (HRA) 3D Reference Object Library: Eye, female, right (v1.3)*. https://humanatlas.io/3d-reference-library
- Internet Engineering Task Force. (2023). *RFC 9457: Problem Details for HTTP APIs*. https://www.rfc-editor.org/rfc/rfc9457
- MongoDB, Inc. (2025). *MongoDB 8.0 Manual*. https://www.mongodb.com/docs/manual/
- PostgreSQL Global Development Group. (2025). *PostgreSQL 17 Documentation*. https://www.postgresql.org/docs/17/
- Redgate Software. (2025). *Flyway Documentation*. https://documentation.red-gate.com/flyway
- Spring Team. (2025). *Spring Boot 3.5 Reference Documentation*. Broadcom. https://docs.spring.io/spring-boot/3.5/
- Spring Team. (2025). *Spring Security Reference*. Broadcom. https://docs.spring.io/spring-security/reference/
