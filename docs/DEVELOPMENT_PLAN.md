# Plan de desarrollo por fases

## Secuencia vigente tras aprobar el espacio docente · 27-11-2026

La base técnica, identidad, solicitud docente, CRUD de actividades, portada/login/registro/catálogo y una vista previa del explorador ya existen en el árbol local. El siguiente camino corto al MVP reutiliza ese trabajo y no reinicia P0/P1:

1. Espacio docente y estados de acceso: shell Desktop First, Vista general/Mi solicitud para autenticados elegibles y módulos bloqueados sin filtrar datos.
2. Solicitud integrada: reutilizar endpoints actuales, consultar todos los estados y cerrar el contrato de corrección/reenvío y comprobantes.
3. CRUD de cursos y papelera: cerrar DTO/ER, migración, propiedad, baja lógica y restauración; obligación de Unidad 3 según OF pp. 13–15.
4. Integrar el CRUD de actividades existente al nuevo shell sin cambiar sus reglas de negocio.
5. Estudiantes e inscripciones de cursos propios.
6. Refinamiento del explorador 3D según sus bloqueos anatómicos y de licencia.
7. Adaptación móvil obligatoria y cierre académico con pruebas 360/768/1280.

Esta secuencia es de planificación; Prompt 026A no autoriza implementación. Los apartados históricos inferiores conservan trazabilidad, pero sus afirmaciones de «sin proyectos» o «próximo incremento base» quedaron superadas por el estado real descrito en [PROJECT_STATUS](PROJECT_STATUS.md).

## Cierre histórico de planificación posterior a la aprobación P1

El estudiante aprobó los enfoques principales de identidad, herencia, ficha asignada, PostgreSQL/MongoDB/Flyway, retorno al catálogo, Three.js/R3F/Drei, [ANATOMIX Eye V1](ANATOMIX_EYE_V1_STRATEGY.md) y WebXR posterior al MVP. [TECHNICAL_CONSISTENCY](TECHNICAL_CONSISTENCY.md) verifica el encaje de los flujos académicos con los ocho casos oficiales. Dos GLB se [inspeccionaron](ASSET_3D_EVALUATION.md); ninguno cumple todavía la aceptación visual/anatómica ni se probó en móvil físico. El próximo encargo puede iniciar implementación **por incrementos**, cerrando antes de cada flujo sus columnas/rutas/políticas concretas. La sección «Estado tras propuesta P1» inferior es histórica y queda superada en lo relativo a aprobación y existencia de candidatos.

Secuencia sugerida: (1) base técnica, identidad/catálogo y contrato ejecutable de sesión; iniciar en paralelo el contrato genérico del visor y la preparación reproducible de Eye V1; (2) construir y aceptar el activo antes de afirmar selección 3D real, junto al explorador protegido; (3) CRUD docente de actividad + mini actividad estudiantil con pruebas de permisos a 360/768/1280; (4) apuntes/cursos/ficha asignada, historial, Mongo y Compose; (5) pruebas, informe y defensa. El explorador es el núcleo educativo, pero sus modos dependen de geometría y revisión reales. Los hitos de prototipo pendiente se revisan durante su incremento: navegación poslogin, córnea/iris y patologías, cabecera/scroll, apuntes móvil, CRUD docente móvil y ficha asignada. No se editó Figma ni se reconcilió la diferencia 282/274.

## Estado histórico tras propuesta P1, antes de aprobación

En el corte P1 se entregaron borradores revisables de [identidad](IDENTITY_AND_SECURITY.md), [ER](ER_PHYSICAL.md), [API](API_CONTRACTS.md) y [activo 3D](ASSET_3D_REQUIREMENTS.md). Entonces faltaban aprobación y GLB. La actualización al inicio de este archivo registra la aprobación posterior y los candidatos inspeccionados. Las fichas de usuario, fuentes APA, benchmark y comparación de SGBD de P1.1/P1.3 siguen pendientes como entregables académicos.

25-11-2026. Este archivo planifica trabajo futuro; no autoriza comenzarlo durante la fase 0 ni acredita tareas ejecutadas. Se usa la skill `superpowers:writing-plans` para ordenar dependencias y criterios; el detalle de archivos y firmas se concretará por funcionalidad una vez aprobados ER/contratos. Base: [requisitos](REQUIREMENTS.md), [arquitectura](ARCHITECTURE.md), DEC p. 1 y OF pp. 10–17.

Objetivo: entregar un núcleo usable de exploración del ojo y actividades educativas, con CRUD docente y flujo estudiantil verificables, y evolucionarlo a U3 sin postergar las obligaciones de la rúbrica. No fijar fechas académicas que no constan en las fuentes.

## P0 · Preparación documental actual

