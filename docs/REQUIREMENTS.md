# Requisitos y trazabilidad

## Aprobaciones posteriores a V11 y estado actual

El 25-11-2026 el estudiante aprobó sesión/CSRF/BCrypt, identidad permanente con roles/perfiles, `JOINED` en recursos educativos, ficha docente asignada, PostgreSQL/MongoDB/Flyway, catálogo poslogin con retorno contextual seguro y WebXR después del MVP. También aprobó `ANATOMIX_EYE_V1_STRATEGY.md` *(archivo histórico en `ANATOMIX-ARCHIVE`; paquete vigente en [EYE_V1_DISTRIBUTION.md](EYE_V1_DISTRIBUTION.md))* como estrategia híbrida condicional, con Three.js/R3F/Drei y visor reutilizable por órgano. Son **decisiones de proyecto posteriores a los PDF**; no modifican las obligaciones oficiales ni prueban funciones implementadas. `TECHNICAL_CONSISTENCY.md` *(archivo histórico en `ANATOMIX-ARCHIVE`)* vincula los ocho casos del profesor con rutas, entidades y pruebas futuras. Hay dos GLB candidatos inspeccionados (`ASSET_3D_EVALUATION.md`, *archivo histórico en `ANATOMIX-ARCHIVE`*), pero ninguno estaba aceptado en esa fecha como activo final. Los límites, políticas y rutas abiertas siguen marcados como propuestas en los documentos P1. La sección «Complemento P1» siguiente conserva el estado histórico previo a esta aprobación.

> [!NOTE]
> Para el estado de cumplimiento vigente definitivo de cierre EVA3 (14-12-2026 · Prompt 083 · `Flyway V1–V28`, `115` pruebas backend, `237` pruebas frontend, JaCoCo `82,46 %` instrucciones / `84,34 %` líneas en servicios y matriz completa de trazabilidad), consultar [EVA3_VALIDATION.md](EVA3_VALIDATION.md). Las anotaciones de «pendiente» o «sin implementar» en las tablas siguientes corresponden al corte histórico de fase 0 (`25-11-2026`) y se conservan como trazabilidad documental.

## Complemento histórico P1, antes de aprobación

En el corte P1, los requisitos oficiales O18–O30 se detallaron como **propuesta de diseño** en `IDENTITY_AND_SECURITY.md` *(archivo histórico en `ANATOMIX-ARCHIVE`)*, [ER físico](ER_PHYSICAL.md) y [API](API_CONTRACTS.md). O20 se propuso cubrir con ficha asignada a un estudiante inscrito: docente actor, estudiante titular, CRUD y restauración, sin suplantación. Entonces no había GLB; la aprobación posterior y los candidatos inspeccionados constan al inicio de este archivo. La entidad es decisión de proyecto posterior, no texto literal del profesor. Ningún criterio de implementación o prueba de U2/U3 cambia de estado por existir los documentos.

Revisión: 25-11-2026. Estado: extraído y planificado; ninguna función se considera implementada. Las páginas citadas son físicas, desde 1, aunque los anexos reinicien su numeración impresa.

## Fuentes leídas íntegramente *(documentos originales archivados en `ANATOMIX-ARCHIVE/docs/`)*

| Clave | PDF original | Páginas analizadas |
|---|---|---|
| OF | `Proyecto_EdTech_Requerimientos_y_Especificaciones.pdf` | 1–21 |
| HU | `ANATOMIX_01_Historias_de_Usuario_v11.pdf` | 1–15 |
| BD | `ANATOMIX_02_Modelo_Base_de_Datos_v11.pdf` | 1–7 |
| API | `ANATOMIX_03_Arquitectura_y_API_REST_v11.pdf` | 1–9 |
| FIG | `ANATOMIX_04_Mapa_Figma_Escritorio_y_Movil_v11.pdf` | 1–15 |
| INF | `ANATOMIX_05_Informe_General_v11.pdf` | 1–9 |
| DEC | `ANATOMIX_06_Registro_Decisiones_y_Plan_v11.pdf` | 1–3 |

Total: 79 páginas. OF prevalece; V11 sustituye los pasajes incompatibles de sus anexos V10/V9. Figma orienta la apariencia y no sustituye requisitos ni evidencia de implementación. Los hash originales se conservan en `evidence/pdf-manifest.json` *(archivo histórico en `ANATOMIX-ARCHIVE/docs/evidence/`)*.

