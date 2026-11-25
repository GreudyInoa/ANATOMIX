# Propuesta P1: identidad y seguridad

**Estado: enfoque aprobado el 25-11-2026; parámetros operativos y contrato exacto aún propuestos.** Fuentes: OF pp. 4–5, 13–15; HU pp. 1, 5, 7, 9, 14–15; BD pp. 1, 4, 6; API pp. 1, 5–9. La aprobación eligió sesión/CSRF/BCrypt, cuenta permanente con roles/perfiles y catálogo poslogin con retorno contextual; no existe configuración ejecutable.

## Sesión recomendada frente a JWT

| Criterio | Sesión de servidor + CSRF | JWT en SPA |
|---|---|---|
| Navegador y logout | Cookie de sesión opaca; invalidar sesión en servidor | Token con expiración; revocación inmediata requiere estado adicional o vida corta |
| Exposición a JavaScript | Identificador de sesión en cookie HttpOnly | Almacenarlo en JS expone el token ante XSS; usar cookie vuelve a exigir CSRF |
| Despliegue académico | Sencillo para una web y API bajo el mismo sitio | Útil para clientes externos o servicio sin estado, no exigidos hoy |
| Obligación oficial | OF p. 5 permite sesión con token CSRF para React | OF p. 5 permite JWT expirable |

Recomiendo **sesión en servidor**: simplifica invalidación inmediata y evita guardar credenciales de acceso en almacenamiento del navegador. Para que la cookie no se envíe en contextos imprevistos, proponer frontend y API bajo un mismo sitio HTTPS, idealmente un único origen mediante proxy. Si quedan en orígenes distintos, usar únicamente un origen exacto configurado, credenciales explícitas y pruebas reales de cookies/CSRF; `SameSite` considera el *sitio*, no sustituye la comprobación de *origen*. No usar `*` con credenciales. La variante JWT queda como alternativa si luego aparecen clientes no navegador; requiere diseñar revocación y almacenamiento de tokens, y no debe elegirse por asumir que una SPA lo exige.

## Contrato de sesión propuesto

1. `GET /api/auth/csrf` entrega token CSRF asociado a la sesión para la SPA; la cookie **de sesión** es HttpOnly, `Secure` en producción, `SameSite=Lax` para navegación del mismo sitio, `Path=/`, sin `Domain` amplio. Decidir nombre de cookie y duración por entorno antes de implementación. El token CSRF puede exponerse mediante respuesta JSON autenticada o cookie separada legible por JS, según versión de Spring; no marcar **esa** cookie como credencial HttpOnly si el cliente debe leerla. Exigir CSRF en POST de login, registro, logout y demás métodos que cambian estado. La SPA envía el token en encabezado, con `credentials: include` únicamente al origen autorizado.
2. `POST /api/auth/registro`: aceptar datos de cuenta sin campo de rol; si llega `rol`, `authorities` o semejante, rechazar con 400. Crear identidad general con capacidad ESTUDIANTE según modelo aprobado. Correo normalizado único; contraseña codificada con BCrypt antes de persistir; nunca devolver hash.
3. `POST /api/auth/login`: autenticar credenciales, regenerar identificador de sesión para impedir fijación, cargar autoridades actuales de BD. No aceptar autoridad enviada por cliente. El frontend puede conservar un destino **interno permitido y de un solo uso**: catálogo, explorador del ojo o actividad. No aceptar URL absoluta, esquema, `//`, rutas arbitrarias ni usar ese destino para saltar permisos. El retorno general a catálogo sigue V11 HU p. 1; contradice anexos y requiere confirmar en navegación.
4. Tras login o registro, obtener token CSRF renovado antes de la siguiente mutación; Spring Security puede limpiar el token anterior en autenticación. `GET /api/auth/me` devuelve ID público, nombre y capacidades vigentes para pintar UI. La autoridad real se comprueba en cada petición y en servicio para propiedad/inscripción.
5. `POST /api/auth/logout`: exigir CSRF, invalidar sesión y cookie, limpiar contexto de navegación del cliente y devolver 204; tras ello cualquier ruta protegida retorna 401. Cerrar sesión en otras ventanas/dispositivos y duración de sesión quedan como política para aprobar.

