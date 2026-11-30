# Decisiones, contradicciones y pendientes

## Matriz comparativa ponderada de cuatro SGBD y herencia JPA (O21 · Prompt 057) · 29-11-2026

Evaluación cualitativa ponderada (escala 1–5; pesos justificados por la naturaleza educativa transaccional y de telemetría 3D de ANATOMIX, sin benchmarks inventados):

| Criterio | Peso | Justificación del peso | PostgreSQL 17 | MySQL 8.x | MongoDB 8.0 | Redis |
|---|---|---|---|---|---|---|
| Consistencia ACID y restricciones relacionales | 30 % | Identidades, cursos, inscripciones, evaluaciones, puntajes, fichas asignadas y auditoría exigen integridad referencial estricta y rollback atómico | 5 (1,50) | 4 (1,20) | 3 (0,90) | 2 (0,60) |
| Modelo de datos (relacional vs. documental flexible) | 20 % | Conviven 20+ entidades normalizadas (`JOINED`, N:M, índices parciales) con eventos de exploración 3D de metadatos variables | 5 (1,00) | 4 (0,80) | 5 (1,00) | 2 (0,40) |
| Escalabilidad y desacoplamiento de escrituras | 15 % | Los eventos de exploración 3D pueden crecer en volumen sin acoplarse al núcleo transaccional SQL | 4 (0,60) | 3 (0,45) | 5 (0,75) | 5 (0,75) |
| Integración nativa con Spring Data y Flyway | 15 % | Ecosistema Spring Boot 3.5, Hibernate 6, Flyway y Testcontainers oficiales | 5 (0,75) | 4 (0,60) | 5 (0,75) | 4 (0,60) |
| Costo de licencia y portabilidad local | 10 % | Proyecto académico reproducible en Docker Compose sin licencias comerciales | 5 (0,50) | 4 (0,40) | 4 (0,40) | 4 (0,40) |
| Disponibilidad en hosting gestionado | 10 % | Facilidad de despliegue futuro (Cloud SQL, RDS, Atlas, Neon, Render, Railway) | 5 (0,50) | 5 (0,50) | 5 (0,50) | 5 (0,50) |
| **Puntaje ponderado total (sobre 5,00)** | **100 %** | | **4,85** | **3,95** | **4,30** | **3,25** |

- **Políglota adoptada en ANATOMIX:** **PostgreSQL 17.12** actúa como fuente de verdad transaccional (identidades, roles, solicitudes, cursos, inscripciones, evaluaciones, progreso, apuntes, fichas asignadas y auditorías) aprovechando claves foráneas, índices parciales únicos y `ddl-auto=validate` con Flyway `V1–V15`. **MongoDB 8.0** almacena exclusivamente `evento_exploracion` (telemetría técnica 3D con metadatos flexibles validados por lista blanca), de modo que su indisponibilidad (`503`) no afecta ninguna transacción ni sesión del núcleo escolar.
- **Justificación de herencia JPA `JOINED` en `RecursoEducativo` → `Actividad` / `FichaAsignada`:** frente a `SINGLE_TABLE` (que obliga a columnas nulas masivas entre atributos incompatibles como `tipo_practica` vs. `titular_usuario_id`/`inscripcion_id` y debilita restricciones `NOT NULL` en BD) y `TABLE_PER_CLASS` (que dificulta claves foráneas comunes y consultas polimórficas con `UNION`), `JOINED` preserva normalización 3FN, `NOT NULL` y `FK` estrictas en cada subtabla (`actividad`, `ficha_asignada`) compartiendo identidad, `@Version`, auditoría JPA y ciclo de vida en `recurso_educativo`.

## D18 · Retención en papelera y purga diferida de cursos · 28-11-2026

Un curso eliminado lógicamente (`estado = 'ELIMINADO'`, marca temporal `eliminado_en` / `deleted_at`) puede restaurarse como borrador durante **168 horas** (7 días) contadas desde `eliminado_en`. Vencido ese plazo, una futura tarea automática purgará definitivamente el curso y sus recursos exclusivos dependientes —incluidas las asociaciones anatómicas (`curso_modelo` y `curso_modelo_estructura`)—, pero **nunca** eliminará usuarios, modelos anatómicos generales del catálogo, estructuras generales, recursos compartidos ni auditoría conservable. Un curso en borrador activo no expira por antigüedad. El contador regresivo (countdown), la purga automática y la limpieza integral quedan para el incremento de Papelera; no se implementa ni ejecuta purga en esta etapa, pero el esquema `V6` deja las claves foráneas compatibles (`ON DELETE CASCADE` desde `curso` hacia `curso_modelo` y desde `curso_modelo` hacia `curso_modelo_estructura`, con `ON DELETE RESTRICT` hacia `modelo_anatomico` y `estructura_anatomica`).