## Clasificación

- **Obligatorio oficial (O):** exigencia académica aplicable al proyecto individual.
- **Decisión de proyecto (D):** regla conservada en V11, aunque el profesor no la imponga.
- **Propuesta (P):** solución técnica o detalle todavía por cerrar.
- **Experimental (E):** WebXR; no bloquea MVP. MediaPipe queda fuera del MVP.
- **Pendiente:** falta evidencia, diseño final, aprobación o implementación. Una prioridad Must de proyecto no convierte una propuesta en requisito del profesor.

## Matriz de obligaciones oficiales

Fases del plan: P1 cierre previo; P2 MVP/U2; P3 persistencia/U3; P4 validación/defensa. Evidencias siguientes son futuras, salvo los documentos de fase 0.

| ID | Requisito obligatorio | Fuente | Fase y evidencia de aceptación |
|---|---|---|---|
| O01 | Resolver un dolor concreto, declarar metodología e indicador de mejora; evitar CRUD genérico | OF pp. 3–4, 10 | P1: perfiles y metodología; P4: medición real |
| O02 | Un módulo de innovación con CRUD docente completo y uso estudiantil; roles Estudiante y Docente | OF pp. 4, 6, 11 | P2: actividad vinculada al ojo; CRUD y flujo E2E |
| O03 | Java ≥17, Spring Boot 3.x, Maven/Gradle, Git/GitHub, JPA/Hibernate, PostgreSQL/MySQL, Bean Validation y Tailwind/Bootstrap | OF pp. 4–5 | P2: stack del proyecto compatible |
| O04 | SPA en monorepo backend/frontend; componentes/router, React Hook Form, OpenAPI/springdoc y DTO JSON | OF p. 5 | P2: contratos y formularios conectados a Spring |
| O05 | Controller → Service interfaz/implementación → Repository; negocio exclusivamente en Spring; DTO separado | OF pp. 5, 11–12 | P2: revisión de capas y pruebas de servicio |
| O06 | Buscar, filtrar, paginar, ordenar, detalle completo, confirmar eliminación y notificar cada acción | OF p. 11 | P2: CRUD docente y actualización inmediata |
| O07 | Obligatorios, formatos, duplicados y estados coherentes; borradores no visibles al estudiante | OF p. 11 | P2: casos válidos/invalidación y restricciones BD |
| O08 | Validación cliente/servidor, errores junto al campo y conservar lo escrito | OF pp. 5, 11–12 | P2: pruebas de formularios y API |
| O09 | `@RestControllerAdvice`, `ProblemDetail`, 404 y 500 propias | OF pp. 5, 11–12 | P2: casos de error HTTP y router |
| O10 | Consultas derivadas, ≥2 JPQL `@Query`, `Pageable` en todos los listados, sin N+1 | OF pp. 11–12, 21 | P2: consultas verificadas y evidencia SQL |
| O11 | Mobile-first a 360/768/1280 px; sin scroll horizontal; Lighthouse móvil ≥80 accesibilidad y buenas prácticas | OF pp. 6, 11–12 | P2: capturas y reportes reales |
| O12 | Dos fichas completas de perfiles; mapa de empatía y journey del usuario principal | OF pp. 6, 10, 20 | P1: fichas y mapas; entrevistas opcionales, sin inventarlas |
| O13 | ≥15 historias Dado/Cuando/Entonces con perfil, RNF medibles y MoSCoW | OF pp. 6, 10 | P1: 37 HU conservadas abajo y RNF; revisar aceptación |
| O14 | ≥3 fuentes académicas APA 7, benchmark de ≥3 soluciones y diferencia concreta | OF p. 10 | P1: verificar bibliografía y comparación; aún pendiente |
| O15 | Clases del dominio, diagrama de capas MVC y tabla URL/método/controlador/vista/rol | OF p. 10 | P1/P2: completar diagramas y vincular rutas a código futuro |
| O16 | Prototipo navegable móvil/escritorio, mínimo individual 10 pantallas y flujos de login, registro, panel por rol y CRUD/uso | OF pp. 6, 10 | P1: comprobar recorridos completos, no solo contar frames |
| O17 | Datos semilla y README que permita ejecutar en <5 minutos | OF pp. 11, 17, 21 | P2: instalación limpia y cuentas sintéticas por rol |
| O18 | Desde U3: Spring Security, BCrypt, rutas/métodos por rol; JWT expirable o sesión/CSRF; CORS restringido | OF pp. 4–5, 13 | P2 por decisión de proyecto/P3: probar 401/403 y logout |
| O19 | Estudiante: CRUD propio con propiedad validada en servicio | OF pp. 13–15 | P3: apuntes A/B y 403 al cambiar ID |
| O20 | Docente: CRUD cursos/recursos, actuar en nombre de estudiante, ver registros de sus cursos; baja lógica/restauración | OF pp. 13–15 | P3: crear, editar, eliminar y restaurar con actor/dueño distintos |
| O21 | Matriz ponderada ≥4 SGBD, 2 SQL y 2 NoSQL, aplicada al proyecto | OF pp. 13, 15 | P1/P3: decisión justificada por tipo de dato |
| O22 | Perfiles dev/test/prod, secretos por entorno, HikariCP justificado y `ddl-auto: validate` en prod | OF p. 13 | P3: configuración revisada y conexiones reales |
| O23 | ≥1 colección NoSQL, autenticación, índices y cifrado en prod; caída informada sin caída total | OF pp. 6, 13–14 | P3: evento_exploracion y fallo controlado |
| O24 | Docker Compose: ambas BD con un comando y SPA/backend reproducibles | OF pp. 5, 7, 13, 21 | P3: arranque local; prohibido ejecutarlo en fase 0 |
| O25 | ≥7 entidades JPA propias, ≥1 jerarquía justificada; relaciones 1:N y N:M, asociación con atributos y cascadas justificadas | OF pp. 6, 14 | P1/P3: ER físico; base conceptual de 22 entidades, JOINED |
| O26 | Diagramas relacional y NoSQL | OF p. 14 | P1/P3: diagramas aprobados; no hay esquema físico cerrado |
| O27 | ≥2 validadores con anotación propia, Bean Validation en entidades/DTO y messages.properties en español | OF pp. 6, 14 | P3: casos válidos/invalidación en API y formulario |
| O28 | CreatedBy/Date y LastModifiedBy/Date con AuditorAware; historial docente/admin de quién cambió qué/cuándo | OF pp. 6, 14–15 | P3: historial persistente y autorizado |
| O29 | Transacciones en servicios, lecturas readOnly, rollback explícito y prueba de operación compuesta | OF p. 14 | P3: fallo inducido deja cero escritura parcial |
| O30 | `@Version` en recurso principal; pruebas y JaCoCo ≥50 % en Service; verify en verde | OF pp. 6, 14–15 | P3: reporte real y compilación/verificación con wrapper |
| O31 | AGENTS, Javadoc en servicios/controladores, README, código explicable, sin muertos/secretos | OF pp. 8, 12 | Fase 0/P2: AGENTS creado; código aún no existe |
| O32 | Bitácora: ≥10 usos relevantes por parte y ≥3 errores IA detectados/corregidos; declarar skills y efecto | OF pp. 8, 19 | Continuo: registros auténticos; esta sesión no acredita cuotas completas |
| O33 | Conventional Commits distribuidos en ≥3 semanas por parte | OF p. 8 | Continuo: historial real; primer commit de preparación autorizado en el cierre definitivo; no fabricar distribución histórica |
| O34 | Informe individual 10–15 páginas sin anexos, portada IPSS, índice, introducción/desarrollo/conclusión, APA 7, capturas y explicación por archivo | OF pp. 7, 10, 12, 15, 17 | P2/P3: Word/PDF Arial 12, 1,15, justificado y numerado |
| O35 | Entrega informe + ZIP sin target/build/node_modules + GitHub accesible; etiquetas v0.1/U2, v0.2/U3, v1.0/examen | OF pp. 16–17 | P2–P4: publicar únicamente cuando se autorice |
| O36 | Defensa con 3 usuarios reales, SUS, hallazgos/cambios, diapositivas y video ≤3 min; entregables 48 h antes | OF pp. 7, 16 | P4: evidencias y consentimiento apropiado; sin resultados actuales |

