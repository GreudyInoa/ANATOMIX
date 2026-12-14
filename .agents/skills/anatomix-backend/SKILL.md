---
name: anatomix-backend
description: Use when developing or reviewing ANATOMIX Java 21 and Spring Boot 3 services, Maven Wrapper builds, or REST APIs.
---

# ANATOMIX backend

- Criterio permanente (079.10.6.2): ante defectos en lógica, persistencia o contratos compartidos (p. ej. colecciones JPA con `LEFT JOIN FETCH`, puntuación y bloqueo de respuestas comprobadas), auditar todos los consumidores equivalentes y corregir la causa común en el servidor sin duplicaciones ni alteración de datos históricos, preservando la no revelación anticipada en exámenes y sin ampliar el alcance de EVA3.

- Papelera 079.9.7: restauración a borrador y eliminación permanente solo con rol, propiedad, estado y versión vigentes; bloquear recursos con historial o asociaciones académicas protegidas. Conservar auditoría; encolar MP4 y miniaturas para limpieza después del commit. La retención docente de 168 horas y la retención administrativa son configuraciones independientes. La demo operativa ejecuta la purga programada; la siembra aislada la mantiene pausada mientras escribe datos.

- Directriz permanente de consistencia integral: los recursos equivalentes comparten validaciones, permisos y reglas de ciclo de vida. Antes de cambiar servicios o contratos, comparar las implementaciones aprobadas y proteger el historial; justificar las diferencias funcionales y comprobar las rutas directas del servidor.
- Persistencia de editores: guardar un borrador no publica; guardar cambios conserva el estado vigente; publicar requiere una transición explícita autorizada. Mantener `@Version` y validar la versión vigente en cada mutación; una navegación del cliente nunca debe convertirse en una petición de publicación.
- Videos educativos nuevos (YouTube y MP4): exigir modelo anatómico utilizable y concordante con la unidad; rechazar nuevas asociaciones a estructuras. Permitir conservar relaciones históricas al editar y filtrar la colección publicada por modelo sin migrar datos antiguos.

- Prompt 079.7 / 079.7.1: `PoliticaProteccionAcademicaCurso` es la autoridad de servidor (con `bloquearPorId`) para impedir que cursos con inscritos activos, historial académico (incluyendo intentos en curso o inscripciones canceladas) o finalizados vuelvan a `BORRADOR`, se envíen a papelera o sean purgados por D18, bloqueando cambios en anatomía, prácticas, examen final y eliminación/sustitución de materiales o asociaciones anatómicas. En cursos publicados vigentes permite editar nombre, descripción y duración en semanas (recalculando `fecha_fin_general` desde `primera_publicacion_en`, rechazando vencimientos pasados o reducciones con intentos en curso y conservando ampliaciones individuales). `CursoOut` expone `tieneHistorialAcademico`, `puedeVolverABorrador` y `protegidoAcademicamente` por lotes sin N+1.

- Prompt 079.2.1: simplificar flujos y contratos solo cuando conserve requisitos, seguridad y datos históricos; validar en servicios los límites de negocio, incluida cualquier futura regla aprobada de una práctica y 20 preguntas por examen.

- Read [architecture](../../../docs/ARCHITECTURE.md) and [open decisions](../../../docs/DECISIONS.md), backed by API V11 pp. 1–9. Routes are planning proposals until contracts are approved; do not silently complete missing endpoints.
- Use Java 21 and Spring Boot 3 conventions established in the repository. Run builds through the Maven Wrapper when present.
- Keep controllers focused on HTTP concerns and services on application behavior. Define explicit request and response contracts, validation, status codes, and error handling for each API.
- Use Service interfaces and implementations; controllers never inject repositories. Keep DTO separate from entities, document OpenAPI with springdoc, and return ProblemDetail with Spanish field errors. Calculate scores and enforce ownership/publication rules on the server.
- The innovation resource is the anatomy-linked educational activity with a teacher CRUD, not an administrative substitute. Use Pageable in all listings, at least two justified JPQL queries and evidence against N+1. Apply service transactions, rollback, readOnly queries and @Version when implementing U3.
- Confirm Spring and Java APIs with Context7 or official documentation before choosing version-sensitive patterns.
- Coordinate persistence with `anatomix-database` and access control with `anatomix-security` when those concerns are in scope.