## D17 · Experiencia elegida al iniciar sesión y perfil de cuenta · 27-11-2026

Una misma identidad puede conservar varias capacidades, pero la SPA presenta una sola experiencia por sesión de navegador: `educativa` o `docente`, elegida explícitamente en el login y conservada en `sessionStorage`. El contexto no es una autoridad ni se envía como rol; Spring Security y los servicios siguen decidiendo permisos con las capacidades vigentes. Las rutas incompatibles redirigen al inicio de la experiencia elegida, visitar una URL no cambia el contexto y el logout lo elimina. Para cambiar de experiencia se debe cerrar sesión e identificarse de nuevo.

`GET/PUT /api/me` y `PATCH /api/me/password` quedan implementados para datos propios. El correo sigue la normalización y unicidad ya aprobadas. Cambiar la contraseña exige la actual, aplica la misma política y BCrypt, y conserva la sesión actual. La revocación de otras sesiones continúa pendiente de política y soporte de almacenamiento; no se simula. Preferencias, consulta de privacidad y eliminación de cuenta se muestran como no disponibles y no persisten cambios.

## Prompt 030 · Separación de experiencias · 27-11-2026

La identidad y capacidades permanecen únicas. El contexto educativo y el docente tienen navegación independiente; el navbar docente solo muestra marca y perfil, con lateral para las secciones. El perfil contiene una acción explícita para cambiar de espacio, adaptación funcional no representada como operación de Figma. La marca docente vuelve a `/docente`. Las páginas de perfil muestran únicamente atributos disponibles en la sesión y el estado real de solicitud cuando se consulta; edición de datos y cambio de contraseña permanecen pendientes de contrato. Se mantiene como criterio permanente que altura, isotipo, marca, márgenes y alineaciones del navbar sean iguales a idéntico viewport, con degradados contextuales.

## Prompt 026A · Espacio docente aprobado · 27-11-2026

El espacio docente pasa a ser un área de la cuenta autenticada, no una ruta reservada íntegramente a quien ya posee `DOCENTE`. Un usuario autenticado elegible puede abrir **Vista general** y **Mi solicitud** antes de la aprobación. **Mis cursos**, **Actividades** y **Estudiantes** permanecen visibles como estados informativos bloqueados mientras no exista autorización. Las mutaciones, la lectura de información privada y cualquier operación sobre recursos siguen exigiendo capacidad `DOCENTE` vigente y propiedad cuando corresponda. La visibilidad de una opción nunca sustituye la autorización de ruta, método y servicio.

La aprobación administrativa continúa siendo la única transición que concede `DOCENTE`; conserva el UUID y la cuenta originales. La solicitud se integra dentro del espacio docente y presenta los estados sin solicitud, pendiente, rechazada, corrección solicitada y aprobada. El código actual ya conserva la identidad y permite un expediente nuevo después de rechazo o corrección, pero el recorrido «corregir y reenviar» de Figma todavía no tiene una operación específica ni una UI integrada: antes de implementarlo se decidirá si reutiliza el `POST` actual con un expediente nuevo o incorpora un vínculo explícito con el expediente corregido, sin perder historia.

El área aprobada comprende gestión de cursos, actividades, estudiantes y papelera, con navegación lateral en escritorio y menú desplegable en móvil. Se mantiene **Desktop First** como prioridad de implementación, pero el CRUD móvil es obligatorio para el cierre académico. En particular, el CRUD docente completo de cursos, sus recursos, la acción en nombre del estudiante y la restauración son obligaciones de Unidad 3, no ampliaciones opcionales (`Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf`, pp. 13–15).

Se adopta como criterio permanente de frontend: a igual viewport, la navbar conserva dimensiones, altura, isotipo, marca y márgenes; el degradado se adapta al fondo contextual y se une suavemente al contenido; se usa Inter, layout fluido de escritorio y resplandores independientes discretos. Portada, login, registro, catálogo y animación del carrusel ya aprobados visualmente quedan protegidos frente a regresiones.

