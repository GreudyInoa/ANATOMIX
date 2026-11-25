# Estrategia de pruebas

25-11-2026. Plan de verificación futura, basado en OF pp. 5–6, 11–15, 21; HU pp. 1, 15; API pp. 1, 9. Claves en [REQUIREMENTS](REQUIREMENTS.md). No hay aplicación ni suite ejecutable: los casos siguientes no se han ejecutado. Las comprobaciones documentales actuales están separadas en [PROJECT_STATUS](PROJECT_STATUS.md).

## Capas y herramientas previstas

| Nivel | Herramienta | Qué debe probar |
|---|---|---|
| Unidad backend | JUnit 5 y Mockito | Reglas de estados, propiedad, puntos, categorías, validadores y permisos de servicio |
| HTTP y seguridad | Pruebas Spring MVC/Security | DTO, Bean Validation, ProblemDetail, autenticación, rol, propietario e inscripción |
| Persistencia | Pruebas con PostgreSQL y MongoDB configurados para test | Restricciones reales, JOINED, JPQL, paginación, carga de relaciones, auditoría y rollback |
| Componentes | Vitest + React Testing Library | Formularios, estados, mensajes, teclado y modales desde comportamiento visible |
| E2E | Playwright en el repositorio futuro | Uso real por rol, CRUD, flujo estudiante y layouts 360/768/1280 |
| Exploración | Playwright MCP y comprobación manual | Navegación, capturas y observaciones acotadas; no genera por sí solo pruebas persistentes |
| Calidad | JaCoCo y Lighthouse móvil | Cobertura Service ≥50 %; accesibilidad y buenas prácticas ≥80 cada una |

Las pruebas de cliente son una elección recomendada para ANATOMIX; OF p. 5 las impone explícitamente a dúo/trío. Testcontainers puede aislar BD si conviene, pero no es una obligación del trabajo individual. No usar mocks o una BD en memoria como única evidencia de restricciones PostgreSQL ni de disponibilidad Mongo.

## Escenarios esenciales por área

| Área / requisito | Casos y resultado esperado | Fase |
|---|---|---|
| Registro y roles (HU08/16–18, O18) | Cuenta general no acepta privilegio inyectado; docente pendiente no gestiona; aprobación solo autorizada; admin demo no otorga rol | P2 |
| Sesión/contexto (HU34–35) | Acceso general/desde ojo/desde actividad retorna una vez al destino permitido; redirect externo rechazado; logout invalida; cancelar conserva | P2 |
| Recursos protegidos (RNF04/10) | GET GLB, estructuras/preguntas y POST intentos sin sesión: 401; ningún enlace estático público evade control | P2 |
| Propiedad (O19/O20) | Estudiante A no lee/edita/elimina apunte B; docente no modifica actividad/curso ajeno; 403 con identidad válida | P2/P3 |
| Curso privado (HU37) | Visitante 401; estudiante sin inscripción 403; código no sustituye inscripción activa; inscripción duplicada impedida | P3 |
| Actividad (HU10–14) | Crear borrador, publicar válido, buscar/filtrar/paginar/ordenar, editar, confirmar/cancelar baja; borrador oculto y no duplicado | P2 |
| Formulario (O08) | Vacío/inválido produce mensajes en español junto al campo, mantiene texto y no escribe; validación se impone aunque se salte el cliente | P2 |
| Preguntas/puntaje (HU07/26) | Clave correcta ausente antes de responder; servidor ignora puntos enviados; cuatro alternativas y tres preguntas de demo consistentes; intento propio persistido | P2/P3 |
| Apuntes (HU09/20) | Título/texto sin categoría se guarda como Sin categoría; cambiar/quitar categoría y filtrar no altera dueño; estructura opcional independiente | P3 |
| Docente en nombre de estudiante (O20) | Crear recurso con dueño estudiante/actor docente distintos, permiso por curso, editar/eliminar/restaurar según contrato; auditoría conserva ambos | P3 |
| Restauración (O20/HU28) | Baja lógica oculta recurso, restauración autorizada y cancelación; plazo y conflictos de unicidad solo según política aprobada | P3 |
| Validadores (O27) | Título duplicado/puntaje incoherente rechazados por anotaciones propias; caso válido y bordes según límites aprobados | P3 |
| Auditoría (O28) | Actor y cuatro campos de fecha/usuario correctos; historial revela qué cambió y cuándo; acceso ajeno impedido | P3 |
| Transacciones (O29) | Fallo entre intento/respuestas/progreso revierte todas las escrituras SQL; lectura readOnly; error explicado | P3 |
| Concurrencia (O30) | @Version impide sobrescribir edición obsoleta y devuelve conflicto acordado; no afirmar una prueba del trío obligatoria para individual | P3 |
| JPQL y listados (O10) | ≥2 consultas con resultado esperado, filtros/orden/páginas consistentes y sin N+1 observado en SQL; acceso sigue limitado por dueño | P2/P3 |
| Caída Mongo (O23) | Inducir indisponibilidad en entorno de test; mensaje controlado y núcleo SQL disponible; recuperación según contrato | P3 |
| Errores (O09/HU29) | URL inexistente muestra 404 propia; error servidor 500; timeout 504 según causa; no stacktrace ni pérdida silenciosa | P2 |
| Archivos (RNF08) | MIME/tamaño/origen/licencia y autorización; comprobante docente privado; contenido inválido rechazado sin exponer rutas | P2/P3 |