Para individual son opcionales las migraciones (Flyway), IA dentro del producto y despliegue público. Testcontainers, Envers, SSE/WebSocket y CI de trío no se presentan como mínimos individuales (OF pp. 6–7). Pruebas del cliente se recomiendan aquí; OF p. 5 las agrega explícitamente para dúo/trío.

## Evaluación

U2 vale 20 % de la nota final: cinco indicadores de 20 puntos cada uno (OF pp. 3, 12): funcionalidad, calidad del código, MVC, integración/datos e informe. U3 vale 30 %: CRUD estudiante 15, CRUD docente 15, organización/transacciones 15, análisis SGBD 12, conexiones 12, modelo 13, validación/auditoría 12 e informe 6 (OF p. 15). Exigencia: 60 % para 4,0 (OF p. 3). No hay nota o cumplimiento medido en esta fase.

OF p. 12 describe para U2 niveles Bajo (<59 %), Medio (60 %), Alto (80 %) y Sobresaliente (100 %). OF p. 15 presenta para U3 Bajo (<59 %), Medio (60–69 %), Alto (70–89 %) y Sobresaliente (90–100 %). Se conservan los valores de la fuente sin completar por cuenta propia sus intervalos no explicitados.

## Historias de proyecto conservadas

Todas están pendientes de implementación. Esta tabla resume criterios de los PDF; no sustituye sus enunciados Dado/Cuando/Entonces. Las correcciones V11 prevalecen. La asignación por fase es una propuesta de orden, sin eliminar historias.