Base técnica consultada: [Spring Security, CSRF para SPA](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html) y [Spring Security, logout](https://docs.spring.io/spring-security/reference/servlet/authentication/logout.html). La versión concreta de Spring Boot/Security se fijará al inicializar; verificar el mecanismo exacto de emisión del token allí. El ejemplo oficial advierte que el token CSRF puede necesitar renovación tras login/logout. La combinación de cookies aquí es una inferencia de diseño para ANATOMIX, no una configuración ya probada.

## Identidad, aprobación y administrador

La solicitud docente nace en cuenta autenticada: institución, motivo, correo institucional y comprobante privado. Estado PENDIENTE → CORRECCION_SOLICITADA/APROBADA/RECHAZADA por administrador real. `POST /api/admin/solicitudes-docente/{id}/aprobar` registra actor, fecha y decisión en una transacción SQL y añade capacidad DOCENTE a la **misma identidad** solo al aprobar. Rechazar/restar de permisos de docencia requiere política separada. El login no ofrece elegir rol; el botón de demo de Figma no concede permisos.

Provisionamiento **seguro** del administrador inicial aprobado como principio: comando administrativo local de un solo uso durante despliegue, que lee secreto desde variable de entorno o entrada segura, exige que no exista administrador inicial, escribe BCrypt y marca la operación auditada. No incluir cuenta/clave predeterminada en repositorio o semillas públicas, ni endpoint público de creación admin. Rotar el secreto inicial y cerrar el mecanismo tras el arranque. La herramienta concreta y procedimiento operativo siguen pendientes de definición al implementar.

## Autorización y datos protegidos

| Recurso | Política propuesta |
|---|---|
| Portada y catálogo de unidades | Públicos; no incluyen URL de GLB protegido ni claves de preguntas |
| GLB, estructuras y fichas | Usuario autenticado; servir archivo desde controlador autorizado, sin estático público |
| Actividad publicada | Lectura e intento por autenticado; la publicación no concede respuesta anónima. Actividad de curso exige inscripción cuando corresponda |
| Apunte | Dueño estudiante; docente no adquiere acceso por enseñar en su curso |
| Actividad/curso docente | Capacidad DOCENTE aprobada y propiedad del recurso en Service |
| Curso, evaluación y resultado | Estudiante con inscripción ACTIVA y dueño de intento; docente dueño para gestión y revisión autorizada |
| Comprobante docente | Solicitante solo donde el contrato lo permita; administrador autorizado para revisión, sin URL público |
| Recurso delegado de estudiante | Docente dueño del curso e inscripción activa del estudiante; actor y titular distintos, sin suplantación |

Spring Security protege rutas y métodos; los servicios comprueban dueño, curso e inscripción en cada operación, sin confiar en IDs de cliente. Usar 401 sin sesión, 403 sin capacidad/propiedad/inscripción y 404 para inexistencia. Evitar revelar si existe un recurso ajeno en respuestas más detalladas de lo necesario, manteniendo la expectativa de 403 de la rúbrica. `ProblemDetail` en español sin stack traces ni datos privados. `Cache-Control: no-store` para perfil, resultados, documentos y respuestas privadas. CORS solo para el origen configurado; rechazar orígenes desconocidos y verificar `Origin`/CSRF en mutaciones.

Datos de estudiantes de 1.º medio y documentos docentes: usar datos sintéticos hasta acordar privacidad, acceso mínimo y retención. No enviar comprobantes a Figma, logs ni Mongo. Hashear contraseñas con BCrypt, limitar intentos de login y respuestas que revelen existencia de cuentas. Las sesiones en memoria sirven para desarrollo local; almacenamiento de sesiones para despliegue multinodo se decide si aparece esa necesidad.

## Pruebas de aceptación futuras

- Registro con `role=ADMIN`/`DOCENTE` rechazado; solicitud no cambia capacidades hasta aprobación real. Un estudiante aprobado conserva cuenta, apuntes e inscripciones.
- Cookie de sesión HttpOnly y `Secure` en HTTPS; `SameSite` probado en el origen real. Login rota ID; logout invalida; token CSRF faltante o viejo rechaza POST y nuevo token permite mutación.
- Visitante recibe 401 al pedir GLB/preguntas/intentos; estudiante sin inscripción o de otro curso recibe 403; docente ajeno no altera recursos.
- Destino de login se consume una vez y solo permite rutas internas; URL externa se rechaza. El regreso general se verifica contra la decisión final.
- Admin demo no crea sesión autorizada; el provisionamiento no se repite ni deja secreto en logs.

**Aprobaciones necesarias:** sesión/CSRF y topología de origen; duración y cierre de sesiones; ruta general poslogin; política de provisión admin; alternativa de herencia y capacidades de una cuenta docente. Ver [DECISIONS](DECISIONS.md) y [ER físico](ER_PHYSICAL.md).