- [x] Revisar entorno, siete PDF y diez skills locales.
- [x] Consultar Figma en lectura e identificar límites de evidencia.
- [x] Preparar AGENTS, documentación técnica, README y archivos base.
- [x] Reservar directorios sin generar proyectos.
- [x] Obtener aprobación de enfoques P1: sesión, identidad/herencia, ficha delegada, bases/Flyway y navegación; detalles de ER/API siguen abiertos.

Salida: documentación revisable, con validaciones en PROJECT_STATUS. No equivale a un MVP ni a cerrar la auditoría de Figma.

## P1 · Cierre del diseño técnico y académico

Responsable de desarrollo: estudiante con apoyo de IA; decisiones funcionales y aprobación: estudiante, consultando al docente cuando afecten rúbrica.

| Tarea | Entregable futuro | Aceptación y dependencia |
|---|---|---|
| P1.1 Revisar usuario/metodología | Fichas completas, empatía, journey y benchmark | Dos perfiles concretos; tres referencias académicas verificadas APA 7, tres soluciones comparadas; distinguir hipótesis de datos reales (O01/O12/O14) |
| P1.2 Resolver identidad | ADR de autenticación, provisión admin y transición docente | Login/registro/logout, CSRF/CORS, retorno interno único y JOINED compatibles; sin cuentas duplicadas por rol (D01/D03/D04) |
| P1.3 Diseñar datos físicos | ER con 22 entidades conceptuales trazadas; diagrama Mongo | PK/FK/tipos/índices/cascadas, exclusión de pregunta, unicidad, estados, auditoría y retención; comparación de 4 SGBD con pesos justificados; no marcarla hecha |
| P1.4 Cerrar contratos | OpenAPI y tabla de rutas UI/controlador/servicio/vista/rol | DTO, filtros/páginas, errores, propiedad; acción docente en nombre del estudiante; preguntas, entrega de intentos, restauración e historial propios definidos |
| P1.5 Resolver dependencias 3D | Dos candidatos inspeccionados y estrategia Eye V1; futuro mapa final meshKey→estructura | Construir y validar el híbrido de forma condicionada, con fuente por pieza, anatomía y rendimiento móvil; el mapa actual es propuesta, sin mallas definitivas |
| P1.6 Revisar prototipo pendiente | Lista de cobertura y decisiones visuales | CRUD docente móvil completo, apuntes móvil, retorno login, cabecera/scroll y córnea; inspección y navegación reportadas con alcance exacto; ediciones de Figma en otro encargo |

Puerta: ER físico y contratos aprobados según DEC p. 1, decisiones de identidad resueltas y evidencia del recurso 3D. Si solo una parte está bloqueada, continuar tareas independientes, sin implementar el contrato que falta. El inventario actual de Figma no equivale a aprobación de todos sus recorridos.

## P2 · MVP v1 y Unidad 2

Implementar tareas en orden, con pruebas pertinentes a cada entrega. Mantener la exploración 3D visible desde el primer incremento funcional después de identidad; no sustituirla por un CRUD genérico.

| Tarea | Archivos/áreas futuras | Criterio de aceptación |
|---|---|---|
| P2.1 Base e identidad | backend/pom.xml, mvnw.cmd, capas; frontend/package.json, router y auth | Proyectos generados solo en fase posterior; versiones compatibles fijadas; registro/login/logout reales y roles de origen persistido; pruebas de escalamiento/401/403 y retorno contextual |
| P2.2 Catálogo y ojo protegido | backend: modelos/estructuras/recursos; frontend: features/anatomy; pipeline Eye V1 | Catálogo público; GLB y fichas devuelven 401 sin sesión; construir/revisar activo Eye V1 y manifiesto genérico antes de aceptar selección; ojo cargado con error/carga, rotar/zoom/restablecer, selección por malla y por lista; no requiere WebXR (HU01–04/33–34) |
| P2.3 Contenido contextual | datos semilla y ficha educativa | Iris y estructuras disponibles correctamente vinculadas; córnea seleccionable; distinguir patologías propias y generales; modal con foco/cierre/scroll; validar teclado/táctil |
| P2.4 Actividades docentes | backend: actividad/pregunta/opciones; frontend: features/teacher y activities | Crear borrador, detalle completo, búsqueda/filtros/paginación/orden, editar, publicar/retirar y confirmar baja lógica; propiedad y unicidad; 360/768/1280 px; CRUD docente diferenciado de admin (HU10–14/30) |
| P2.5 Uso estudiantil | intentos/respuestas y UI de actividad | Tres preguntas iniciales de cuatro alternativas; intento de usuario autenticado; evaluación y feedback en servidor; respuesta correcta no expuesta anticipadamente; actividad completa de principio a fin (HU07/36) |
| P2.6 Calidad y evidencia U2 | excepciones, DTO, formularios, consultas, tests y README | 404/500 propias; inválidos conservan entrada y muestran error junto al campo; ≥2 JPQL verificadas, listados Pageable sin N+1; semillas y arranque <5 min en instalación limpia |