## Casos oficiales de aceptación

U2, OF pp. 11–12: (1) registrar estudiante y docente y acceder con cada uno; (2) docente crea recurso; (3) buscar/filtrar/paginar/detalle; (4) editar y ver cambio; (5) confirmar eliminación; (6) impedir duplicado/incoherencia; (7) errores de campo sin perder entradas; (8) 404 propia; (9) recorrer a 360 px sin scroll horizontal; (10) estudiante usa recurso publicado de principio a fin. La aprobación docente de ANATOMIX debe permitir demostrar el caso 1 sin otorgar privilegios desde el registro público.

U3, OF pp. 14–15: (1) CRUD estudiante propio; (2) editar ID ajeno produce 403; (3) estudiante entra a ruta docente y recibe 403; (4) docente crea recurso en nombre del estudiante y luego elimina/restaura; (5) validador propio muestra error español; (6) historial muestra quién/qué/cuándo; (7) caída NoSQL sin caída total; (8) verify en verde. Usar estos ocho casos como puerta de entrega, además de las pruebas específicas.

## Exploración anatómica 3D

Validar primero archivo/licencia **por pieza**, glTF Validator sin errores pendientes, procedencia de texturas y correspondencia meshKey–estructura del manifiesto genérico. Comprobar carga/error, cámara y restablecer, selección por malla/lista, resaltado, limpieza de selección y ficha correcta. Córnea debe seleccionar córnea; no inferir su selección por entrar al explorador general. Separar enfermedades de la estructura y enfermedades generales conforme a revisión educativa, sin afirmar validación clínica. Registrar revisión anatómica real antes de aceptar ANATOMIX Eye V1.

Probar táctil y ratón, cambios de tamaño y repetición de selección sin listeners duplicados ni recursos acumulados. Verificar vista ensamblada, separación gradual reversible y selección durante la animación; contraste de transformaciones con el manifiesto y regreso exacto. Verificar corte con sección geométrica real, bordes/superficies internas y selección; ocultar objetos no satisface este caso. Probar aislamiento y opacidad sin perder la correspondencia educativa. Si no hay WebGL o falla el GLB, presentar explicación y alternativa textual usable. La actividad y el contenido deben seguir siendo comprensibles.

WebXR se verifica después, con detección de soporte, aviso experimental y retorno al visor normal. Playwright de escritorio y emulación móvil no prueban un visor físico VR, permisos del dispositivo ni calidad inmersiva; registrar hardware/navegador y pruebas manuales reales si se dispone de ellos. No hay mediciones de FPS/tamaño objetivo aprobadas: definir presupuesto a partir del activo y dispositivo, sin inventar umbrales.

## Responsive y accesibilidad

Ejecutar flujos a 360, 768 y 1280 px; Figma móvil de 390 px es referencia adicional, no reemplaza 360. CRUD docente completo en móvil, sin tablas que obliguen scroll horizontal ni avisos que bloqueen funciones obligatorias. Revisar teclado, foco visible/restaurado, nombres accesibles, etiquetas/errores, contraste, scroll de modales, cierre por X y tamaño táctil. El color no será el único indicador de acierto/error. Ejecutar Lighthouse y guardar versión, ruta, entorno y reportes reales de ambas categorías.

## Ejecución y evidencia

Al existir proyectos, desde `backend/` se usará `.\mvnw.cmd verify` en Windows. Scripts npm de test/lint/build y runner Playwright se definirán con el scaffold, sin presentarlos hoy como comandos disponibles. La comprobación documental actual usa herramientas locales bajo `tmp/`, no pruebas de producto.

Cada ejecución registrará fecha, commit o estado del árbol, comando exacto, datos sintéticos, versiones, resultado, fallos y límites. Guardar reportes útiles fuera de secretos; los generados masivos se ignoran en Git. La cobertura JaCoCo no se reemplaza por contar tests. No calcular una media de Lighthouse que oculte una categoría <80.

Para el examen: al menos tres usuarios reales, tareas y SUS, hallazgos y cambios. Los perfiles históricos son hipótesis, no participantes. Registrar datos mínimos y acordar el procedimiento apropiado para público escolar antes de reclutar; no se realizan contactos en este encargo.
