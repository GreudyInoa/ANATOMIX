package cl.anatomix.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem.HttpMethod;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.ArraySchema;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.IntegerSchema;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import io.swagger.v3.oas.models.tags.Tag;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Configuración transversal de OpenAPI 3 y Swagger UI para la API REST de ANATOMIX.
 *
 * <p>Define metadatos del contrato, etiquetas de dominio en español, esquemas reutilizables
 * compatibles con RFC 9457 ({@code ProblemDetail} y {@code fieldErrors}), esquemas de seguridad
 * reales basados en cookie HttpOnly {@code JSESSIONID} y cabecera {@code X-CSRF-TOKEN}, y completa
 * las respuestas transversales de autenticación/CSRF sin sobreescribir las respuestas específicas
 * declaradas en cada controlador.
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "springdoc.api-docs.enabled", havingValue = "true", matchIfMissing = true)
class ContratoOpenApi {
    private static final Set<String> PUBLICAS = Set.of(
            "/api/estado",
            "/api/auth/csrf",
            "/api/auth/registro",
            "/api/auth/login");

    private static final Set<HttpMethod> MUTABLES = Set.of(
            HttpMethod.POST,
            HttpMethod.PUT,
            HttpMethod.PATCH,
            HttpMethod.DELETE);

    private static final Map<String, String> DESCRIPCIONES_ERROR = Map.of(
            "400", "Entrada inválida o parámetros fuera de contrato (incluye fieldErrors cuando aplica)",
            "401", "Autenticación requerida o credenciales inválidas",
            "403", "Permiso insuficiente o token CSRF ausente/inválido (CSRF_INVALIDO)",
            "404", "Recurso no encontrado",
            "409", "Conflicto de unicidad, estado o versión optimista (@Version)",
            "413", "Archivo o solicitud excede el límite de tamaño permitido",
            "415", "Tipo de contenido o archivo no admitido",
            "429", "Límite de frecuencia o intentos excedido temporalmente",
            "500", "Error interno inesperado del servidor (ERROR_INTERNO)",
            "503", "Servicio documental MongoDB temporalmente no disponible (SERVICIO_DOCUMENTAL_NO_DISPONIBLE)");