Figma muestra PDF, JPG y PNG de hasta 10 MB en la solicitud. El contrato ejecutable actual acepta solo PNG, 2 MiB y 4 millones de píxeles. La diferencia queda **pendiente de validación**; el diseño no modifica por sí solo la política de seguridad, privacidad, recodificación y almacenamiento. No se amplían formatos ni tamaño hasta aprobar y probar el contrato.

## Prompt 009 · Aplicación de la vista previa aprobada · 26-11-2026

Se integra el candidato derivado exclusivamente como vista previa local autenticada y marcada «Modelo en revisión». Se usan los `meshKeys` del manifiesto, sin malla pupilar, corte ni explosión ficticios. La geometría HRA CC BY 4.0 y el nervio propio siguen pendientes de revisión anatómica y de distribución; la captura de Figma con corte es una referencia visual, no prueba de esa capacidad. Esta implementación no modifica la aprobación parcial de Eye V1 ni cierra sus límites anatómicos o de licencia.

## Prompt 006 · Alcance físico del ojo · 25-11-2026

Se implementa solo la actividad pública del ojo, con `RecursoEducativo`→`Actividad` por `JOINED`, tres preguntas de cuatro alternativas al publicar y entrega única por estudiante/actividad. El borrador admite preguntas incompletas; editar preguntas exige borrador sin intentos anteriores para conservar el significado de respuestas ya registradas. La baja es lógica y preserva intentos. El título activo es único por docente. El editor entrega las preguntas como parte del recurso en una transacción; las rutas independientes de preguntas de la propuesta P1 quedan pendientes. La petición del propietario cambia la verificación visual restante a Desktop First (1280/1440 px); la adaptación móvil específica y el caso 9 del PDF oficial §4.4 quedan pendientes, sin disminuir permisos ni pruebas de negocio. Los PNG extraídos de Figma no tenían licencia de redistribución comprobable y se excluyen del cierre; portada y catálogo usan una composición abstracta propia en CSS, sin representación anatómica.

## Decisiones de implementación I1.2, 25-11-2026