| HU | Perfil | Prioridad | Criterio observable resumido | Fuente | Fase |
|---|---|---|---|---|---|
| 01 | Visitante | Must | Catálogo público con ojo y futuros; explorar exige cuenta | HU p. 4 | P2 |
| 02 | Autenticado | Must | Rotar, zoom y restablecer el ojo sin perder escena | HU p. 4 | P2 |
| 03 | Autenticado | Must | Malla/lista selecciona estructura correcta y resalta | HU pp. 1, 4 | P2 |
| 04 | Autenticado | Must | Ficha contextual, función/datos/enfermedades, cierre y scroll | HU pp. 1, 4 | P2 |
| 05 | Autenticado | Should | Capas/separación solo si piezas compatibles; reversible | HU p. 4 | P3 |
| 06 | Autenticado | Should | Video autorizado y retorno a contexto | HU p. 4 | P3 |
| 07 | Autenticado | Must | Tres preguntas, cuatro alternativas, feedback e intento propio | HU p. 4 | P2 |
| 08 | Visitante | Must | Login/registro compartidos; retorno único a catálogo/ojo/actividad | HU pp. 1, 3 | P2 |
| 09 | Estudiante | Must | CRUD apuntes propios; categoría opcional, búsqueda/filtro | HU p. 3 | P3 |
| 10 | Docente aprobado | Must | Crear actividad válida como borrador | HU pp. 1, 5 | P2 |
| 11 | Docente aprobado | Must | Buscar, filtrar y paginar sus actividades en móvil/escritorio | HU pp. 1, 3 | P2 |
| 12 | Docente dueño | Must | Editar y reflejar cambios en detalle/listado | HU pp. 1, 5 | P2 |
| 13 | Docente dueño | Must | Confirmar baja lógica; cancelar no cambia datos | HU pp. 1, 5 | P2 |
| 14 | Docente aprobado | Must | Publicar/retirar, sin exposición anónima ni clave correcta | HU pp. 1, 5 | P2 |
| 15 | Docente dueño | Must | CRUD cursos con permisos y recuperación | HU pp. 1, 5 | P3 |
| 16 | Registrado | Must | Solicitud docente con comprobante; sigue pendiente hasta revisión | HU p. 5 | P2 |
| 17 | Administrador | Must | Consultar solicitud/comprobante privado y acciones | HU p. 5 | P2 |
| 18 | Administrador | Must | Decisión auditada; habilita docencia solo al aprobar | HU p. 5 | P2 |
| 19 | Autenticado | Should | Perfil, contraseña, privacidad y preferencia de email | HU pp. 5–6 | P3 |
| 20 | Estudiante | Must | Clasificar o quitar categoría; nota libre válida | HU pp. 3, 8 | P3 |
| 21 | Docente | Should | Registrar/editar/dar de baja video válido vinculado | HU p. 6 | P3 |
| 22 | Docente | Should | Curso privado con duración, anatomía e invitación | HU p. 6 | P3 |
| 23 | Estudiante | Should | Código válido crea inscripción, sin eludir sesión | HU p. 6 | P3 |
| 24 | Inscrito/docente | Should | Configurar/responder práctica privada con feedback | HU p. 6 | P3 |
| 25 | Docente | Should | Examen con alternativas/imagen/texto y puntos válidos | HU p. 6 | P3 |
| 26 | Inscrito | Should | Entregar examen; servidor calcula y conserva intento | HU pp. 1, 6 | P3 |
| 27 | Docente | Should | Resultado individual y corrección pendiente; revisión según política | HU pp. 1, 6 | P3 |
| 28 | Docente | Should | Restaurar dentro del plazo aprobado, sin reiniciar fecha original | HU p. 6 | P3 |
| 29 | Usuario/visitante | Must | 404/500/504 comprensibles con salida o reintento | HU p. 7 | P2 |
| 30 | Usuario/visitante | Must | Permisos reales y CRUD obligatorio a 360/768/1280 | HU pp. 1, 4, 13 | P2/P3 |
| 31 | Autenticado | Could/E | VR informa compatibilidad; visor normal siempre disponible | HU p. 7 | Después de MVP |
| 32 | Docente | Must | Consultar actor y fecha del cambio, con historial real | HU p. 7 | P3 |
| 33 | Visitante | Must | Bloqueo con login/registro/cancelar/X antes del ojo | HU p. 7 | P2 |
| 34 | Visitante/usuario | Must | Contexto único catálogo/ojo/actividad tras autenticar | HU pp. 1, 7 | P2 |
| 35 | Autenticado | Must | Cancelar conserva sesión; confirmar invalida y limpia roles/contexto | HU pp. 1, 7 | P2 |
| 36 | Autenticado | Must | Preguntas e intentos requieren cuenta incluso por URL directa | HU p. 7 | P2 |
| 37 | Estudiante | Must | Curso requiere sesión e inscripción válida | HU p. 7 | P3 |

