# Bitácora de uso de inteligencia artificial

## IA-008 · Cierre de Prompt 006 · 26-11-2026

Codex revisó los 44 archivos informados, las pruebas focalizadas del CRUD y la actividad, el índice candidato y las exclusiones de secretos y artefactos. La revisión de procedencia detectó que los PNG descargados desde Figma no incluían autorización de redistribución verificable. Se retiraron esos dos archivos y las capturas que los reproducían; una composición abstracta propia en CSS ocupa el espacio visual sin simular anatomía. Se añadió una aserción de que el intento persistido pertenece al usuario de la sesión. `ActividadTests`, typecheck, lint, Vitest y build aprobaron después de la corrección. Playwright comprobó portada y catálogo a 1280/1440 sin desbordamiento horizontal. Se conservaron las evidencias del CRUD que no contienen los activos retirados. Este cierre fue autorizado para commit y push con el mensaje indicado por el propietario.

## IA-007 · Prompt 006 · 25-11-2026

Codex implementó el flujo docente y estudiantil del ojo sobre I1.2, consultó los frames Figma necesarios y `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf` §§4.3–4.5, pp. 11–12. Creó V2 y los contratos, servicios, rutas, pantallas y pruebas indicados en [estado](PROJECT_STATUS.md#prompt-006--experiencia-web-y-actividad-del-ojo--25-11-2026). Detectó mediante prueba HTTP un conflicto de orden al reemplazar preguntas y lo corrigió con vaciado y `flush` transaccional. Detectó asimismo la consulta JPQL con parámetro nulo que PostgreSQL no podía tipar; la cambió por parámetro vacío. Playwright reveló el 403 de CORS al usar `127.0.0.1:5173` en lugar del origen configurado `localhost:5173`; la ejecución local se documenta con este último. El propietario reorientó el cierre visual a Desktop First durante la sesión. No se editó Figma ni los PDF y no se autorizó commit/push.

## IA-006 · Auditoría de cierre de I1.1 · 25-11-2026

Codex revisó con el modelo GPT-6.2 Sol los archivos modificados y nuevos, las dependencias resueltas y el alcance del primer commit. Comparó ambos Markdown restaurados con `HEAD` y el índice, y reprodujo el efecto de actualizar sus metadatos en una copia del índice. Repitió las pruebas en Windows, inspeccionó el JAR y ejecutó `npm audit`. La corrección de cierre actualiza el estado y esta bitácora. La decisión de crear el commit queda a cargo del propietario. [Resultados de I1.1](PROJECT_STATUS.md#i11--base-ejecutable-local--25-11-2026)

## IA-005 · Implementación y verificación de I1.1 · 25-11-2026

El estudiante encargó a Codex comprobar el entorno e inicializar la base de Spring MVC y React. Codex contrastó las decisiones de planificación con los PDF, siete skills ANATOMIX, Context7, la documentación oficial y los metadatos de dependencias. Creó los dos proyectos, el wrapper, la configuración de pruebas y la pantalla técnica. La selección de versiones y del paquete base queda para revisión del propietario.

Durante la verificación, la primera consulta del PDF oficial leyó las páginas 5 y 11, pero usó un método de cierre incorrecto de PDF.js. Se corrigió la consulta para cerrar la tarea de carga y leer directamente las páginas de V11. En WSL el JDK temporal se extrajo inicialmente en el directorio personal. Se cotejaron los nombres con el manifiesto de la distribución y las fechas de creación antes de trasladar los archivos de la prueba a un directorio temporal aislado. También se comprobó la diferencia de formato ZIP/TAR del wrapper y se corrigió el 404 de favicon observado en el navegador.

El registro de verificación distingue las pruebas HTTP en dos sistemas, la prueba de componente y las observaciones del navegador. La aceptación académica y del propietario continúa pendiente. [Resultados](PROJECT_STATUS.md) · [Decisiones](DECISIONS.md) · [Comandos reproducibles](../README.md#entorno-y-ejecución)

## IA-004 · Cierre definitivo y preparación del primer commit

| Campo | Registro acreditable |
|---|---|
| Fecha | 25 de noviembre de 2026, America/Santiago |
| Herramienta | Codex, agente de esta sesión; identificación de modelo según contexto de ejecución |
| Objetivo | Consolidar decisiones aprobadas, estrategia Eye V1 y traspaso; verificar archivos antes de primer commit/push autorizados |
| Entrada | Petición de cierre definitivo en adjunto del usuario; documentación P0/P1, dos GLB candidatos ya inspeccionados y sus reportes |
| Decisión aceptada | HRA como posible base, OrganUI/BodyParts3D como complementos condicionales, creación propia cuando corresponda; visor genérico por manifiesto |
| Trabajo documental | D16, estrategia Eye V1, actualización de arquitectura, requisitos, plan, evaluación, manifiesto de procedencia, handoff y skill 3D |
| Límites | No se fusionaron modelos ni se creó `.blend`/GLB; no hay revisión experta, pruebas físicas o aplicación. El resultado Git y validaciones de este cierre se registra en el informe final y reportes de evidencia, no se presupone aquí |

Esta entrada registra una decisión y preparación reales; no acredita por sí sola un modelo aceptado ni sustituye la cuota académica de usos de IA.

## IA-003 · Cierre de planificación y evaluación de activos 3D

| Campo | Registro acreditable |
|---|---|
| Fecha | 25 de noviembre de 2026, America/Santiago |
| Herramienta/modelo | Codex, modelo de sesión GPT-6 Sol según contexto visible |
| Objetivo | Registrar aprobaciones P1, revisar coherencia con OF §5.7, evaluar candidatos anatómicos reales y preparar traspaso |
| Prompt resumido | Consolidar documentación, investigar HRA/NIH/OrganUI, medir y renderizar GLB, comparar adquisición/adaptación/modelado Blender, sin iniciar aplicación |
| Fuentes | Siete PDF ya leídos; HRA, NIH 3D, BodyParts3D/OrganUI, NEI, NCBI Bookshelf, Blender; Figma y documentos locales previos |
| Herramientas | Búsqueda web y fuentes primarias; curl para dos GLB; Node para hash/inspección; gltf-validator; Three.js y Playwright MCP para renders; `apply_patch`, Git y validadores locales |
| Resultado aceptado como preparación | Enfoques aprobados registrados; HRA v1.3 recomendado solo como base de adaptación; OrganUI separado y commit identificado/verificado por hash; manifiesto y mapa de mallas propuesto, capturas reales y revisión de ocho casos |
| Errores o límites detectados | Primer render HRA salió vacío por centrar antes de escalar; se corrigió la transformación y se repitió la captura. El validador halló normales no unitarias en ambos GLB; no se presentó una carga WebGL correcta como validación del activo. La pupila etiquetada en HRA no demuestra abertura anatómica |
| Evidencia | `design/assets/3d/provenance.json`, `docs/evidence/3d/`, `ASSET_3D_EVALUATION.md`, `TECHNICAL_CONSISTENCY.md`, `ANATOMIX_HANDOFF.md`; validación final: 16 comprobaciones aprobadas, 0 fallidas, más 38 documentales aprobadas |
| Pendiente | Revisión clínica/visual, Blender y `.blend`, GLB derivado corregido, prueba móvil física, aprobación de detalles ER/API, producto y pruebas funcionales |

Esta entrada acredita un uso real de IA y una corrección observada; no reconstruye resultados ni cuenta como la cuota de usos académicos por parte. Las capturas proceden del GLB descargado en Chromium, no de una imagen generada. Ninguna evidencia se declara prueba clínica ni benchmark móvil.

## IA-002 · Propuesta técnica P1

| Campo | Registro acreditable |
|---|---|
| Fecha | 25 de noviembre de 2026, America/Santiago |
| Herramienta/modelo | Codex, modelo de sesión GPT-6 Sol según contexto de esta ejecución |
| Objetivo | Cerrar propuestas técnicas de identidad, herencia, ER, API, operación docente y activo 3D para revisión del estudiante |
| Prompt resumido | Comparar sesión/JWT y dos alternativas de herencia; diseñar ER/colección Mongo, contratos y ficha docente; revisar GLB y prototipo, sin implementar |
| Fuentes | Siete PDF y documentación fase 0, skills locales; Context7 para Spring Security/Hibernate/Flyway/Mongo; documentación oficial consultada en web |
| Propuesta aceptada como borrador | Sesión CSRF, identidad permanente con roles, JOINED en recursos educativos, ficha asignada, diccionario ER y rutas nuevas marcadas N |
| Qué se corrigió y por qué | Se evitó tratar `JOINED` entre Estudiante/Docente como múltiple rol automático; se distinguió cookie HttpOnly de sesión del token CSRF que la SPA debe poder enviar. El inventario Figma 282 histórico no se atribuyó a la consulta actual de 274 |
| Evidencia | Cuatro documentos P1 y actualizaciones de DECISIONS/REQUIREMENTS/DEVELOPMENT_PLAN/PROJECT_STATUS; `evidence/p1-validation.json`: 38 comprobaciones aprobadas, 0 fallidas, 24 Markdown sin incidencias |
| Estado | Todas las decisiones que alteran V11 quedan pendientes de aprobación; no hay implementación ni medición 3D |

Es un único uso relevante de IA para P1, no varios registros creados para alcanzar la cuota. Los enlaces a fuentes externas se usan para justificar el diseño, no prueban que una configuración se haya ejecutado.

Solo registra actividades acreditables de esta sesión. No se reconstruye el historial de diseño de Figma ni el de los PDF como si lo hubiera realizado este agente. OF pp. 8 y 19 exige para individual ≥10 usos relevantes por parte y al menos tres errores IA detectados/corregidos; esta entrada no acredita haber cumplido esas cuotas.

## IA-001 · Preparación documental de fase 0

| Campo | Registro |
|---|---|
| Fecha | 25 de noviembre de 2026, referencia America/Santiago |
| Herramienta/modelo | Codex, agente basado en GPT-6 según la sesión; identificador exacto de ejecución no verificado |
| Responsable | Estudiante del proyecto, con apoyo del agente; no se atribuye aprobación de cada decisión por existir este registro |
| Objetivo | Revisar requisitos y preparar repositorio/documentación sin implementar la aplicación |
| Prompt resumido | Leer siete PDF y Figma, revisar diez skills, crear AGENTS, ocho documentos técnicos y archivos raíz, planificar monorepo y reportar evidencias reales |
| Fuentes | Siete PDF de docs/, diez SKILL.md locales, README/Git y consultas MCP al Figma oficial |
| Propuesta aceptada para generar artefactos | Consolidar requisitos por prioridad, separar obligaciones/propuestas/experimentos, conservar reglas V11 y registrar contradicciones sin resolverlas unilateralmente |
| Resultado generado | AGENTS, README, ocho Markdown, .gitignore/.editorconfig, directorios reservados, inventario Figma, manifiesto PDF y ajustes de las diez skills |
| Decisiones conservadas | Ojo primero, actividad con CRUD docente, recursos protegidos, categoría opcional, JOINED conceptual y WebXR experimental |
| Decisiones no tomadas | JWT/sesión, ER físico definitivo, transición de roles, nuevas rutas faltantes, retención y licencias no verificadas |
| Evidencia de revisión | REQUIREMENTS con páginas, FIGMA_REFERENCE con muestra observada, DECISIONS con pendientes y PROJECT_STATUS con validación ejecutada |

Se usaron `exec_command` para inspección, versiones y validación; PDF.js/canvas aislados para extracción por página y render; `apply_patch` para archivos; Figma MCP para sesión de consulta, metadata, inventario y tres capturas. Se revisaron las instrucciones de skills locales y de proceso, PDF, autoría de skills y Figma. Se buscó una referencia de estilo con la herramienta conectada; devolvió una lista vacía y se siguió el tono solicitado sin afirmar coincidencia con un estilo recuperado.

Context7 y Playwright estaban expuestos como herramientas. No se consultaron APIs de implementación ni se ejecutaron pruebas de navegador de una aplicación inexistente. No se contactó a personas, no se guardaron credenciales ni se publicaron cambios.

## Correcciones observadas durante la sesión

1. La comprobación inicial encontró un comando `python`, pero su ejecución reveló que era el alias de Microsoft Store. Se corrigió la expectativa de disponibilidad; se usaron dependencias Node locales en `tmp/phase0`, sin instalar Python ni cambiar Windows.
2. El script temporal de extracción llamó `doc.destroy()`, método inexistente en el objeto usado. La primera ejecución se detuvo después del primer PDF. Se corrigió a `loading.destroy()` y se repitió la extracción completa: siete documentos, 79 páginas con texto. No se dio por leído el resto a partir de aquella ejecución fallida.
3. El primer inventario amplio de Figma excedió el límite de retorno (64.549 bytes frente a 48.000). Se redujo la consulta a páginas y después a datos acotados; se obtuvo el inventario sin modificaciones de diseño. No se interpretó el error como una auditoría completada.
4. Las skills aún hablaban de V11 como documentación por llegar y la de seguridad ampliaba en exceso el disparador de una skill global. Se sustituyeron esas referencias por fuentes disponibles y se acotó el uso de la revisión de seguridad al alcance que realmente admite.
5. La primera invocación de Markdownlint apuntaba al módulo de biblioteca y terminaba sin salida, lo que no probaba haber analizado archivos. Se inspeccionó el campo bin de package.json y se ejecutó la entrada CLI correcta; la validación ahora exige evidencia de 20 archivos procesados. La salida final fue cero incidencias.

Son incidencias distintas y acreditables del mismo encargo, no registros históricos separados de uso. Las validaciones de estructura y contenido no prueban por sí solas que las skills guiarán correctamente todos los trabajos futuros.

## Cómo continuar la bitácora

Añadir un registro por uso relevante real, con fecha, herramienta/modelo comprobable, objetivo y prompt resumido, propuesta, aceptación/rechazo, corrección y motivo, verificación y evidencia. No dividir artificialmente una sesión para alcanzar mínimos. Referenciar cambios y resultados del estudiante y distinguir lo sugerido por IA de lo aprobado o probado. El registro de cada parte se anexará al informe académico.

# I1.2 · Registro de asistencia IA, 25-11-2026

Se utilizó Codex para consultar los siete PDF originales mediante extracciones por página ya presentes y verificar sus hashes, leer documentación y skills locales, definir parámetros concretos de I1.2, generar código de infraestructura, migración, servicios, controladores, seguridad, pruebas e instrucciones de reproducción. Se consultó Context7 para Spring Boot 3.5.16 y documentación primaria de Spring Security, springdoc y la imagen oficial PostgreSQL. Las decisiones técnicas adoptadas están en `DECISIONS.md`; el resultado real de las pruebas se documenta en `PROJECT_STATUS.md` y en la respuesta final de la sesión.

Correcciones comprobables durante este trabajo: se sustituyó un PNG sintético de prueba con CRC inválido por uno válido, se recuperó Docker Desktop tras perderse el daemon y se reforzó el nivel de logging al detectar `DEBUG` heredado. Estas correcciones no se cuentan como evidencia de usuarios o rendimiento. No se modificaron PDF ni Figma.

En el cierre autorizado de I1.2, Codex revisó el diff y las pruebas de seguridad existentes, reutilizó las evidencias de roles y documentos privados y añadió una prueba aislada de expiración. La primera ejecución falló porque Tomcat mantuvo la sesión con un timeout de un segundo configurado solo por propiedad. Se corrigió el login para fijar el intervalo efectivo desde la misma propiedad y la prueba pasó con 401 tras la inactividad. Después se ejecutaron únicamente las pruebas de autenticación, expiración y solicitud afectadas. La comprobación bajo HTTPS se conservó como pendiente.
