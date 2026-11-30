# Referencia de Figma

- **Prototipo oficial:** [ANATOMIX · Prototipo UX/UI V1 · Desktop y Móvil](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX-%C2%B7-Prototipo-UX-UI-V1-%C2%B7-Desktop---M%C3%B3vil?node-id=3-2&t=dg39LhaA68KPAAmR-1)
- **Alcance implementado vs. prototipo:** el prototipo incluye módulos futuros (corazón, oído, sistema respiratorio, sistema óseo) y pantallas demostrativas; la aplicación real implementa el ojo humano en 3D, cursos privados, prácticas, exámenes, apuntes, fichas asignadas, panel administrativo acotado, seguridad Spring/CSRF/BCrypt, PostgreSQL y MongoDB.

## Actualización del espacio docente · 27-11-2026

El propietario confirma un inventario vivo de **156 pantallas de escritorio, 167 móviles y 323 totales**. También informa una verificación estructural de **2.600 acciones de navegación** sin solapamientos ni destinos inexistentes. Estas cifras sustituyen como referencia actual los conteos históricos inferiores, pero no se presentan como un recuento ni una reproducción realizados por Codex: la prueba completa en el reproductor interactivo continúa pendiente.

En esta sesión se consultó metadata MCP de los nodos siguientes y se solicitaron capturas de `1908:1937`, `974:1430`, `1918:1940`, `547:789` y `1928:6515`. No se modificó Figma ni se auditó el resto del archivo.

| Estado o pantalla | Nodo | Evidencia observada |
|---|---|---|
| Vista general sin solicitud | `1908:1937` | Acceso al espacio, lateral completo y CTA para solicitar docencia |
| Mis cursos bloqueado | `1908:1730` | Módulo visible, mensaje informativo y crear curso deshabilitado |
| Solicitar acceso | `974:1430` | Formulario integrado; nombre, institución, correo, motivo, comprobante y consentimiento |
| Solicitud en revisión | `1011:1452` | Estado pendiente y datos enviados |
| Solicitud rechazada | `1915:1908` | Estado y motivo de rechazo |
| Corrección solicitada | `1918:1940` | Estado de corrección y observaciones |
| Corregir y reenviar | `1918:1995` | Edición/reenvío dentro de Mi solicitud |
| Solicitud aprobada | `1918:2058` | Confirmación de aprobación y habilitación docente |
| Vista general aprobada | `583:839` | Resumen docente con menú habilitado |
| Mis cursos vacío | `1918:3310` | Estado vacío y acción crear |
| Mis cursos privados | `547:789` | Listado/gestión de cursos propios |
| Crear curso | `568:831` | Flujo de creación de cinco pasos |
| Editar curso | `1918:4637` | Formulario de edición y guardado |
| Papelera | `569:923` | Curso recuperable y acción restaurar |
| Menú docente móvil | `1928:6515` | Menú desplegable 390 × 844 con Inicio, cursos, actividades, estudiantes, solicitud y salida |

La nueva decisión funcional no convierte los módulos bloqueados en endpoints públicos: Vista general y Mi solicitud son informativos para autenticados elegibles; cursos, actividades, estudiantes, documentos privados y mutaciones requieren rol y propiedad vigentes. El formulario visual indica PDF, JPG o PNG de hasta 10 MB, mientras el código actual acepta PNG de 2 MiB; la política queda pendiente y Figma no la resuelve.

Como criterio permanente, a igual viewport la navbar conserva altura, dimensiones, isotipo, marca y márgenes; el degradado es contextual y enlaza suavemente navbar/contenido; la tipografía es Inter, el escritorio es fluido y los resplandores son independientes y discretos. La implementación prioriza Desktop First sin postergar el CRUD móvil obligatorio. Portada, login, registro, catálogo y carrusel aprobados deben someterse a pruebas de regresión visual antes de modificar estilos compartidos.

Consulta MCP del 25-11-2026, exclusivamente de lectura. [Prototipo oficial](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX?node-id=3-3). Fuente documental: FIG pp. 1–15 e INF pp. 1, 7, según [las claves de fuentes](REQUIREMENTS.md).

## Qué se comprobó en esta sesión

Se consultó metadata del inicio, se inventariaron hijos directos de las seis páginas, sus pantallas de dimensiones exactas y componentes superiores. Se renderizaron e inspeccionaron tres pantallas: inicio escritorio `3:3`, explorador escritorio `3:57` y explorador móvil `1226:575`. Se leyeron colores/tipografía de una muestra identificada de nodos. No se editó ningún nodo ni se ejecutó el prototipo completo en modo presentación.

| Página | ID | Observación actual |
|---|---|---|
| 01 · Sistema visual | 0:1 | 7 frames y 23 componentes superiores |
| 02 · Escritorio | 3:2 | 125 frames superiores de 1440 × 900; además un texto |
| 03 · Móvil | 4:2 | 149 frames superiores de 390 × 844; además 194 textos |
| 04 · Arquitectura de pantallas y alcance | 13:2 | Sin hijos en esta consulta |
| 05 · Reserva académica / Historial Unidad 3 | 537:859 | Un frame 1440 × 900, 525:855; fuera del total de escritorio |
| 06 · Biblioteca de componentes ANATOMIX | 893:1152 | 35 componentes, 23 conjuntos de componentes y 5 secciones superiores |

El criterio «pantalla» usado aquí es un hijo directo con dimensiones 1440×900 o 390×844. Hay **274** pantallas en las dos páginas de experiencia y una adicional en reserva. Esto no inventaría componentes anidados, estados de variantes ni páginas de una aplicación. Evidencia con todos los IDs y nombres: [inventario JSON](../design/figma-inventory-2026-11-25.json).