Se concreta el [contrato de identidad](IDENTITY_AND_SECURITY.md#contrato-de-implementación-i12-25-11-2026) para programar el incremento. Los parámetros de 30 minutos, correo ASCII canónico, clave de 12 caracteres y 72 bytes UTF-8, PNG de 2 MiB, único expediente pendiente y respuesta de login con destino son decisiones técnicas de este bloque. Las aprobaciones anteriores cubrían identidad permanente, roles/perfiles, sesión Spring Security con CSRF y BCrypt y catálogo como destino general. La salida de registro deja la sesión anónima y exige login explícito. Una corrección cierra el expediente y permite presentar uno nuevo con historia conservada.

Se usa PostgreSQL 17.12 Alpine y Flyway V1 con `ddl-auto=validate`. La documentación de respaldo se almacena recodificada en la misma base mediante `bytea`, de modo que los fallos transaccionales no dejan archivos huérfanos. El nombre de proyecto Compose es `anatomix-i12`, la publicación local predeterminada usa `127.0.0.1:55432` y las credenciales locales están fuera de Git. La CLI `provisionar-admin` es explícita y consume variables de entorno. Estos valores responden al alcance I1.2 y pueden revisarse antes del despliegue real. Fuentes académicas: `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf`, pp. 5, 13–15; `ANATOMIX_01_Historias_de_Usuario_v11.pdf`, p. 5; `ANATOMIX_02_Modelo_Base_de_Datos_v11.pdf`, pp. 1, 4; `ANATOMIX_03_Arquitectura_y_API_REST_v11.pdf`, pp. 1, 5–9.

## Selección técnica para I1.1

Base implementada para revisión el 25-11-2026. El profesor requiere componentes SPA, DTO y errores globales, y evalúa el CRUD y las capas en el MVP. Las actualizaciones V11 sitúan la preparación antes de identidad, persistencia y exploración. Fuentes por página física: `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf`, pp. 5 y 11; `ANATOMIX_03_Arquitectura_y_API_REST_v11.pdf`, p. 1; `ANATOMIX_06_Registro_Decisiones_y_Plan_v11.pdf`, p. 1.

- Se adopta `cl.anatomix` como paquete raíz porque la arquitectura dejaba el nombre abierto. Spring Boot 3.5.16 admite Java 21 y gestiona las versiones de Spring MVC y Tomcat. El wrapper oficial 3.3.4 en modalidad `only-script` fija Maven 3.10.2 y la suma SHA-256 de su distribución. [Spring Boot 3.5](https://docs.spring.io/spring-boot/3.5/system-requirements.html) · [Apache Maven Wrapper](https://maven.apache.org/tools/wrapper/) · [Distribución Maven](https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.10.2/)
- `GET /api/estado` responde solo por la disponibilidad del proceso HTTP. No hay lógica de negocio en este controlador. Se habilitan las capas cuando tengan una responsabilidad concreta. Los errores MVC y fallos inesperados usan `ProblemDetail` con mensajes en español, código estable e identificador opaco. La primera API de dominio requerirá cerrar su DTO, validación y documentación OpenAPI. [Spring MVC y RFC 9457](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html)
- El BOM 3.5.16 gestiona Spring Security 6.5.11, Spring Data 2025.0.13 (JPA y MongoDB), JDBC PostgreSQL 42.7.11, Flyway 11.7.2 y driver MongoDB 5.5.2. La matriz de springdoc admite 2.8.x a 2.10.x con Boot 3.5.x. Son referencias de compatibilidad para posteriores incrementos. La versión de los servidores de BD y la prueba de conexión corresponden al bloque que los configure. [BOM exacto](https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-dependencies/3.5.16/spring-boot-dependencies-3.5.16.pom) · [Matriz de springdoc v2](https://springdoc.org/v2/)
- React y React DOM 19.3.1, Vite 8.3.8 y Tailwind 4.3.5 con su plugin oficial constituyen la base de la pantalla técnica. TypeScript 6.0.3 satisface el rango `>=4.8.4 <6.1.0` de `typescript-eslint` 8.74.0. ESLint 10.15.0, Vitest 5.1.2, Testing Library React 16.3.3 y jsdom 31.0.1 funcionan con el Node 24.21.0 comprobado. El lockfile fija las dependencias transitivas. [Vite](https://vite.dev/guide/) · [Tailwind con Vite](https://tailwindcss.com/docs/installation/using-vite) · [Rango de TypeScript](https://registry.npmjs.org/typescript-eslint/8.74.0) · [Vitest](https://vitest.dev/config/environment)
- Para los flujos futuros, React Hook Form 7.92.0 admite React 19. R3F 9.8.2 admite React desde 19 hasta antes de 19.4 y Three.js desde 0.156. Drei 10.7.9 admite R3F 9, React 19 y Three.js desde 0.159. Three.js 0.187.0 satisface ambos mínimos. Se contrastaron los rangos publicados, sin instalar el visor ni formularios. [React Hook Form](https://registry.npmjs.org/react-hook-form/7.92.0) · [React Three Fiber](https://registry.npmjs.org/@react-three/fiber/9.8.2) · [Drei](https://registry.npmjs.org/@react-three/drei/10.7.9)

## Decisión D16 posterior a V11 · ANATOMIX Eye V1

El estudiante aprobó el 25-11-2026 una estrategia **híbrida de adaptación y construcción propia**: HRA v1.3 como posible base, OrganUI/BodyParts3D como complementos condicionados por compatibilidad anatómica, técnica y de licencias, y geometrías/materiales propios cuando haga falta. No se empleará ningún candidato sin modificar como producto final; no se forzará una fusión. El objetivo es un ojo realista y seleccionable, con pupila como abertura, modos ensamblado, explotado, corte anatómico real, aislamiento y transparencia. Three.js, React Three Fiber y Drei son el stack aprobado para el visor; WebXR se mantiene experimental después del MVP. El diseño futuro será genérico por órgano mediante manifiesto, según [ANATOMIX Eye V1](ANATOMIX_EYE_V1_STRATEGY.md). La decisión aprueba el **método**, no un GLB: no existe híbrido, `.blend`, corte ni validación anatómica definitiva.

El uso académico y el repositorio privado no sustituyen la revisión de atribución y ShareAlike por pieza. Registrar procedencia, cambios y derechos antes de integrar o compartir un derivado. Los detalles físicos de ER/API siguen abiertos por flujo; las decisiones principales de identidad, registro público como estudiante, aprobación docente, admin seguro, ficha con titular/actor, restauración a borrador, auditoría y stack fueron aprobadas, sin convertir propuestas de columnas/rutas en contratos finales.

## Decisiones aprobadas después de V11 · 25-11-2026

La aprobación expresa del estudiante cierra el **enfoque** de P1: sesiones Spring Security con cookie HttpOnly/CSRF/BCrypt; identidad `usuario` permanente con roles y perfiles; `JOINED` en recursos educativos; ficha de estudio asignada con actor docente y titular estudiante; PostgreSQL, MongoDB y Flyway; catálogo como destino general tras login con retorno contextual seguro; WebXR experimental después del MVP. Son cambios posteriores al texto V11 y prevalecen para implementar, sin editar los PDF originales. [Revisión técnica](TECHNICAL_CONSISTENCY.md) detalla consecuencias y ocho casos OF §5.7.

| ID anterior | Resultado de la aprobación | Aspecto aún abierto |
|---|---|---|
| D01 | Catálogo general y retorno contextual interno | Revisar navegación concreta en Figma/implementación |
| D03 | Sesión/CSRF/BCrypt elegidos sobre JWT | Origen exacto, duración/renovación, provisión admin y cierre de otras sesiones |
| D04 | Cuenta permanente; roles/perfiles; `JOINED` en Actividad/Ficha | Columnas y mapeos físicos finales, administración de revocación |
| D05 | Ficha asignada como recurso delegado | DTO y rutas finales, pantalla móvil y política de inscripción/retención |
| D09–D12 | PostgreSQL/Mongo/Flyway elegidos; auditoría y transacciones siguen obligaciones oficiales | Unicidad, cardinalidades, estados, límites, rollback probado y OpenAPI final |

La [evaluación 3D](ASSET_3D_EVALUATION.md) inspeccionó HRA v1.3 y OrganUI por separado. HRA es una posible base del experimento híbrido, **no una elección exclusiva ni un GLB final**: faltan nervio óptico, texturas realistas, revisión de pupila, correcciones del validador y prueba móvil. NIH 3D 3DPX-020963 se registró como procedencia HRA v1.2 sin descarga duplicada. La discrepancia 282/274 de Figma sigue sin causa demostrada.

Los detalles de API/ER que no formaban parte explícita de la aprobación P1 continúan como propuesta. La tabla «Actualización P1» y las filas D01/D03–D05/D09–D12 de abajo documentan **el estado anterior**; esta sección posterior es la vigente. D02/D06–D08/D13–D15 siguen abiertos según su texto.

## Actualización P1: propuestas para aprobación

Esta sesión desarrolló [identidad y seguridad](IDENTITY_AND_SECURITY.md), [ER físico](ER_PHYSICAL.md), [contratos REST](API_CONTRACTS.md) y [requisitos del GLB](ASSET_3D_REQUIREMENTS.md). **No se aprobó ni ejecutó ninguna de estas propuestas.** La tabla concreta D03–D12 sin sustituir el modelo V11 por decisión del agente.

| Código | Recomendación técnica P1 | Aprobación necesaria y efecto |
|---|---|---|
| P1-A | Sesión Spring con cookie HttpOnly, Secure prod, SameSite, CSRF y CORS por origen; BCrypt; logout invalidante | Elegir sesión frente a JWT y topología de origen, duración/renovación. Sustituye la opción abierta D03 al aprobar |
| P1-B | Identidad permanente `usuario` + roles/perfiles; jerarquía JOINED en `recurso_educativo` → Actividad/Ficha asignada | Cambia la herencia V11 de Usuario/Estudiante/Docente. Conserva apuntes, inscripciones e historial al aprobar docencia. Es la decisión estructural principal D04 |
| P1-C | Ficha de estudio asignada a estudiante inscrito, actor docente y titular distintos | Nueva entidad y pantallas/rutas para OF §§5.1/5.7; no suplantar ni acceder a apuntes privados (D05) |
| P1-D | ER físico propuesto: UUID, restricciones, índices, estados, baja lógica, `@Version`, historial y Flyway | Aprobar antes de migrar: unicidad, políticas de restauración/retención, cardinalidades y datos permitidos (D09/D11/D12) |
| P1-E | Contratos API V11 consolidados con rutas nuevas marcadas N y ProblemDetail | Aprobar rutas faltantes, DTO, límites, preguntas, intentos/corrección y errores antes de OpenAPI/implementación (D10) |
| P1-F | Destino general poslogin a catálogo conforme actualización HU V11 p. 1 | Resolver contraste con anexos que dicen perfil/inicio; validar navegación (D01) |
| P1-G | Aceptar solo un GLB real con licencia, revisión anatómica, mallas identificables y rendimiento medido | Todavía no existe activo en el repositorio; bloquea selección 3D verificable |

Como antecedente, [el inventario Figma del 25-11](../design/figma-inventory-2026-11-25.json) contó hijos directos de 1440×900/390×844: 125 escritorio +149 móvil =274, mientras FIG V11 p. 1 registró 133+149=282. El propietario confirma ahora 156 escritorio +167 móvil =323 y 2.600 acciones estructuralmente verificadas. Los conteos anteriores se conservan como cortes históricos; no se atribuye su diferencia a una causa sin comparar revisiones, y la reproducción interactiva completa del inventario actual sigue pendiente.

**Bloquea la implementación dependiente:** elección de A/B, política de sesión, contrato de recurso delegado y ER final antes de migraciones; GLB para selección real. **Puede cerrarse durante incrementos posteriores sin alterar la base:** revisión de cabecera, scroll de solicitud, córnea/enfermedades, apuntes móvil y comparación de frames, siempre antes de afirmar terminados sus flujos o entregar el MVP. El CRUD docente móvil obligatorio requiere cobertura desde el diseño del incremento de actividades, no una pantalla de aviso.

25-11-2026. Fuentes y claves en [REQUIREMENTS](REQUIREMENTS.md). Se conserva la planificación sin convertir pendientes en acuerdos. «Aprobación pendiente» indica una decisión para una fase posterior, no una solicitud de confirmación que interrumpa esta preparación.

## Base conservada

| ID | Decisión de fuente | Referencia |
|---|---|---|
| C01 | Ojo humano primero, actividades educativas como recurso de innovación; CRUD docente completo | HU p. 1; INF p. 1 |
| C02 | Catálogo público; explorador/GLB/preguntas/intentos con sesión; cursos con inscripción | HU pp. 3, 9, 14; API pp. 5–6 |
| C03 | Java 21, Spring Boot 3, React/TS, Tailwind, JPA/PostgreSQL, Mongo, R3F/Three y Compose | API pp. 1, 4; INF p. 4 |
| C04 | Controller → Service interfaz/implementación → Repository; DTO; negocio en backend | OF pp. 5, 11; API p. 1 |
| C05 | Modelo conceptual de 22 entidades y herencia JOINED; una colección evento_exploracion | BD pp. 1, 4–7 |
| C06 | Apuntes libres con categoría opcional; null = Sin categoría | HU p. 3; BD pp. 2–3; DEC p. 2 |
| C07 | Cuenta/login/registro/catálogo comunes; rol docente tras aprobación; admin controlado | HU pp. 1, 3, 5; BD p. 1 |
| C08 | CRUD obligatorio responsive; escritorio preferente solo para complementos | HU p. 1; API p. 1; DEC pp. 1–2 |
| C09 | WebXR experimental después del núcleo; MediaPipe futuro, fuera del MVP | API p. 1; INF p. 4; DEC p. 1 |
| C10 | Evidencias auténticas; no fabricar resultados, pruebas, entrevistas o bitácora | OF p. 8; INF pp. 1, 6; DEC p. 1 |

Decisiones operativas de la fase inicial: reservar directorios con `.gitkeep`; aplicar UTF-8 y formato de `.editorconfig`; ignorar temporales/secretos y conservar PDF/wrapper/lockfiles. No crear `.env.example` sin nombres confirmados. La prohibición de commit/push correspondía al encargo anterior y quedó sustituida por la autorización expresa del cierre definitivo. No inicializar proyectos, ejecutar contenedores ni editar Figma/PDF en este cierre.

## Contradicciones y decisiones por resolver

| ID | Evidencia y problema | Tratamiento y aprobación necesaria |
|---|---|---|
| D01 | HU p. 1 V11 indica catálogo tras acceso general; HU pp. 3, 7, 13–14 y API p. 5 dicen inicio/perfil | V11 tiene prioridad documental; dejar catálogo como objetivo actual y verificar navegación en prototipo antes de congelar contrato. No cambiar Figma en este encargo |
| D02 | FIG p. 1 e INF p. 1 registraron 133/149; el inventario MCP del 25-11 contó 125/149; el propietario confirma ahora 156/167 y 2.600 acciones | Conservar los cortes históricos con su criterio. Usar 323 como inventario informado vigente y no presentar la muestra de 15 nodos como recuento o reproducción completa |
| D03 | API pp. 1, 5–6 y BD p. 4 dejan JWT o sesión/CSRF abierto; BD p. 1 deja provisión admin pendiente | Aprobar autenticación, almacenamiento, expiración/revocación, CSRF/CORS y provisión segura. Bloquea implementación de identidad, no esta documentación |
| D04 | BD pp. 1, 4, 6 propone JOINED Usuario/Estudiante/Docente; HU p. 5 permite solicitar rol a una cuenta existente; API p. 3 dice apuntes autenticados y p. 7 estudiante dueño | Resolver promoción/múltiples capacidades, apuntes de docentes y representación admin. Los subtipos hermanos no bastan por sí solos para acumular roles. Conservar JOINED sin migrarlo hasta aprobación |
| D05 | OF pp. 13–15 exige docente actuando en nombre del estudiante, eliminación y restauración; API p. 8 no define ruta para esa acción ni recuperación de apunte | Cerrar recurso, permisos por curso, actor/dueño y endpoints. No reemplazarlo por CRUD admin ni falsificar evidencia |
| D06 | HU p. 5 marca cursos Must, p. 6 personalización de curso Should; restauración HU28 Should frente a obligación OF pp. 13–14 | Mantener historias y priorización original; mínimo oficial no es opcional. Cursos/acción docente/restauración quedan en puerta U3 aunque ampliaciones sean Should |
| D07 | FIG pp. 3–4 guarda apuntes móvil pendientes y avisos escritorio; FIG p. 1 no presume F13/F14 completos; OF pp. 10–11 exige CRUD y responsive | Inventario no contiene F13/F14 superiores; no inferir ausencia total de capacidades. Completar/revisar recorrido básico de apuntes y CRUD docente; no aceptar aviso como cumplimiento |
| D08 | HU p. 1 registra tarjeta Córnea→explorador general y exige selección específica; FIG p. 1 registra patologías/cabecera/scroll/login pendientes | Verificar y corregir en un futuro encargo de diseño/implementación; textos deben distinguir patologías propias y generales. No afirmar revisión educativa concluida |
| D09 | BD pp. 1, 6–7: ER físico sin aprobar; documento docente 1:N o 1:1; categoría catálogo/tabla abierta; pregunta pertenece a actividad o evaluación | Aprobar PK/FK/tipos/índices/cascadas, cardinalidades y restricciones. Concretar unicidad de actividad, puntajes, longitudes y políticas antes de migrar |
| D10 | API p. 8 agrupa PUT/DELETE preguntas sin ID individual; resultados solo GET aunque menciona corrección; API pp. 6–7 usa POST intentos sin ciclo explícito | Cerrar contratos de pregunta, inicio/respuesta/entrega de intento, revisión escrita e historial docente; documentar DTO/códigos. No inventar rutas definitivas |
| D11 | OF pp. 6, 14 exige auditoría e historial de quién cambió qué; BD p. 5 prevé RegistroCambio, sin contenido definitivo | Diseñar historial real; Spring Data Auditing con última modificación por sí solo no demuestra cambios anteriores. Fijar retención y acceso; Envers opcional individual |
| D12 | OF pp. 13–14 exige transacciones y fallo NoSQL controlado; BD p. 7 separa eventos Mongo de SQL | Definir consistencia y política de publicación/reintento de eventos; no prometer rollback común entre motores ni guardar datos sensibles |
| D13 | OF p. 16 anuncia 20 minutos individual; los bloques listan 5 +8–10 +5 +10 minutos, más preguntas | Consultar duración real al docente antes de defensa; no reducir unilateralmente bloques evaluados |
| D14 | Contexto del encargo dice Ingeniería en Informática; OF pp. 1, 3 dice Técnico en Programación | Mantener asignatura sin inventar carrera en portada final; confirmar identificación académica antes del informe |
| D15 | INF p. 8 conserva tres referencias APA y p. 7 benchmark; INF p. 1 indica verificar fuentes; OF p. 10 exige análisis completo | La sesión leyó referencias, no comprobó sus publicaciones ni productos en línea. Verificar fuentes, matriz comparativa, fichas, empatía y journey; no presentarlos como investigación terminada |

## Riesgos de ejecución

1. Alcance: 37 HU y 22 entidades exceden los mínimos individuales. Desarrollar por incrementos, sin quitar funciones acordadas; cualquier reducción funcional requiere decisión explícita.
2. Activo 3D: hay dos GLB candidatos inspeccionados fuera de Git, pero no hay ANATOMIX Eye V1 construido ni aceptado. Bloquea demostrar selección real, no preparar datos/contratos revisables.
3. Seguridad: demos de rol y archivos de muestra no son autenticación. Privacidad escolar y comprobantes requieren datos mínimos, acceso/retención y almacenamiento privado.
4. Evidencia académica: las cuotas de bitácora por parte y tres semanas de historial no pueden reconstruirse con registros inventados. El primer commit de preparación no acredita tres semanas de desarrollo; no se puede afirmar cumplimiento histórico.
5. Herramientas: Python no ejecutable y Poppler ausente en PATH. Se resolvió la lectura con PDF.js/canvas aislados; el validador Python oficial de skills no pudo ejecutarse. La validación alternativa de estructura no es una prueba conductual de agentes.

## Puertas pendientes

Antes de programar cada flujo: concretar columnas, rutas y políticas de ER/API conforme DEC p. 1; el enfoque de identidad/roles ya está aprobado. Antes de declarar selección 3D terminada: construir y aceptar ANATOMIX Eye V1 con revisión anatómica, derechos y pruebas reales. Antes de entrega: revisión de prototipo faltante, obligaciones académicas y pruebas del producto. Ninguna aprobación de detalle se presume por el paso del tiempo o por existir este documento.

## Práctica unificada del curso — decisión funcional (Prompt 049)

| Tema | Decisión implementada | Alcance y compatibilidad |
|---|---|---|
| Gestión docente vs. experiencia estudiantil | El docente sigue creando, reutilizando, ordenando y desvinculando `Actividad` individuales en `curso_actividad`, mientras que el estudiante visualiza y resuelve todas las actividades de práctica del curso como una **única práctica integrada** (`Práctica del curso`). | El examen final (`EXAMEN_CURSO`) permanece totalmente separado con sus propias reglas de tiempo, intentos y aprobación mínima. |
| Agregación y ordenamiento | Se agregan las preguntas válidas de las actividades activas de práctica vinculadas al curso (`modo != EXAMEN_CURSO`, excluyendo eliminadas y borradores sin preguntas), ordenadas de forma determinística por `(curso_actividad.orden ASC, curso_actividad.agregado_en ASC, pregunta.orden ASC)`. | Soporta en flujo continuo `ALTERNATIVAS` (selección única y múltiple) y `VERDADERO_FALSO`. |
| Persistencia e instantánea por intento | Migración Flyway V13 introduce `intento_practica_curso`, `respuesta_practica_curso` y `respuesta_practica_curso_opcion`. Al iniciar un intento se fijan (`snapshot`) las preguntas y su `orden_global` para ese intento. | Ediciones, reordenamientos o desvinculaciones docentes posteriores no rompen intentos en curso ni alteran puntajes históricos; los intentos nuevos reflejan la configuración vigente. |
| Puntuación global y progreso compartido | Puntaje global calculado en servidor sobre el total real de puntos del intento (`SUM(puntos_obtenidos) / SUM(puntos_maximos)`), no promedio simple de porcentajes. El progreso del curso (`InscripcionCursoServiceImpl` y `EstudianteDocenteServiceImpl`) considera `practica_unificada` (1 si tiene preguntas válidas) + `examen_final` (1 si está configurado y con preguntas). | Los intentos individuales históricos en `intento_actividad` se conservan sin borrado y se muestran como respaldo previo; no marcan falsamente como completada la práctica unificada. |
| Sanitización de apuntes enriquecidos | `SanitizadorApunteHtml` (backend) y `sanitizarHtmlApunte.ts` (frontend) aplican lista blanca estricta (`p, br, strong, b, em, i, u, ul, ol, li, h2, h3, h4`), sin atributos, descartando scripts/estilos y preservando compatibilidad con apuntes previos en texto plano. | Cumple prevención XSS tanto al guardar como al renderizar. |
