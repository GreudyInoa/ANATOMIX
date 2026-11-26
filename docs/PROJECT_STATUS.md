# Estado real del proyecto

## Prompt 006 · Experiencia web y actividad del ojo · 25-11-2026

Incremento iniciado el 25 y comprobado para cierre el 26-11-2026. Flyway V2 añadió unidad del ojo, recurso `JOINED`→actividad, preguntas, alternativas, intentos y respuestas. El backend ofrece CRUD docente, búsqueda/filtro/paginación, publicación, baja lógica y entrega autenticada con corrección y persistencia en PostgreSQL. La interfaz ofrece portada, catálogo, acceso, sesión, solicitud/aprobación docente, panel/editor/detalle, actividad estudiantil y páginas 404/500. El explorador declara que el modelo 3D aún no está disponible. Se conservó V1 y la seguridad de I1.2. El hash y la referencia remota finales se informan desde Git después del cierre.

En PostgreSQL aislado, `ActividadTests` comprobó propietario, 401/403, borrador y publicación, duplicado, validaciones, listado, edición, entrega y persistencia. `mvnw verify` aprobó 21 pruebas en cinco clases y empaquetó el JAR. Playwright recorrió registro, solicitud docente con PNG sintético, aprobación administrativa, creación/edición/publicación, entrega con resultado 3/3, despublicación y confirmación de eliminación; la BD local conservó el intento tras `ELIMINADA`. Las evidencias publicables del CRUD de escritorio se guardaron en `docs/evidence/prompt006-*.png`. `typecheck`, `lint`, Vitest (1 prueba) y build del frontend aprobaron. La primera repetición de `verify` había aprobado tests pero no pudo renombrar el JAR abierto por el servidor de la comprobación visual; tras detener solo ese proceso, el ciclo completo aprobó.

El propietario priorizó Desktop First. La adaptación móvil específica y su verificación de cierre, incluido el caso 9 de `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf` §4.4 (p. 12), quedan pendientes. Los casos de formulario inválido con campos conservados y página 404 se observaron en navegador el 26-11-2026. Los PNG descargados desde Figma se retiraron porque no aportaban una licencia de redistribución comprobable; también se retiraron las capturas que los reproducían. La alternativa propia en CSS conserva la composición general y declara explícitamente que no representa anatomía. También permanecen el GLB real y la comprobación de cookie Secure bajo HTTPS real. La comprobación visual de escritorio se realizó en 1280 y 1440 px sin desplazamiento horizontal; no se midieron Lighthouse ni JaCoCo.

El cierre focalizado del 26-11-2026 volvió a ejecutar `ActividadTests`: aprobó propiedad, protección de borradores/eliminados, duplicados, búsqueda/filtro/paginación, ocultación de claves, puntaje y titular del intento persistido. Tras sustituir los activos se repitieron `typecheck`, `lint`, Vitest y build, todos aprobados. Playwright comprobó la visual temporal propia de portada y catálogo a 1280/1440 px, con ancho de documento igual al viewport; las nuevas capturas publicables usan exclusivamente HTML/CSS del proyecto.

## I1.2 · Identidad y persistencia · 25-11-2026

Se añadió PostgreSQL 17.12 Alpine en Compose `anatomix-i12`, conectado solo a loopback, con volumen persistente y healthcheck. Flyway V1 crea siete tablas de identidad y solicitud. Spring Data JPA usa Hibernate `validate`. El backend ofrece registro estudiantil, sesiones con BCrypt y CSRF, provisión administrativa local y revisión docente con PNG privado. El frontend continúa con la pantalla técnica.

La verificación inicial encontró HEAD, `origin/main` y la referencia remota `6df6a60b2f82d0e2cb079bbe8ec5ec94e65923d7`. Las marcas M de `ANATOMIX_HANDOFF.md` y `ANATOMIX_EYE_V1_STRATEGY.md` tenían contenido normalizado idéntico a HEAD. Esos documentos se conservaron. Docker tenía 14 contenedores preexistentes. El puerto 55432 estaba libre, y 54321–54327 pertenecían a otro proyecto. El daemon se desconectó durante una ejecución posterior y se recuperó al iniciar Docker Desktop. La prueba interrumpida por falta de daemon no constituye prueba de código aprobada.

El `verify` de implementación completó 18 pruebas HTTP/SQL y creó el JAR. El frontend pasó `npm ls --depth=0`, `typecheck`, `lint`, una prueba Vitest y el build de producción. Se confirmó que `DEBUG` estaba presente en el entorno de la terminal, por lo que la aplicación fija niveles conservadores para Spring Web, JDBC, Security e Hibernate. La prueba de caja negra `node infra/verificar-http.mjs` pasó con PostgreSQL propio y un JAR real. Comprobó registro, login, CSRF, solicitud, revisión, OpenAPI y logout con códigos HTTP. La base de desarrollo mantuvo una fila sintética y la versión Flyway 1 tras reiniciar el servicio; la tabla de comprobación se retiró después. Los tests usaron contenedores PostgreSQL separados y el backend tuvo 18 pruebas aprobadas antes del cierre.

Al terminar la implementación previa al cierre, el contenedor `anatomix-i12-postgres-1` quedó detenido con el volumen conservado. Los 14 contenedores anteriores mantuvieron sus estados observados. Los servidores Java de esta comprobación terminaron. La prueba de cookie se realizó sobre HTTP local y verificó HttpOnly, SameSite=Lax y Path=/; la cookie Secure bajo HTTPS y la expiración de 30 minutos no se observaron en una sesión de larga duración. No se midieron JaCoCo ni Lighthouse para este bloque. La provisión administrativa se ejecutó con datos sintéticos en la prueba de caja negra y rechazó una repetición.