FIG p. 1 registra 133 escritorio +149 móvil =282 en una revisión anterior, 33 inspeccionadas visualmente, 249 pendientes y 1.992 conexiones verificadas antes de cambios posteriores. Son antecedentes declarados por el PDF, no verificaciones repetidas aquí. La diferencia de ocho pantallas superiores de escritorio debe reconciliarse con el archivo vivo; no se puede inferir si fueron movidas, eliminadas o contadas con otro criterio. No se suma la muestra actual de tres a las 33 históricas porque puede haber solapamiento.

## Referencias para implementar más adelante

Los enlaces no conceden acceso de producto ni prueban permisos. Salvo las tres capturas indicadas, se identificó existencia/nombre del nodo; no se revisó exhaustivamente su apariencia o sus interacciones.

| Área | Escritorio | Móvil |
|---|---|---|
| Inicio | [3:3](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX?node-id=3-3) | 1161:119, F01·01 |
| Catálogo | [3:24](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX?node-id=3-24), 116:53, 116:119 | 1209:478, 1209:564 |
| Acceso requerido/login/registro | 194:103, 13:3, 13:28; actividad 1571:5333 | F01; comprobar condiciones y destino |
| Explorador | [3:57](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX?node-id=3-57) | [1226:575](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX?node-id=1226-575) |
| Iris y enfermedades | 7:2, 3:90, 291:130; modales 308:157 a 308:277 | F04/F05 |
| Video/visor ampliado/VR | 7:96, 7:49, 20:41 | F06 |
| Actividad y feedback | 379:335, 3:137, 3:164; preguntas siguientes 965:1308 y 965:1672 | F07/F08/F09 |
| Perfil/seguridad/salida | 428:518, 489:650, 470:788, 470:1436 | F10/F11/F12 |
| Apuntes | 13:83, 967:1856, 967:1956, 967:2103, 967:2209, 975:1442 | F13/F14 no aparecen entre frames superiores inventariados; revisar cobertura |
| Gestión actividades | 13:134, 13:170, 13:197, 13:225, 13:251 | F16/F17/F18; falta verificar CRUD completo utilizable por docente |
| Solicitudes docentes | 1012:1514 y estados de revisión | F02/F15 |
| Cursos docentes | 583:839, 547:789, 568:831, 569:959, 569:923 | F22/F23/F24 |
| Cursos del estudiante | 569:1020, 569:1066, 569:1113, 569:1155, 569:1197 | 1674:4550, 1674:4610, 1674:4669, 1674:4935, 1674:4986 |
| Materiales/videos/revisión | Contenido del curso según permisos | 1772:5493, 1772:5519, 1721:5350 |
| Administración demo | 13:114, 1882:1492 | No representa credencial o rol concedido |
| Historial | 525:855, en reserva | No demuestra auditoría implementada |
| Errores | FIG p. 13 cita 1031:1468/1610/1752/1894; no presentes como frames superiores del inventario actual | F26: 1674:5039/5086/5132/5178 |

## Estilo observado

Las capturas muestran fondo azul oscuro, acentos violeta/cian, texto claro, curvas luminosas y botones redondeados. El inicio usa un torso anatómico realista. El explorador de escritorio distribuye lista de estructuras, imagen del ojo y panel contextual en horizontal; el móvil apila título, ojo, selección y controles. Una imagen del ojo en Figma no demuestra mallas 3D seleccionables.

Muestra de propiedades leídas directamente, sin convertirla en un sistema completo de tokens:

| Nodo | Propiedad |
|---|---|
| 3:3 | Gradiente de fondo #070D29 → #171044 |
| 3:17 | Inter Bold, 66 px, texto #F5F7FF |
| 3:19 | Inter Bold, 68 px, gradiente violeta |
| 3:20 | Inter Regular, 22 px, texto #D6DAF4 |
| 3:21 y 3:12 | Botón con radio 18 px y gradiente violeta |
| 1226:575 | Fondo #071126 vinculado a variable; marco exterior radio 34 px |

INF p. 1 permite Inter/Poppins según referencia; en la muestra comprobada se usa Inter. No atribuir Poppins a todos los nodos ni copiar el radio del marco de teléfono como radio general de la web. Conservar efectos discretos y verificar contraste/foco en la implementación, sin asumir que el aspecto luminoso garantiza accesibilidad.

Componentes identificados: botones primario/secundario, campos, acordeón, estado de actividad, indicadores de estructura, alternativas normal/seleccionada, fichas y modales de enfermedad, filas de actividad/video, iconos y selectores docentes, confirmación/restauración de papelera, práctica/examen/resultado y switch móvil. Los conteos de la tabla son superiores y no prueban que se hayan revisado todos sus estados.

## Flujos esperados y revisión pendiente

Conforme HU p. 1 y API pp. 1, 5: visitante → catálogo → acceso requerido → login/registro → ojo o actividad de origen; el acceso general retorna a catálogo en V11. Usuario → estructura → ficha → actividad → feedback. Docente aprobado → actividad propia → crear/editar/publicar/eliminar. Estudiante inscrito → curso → materiales/práctica/examen → resultado. Logout confirmado invalida acceso y contexto; cancelar conserva sesión.

Estos son flujos requeridos por la planificación, no recorridos integrales probados en esta sesión. Pendientes documentados por FIG p. 1: cabecera según sesión, scroll de solicitud docente, clasificación de enfermedades, destino específico de córnea y orden de condiciones de login. También verificar apuntes móvil, CRUD docente obligatorio y restauración/historial. Los avisos «Disponible en escritorio» no sustituyen operaciones evaluadas. No se ha repetido el análisis de 1.992 conexiones, comprobado solapamientos de todo el archivo ni medido accesibilidad del producto.
