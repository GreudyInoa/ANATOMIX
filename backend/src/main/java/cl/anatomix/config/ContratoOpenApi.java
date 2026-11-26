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
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Contrato transversal que complementa las rutas, partes multipart y DTO detectados por springdoc. */
@Configuration(proxyBeanMethods = false)
class ContratoOpenApi {
    private static final Set<String> PUBLICAS = Set.of("/api/estado", "/api/auth/csrf",
            "/api/auth/registro", "/api/auth/login");
    private static final Map<Integer, String> ERRORES = Map.of(
            400, "Entrada inválida", 401, "Autenticación requerida o credenciales inválidas",
            403, "Permiso insuficiente o CSRF inválido", 404, "Recurso inexistente",
            409, "Conflicto de unicidad o de estado", 413, "Archivo demasiado grande",
            415, "Tipo de contenido no admitido", 500, "Error interno");

    @Bean
    OpenAPI contratoIdentidad() {
        var campo = new ObjectSchema().addProperty("field", new StringSchema()).addProperty("message", new StringSchema());
        var problema = new ObjectSchema().addProperty("status", new IntegerSchema())
                .addProperty("type", new StringSchema()).addProperty("title", new StringSchema())
                .addProperty("detail", new StringSchema()).addProperty("instance", new StringSchema())
                .addProperty("code", new StringSchema()).addProperty("traceId", new StringSchema().format("uuid"))
                .addProperty("fieldErrors", new ArraySchema().items(campo));
        var componentes = new Components().addSchemas("Problema", problema)
                .addSecuritySchemes("sesion", new SecurityScheme().type(SecurityScheme.Type.APIKEY)
                        .in(SecurityScheme.In.COOKIE).name("JSESSIONID").description("Sesión HttpOnly"))
                .addSecuritySchemes("csrf", new SecurityScheme().type(SecurityScheme.Type.APIKEY)
                        .in(SecurityScheme.In.HEADER).name("X-CSRF-TOKEN")
                        .description("Solicitar a GET /api/auth/csrf con la misma cookie. Renovar tras login y logout."));
        return new OpenAPI().components(componentes).servers(List.of(new Server().url("/")))
                .info(new Info().title("ANATOMIX").version("I1.2").description("Identidad, sesiones y revisión docente"));
    }

    @Bean
    OpenApiCustomizer documentarAcceso() {
        return api -> api.getPaths().forEach((ruta, item) -> item.readOperationsMap()
                .forEach((metodo, op) -> completar(ruta, metodo, op)));
    }

    private static void completar(String ruta, HttpMethod metodo, Operation op) {
        var requisitos = new SecurityRequirement();
        if (!PUBLICAS.contains(ruta)) {
            requisitos.addList("sesion");
            error(op, 401);
            error(op, 403);
        }
        if (metodo == HttpMethod.POST) {
            requisitos.addList("csrf");
            error(op, 403);
            if (!ruta.endsWith("/logout")) {
                error(op, 400);
                error(op, 415);
            }
        }
        if (!requisitos.isEmpty()) {
            op.setSecurity(List.of(requisitos));
        }
        if (ruta.equals("/api/auth/login")) {
            error(op, 401);
        }
        if (ruta.contains("{id}") || ruta.equals("/api/me/solicitud-docente")) {
            error(op, 404);
        }
        if (ruta.equals("/api/admin/solicitudes-docente") || ruta.contains("{id}")) {
            error(op, 400);
        }
        if (metodo == HttpMethod.POST && (ruta.contains("solicitudes-docente") || ruta.endsWith("/registro"))) {
            error(op, 409);
        }
        if (ruta.equals("/api/solicitudes-docente")) {
            error(op, 413);
        }
        error(op, 500);
    }

    private static void error(Operation op, int codigo) {
        var contenido = new Content().addMediaType("application/problem+json", new MediaType()
                .schema(new Schema<>().$ref("#/components/schemas/Problema")));
        op.getResponses().addApiResponse(String.valueOf(codigo),
                new ApiResponse().description(ERRORES.get(codigo)).content(contenido));
    }
}