    @Bean
    OpenAPI anatomixOpenApi() {
        var componentes = new Components()
                .addSchemas("ErrorCampo", esquemaErrorCampo())
                .addSchemas("Problema", esquemaProblema())
                .addSecuritySchemes("sesion", new SecurityScheme()
                        .type(SecurityScheme.Type.APIKEY)
                        .in(SecurityScheme.In.COOKIE)
                        .name("JSESSIONID")
                        .description("Cookie de sesión HttpOnly gestionada automáticamente por el navegador tras iniciar sesión en ANATOMIX. No copiar ni pegar manualmente el identificador de sesión."))
                .addSecuritySchemes("csrf", new SecurityScheme()
                        .type(SecurityScheme.Type.APIKEY)
                        .in(SecurityScheme.In.HEADER)
                        .name("X-CSRF-TOKEN")
                        .description("Token CSRF de sesión obligatorio en operaciones POST, PUT, PATCH y DELETE. Solicitar en GET /api/auth/csrf con la sesión activa, ingresar solo aquí en memoria (no se guarda en localStorage) y renovar tras cada inicio o cierre de sesión."));

        String descripcion = """
                API REST de la plataforma educativa **ANATOMIX** para la exploración anatómica 3D del ojo humano,
                contenido educativo breve, apuntes personales, cursos privados, actividades evaluativas con
                retroalimentación determinista en servidor, fichas educativas asignadas y administración académica
                orientada a estudiantes de 1.º medio en Chile.

                ### Módulos disponibles
                - **Estado del sistema** y **Autenticación y perfil** (sesión HTTP + CSRF + BCrypt).
                - **Catálogo anatómico**, **Modelo 3D** (manifiesto y binario GLB protegidos) y **Exploración y eventos** (telemetría técnica no sensible en MongoDB).
                - **Apuntes personales**, **Cursos**, **Inscripciones e invitaciones**, **Actividades**, **Prácticas y evaluaciones**, **Materiales educativos** y **Fichas asignadas**.
                - **Solicitudes docentes** y **Administración** (revisión de solicitudes, catálogo, actividades/videos generales, papelera y auditoría consolidada).

                ### Autenticación y CSRF desde Swagger UI
                1. Esta documentación y su interfaz Swagger UI requieren sesión activa con autoridad `ADMIN`.
                2. El navegador envía automáticamente la cookie HttpOnly `JSESSIONID` en peticiones al mismo origen; nunca es necesario copiar el identificador de sesión.
                3. Para ejecutar operaciones de escritura (`POST`, `PUT`, `PATCH`, `DELETE`), consulta primero `GET /api/auth/csrf`, copia únicamente el campo `token`, abre **Authorize** e ingrésalo en `csrf (X-CSRF-TOKEN)`.
                4. Tras cada `POST /api/auth/login` o `POST /api/auth/logout`, el token CSRF rota y debe renovarse mediante `GET /api/auth/csrf`. Swagger UI no persiste autorizaciones en `localStorage`.
                """;

        return new OpenAPI()
                .components(componentes)
                .servers(List.of(new Server().url("/").description("Origen actual del servidor ANATOMIX")))
                .tags(List.of(
                        new Tag().name("Estado del sistema").description("Verificación de disponibilidad básica del backend."),
                        new Tag().name("Autenticación y perfil").description("Gestión de sesiones HTTP, token CSRF, registro público, inicio/cierre de sesión y perfil propio."),
                        new Tag().name("Catálogo anatómico").description("Consulta de unidades, modelos, estructuras y videos educativos publicados."),
                        new Tag().name("Modelo 3D").description("Entrega autenticada sin caché del manifiesto y archivo binario GLB del ojo humano."),
                        new Tag().name("Exploración y eventos").description("Registro de eventos técnicos no sensibles de exploración 3D en MongoDB con tolerancia a fallos."),
                        new Tag().name("Apuntes personales").description("Gestión privada de apuntes del estudiante con sanitización HTML, baja lógica y restauración."),
                        new Tag().name("Cursos").description("CRUD docente de cursos privados, ciclo de vida, papelera lógica y restauración."),
                        new Tag().name("Inscripciones e invitaciones").description("Códigos de invitación privados, inscripciones estudiantiles y seguimiento docente de participantes."),
                        new Tag().name("Actividades").description("CRUD de la biblioteca docente de actividades y resolución autenticada de actividades publicadas."),
                        new Tag().name("Prácticas y evaluaciones").description("Gestión docente de prácticas y examen final, más intentos estudiantiles individuales y práctica unificada."),
                        new Tag().name("Materiales educativos").description("Gestión y entrega segura de archivos privados (PDF, PNG, JPG) y videos de YouTube en cursos."),
                        new Tag().name("Fichas asignadas").description("Creación, edición, publicación, auditoría y recuperación docente de fichas asignadas, más lectura estudiantil."),
                        new Tag().name("Solicitudes docentes").description("Postulación a habilitación docente con comprobante PNG privado y consulta del expediente propio."),
                        new Tag().name("Administración").description("Panel administrativo, usuarios, solicitudes docentes, actividades y videos generales, papelera y auditoría consolidada.")
                ))
                .info(new Info()
                        .title("ANATOMIX API REST")
                        .version("1.0.0-eva3")
                        .description(descripcion));
    }

    @Bean
    OpenApiCustomizer documentarSeguridadYProblemas() {
        return api -> {
            if (api.getComponents() == null) {
                api.setComponents(new Components());
            }
            // springdoc-openapi puede reconstruir components.schemas al escanear controladores;
            // se registran aquí los esquemas transversales de error para garantizar su presencia.
            api.getComponents().addSchemas("ErrorCampo", esquemaErrorCampo());
            api.getComponents().addSchemas("Problema", esquemaProblema());
            if (api.getPaths() == null) {
                return;
            }
            api.getPaths().forEach((ruta, item) -> item.readOperationsMap()
                    .forEach((metodo, op) -> completarOperacion(ruta, metodo, op)));
        };
    }

