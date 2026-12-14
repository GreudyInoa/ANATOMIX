---
name: anatomix-database
description: Use when designing or reviewing ANATOMIX PostgreSQL, MongoDB, Spring Data JPA mappings, relationships, migrations, or persistence behavior.
---

# ANATOMIX database

- Follow [AGENTS.md](../../../AGENTS.md) and the applied Flyway migrations (`backend/src/main/resources/db/migration/`), backed by BD V11 pp. 1–7. Preserve the permanent `Usuario` role/profile model, the `JOINED` hierarchy in `RecursoEducativo`, and never modify already applied Flyway migrations.
- For PostgreSQL, define keys, constraints, indexes, and migration paths alongside JPA relationships. Check fetch behavior and transaction boundaries where queries need them.
- For MongoDB, document document shape, identifiers, indexes, and consistency expectations for the specific use case.
- Keep transactional ownership/results in PostgreSQL and non-sensitive exploration events in MongoDB `evento_exploracion`. Do not promise a single SQL/Mongo rollback. Inscripcion carries association attributes; enforce email, invitation, enrollment and model/meshKey uniqueness.
- ApuntePersonal has required title/content and optional anatomical category (`null` means Sin categoría), independent of optional structure. Resolve category representation, document cardinality, state transitions, soft-delete/restoration and retention before migrations.
- Audit actor/dates and preserve an authorized change history; timestamps alone do not show what changed. Test composed transaction rollback and optimistic versioning with real persistence where relevant.
- Verify Spring Data and database features with Context7 or official documentation. Test persistence behavior against the actual configured database when available.
- Keep credentials out of repository files and examples.
