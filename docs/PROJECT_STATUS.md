# Estado real del proyecto

## Cierre definitivo de preparación · 25-11-2026

Las decisiones principales de P1 y la estrategia [ANATOMIX Eye V1](ANATOMIX_EYE_V1_STRATEGY.md) quedaron aprobadas. Eye V1 es **un plan de construcción híbrida condicional**, no un GLB construido ni validado. HRA y OrganUI siguen como candidatos inspeccionados por separado; el inventario, capturas y errores glTF se conservan en [ASSET_3D_EVALUATION](ASSET_3D_EVALUATION.md). El explorador genérico, Blender/bpy, `.blend`, corte anatómico, revisión experta y prueba móvil física quedan para desarrollo futuro. La aplicación, las BD y los contenedores no se inicializaron en este cierre.

Este documento se prepara antes del primer commit autorizado con mensaje `docs: complete ANATOMIX planning and development preparation`; su hash y estado remoto final deben consultarse en Git y en el informe de cierre. Los reportes [P1](evidence/p1-validation.json) y [handoff](evidence/handoff-validation.json) son validaciones **precommit** del árbol documental y candidatos locales. Los párrafos históricos inferiores describen cortes anteriores de la misma fecha; afirmaciones de «sin commit», «aprobación pendiente» o HRA como recomendación exclusiva allí no representan este estado vigente. Persisten la diferencia 282/274 de Figma, auditoría de navegación, apuntes y CRUD docente móvil, anatomía, errores glTF y rendimiento físico.

## Cierre de planificación y evaluación 3D · 25-11-2026

**Aprobados por el estudiante:** sesión Spring/CSRF/BCrypt, usuario permanente con roles/perfiles, `JOINED` en recursos educativos, ficha asignada, PostgreSQL/MongoDB/Flyway, catálogo tras login con retorno contextual y WebXR después del MVP. [DECISIONS](DECISIONS.md) registra que son decisiones posteriores a V11. [TECHNICAL_CONSISTENCY](TECHNICAL_CONSISTENCY.md) cubre integridad, permisos, validadores, rollback y ocho casos oficiales. Los detalles de columnas, rutas, políticas de retención, títulos y archivos siguen abiertos; no existe código de aplicación.

Se descargaron **dos GLB candidatos locales ignorados por Git**: HRA ojo derecho femenino v1.3 y OrganUI Eye. Ambos se inspeccionaron estructuralmente, validaron con hallazgos y renderizaron en un visor aislado; capturas, hashes, licencias y brechas en [ASSET_3D_EVALUATION](ASSET_3D_EVALUATION.md) y [manifiesto](../design/assets/3d/provenance.json). Se recomienda **adaptar HRA** como siguiente experimento. Ninguno está aceptado como modelo definitivo; no hay `.blend`, corte anatómico, medición móvil ni revisión experta. Blender no está instalado en PATH/ubicaciones habituales.

Figma permanece sin cambios. El inventario histórico de 282 y el recuento actual de 274 pantallas superiores son mediciones diferentes no reconciliadas. Navegación, apuntes y CRUD docente móvil se completan/verifican durante sus incrementos. [ANATOMIX_HANDOFF](ANATOMIX_HANDOFF.md) prepara la siguiente conversación de programación. No se inicializaron React, Spring Boot, BD o Docker en esta preparación. En este corte anterior aún no se había creado el primer commit; el estado final del cierre definitivo se consulta en Git. Las secciones «Actualización P1» y «fase 0» inferiores describen el estado de la sesión anterior y no sustituyen este cierre.

[Validación final](evidence/handoff-validation.json): 16 comprobaciones aprobadas, 0 fallidas; incluye hashes/tamaños de los dos GLB, capturas PNG, mallas propuestas, exclusiones Git, sintaxis de herramientas y escaneo de patrones de credenciales en texto candidato a Git. La [revalidación documental](evidence/p1-validation.json) registró 38 comprobaciones aprobadas, 0 fallidas y markdownlint sobre 29 archivos sin incidencias. El validador glTF **sí encontró** 11 errores HRA y 35 OrganUI; esa observación es un bloqueo de aceptación del activo, no un fallo ocultado por la validación documental.

## Registro histórico P1: cierre técnico propuesto antes de aprobación

Se añadieron [IDENTITY_AND_SECURITY](IDENTITY_AND_SECURITY.md), [ER_PHYSICAL](ER_PHYSICAL.md), [API_CONTRACTS](API_CONTRACTS.md) y [ASSET_3D_REQUIREMENTS](ASSET_3D_REQUIREMENTS.md). Son propuestas con alternativas y aprobación pendiente; el ER físico y la API no están implementados ni aprobados. Se recomienda identidad permanente con roles y herencia JOINED en recursos educativos, sesión con CSRF y ficha de estudio asignada como recurso docente para estudiante inscrito. La elección cambiaría partes de V11, por lo que no se aplicó al modelo fuente ni se escribieron migraciones.

