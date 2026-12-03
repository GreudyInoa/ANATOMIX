package cl.anatomix;

import cl.anatomix.service.ProvisionAdminService;
import com.fasterxml.jackson.databind.JsonNode;
import java.net.http.HttpRequest;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;

class OpenApiYSwaggerEva3Tests extends PruebasHttp {
    private static final String ADMIN_EMAIL = correoNuevo();
    private static final String ADMIN_PASSWORD = UUID.randomUUID().toString();
    private static UUID adminId;

    private static final List<String> RUTAS_DOCUMENTACION = List.of(
            "/v3/api-docs",
            "/v3/api-docs/swagger-config",
            "/v3/api-docs.yaml",
            "/swagger-ui.html",
            "/swagger-ui/index.html",
            "/swagger-ui/swagger-ui.css",
            "/swagger-ui/swagger-ui-bundle.js",
            "/swagger-ui/swagger-initializer.js");

    private static final List<String> ETIQUETAS_ESPERADAS = List.of(
            "Estado del sistema",
            "Autenticación y perfil",
            "Catálogo anatómico",
            "Modelo 3D",
            "Exploración y eventos",
            "Apuntes personales",
            "Cursos",
            "Inscripciones e invitaciones",
            "Actividades",
            "Prácticas y evaluaciones",
            "Materiales educativos",
            "Fichas asignadas",
            "Solicitudes docentes",
            "Administración");