## Requisitos no funcionales del proyecto

HU p. 15 conserva RNF01–RNF10: responsive 360/768/1280; Lighthouse móvil ≥80 en ambas categorías; teclado/foco/modales etiquetados; 401/403 reales; puntajes en backend sin clave anticipada; JaCoCo ≥50 % en servicios; fallos claros sin pérdida de datos; verificación tamaño/licencia/MIME/origen de archivos; aprobación docente; e intentos identificados incluso en actividad publicada. Su prueba se detalla en `TESTING_STRATEGY.md` *(archivo histórico en `ANATOMIX-ARCHIVE`)*. Los umbrales aún no se midieron en fase 0 (ver resultados actuales en [EVA3_VALIDATION.md](EVA3_VALIDATION.md)).

## Reglas y propuestas abiertas

BD pp. 1–7 conserva 22 entidades lógicas, una colección y JOINED; no acredita migraciones. API pp. 1–9 propone rutas REST que deben congelarse en OpenAPI. Se conservan apuntes de tema libre con categoría opcional, catálogo público y recursos protegidos; son decisiones del proyecto (HU pp. 3, 9, 15), no imposiciones del profesor.

El plazo de restauración, unicidad exacta de actividad, límites de archivos/textos, categorías definitivas, corrección escrita, preferencias y contratos incompletos siguen abiertos. No existe un valor numérico aprobado para reemplazarlos. Contradicciones y riesgos están en [DECISIONS](DECISIONS.md), incluida la acción docente en nombre del estudiante que todavía no tiene contrato suficiente.

## Delimitación de alcance EVA3 · 079.10.6.1

- **Actividades educativas independientes del explorador:** implementación parcial conservada en código y base de datos, pero su acceso estudiantil, refinamiento y validación definitiva quedan aplazados a una ampliación futura (`Próximamente` en el explorador; acceso directo e inicio de nuevos intentos bloqueados con `403 Forbidden`).
- **Alcance EVA3 activo e intacto:** exploración 3D del ojo humano (videos y herramientas 3D), **Mis apuntes** independiente (CRUD, papelera, editor y asociaciones anatómicas), biblioteca docente de actividades, cursos privados, práctica del curso (1 a 20 preguntas), examen final (20 preguntas), fichas de refuerzo, resultados históricos y administración.
- **Mejora futura documentada:** creación de apuntes directamente dentro del explorador 3D sin abandonar la escena.