`rg --files` no encontró GLB/GLTF/binarios de geometría en el repositorio. El inventario Figma anterior sigue siendo evidencia estructural, sin nueva auditoría visual ni cambios de diseño. Identidad/ER/contratos y activo 3D son puertas para implementar sus dependencias; las verificaciones de navegación y responsive se cierran en los incrementos respectivos antes de entregarlos. [Validación P1](evidence/p1-validation.json): 38 comprobaciones aprobadas, 0 fallidas; 24 archivos Markdown analizados por markdownlint sin incidencias. Es validación documental, no de aplicación ni de rendimiento 3D.

Fecha de revisión: 25-11-2026, America/Santiago. **Preparación documental realizada; habilitación para programar pendiente del cierre técnico.** No hay aplicación implementada. Todos los PDF pudieron leerse; no queda un documento crítico sin analizar. Continúan abiertas decisiones y revisiones que impiden presentar el proyecto como listo para implementar sin más trabajo.

## Entorno y estado inicial

Raíz comprobada: `C:\Users\greud\Developer\ANATOMIX`. Rama `main`, seguimiento local de `origin/main`, HEAD `30a5312` (Initial commit). Al empezar, solo README estaba versionado; `.agents/` y `docs/` ya existían sin seguimiento. No se hizo fetch: la comparación con origin usa la referencia local y no certifica el estado actual del servidor.

| Recurso | Resultado real |
|---|---|
| Java | Temurin OpenJDK 21.0.12.1 |
| Node/npm | v24.21.0 / 11.19.0 |
| Git | 2.55.0.windows.5 |
| Docker | CLI 29.9.3; no se probó daemon ni se iniciaron contenedores |
| Maven | Se usará Wrapper; no hay wrapper ni backend todavía. No se instaló Maven global |
| Python | Alias WindowsApps encontrado, pero no ejecutable: mensaje de Microsoft Store. `py`/`uv` no encontrados en PATH |
| Poppler | pdftotext/pdftoppm/pdfinfo no encontrados en PATH |
| Lectura PDF alternativa | PDF.js y @napi-rs/canvas instalados solo en tmp/phase0; extracción y render locales |
| Validadores | YAML y markdownlint-cli2 aislados en tmp/phase0; quick_validate.py oficial localizado, no ejecutable sin Python |
| MCP | Figma, Context7 y Playwright disponibles en el catálogo; Figma consultado realmente. Los otros dos no se presentan como probados de nuevo |

No se reinstalaron Java, Node, npm, Git o Docker; no se alteró PATH ni configuración Windows. La carpeta `tmp/` se ignora en Git y contiene únicamente herramientas/artefactos temporales de esta preparación. No es scaffold de la aplicación.

## Lectura y consulta

Los siete PDF se extrajeron por página y se leyeron íntegros, incluidos anexos históricos: OF 21, HU 15, BD 7, API 9, FIG 15, INF 9 y DEC 3; total 79. Nombres completos y páginas en [REQUIREMENTS](REQUIREMENTS.md). Hash SHA-256 inicial y número de caracteres por página en [manifiesto](evidence/pdf-manifest.json). Se renderizó la portada de cada PDF; se inspeccionaron visualmente la portada oficial y la primera página de BD. La revisión de contenido no se presenta como auditoría visual de las 79 páginas.

Se inspeccionaron visualmente tres capturas de Figma: inicio escritorio y explorador escritorio/móvil. Inventario: seis páginas, 125 pantallas superiores en escritorio, 149 móviles y una en reserva; 23 componentes superiores del sistema visual y 35 componentes/23 conjuntos en biblioteca. Ver [referencia y límites](FIGMA_REFERENCE.md). No se modificó Figma ni se reprodujo todo el prototipo.

## Skills verificadas y cambios justificados

Se encontraron las cinco skills globales de usuario: pdf, playwright, react-best-practices, security-best-practices y security-threat-model; además, skills de sistema y plugins expuestas por la sesión. Se comprobaron los diez directorios locales con SKILL.md, frontmatter YAML, nombre coincidente, descripción y cuerpo. No se modificó ninguna skill global ni se instalaron otras skills.

| Skill local | Ajuste por fuentes reales |
|---|---|
| anatomix-3d | Ojo/GLB protegidos, licencia/mallas, selección de córnea y alternativas; HU p. 1, API p. 6 |
| anatomix-backend | Service interfaz/implementación, DTO/ProblemDetail/OpenAPI, CRUD docente, JPQL/Pageable; OF pp. 5, 11 |
| anatomix-code-review | Prioridad de fuentes y revisión de obligaciones que la demo no prueba; OF pp. 11–15 |
| anatomix-database | 22 entidades/JOINED sin ER aprobado, categorías opcionales, eventos Mongo y límites transaccionales; BD pp. 1–7 |
| anatomix-devops | Estado sin proyectos, variables aún no definidas, perfiles/Compose futuros e historial auténtico; OF pp. 8, 13, 17 |
| anatomix-documentation | V11 disponible, páginas físicas, jerarquía e IA sin registros inventados; OF p. 8 y DEC p. 1 |
| anatomix-figma | Archivo e inventario actual, demo/funciones reales y revisión parcial; FIG p. 1 |
| anatomix-frontend | RHF, negocio en Spring, categoría opcional, CRUD móvil y medidas reales; OF pp. 5, 11 y HU pp. 1, 3 |
| anatomix-security | Matriz de acceso confirmada y autenticación pendiente; uso acotado de skill global según su disparador; API pp. 1, 5–9 |
| anatomix-testing | Casos U2/U3 y umbrales individuales, diferencia MCP/suite y WebXR físico; OF pp. 6, 11–15 |