Revisión de cada tarea: caso de aceptación, verificación de acceso/propiedad, errores y diff. Actualizar bitácora y documentación con resultados reales. No se prescriben commits en esta fase 0; durante el desarrollo futuro se usa historial auténtico conforme a O33.

Puerta U2: los diez casos de OF §4.4 (pp. 11–12) pasan; prototipo navegable por rol/dispositivo; criterios O01–O17 y O31–O35 cubiertos para la parte correspondiente. No marcar como completado por cantidad de pantallas ni cobertura de un único caso feliz. Preparar informe formal, no entregar estos Markdown como reemplazo del análisis.

## P3 · MVP v2 y Unidad 3

| Tarea | Entregable futuro | Criterio de aceptación |
|---|---|---|
| P3.1 Apuntes propios | CRUD y categoría opcional | Crear con título/texto sin categoría; buscar/filtrar/paginar; editar/eliminar propios; A no lee/edita B; mismo resultado en móvil (HU09/20; O19) |
| P3.2 Cursos y recursos por perfil | CRUD curso/materiales, inscripción, papelera | Docente dueño gestiona; estudiante accede solo con inscripción ACTIVA; acción docente en nombre del estudiante y restauración autorizada demostradas; no solo pantallas de administrador (O20) |
| P3.3 Práctica/examen/resultados | Configuración, intentos y revisión | Alternativa/imagen/texto según contrato, puntos válidos, cálculo backend, respuestas privadas y corrección manual auditada; persistencia de resultado propio; política de revisión definida (HU22–27) |
| P3.4 Persistencia avanzada | Validadores, auditoría, historial y concurrencia | ≥7 entidades propias, JOINED justificado, 1:N/N:M y asociación con atributos; ≥2 anotaciones personalizadas; cuatro campos de auditoría, historial de qué/quién/cuándo y @Version |
| P3.5 Consistencia | Servicios y pruebas de operación compuesta | `@Transactional`, readOnly y rollback explícito; fallo inducido no deja intentos/respuestas/progreso parciales; editar recurso concurrentemente informa conflicto |
| P3.6 Mongo y configuración | evento_exploracion, perfiles y Compose | Autenticación/índices/cifrado prod; caída Mongo informa error sin caída total; HikariCP razonado, ddl-auto validate; servicios levantan de forma reproducible; sin secretos |
| P3.7 Ampliaciones de contenido | Video y capas del modelo | Licencias y archivos comprobados; capas reversibles solo si mallas independientes; fallos sin bloquear lectura/actividad |
| P3.8 Verificación U3 | Suite, JaCoCo y evidencias | O18–O30 completos, ocho casos OF §5.7 (pp. 14–15) pasan, verify en verde y JaCoCo Service ≥50 %; Lighthouse ≥80 en ambas categorías móviles |

La restauración exigida por OF no se pospone por la etiqueta Should de HU28. El historial tampoco se da por cumplido solo con la fecha de última edición. Las pruebas de cliente aquí recomendadas complementan las obligaciones individuales, sin atribuir al profesor requisitos exclusivos de dúo/trío.

## P4 · Validación y defensa

- [ ] Probar con al menos tres personas reales: tareas, SUS, hallazgos y cambios; no simular participantes.
- [ ] Verificar la metodología con una medición definida antes de recoger datos; no prometer mejora sin resultados.
- [ ] Preparar informe individual de 10–15 páginas sin anexos, con formato OF p. 17 y bitácora auténtica por parte.
- [ ] Comprobar instalación limpia, datos sintéticos por rol y ZIP sin dependencias/compilados.
- [ ] Preparar diapositivas y video ≤3 minutos; entregar material 48 horas antes; resolver con docente la discrepancia de duración de la defensa (D13).
- [ ] Crear etiquetas v0.1/v0.2/v1.0 en sus entregas y dar acceso al profesor cuando se autoricen esas acciones; jamás fabricar historial.

## Después del núcleo estable

WebXR: experimento separado, solo con hardware/navegador compatibles, sin bloquear el visor normal. MediaPipe y unidades anatómicas adicionales requieren alcance propio. No iniciar su desarrollo por el simple hecho de figurar en un prototipo.

## Focos de revisión

Priorizar cinco fallos: escalamiento de rol en registro; recurso ajeno por ID; GLB/preguntas servidos sin sesión; puntaje calculado en cliente o clave expuesta; operación compuesta parcialmente guardada. Sus casos están asignados a P2.1/P2.2/P2.4/P2.5/P3.5 y a la estrategia de pruebas. Verificar aparte el CRUD móvil para no sustituirlo por un aviso de escritorio.