### Cierre revisado de I1.2

La revisión del propietario autorizó el cierre el 25-11-2026. Se confirmó que una sesión activa relee estado y capacidades desde PostgreSQL: bloquear la cuenta invalida la sesión y retirar DOCENTE elimina esa capacidad en la siguiente petición. Una solicitud PENDIENTE conserva solo ESTUDIANTE; la capacidad DOCENTE aparece únicamente después del commit de aprobación. El registro con campos `rol` o `authorities` se rechaza, y el comprobante docente devuelve 401 al anónimo, 403 al estudiante y 200 solo al ADMIN.

Una prueba aislada con `server.servlet.session.timeout=1s` detectó que la propiedad por sí sola no producía expiración en segundos bajo Tomcat. Se corrigió el login para aplicar ese mismo valor como intervalo efectivo de la sesión autenticada. La prueba repitió el flujo y obtuvo 401 después de la inactividad. La configuración normal continúa en 30 minutos. Las pruebas focalizadas finales aprobaron 9 casos de autenticación/expiración y 6 casos de solicitud docente. La comprobación HTTPS real continúa pendiente.

## I1.1 · Base ejecutable local · 25-11-2026

Implementación local para revisión del propietario. Al inicio, `main` y la referencia remota consultada con `git ls-remote origin refs/heads/main` coincidían en `5eea48976273fe2af54b426137d877d202f36b35`. Los tres directorios de implementación contenían únicamente `.gitkeep`. El árbol ya mostraba dos eliminaciones locales, `docs/ANATOMIX_HANDOFF.md` y `docs/ANATOMIX_EYE_V1_STRATEGY.md`. Se leyeron con `git show 5eea489:<ruta>` y se preservó ese estado.

| Verificación ejecutada | Resultado observado |
|---|---|
| Entorno de Windows | Temurin y javac 21.0.12.1, Node 24.21.0, npm 11.19.0, Git 2.55.0.windows.5, Docker CLI 29.9.3 y Docker Compose 5.7.1 |
| Wrapper y compilación en Windows y Linux | Apache Maven 3.10.2. El ciclo `verify` compiló con release 21, ejecutó cuatro pruebas HTTP con Tomcat en puerto aleatorio y produjo el JAR en ambos sistemas. Linux se comprobó en Ubuntu/WSL2 con Temurin 21.0.13.1 y una copia aislada de las fuentes |
| Resultado HTTP | El JAR arrancó en `127.0.0.1:8080`. `GET /api/estado` devolvió 200 y únicamente `{"estado":"disponible"}`. Las pruebas cubrieron 404 en español, 405 con cabecera `Allow` y 500 con detalle interno reservado. La ruta que induce el fallo existe solo en las pruebas y dio 404 en el JAR |
| Frontend en Windows | `npm install` generó el lockfile. `npm ci` reinstaló las dependencias. TypeScript estricto, ESLint con cero advertencias, Vitest/Testing Library (1 prueba) y el build de producción finalizaron correctamente |
| Pantalla en Playwright MCP | Vite sirvió en `127.0.0.1:5173`. Con ventana de 800 px de alto, el ancho de documento fue de 360, 768 y 1280 px respectivamente, igual al ancho de cada ventana. El navegador encontró título y mensaje, idioma `es-CL`, fondo calculado `rgb(7, 13, 41)` y cero errores de consola o página en la comprobación final |

La primera descarga Linux falló al contrastar el hash del ZIP con el TAR elegido por el wrapper cuando faltaba `unzip`. Se conservó el checksum, se proporcionó `unzip` de Ubuntu en el directorio temporal de la prueba y se verificó desde Linux. En la primera carga del frontend el navegador pidió un favicon inexistente. La página técnica declara un icono vacío y pasó la segunda comprobación.

En la auditoría de cierre, los dos documentos ya restaurados por el propietario coincidieron con `HEAD` y el índice por hash normalizado. Los archivos tienen 41 finales CRLF cada uno, convertidos a LF por `core.autocrlf=true` al calcular el blob. La marca `M` desapareció tras refrescar una copia del índice y se verificó que el índice real conservó su hash. Los documentos restaurados quedan fuera del conjunto propuesto para el commit.

La auditoría repitió `mvnw.cmd -B -ntp verify` en Windows y aprobó las cuatro pruebas HTTP. La inspección del JAR confirmó Spring MVC 6.2.19, Tomcat 10.1.55 y Jackson Databind 2.21.4, con el controlador de fallo confinado a pruebas. En el frontend pasaron `npm ci`, TypeScript, lint, Vitest con una prueba y el build. `npm audit` devolvió cero vulnerabilidades informadas por el registro. Para WSL y Playwright se conservan los resultados de la implementación inicial.

O09 queda cubierto parcialmente en el backend por el manejador y las pruebas HTTP. Las páginas de error del producto, funcionalidades académicas, JaCoCo de servicios y Lighthouse móvil siguen pendientes. El siguiente bloque autorizado por separado revisará los contratos de persistencia y autenticación. [Ejecución](../README.md#entorno-y-ejecución) · [Versiones y compatibilidad](DECISIONS.md#selección-técnica-para-i11).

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