Se retiraron instrucciones que trataban los PDF como pendientes de llegar. Validación estructural alternativa ejecutada; no se afirma prueba conductual independiente de agentes ni ejecución del validador Python oficial.

## Archivos preparados

Nuevos: `AGENTS.md`, `.gitignore`, `.editorconfig`, los ocho documentos REQUIREMENTS, ARCHITECTURE, DEVELOPMENT_PLAN, FIGMA_REFERENCE, TESTING_STRATEGY, AI_LOG, DECISIONS y PROJECT_STATUS; manifiesto y reporte de validación en `docs/evidence/`; inventario de Figma en `design/`; `.gitkeep` en frontend/backend/infra. README y las diez skills preexistentes se actualizaron. Los PDF se conservaron. No se creó `.env.example` porque los nombres de variables aún no están confirmados.

```text
ANATOMIX/
├── .agents/skills/       10 SKILL.md revisados
├── backend/.gitkeep
├── frontend/.gitkeep
├── infra/.gitkeep
├── design/figma-inventory-2026-11-25.json
├── docs/
│   ├── 7 PDF originales
│   ├── 8 documentos técnicos Markdown
│   └── evidence/         Manifiesto PDF y validación de fase 0
├── AGENTS.md
├── README.md
├── .gitignore
└── .editorconfig
```

## Validaciones de cierre

El resultado detallado se guarda en [phase0-validation.json](evidence/phase0-validation.json). Se ejecutó `node tmp/phase0/validate.mjs`: **38 comprobaciones satisfactorias y cero fallos**. Incluyen SHA-256 intacto en los siete PDF, texto en las 79 páginas, estructura/YAML de diez skills, enlaces locales, límites de páginas citadas, formato y exclusiones Git, ausencia de scaffold y conservación de HEAD/staging. La verificación numérica de páginas comprueba rangos, no sustituye la lectura de las fuentes.

Markdownlint se ejecutó mediante su entrada CLI declarada en package.json: 20 archivos revisados y cero incidencias; se desactivaron solo MD013 (longitud de línea) y MD060 (alineación de columnas de tabla). Python quick_validate.py no se ejecutó; se aplicó análisis YAML y comprobaciones locales equivalentes de estructura. El reporte conserva el comando y la salida reales. No se ejecutaron compilación, tests de aplicación, Lighthouse, Playwright, pruebas de BD ni WebXR, porque esos productos todavía no existen.

## Pendientes y bloqueos

No hay bloqueo de lectura de PDF ni de acceso al Figma consultado. Python/Poppler no disponibles se cubrieron con una alternativa aislada; no justifican afirmar ejecución del validador oficial Python. Falta la auditoría completa del prototipo y no se ha verificado el GLB definitivo.

Antes de programar, cerrar/aprobar ER físico, contratos e identidad conforme DEC p. 1. [DECISIONS](DECISIONS.md) recoge autenticación/admin/roles JOINED, unicidades/estados/retención, acción docente en nombre del estudiante y contratos incompletos. Revisar también retorno general de login, cobertura móvil/apuntes, enfermedades/córnea y diferencia del inventario Figma. No se tomó ninguna de esas decisiones funcionales unilateralmente.

Fichas completas, empatía/journey, bibliografía verificada y benchmark, matriz ponderada de cuatro SGBD, diagramas físicos, pruebas del MVP, cuotas reales de bitácora, historial en tres semanas, SUS y defensa siguen pendientes de sus fases. No se fabricaron entrevistas, resultados, notas, cobertura o avances.

La primera fase recomendada es **P1: cierre del diseño técnico**, empezando por identidad/roles, ER físico, contratos del flujo ojo→actividad/CRUD docente y validación del GLB. Después, P2 desarrolla un incremento usable del ojo y actividades conforme a la rúbrica. No se comienza programación en este encargo.

## Git al finalizar

Se conserva `main` y HEAD `30a5312`; README modificado y los nuevos directorios/archivos sin seguimiento. No hay cambios en staging, commits ni push de esta sesión. Los PDF y skills ya estaban sin seguimiento al inicio, aunque sus contenidos formen parte del resultado. El estado detallado final se confirma con `git status --short --branch`; `git diff` por sí solo no muestra archivos no rastreados.