    @BeforeAll
    static void provisionInicial(@Autowired ProvisionAdminService provision) {
        adminId = provision.provisionar(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    private NavegadorDePrueba sesionAdmin() throws Exception {
        var cuenta = new Cuenta(adminId, ADMIN_EMAIL, ADMIN_PASSWORD, navegador());
        autenticar(cuenta);
        return cuenta.sesion();
    }

    @Test
    void visitanteAnonimoNoAccedeADocumentacionNiRecursosSwagger() throws Exception {
        var anonimo = navegador();
        for (String ruta : RUTAS_DOCUMENTACION) {
            var problema = anonimo.problema(anonimo.get(ruta), 401);
            assertThat(problema.path("code").asText()).isEqualTo("AUTENTICACION_REQUERIDA");
        }
    }

    @Test
    void estudianteYDocenteSinAdminReciben403EnOpenApiYSwagger() throws Exception {
        var estudiante = registrar();
        autenticar(estudiante);

        var docente = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE')", docente.id());
        autenticar(docente);

        for (String ruta : RUTAS_DOCUMENTACION) {
            var probEst = estudiante.sesion().problema(estudiante.sesion().get(ruta), 403);
            assertThat(probEst.path("code").asText()).isEqualTo("ACCESO_DENEGADO");
            var probDoc = docente.sesion().problema(docente.sesion().get(ruta), 403);
            assertThat(probDoc.path("code").asText()).isEqualTo("ACCESO_DENEGADO");
        }
    }

    @Test
    void administradorAccedeASwaggerUiConservaPermisosRealesYExigeCsrfEnEscritura() throws Exception {
        var admin = sesionAdmin();

        var config = admin.json(admin.get("/v3/api-docs/swagger-config"), 200);
        assertThat(config.path("url").asText()).isEqualTo("/v3/api-docs");
        assertThat(config.path("persistAuthorization").asBoolean()).isFalse();
        assertThat(config.path("withCredentials").asBoolean()).isTrue();

        var redireccion = admin.get("/swagger-ui.html");
        assertThat(redireccion.statusCode()).isIn(302, 303);
        assertThat(redireccion.headers().firstValue("Location").orElse(""))
                .contains("/swagger-ui/index.html");

        var html = admin.get("/swagger-ui/index.html");
        assertThat(html.statusCode()).isEqualTo(200);
        assertThat(new String(html.body(), UTF_8)).contains("swagger-ui");

        assertThat(admin.get("/swagger-ui/swagger-ui.css").statusCode()).isEqualTo(200);
        assertThat(admin.get("/swagger-ui/swagger-ui-bundle.js").statusCode()).isEqualTo(200);
        assertThat(admin.get("/swagger-ui/swagger-initializer.js").statusCode()).isEqualTo(200);

        // El acceso a Swagger no concede permisos ajenos (ADMIN sin DOCENTE sigue recibiendo 403 en rutas docentes).
        admin.problema(admin.get("/api/docente/cursos"), 403);

        // Conservación estricta de CSRF en escritura con sesión de administrador.
        var sinCsrf = admin.enviar(admin.peticion("/api/me")
                .header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofByteArray(
                        mapper.writeValueAsBytes(Map.of("nombre", "Admin Actualizado", "email", ADMIN_EMAIL)))));
        var problemaCsrf = admin.problema(sinCsrf, 403);
        assertThat(problemaCsrf.path("code").asText()).isEqualTo("CSRF_INVALIDO");

        var actualizado = admin.json(admin.cambiar("PUT", "/api/me",
                Map.of("nombre", "Admin Swagger Verificado", "email", ADMIN_EMAIL)), 200);
        assertThat(actualizado.path("nombre").asText()).isEqualTo("Admin Swagger Verificado");

        // Tras logout, la documentación y Swagger UI dejan de ser accesibles inmediatamente.
        assertThat(admin.post("/api/auth/logout", Map.of()).statusCode()).isEqualTo(204);
        admin.problema(admin.get("/v3/api-docs"), 401);
        admin.problema(admin.get("/swagger-ui/index.html"), 401);
    }

    @Test
    void documentoOpenApiEsValidoCompletoYNoExponeEntidadesNiCamposSensibles() throws Exception {
        var admin = sesionAdmin();
        JsonNode doc = admin.json(admin.get("/v3/api-docs"), 200);

        assertThat(doc.path("openapi").asText()).startsWith("3.");
        assertThat(doc.path("info").path("title").asText()).isEqualTo("ANATOMIX API REST");
        assertThat(doc.path("info").path("version").asText()).isEqualTo("1.0.0-eva3");
        assertThat(doc.path("info").path("description").asText())
                .contains("ANATOMIX")
                .contains("X-CSRF-TOKEN");
        assertThat(doc.path("servers").get(0).path("url").asText()).isEqualTo("/");

        List<String> etiquetas = new java.util.ArrayList<>();
        doc.path("tags").forEach(tag -> etiquetas.add(tag.path("name").asText()));
        assertThat(etiquetas).containsExactlyElementsOf(ETIQUETAS_ESPERADAS);

        // Esquemas de seguridad reales (cookie HttpOnly + cabecera CSRF).
        JsonNode schemes = doc.path("components").path("securitySchemes");
        assertThat(schemes.path("sesion").path("type").asText()).isEqualTo("apiKey");
        assertThat(schemes.path("sesion").path("in").asText()).isEqualTo("cookie");
        assertThat(schemes.path("sesion").path("name").asText()).isEqualTo("JSESSIONID");
        assertThat(schemes.path("csrf").path("type").asText()).isEqualTo("apiKey");
        assertThat(schemes.path("csrf").path("in").asText()).isEqualTo("header");
        assertThat(schemes.path("csrf").path("name").asText()).isEqualTo("X-CSRF-TOKEN");

        // Esquemas de error RFC 9457 (ProblemDetail + fieldErrors).
        JsonNode schemas = doc.path("components").path("schemas");
        assertThat(schemas.has("Problema"))
                .as("Esquemas presentes: " + schemas.fieldNames())
                .isTrue();
        JsonNode problemaProps = schemas.path("Problema").path("properties");
        assertThat(problemaProps.has("type"))
                .as("Contenido de Problema: " + schemas.path("Problema"))
                .isTrue();
        assertThat(problemaProps.has("title")).isTrue();
        assertThat(problemaProps.has("status")).isTrue();
        assertThat(problemaProps.has("detail")).isTrue();
        assertThat(problemaProps.has("instance")).isTrue();
        assertThat(problemaProps.has("code")).isTrue();
        assertThat(problemaProps.has("traceId")).isTrue();
        assertThat(problemaProps.has("fieldErrors")).isTrue();
        assertThat(schemas.path("ErrorCampo").path("properties").has("field")).isTrue();
        assertThat(schemas.path("ErrorCampo").path("properties").has("message")).isTrue();

        // Endpoints representativos de los 14 dominios.
        JsonNode paths = doc.path("paths");
        List<String> rutasPrincipales = List.of(
                "/api/estado",
                "/api/auth/csrf",
                "/api/auth/registro",
                "/api/auth/login",
                "/api/auth/me",
                "/api/auth/logout",
                "/api/me",
                "/api/me/password",
                "/api/docente/catalogo-anatomia",
                "/api/videos/publicados",
                "/api/modelos/ojo/manifest",
                "/api/modelos/ojo/archivo",
                "/api/exploracion/eventos",
                "/api/me/apuntes",
                "/api/docente/cursos",
                "/api/docente/cursos/{cursoId}/invitacion",
                "/api/me/inscripciones",
                "/api/docente/estudiantes",
                "/api/docente/actividades",
                "/api/actividades/publicadas",
                "/api/docente/cursos/{cursoId}/practicas",
                "/api/docente/cursos/{cursoId}/examen",
                "/api/evaluaciones/{actividadId}/resumen",
                "/api/me/cursos/{cursoId}/practica/resumen",
                "/api/docente/cursos/{cursoId}/recursos",
                "/api/docente/estudiantes/{inscripcionId}/fichas",
                "/api/me/cursos/{cursoId}/fichas",
                "/api/solicitudes-docente",
                "/api/admin/resumen",
                "/api/admin/solicitudes-docente",
                "/api/admin/actividades",
                "/api/admin/videos",
                "/api/admin/papelera",
                "/api/admin/auditoria");
        for (String ruta : rutasPrincipales) {
            assertThat(paths.has(ruta)).as("Falta ruta en OpenAPI: " + ruta).isTrue();
        }

        // Separación limpia de etiquetas en controladores mixtos.
        assertThat(paths.path("/api/videos/publicados").path("get").path("tags").size()).isEqualTo(1);
        assertThat(paths.path("/api/videos/publicados").path("get").path("tags").get(0).asText())
                .isEqualTo("Catálogo anatómico");
        assertThat(paths.path("/api/me/cursos/{cursoId}/recursos/{recursoId}/archivo").path("get").path("tags").size())
                .isEqualTo(1);
        assertThat(paths.path("/api/me/cursos/{cursoId}/recursos/{recursoId}/archivo").path("get").path("tags").get(0).asText())
                .isEqualTo("Materiales educativos");

        // Conteo total, verificación de CSRF en todos los métodos mutables y sin fugas de parámetros servlet/security.
        int totalOperaciones = 0;
        Set<String> mutables = Set.of("post", "put", "patch", "delete");
        Set<String> parametrosProhibidos = Set.of("principal", "actor", "request", "response", "autenticacion", "token", "sesion");
        for (Map.Entry<String, JsonNode> entryPath : paths.properties()) {
            for (Map.Entry<String, JsonNode> entryOp : entryPath.getValue().properties()) {
                String metodo = entryOp.getKey();
                JsonNode op = entryOp.getValue();
                totalOperaciones++;

                assertThat(op.path("tags").size()).as(metodo + " " + entryPath.getKey()).isGreaterThanOrEqualTo(1);
                assertThat(op.path("summary").asText()).as(metodo + " " + entryPath.getKey()).isNotBlank();

                if (mutables.contains(metodo)) {
                    boolean tieneCsrf = false;
                    for (JsonNode req : op.path("security")) {
                        if (req.has("csrf")) {
                            tieneCsrf = true;
                        }
                    }
                    assertThat(tieneCsrf).as("Operación mutable sin requisito CSRF: " + metodo + " " + entryPath.getKey())
                            .isTrue();
                }

                for (JsonNode param : op.path("parameters")) {
                    assertThat(parametrosProhibidos).doesNotContain(param.path("name").asText());
                }
            }
        }
        assertThat(totalOperaciones).isEqualTo(131);
        assertThat(paths.size()).isEqualTo(104);

        // Compatibilidad OpenAPI de los nuevos campos en el endpoint de entrega directa de actividades.
        JsonNode respuestaInProps = schemas.path("RespuestaIn").path("properties");
        assertThat(respuestaInProps.has("preguntaId")).isTrue();
        assertThat(respuestaInProps.has("opcionId")).isTrue();
        assertThat(respuestaInProps.has("opcionIds")).isTrue();
        JsonNode respuestaOutProps = schemas.path("RespuestaOut").path("properties");
        assertThat(respuestaOutProps.has("preguntaId")).isTrue();
        assertThat(respuestaOutProps.has("opcionCorrectaId")).isTrue();
        assertThat(respuestaOutProps.has("opcionesCorrectasIds")).isTrue();

        // Representación de respuestas paginadas PageDto<T>.
        List<String> esquemasPaginados = new java.util.ArrayList<>();
        schemas.fieldNames().forEachRemaining(nombre -> {
            if (nombre.startsWith("PageDto")) {
                esquemasPaginados.add(nombre);
            }
        });
        assertThat(esquemasPaginados).isNotEmpty();
        for (String nombre : esquemasPaginados) {
            JsonNode props = schemas.path(nombre).path("properties");
            assertThat(props.has("items")).as(nombre).isTrue();
            assertThat(props.has("page")).as(nombre).isTrue();
            assertThat(props.has("size")).as(nombre).isTrue();
            assertThat(props.has("totalElements")).as(nombre).isTrue();
            assertThat(props.has("totalPages")).as(nombre).isTrue();
        }

        // Binarios, GLB, multipart y MongoDB 503/429.
        JsonNode glbResp = paths.path("/api/modelos/ojo/archivo").path("get")
                .path("responses").path("200").path("content").path("model/gltf-binary").path("schema");
        assertThat(glbResp.path("format").asText()).isEqualTo("binary");

        assertThat(paths.path("/api/solicitudes-docente").path("post")
                .path("requestBody").path("content").has("multipart/form-data")).isTrue();

        JsonNode eventosResp = paths.path("/api/exploracion/eventos").path("post").path("responses");
        assertThat(eventosResp.has("201")).isTrue();
        assertThat(eventosResp.has("200")).isTrue();
        assertThat(eventosResp.has("429")).isTrue();
        assertThat(eventosResp.has("503")).isTrue();

        // Ausencia de entidades JPA y campos sensibles internos en todos los esquemas.
        Set<String> nombresEsquemas = new HashSet<>();
        schemas.fieldNames().forEachRemaining(nombresEsquemas::add);
        assertThat(nombresEsquemas).doesNotContain(
                "Usuario", "RecursoEducativo", "SolicitudDocente", "Curso", "InscripcionCurso",
                "FichaAsignada", "EventoExploracionDocument", "AuditoriaConsolidada",
                "ApuntePersonal", "Pregunta", "OpcionRespuesta", "VideoEducativo");

        Set<String> camposSensibles = Set.of(
                "passwordHash", "password_hash", "rutaPrivada", "ruta_privada",
                "rutaAlmacenamiento", "epocaSesion", "documentoPng", "codigoHash");
        schemas.properties().forEach(entry -> {
            JsonNode props = entry.getValue().path("properties");
            props.fieldNames().forEachRemaining(prop -> assertThat(camposSensibles)
                    .as("Campo sensible expuesto en esquema " + entry.getKey() + ": " + prop)
                    .doesNotContain(prop));
        });
    }

    @Test
    void todasLasRespuestasDeErrorDeLos131EndpointsUsanProblemJsonYEsquemaProblema() throws Exception {
        var admin = sesionAdmin();
        JsonNode doc = admin.json(admin.get("/v3/api-docs"), 200);

        JsonNode schemas = doc.path("components").path("schemas");
        JsonNode problema = schemas.path("Problema");
        JsonNode errorCampo = schemas.path("ErrorCampo");
        assertThat(problema.path("properties").path("fieldErrors").path("items").path("$ref").asText())
                .isEqualTo("#/components/schemas/ErrorCampo");
        List<String> problemaRequeridos = new java.util.ArrayList<>();
        problema.path("required").forEach(n -> problemaRequeridos.add(n.asText()));
        assertThat(problemaRequeridos).containsExactlyInAnyOrder(
                "type", "title", "status", "detail", "instance", "code", "traceId");
        List<String> errorCampoRequeridos = new java.util.ArrayList<>();
        errorCampo.path("required").forEach(n -> errorCampoRequeridos.add(n.asText()));
        assertThat(errorCampoRequeridos).containsExactlyInAnyOrder("field", "message");

        JsonNode paths = doc.path("paths");
        int totalOperaciones = 0;
        int totalRespuestasError = 0;
        Set<String> rutasCon413 = new HashSet<>();
        Set<String> rutasCon415 = new HashSet<>();
        Set<String> rutasCon429 = new HashSet<>();
        Set<String> rutasCon500 = new HashSet<>();
        Set<String> rutasCon503 = new HashSet<>();

        for (Map.Entry<String, JsonNode> entryPath : paths.properties()) {
            String ruta = entryPath.getKey();
            for (Map.Entry<String, JsonNode> entryOp : entryPath.getValue().properties()) {
                String metodo = entryOp.getKey();
                String etiquetaOp = metodo.toUpperCase(java.util.Locale.ROOT) + " " + ruta;
                JsonNode responses = entryOp.getValue().path("responses");
                totalOperaciones++;

                for (Map.Entry<String, JsonNode> entryResp : responses.properties()) {
                    String codigo = entryResp.getKey();
                    JsonNode resp = entryResp.getValue();

                    if (codigo.startsWith("4") || codigo.startsWith("5")) {
                        totalRespuestasError++;
                        assertThat(resp.path("description").asText())
                                .as("Descripción faltante en " + etiquetaOp + " -> " + codigo)
                                .isNotBlank();
                        JsonNode content = resp.path("content");
                        List<String> mediaTypes = new java.util.ArrayList<>();
                        content.fieldNames().forEachRemaining(mediaTypes::add);
                        assertThat(mediaTypes)
                                .as("Content-Type inválido en " + etiquetaOp + " -> " + codigo)
                                .containsExactly("application/problem+json");
                        String ref = content.path("application/problem+json").path("schema").path("$ref").asText();
                        assertThat(ref)
                                .as("Esquema de error inválido en " + etiquetaOp + " -> " + codigo)
                                .isEqualTo("#/components/schemas/Problema");

                        if ("413".equals(codigo)) {
                            rutasCon413.add(etiquetaOp);
                        } else if ("415".equals(codigo)) {
                            rutasCon415.add(etiquetaOp);
                        } else if ("429".equals(codigo)) {
                            rutasCon429.add(etiquetaOp);
                        } else if ("500".equals(codigo)) {
                            rutasCon500.add(etiquetaOp);
                        } else if ("503".equals(codigo)) {
                            rutasCon503.add(etiquetaOp);
                        }
                    } else if ("204".equals(codigo)) {
                        assertThat(resp.path("content").isEmpty())
                                .as("Respuesta 204 no debe declarar cuerpo en " + etiquetaOp)
                                .isTrue();
                    } else if ("200".equals(codigo) || "201".equals(codigo)) {
                        assertThat(resp.toString())
                                .as("Respuesta exitosa no debe usar Problema en " + etiquetaOp + " -> " + codigo)
                                .doesNotContain("#/components/schemas/Problema")
                                .doesNotContain("#/components/schemas/ErrorCampo");
                    }
                }
            }
        }

        assertThat(totalOperaciones).isEqualTo(131);
        assertThat(paths.size()).isEqualTo(104);

        // Compatibilidad OpenAPI de los nuevos campos en el endpoint de entrega directa de actividades.
        JsonNode respuestaInProps = schemas.path("RespuestaIn").path("properties");
        assertThat(respuestaInProps.has("preguntaId")).isTrue();
        assertThat(respuestaInProps.has("opcionId")).isTrue();
        assertThat(respuestaInProps.has("opcionIds")).isTrue();
        JsonNode respuestaOutProps = schemas.path("RespuestaOut").path("properties");
        assertThat(respuestaOutProps.has("preguntaId")).isTrue();
        assertThat(respuestaOutProps.has("opcionCorrectaId")).isTrue();
        assertThat(respuestaOutProps.has("opcionesCorrectasIds")).isTrue();
        assertThat(totalRespuestasError).isGreaterThan(400);

        // Regresión explícita sobre endpoints donde springdoc heredaba PerfilOut / GuardarRespuestasOut en errores.
        for (String codigo : List.of("400", "401", "403", "409")) {
            JsonNode respMe = paths.path("/api/me").path("put").path("responses").path(codigo);
            assertThat(respMe.path("content").path("application/problem+json").path("schema").path("$ref").asText())
                    .isEqualTo("#/components/schemas/Problema");
            assertThat(respMe.toString()).doesNotContain("PerfilOut");
        }
        for (String codigo : List.of("400", "401", "403", "404", "409")) {
            JsonNode respGuardar = paths.path("/api/evaluaciones/{actividadId}/intentos/{intentoId}/respuestas")
                    .path("put").path("responses").path(codigo);
            assertThat(respGuardar.path("content").path("application/problem+json").path("schema").path("$ref").asText())
                    .isEqualTo("#/components/schemas/Problema");
            assertThat(respGuardar.toString()).doesNotContain("GuardarRespuestasOut");
        }

        // Correspondencia exacta de 413, 415, 429, 500 y 503 con las rutas aplicables del backend.
        assertThat(rutasCon413).containsExactlyInAnyOrder(
                "POST /api/solicitudes-docente",
                "POST /api/docente/cursos/{cursoId}/recursos/archivos",
                "PUT /api/docente/cursos/{cursoId}/recursos/{recursoId}/archivo");
        assertThat(rutasCon415).containsExactlyInAnyOrder(
                "POST /api/solicitudes-docente",
                "POST /api/docente/cursos/{cursoId}/recursos/archivos",
                "PUT /api/docente/cursos/{cursoId}/recursos/{recursoId}/archivo");
        assertThat(rutasCon429).containsExactlyInAnyOrder(
                "POST /api/exploracion/eventos",
                "GET /api/invitaciones/{codigo}",
                "POST /api/me/inscripciones");
        assertThat(rutasCon500).containsExactlyInAnyOrder(
                "GET /api/modelos/ojo/manifest",
                "GET /api/modelos/ojo/archivo",
                "GET /api/docente/cursos/{cursoId}/recursos/{recursoId}/archivo",
                "GET /api/me/cursos/{cursoId}/recursos/{recursoId}/archivo");
        assertThat(rutasCon503).containsExactlyInAnyOrder("POST /api/exploracion/eventos");
    }
}
