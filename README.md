# ANATOMIX

Plataforma educativa web en planificación para aprender anatomía humana mediante exploración 3D, fichas breves y actividades con retroalimentación. Proyecto académico individual de Desarrollo de Software Web II, dirigido principalmente a estudiantes de 1.º medio en Chile.

La primera unidad será el **ojo humano**. El objetivo es ayudar a comprender sus estructuras y relaciones espaciales, y conectar la exploración con actividades que el docente pueda crear, consultar, editar y eliminar. La mejora del aprendizaje sigue siendo una hipótesis que deberá medirse.

## Estado actual

Planificación principal aprobada el 25 de noviembre de 2026: sesión/CSRF, identidad permanente, herencia `JOINED` en recursos, ficha asignada y PostgreSQL/MongoDB/Flyway. La estrategia [ANATOMIX Eye V1](docs/ANATOMIX_EYE_V1_STRATEGY.md) combina adaptación y construcción propia de forma condicionada por anatomía, compatibilidad y licencias. Se analizaron siete PDF y dos GLB candidatos con renders reales; el híbrido no se ha construido y ningún modelo está aceptado como definitivo. No hay aplicación, bases de datos, autenticación ni pruebas de producto implementadas. Los detalles de ER/API y vacíos de navegación/CRUD móvil se cierran por incremento. Para continuar, leer el [traspaso](docs/ANATOMIX_HANDOFF.md) y el [estado real](docs/PROJECT_STATUS.md).

## Tecnologías previstas

- React, TypeScript, Tailwind CSS y React Hook Form para la interfaz.
- Three.js, React Three Fiber y Drei para el visor anatómico reutilizable.
- Java 21, Spring Boot 3.x, Spring Security, Spring Data JPA, Bean Validation y Maven Wrapper para backend.
- PostgreSQL para datos transaccionales; MongoDB para eventos no sensibles en Unidad 3.
- Docker Compose para ejecución local futura; Git y GitHub para versionado.

WebXR será experimental después del núcleo estable. MediaPipe queda fuera del MVP. Las versiones concretas de dependencias aún no están fijadas.

## Estructura

```text
ANATOMIX/
├── .agents/skills/       Diez guías locales de desarrollo
├── backend/             Reservado; sin proyecto Spring
├── frontend/            Reservado; sin proyecto React
├── docs/                Siete PDF originales y documentación técnica
├── design/              Inventario Figma y evaluación de activos 3D
├── infra/               Reservado; sin servicios configurados
├── AGENTS.md            Instrucciones permanentes
├── .editorconfig
├── .gitignore
└── README.md
```

## Documentación

| Documento | Propósito |
|---|---|
| [Requisitos](docs/REQUIREMENTS.md) | Obligaciones, historias y trazabilidad a páginas de los PDF |
| [Arquitectura](docs/ARCHITECTURE.md) | Capas, datos, permisos y endpoints propuestos |
| [Plan de desarrollo](docs/DEVELOPMENT_PLAN.md) | Fases, dependencias y aceptación |
| [Referencia Figma](docs/FIGMA_REFERENCE.md) | Nodos, estilo observado y límites de revisión |
| [Estrategia de pruebas](docs/TESTING_STRATEGY.md) | Casos, herramientas y evidencias esperadas |
| [Decisiones](docs/DECISIONS.md) | Base conservada, contradicciones y aprobaciones pendientes |
| [Bitácora IA](docs/AI_LOG.md) | Actividades acreditables de esta preparación |
| [Estado](docs/PROJECT_STATUS.md) | Entorno, validaciones reales y siguientes pasos |
| [Traspaso](docs/ANATOMIX_HANDOFF.md) | Contexto autosuficiente y primer incremento para la nueva conversación |
| [Coherencia técnica](docs/TECHNICAL_CONSISTENCY.md) | Decisiones aprobadas y ocho casos oficiales |
| [Evaluación 3D](docs/ASSET_3D_EVALUATION.md) | Candidatos GLB, licencias, capturas y brechas |
| [ANATOMIX Eye V1](docs/ANATOMIX_EYE_V1_STRATEGY.md) | Estrategia híbrida, puertas de aceptación y manifiesto genérico |

## Prototipo y acceso previsto

[Figma oficial de ANATOMIX](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX?node-id=3-3). Es un prototipo; no demuestra funcionamiento del visor, persistencia ni seguridad. Portada y catálogo serán públicos; explorar, responder y guardar apuntes requerirá sesión. Los cursos privados requerirán inscripción activa. El registro público nunca otorgará privilegios docentes o administrativos automáticamente.

## Entorno y ejecución

Herramientas disponibles: Java 21, Node.js, npm, Git y CLI de Docker. Se usará Maven Wrapper cuando se genere el backend. No existe todavía un comando de arranque, usuario de prueba ni archivo Compose. No se creó `.env.example`: los PDF exigen variables de entorno, pero todavía no confirman nombres ni contratos de configuración.

Cuando exista el MVP, esta sección deberá incluir requisitos exactos, variables sin secretos, datos semilla por rol y pasos de ejecución reproducibles en menos de cinco minutos. Los siete PDF originales se conservan sin cambios.
