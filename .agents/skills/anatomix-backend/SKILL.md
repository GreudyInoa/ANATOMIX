---
name: anatomix-backend
description: Use when developing or reviewing ANATOMIX Java 21 and Spring Boot 3 services, Maven Wrapper builds, or REST APIs.
---

# ANATOMIX backend

- Prompt 079.7 / 079.7.1: `PoliticaProteccionAcademicaCurso` es la autoridad de servidor (con `bloquearPorId`) para impedir que cursos con inscritos activos, historial académico (incluyendo intentos en curso o inscripciones canceladas) o finalizados vuelvan a `BORRADOR`, se envíen a papelera o sean purgados por D18, bloqueando cambios en anatomía, prácticas, examen final y eliminación/sustitución de materiales o asociaciones anatómicas. En cursos publicados vigentes permite editar nombre, descripción y duración en semanas (recalculando `fecha_fin_general` desde `primera_publicacion_en`, rechazando vencimientos pasados o reducciones con intentos en curso y conservando ampliaciones individuales). `CursoOut` expone `tieneHistorialAcademico`, `puedeVolverABorrador` y `protegidoAcademicamente` por lotes sin N+1.

- Prompt 079.2.1: simplificar flujos y contratos solo cuando conserve requisitos, seguridad y datos históricos; validar en servicios los límites de negocio, incluida cualquier futura regla aprobada de una práctica y 20 preguntas por examen.

- Read [architecture](../../../docs/ARCHITECTURE.md) and [open decisions](../../../docs/DECISIONS.md), backed by API V11 pp. 1–9. Routes are planning proposals until contracts are approved; do not silently complete missing endpoints.
- Use Java 21 and Spring Boot 3 conventions established in the repository. Run builds through the Maven Wrapper when present.
- Keep controllers focused on HTTP concerns and services on application behavior. Define explicit request and response contracts, validation, status codes, and error handling for each API.
- Use Service interfaces and implementations; controllers never inject repositories. Keep DTO separate from entities, document OpenAPI with springdoc, and return ProblemDetail with Spanish field errors. Calculate scores and enforce ownership/publication rules on the server.
- The innovation resource is the anatomy-linked educational activity with a teacher CRUD, not an administrative substitute. Use Pageable in all listings, at least two justified JPQL queries and evidence against N+1. Apply service transactions, rollback, readOnly queries and @Version when implementing U3.
- Confirm Spring and Java APIs with Context7 or official documentation before choosing version-sensitive patterns.
- Coordinate persistence with `anatomix-database` and access control with `anatomix-security` when those concerns are in scope.