    private static Schema<?> esquemaErrorCampo() {
        return new ObjectSchema()
                .description("Detalle de error de validación asociado a un campo específico")
                .required(List.of("field", "message"))
                .addProperty("field", new StringSchema()
                        .description("Nombre del campo rechazado")
                        .example("email"))
                .addProperty("message", new StringSchema()
                        .description("Mensaje de validación en español sin reflejar el valor ingresado")
                        .example("Ingresa un correo válido."));
    }

    private static Schema<?> esquemaProblema() {
        return new ObjectSchema()
                .description("Respuesta de error uniforme basada en RFC 9457 (ProblemDetail)")
                .required(List.of("type", "title", "status", "detail", "instance", "code", "traceId"))
                .addProperty("type", new StringSchema()
                        .format("uri")
                        .description("Identificador URN estable del tipo de error")
                        .example("urn:anatomix:error:ENTRADA_INVALIDA"))
                .addProperty("title", new StringSchema()
                        .description("Resumen legible del error en español")
                        .example("Solicitud inválida"))
                .addProperty("status", new IntegerSchema()
                        .description("Código de estado HTTP")
                        .example(400))
                .addProperty("detail", new StringSchema()
                        .description("Explicación segura del error sin datos sensibles ni trazas")
                        .example("Revisa los datos enviados."))
                .addProperty("instance", new StringSchema()
                        .description("Ruta HTTP donde ocurrió el error")
                        .example("/api/auth/login"))
                .addProperty("code", new StringSchema()
                        .description("Código interno estable de ANATOMIX (ej. ENTRADA_INVALIDA, AUTENTICACION_REQUERIDA, ACCESO_DENEGADO, CSRF_INVALIDO, RECURSO_NO_ENCONTRADO, CONFLICTO, DEMASIADOS_INTENTOS, ERROR_INTERNO, SERVICIO_DOCUMENTAL_NO_DISPONIBLE)")
                        .example("ENTRADA_INVALIDA"))
                .addProperty("traceId", new StringSchema()
                        .format("uuid")
                        .description("Identificador opaco de correlación para diagnóstico en servidor")
                        .example("00000000-0000-4000-8000-000000000001"))
                .addProperty("fieldErrors", new ArraySchema()
                        .description("Lista de errores por campo presente en validaciones HTTP 400")
                        .items(new Schema<>().$ref("#/components/schemas/ErrorCampo")));
    }

    private static void completarOperacion(String ruta, HttpMethod metodo, Operation op) {
        var requisitos = new SecurityRequirement();
        boolean publica = PUBLICAS.contains(ruta);
        boolean mutable = MUTABLES.contains(metodo);

        if (!publica) {
            requisitos.addList("sesion");
            asegurarError(op, "401");
        }
        if (mutable) {
            requisitos.addList("csrf");
            asegurarError(op, "403");
        }
        if (ruta.startsWith("/api/admin/") || ruta.startsWith("/api/docente/")) {
            asegurarError(op, "403");
        }
        if (!requisitos.isEmpty()) {
            op.setSecurity(List.of(requisitos));
        }

        if (op.getResponses() != null) {
            op.getResponses().forEach((codigo, respuesta) -> {
                if ("204".equals(codigo)) {
                    respuesta.setContent(null);
                } else if (codigo.startsWith("4") || codigo.startsWith("5")) {
                    // springdoc hereda el tipo de retorno exitoso del método en @ApiResponse sin content explícito;
                    // ANATOMIX serializa todo error 4xx/5xx como RFC 9457 (application/problem+json + Problema).
                    respuesta.setContent(contenidoProblema());
                }
            });
        }
    }

    private static void asegurarError(Operation op, String codigo) {
        if (op.getResponses().containsKey(codigo)) {
            return;
        }
        op.getResponses().addApiResponse(codigo, new ApiResponse()
                .description(DESCRIPCIONES_ERROR.getOrDefault(codigo, "Error en la solicitud"))
                .content(contenidoProblema()));
    }

    private static Content contenidoProblema() {
        return new Content().addMediaType("application/problem+json", new MediaType()
                .schema(new Schema<>().$ref("#/components/schemas/Problema")));
    }
}
