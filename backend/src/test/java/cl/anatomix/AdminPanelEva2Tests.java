package cl.anatomix;

import cl.anatomix.entity.Actividad;
import cl.anatomix.service.ProvisionAdminService;
import com.fasterxml.jackson.databind.JsonNode;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

class AdminPanelEva2Tests extends PruebasHttp {
    private static final String ADMIN_EMAIL = correoNuevo();
    private static final String ADMIN_PASSWORD = UUID.randomUUID().toString();
    private static UUID adminId;

    @BeforeAll
    static void provisionInicial(@Autowired ProvisionAdminService provision) {
        adminId = provision.provisionar(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    private NavegadorDePrueba sesionAdmin() throws Exception {
        var cuenta = new Cuenta(adminId, ADMIN_EMAIL, ADMIN_PASSWORD, navegador());
        autenticar(cuenta);
        return cuenta.sesion();
    }

    private Cuenta estudianteAutenticado() throws Exception {
        var cuenta = registrar();
        autenticar(cuenta);
        return cuenta;
    }

    private Cuenta docenteAutenticado() throws Exception {
        var cuenta = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE')", cuenta.id());
        autenticar(cuenta);
        return cuenta;
    }

    private static byte[] pngMinimo() throws Exception {
        var imagen = new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB);
        var salida = new ByteArrayOutputStream();
        ImageIO.write(imagen, "png", salida);
        return salida.toByteArray();
    }

    private static Map<String, Object> entradaActividad(String titulo, long version, boolean conPreguntas) {
        List<Map<String, Object>> preguntas = new ArrayList<>();
        if (conPreguntas) {
            preguntas.add(Map.of(
                    "tipo", "ALTERNATIVAS",
                    "enunciado", "¿Qué estructura regula la entrada de luz al ojo?",
                    "explicacion", "El iris contrae y dilata la pupila.",
                    "puntos", new BigDecimal("2.00"),
                    "seleccionMultiple", false,
                    "opciones", List.of(
                            Map.of("texto", "Iris", "correcta", true),
                            Map.of("texto", "Esclerótica", "correcta", false),
                            Map.of("texto", "Nervio óptico", "correcta", false))));
            preguntas.add(Map.of(
                    "tipo", "VERDADERO_FALSO",
                    "enunciado", "La córnea es la capa transparente frontal del ojo.",
                    "explicacion", "Cubre el iris y la pupila.",
                    "puntos", new BigDecimal("1.00"),
                    "seleccionMultiple", false,
                    "opciones", List.of(
                            Map.of("texto", "Verdadero", "correcta", true),
                            Map.of("texto", "Falso", "correcta", false))));
        }
        return Map.of(
                "titulo", titulo,
                "descripcion", "Actividad educativa general del ojo humano.",
                "version", version,
                "preguntas", preguntas);
    }

    @Test
    void papeleraOrdenaVencimientosRealesAntesDeActividadesSinPlazo() throws Exception {
        var admin = sesionAdmin();
        String prefijo = "Vencimiento" + UUID.randomUUID().toString().replace("-", "");
        JsonNode actividad = admin.json(admin.post("/api/admin/actividades",
                entradaActividad(prefijo + " actividad", 0, false)), 201);
        JsonNode video = admin.json(admin.post("/api/admin/videos", Map.of(
                "titulo", prefijo + " video",
                "descripcion", "Video de prueba aislada.",
                "unidadId", Actividad.OJO_ID.toString(),
                "modeloId", "00000000-0000-0000-0000-000000000101",
                "urlExterna", "https://youtu.be/dQw4w9WgXcQ",
                "fuente", "Prueba aislada",
                "publicar", false,
                "version", 0)), 201);
        admin.cambiar("DELETE", "/api/admin/actividades/" + actividad.required("id").asText(), Map.of());
        admin.cambiar("DELETE", "/api/admin/videos/" + video.required("id").asText(), Map.of());

        JsonNode lista = admin.json(admin.get("/api/admin/papelera?q=" + prefijo
                + "&sort=vencimiento,asc&size=5"), 200).required("items");
        assertThat(lista).hasSize(2);
        assertThat(lista.get(0).required("tipo").asText()).isEqualTo("VIDEO_GENERAL");
        assertThat(lista.get(1).required("tipo").asText()).isEqualTo("ACTIVIDAD_GENERAL");
        Instant eliminadoEn = Instant.parse(lista.get(0).required("eliminadoEn").asText());
        Instant expiraEn = Instant.parse(lista.get(0).required("expiraEn").asText());
        assertThat(ChronoUnit.HOURS.between(eliminadoEn, expiraEn)).isEqualTo(168);
        assertThat(lista.get(1).path("expiraEn").isNull()).isTrue();
    }

    @Test
    void rechazaAccesoAnonimoEstudiantilYDocenteYPermiteAdmin() throws Exception {
        var anonimo = navegador();
        var estudiante = estudianteAutenticado().sesion();
        var docente = docenteAutenticado().sesion();
        var admin = sesionAdmin();

        for (String ruta : List.of(
                "/api/admin/resumen",
                "/api/admin/solicitudes-docente",
                "/api/admin/solicitudes-docente/resumen",
                "/api/admin/usuarios",
                "/api/admin/actividades",
                "/api/admin/videos",
                "/api/admin/catalogo",
                "/api/admin/papelera",
                "/api/admin/auditoria")) {
            anonimo.problema(anonimo.get(ruta), 401);
            estudiante.problema(estudiante.get(ruta), 403);
            docente.problema(docente.get(ruta), 403);
            assertThat(admin.get(ruta).statusCode()).isEqualTo(200);
        }
    }

    @Test
    void flujoSolicitudesConAuditoriaComprobanteYMetricasCoherentes() throws Exception {
        var solicitante = estudianteAutenticado();
        var admin = sesionAdmin();

        var creada = solicitante.sesion().json(
                solicitante.sesion().solicitarDocencia("image/png", pngMinimo()), 201);
        String solicitudId = creada.required("id").asText();

        var resumenSol = admin.json(admin.get("/api/admin/solicitudes-docente/resumen"), 200);
        assertThat(resumenSol.required("pendientes").asLong()).isGreaterThanOrEqualTo(1);

        var detalle = admin.json(admin.get("/api/admin/solicitudes-docente/" + solicitudId), 200);
        assertThat(detalle.required("solicitanteEmail").asText()).isEqualTo(solicitante.email());

        var docInline = admin.get("/api/admin/solicitudes-docente/" + solicitudId + "/documento?inline=true");
        assertThat(docInline.statusCode()).isEqualTo(200);
        assertThat(docInline.headers().firstValue("Content-Disposition").orElse("")).startsWith("inline");

        admin.json(admin.post("/api/admin/solicitudes-docente/" + solicitudId + "/correccion",
                Map.of("motivo", "Adjunta comprobante institucional más legible.")), 200);

        var reenviada = solicitante.sesion().json(
                solicitante.sesion().solicitarDocencia("image/png", pngMinimo()), 201);
        String solicitudId2 = reenviada.required("id").asText();

        var aprobada = admin.json(admin.post("/api/admin/solicitudes-docente/" + solicitudId2 + "/aprobar",
                Map.of("motivo", "Antecedentes verificados.")), 200);
        assertThat(aprobada.required("estado").asText()).isEqualTo("APROBADA");

        var perfilSolicitante = solicitante.sesion().json(solicitante.sesion().get("/api/auth/me"), 200);
        assertThat(perfilSolicitante.required("usuarioId").asText()).isEqualTo(solicitante.id().toString());
        assertThat(mapper.convertValue(perfilSolicitante.required("capacidades"), String[].class))
                .containsExactlyInAnyOrder("ESTUDIANTE", "DOCENTE");

        var resumenPanel = admin.json(admin.get("/api/admin/resumen"), 200);
        assertThat(resumenPanel.required("usuariosRegistrados").asLong()).isGreaterThanOrEqualTo(2);
        assertThat(resumenPanel.required("docentesVigentes").asLong()).isGreaterThanOrEqualTo(1);

        var usuarios = admin.json(admin.get("/api/admin/usuarios?q=" + solicitante.email()), 200);
        assertThat(usuarios.path("items")).hasSize(1);
        assertThat(usuarios.toString()).doesNotContain("passwordHash", "password_hash", "$2a$", "$2b$");

        var audit = admin.json(admin.get("/api/admin/auditoria?recursoTipo=SOLICITUD_DOCENTE"), 200);
        assertThat(audit.path("totalElements").asLong()).isGreaterThanOrEqualTo(2);
        assertThat(audit.toString()).doesNotContain("passwordHash", "$2a$", "$2b$");
    }

    @Test
    void actividadesGeneralesCicloCompletoVisibilidadEstudiantilYAislamientoDocente() throws Exception {
        var admin = sesionAdmin();
        var docente = docenteAutenticado();
        var estudiante = estudianteAutenticado();

        // Actividad privada de biblioteca docente NO puede ser gestionada por admin.
        JsonNode actDocente = docente.sesion().json(
                docente.sesion().post("/api/docente/actividades", entradaActividad("Privada Docente", 0, true)), 201);
        String idDocente = actDocente.required("id").asText();
        admin.problema(admin.get("/api/admin/actividades/" + idDocente), 403);
        admin.problema(admin.cambiar("DELETE", "/api/admin/actividades/" + idDocente, Map.of()), 403);

        // Borrador vacío no se puede publicar (409).
        JsonNode borrador = admin.json(
                admin.post("/api/admin/actividades", entradaActividad("Actividad General Ojo", 0, false)), 201);
        String id = borrador.required("id").asText();
        assertThat(borrador.required("estado").asText()).isEqualTo("BORRADOR");
        admin.problema(admin.cambiar("PATCH", "/api/admin/actividades/" + id + "/estado",
                Map.of("version", borrador.required("version").asLong(), "accion", "PUBLICAR")), 409);

        // Estudiante no puede ver borrador.
        estudiante.sesion().problema(estudiante.sesion().get("/api/actividades/" + id), 403);

        // Editar agregando preguntas y publicar.
        JsonNode editada = admin.json(
                admin.cambiar("PUT", "/api/admin/actividades/" + id,
                        entradaActividad("Actividad General Ojo V2", borrador.required("version").asLong(), true)),
                200);
        assertThat(editada.required("cantidadPreguntas").asInt()).isEqualTo(2);

        JsonNode publicada = admin.json(
                admin.cambiar("PATCH", "/api/admin/actividades/" + id + "/estado",
                        Map.of("version", editada.required("version").asLong(), "accion", "PUBLICAR")),
                200);
        assertThat(publicada.required("estado").asText()).isEqualTo("PUBLICADA");

        // Visible para estudiantes autenticados en /api/actividades/publicadas y resoluble sin exponer claves.
        JsonNode listadoEst = estudiante.sesion().json(
                estudiante.sesion().get("/api/actividades/publicadas?q=General%20Ojo"), 200);
        assertThat(listadoEst.path("items").findValuesAsText("id")).contains(id);

        JsonNode vistaEst = estudiante.sesion().json(estudiante.sesion().get("/api/actividades/" + id), 200);
        assertThat(vistaEst.toString()).doesNotContain("\"correcta\":true");

        // Registrar un intento real del estudiante mediante el flujo EVA2 (/api/evaluaciones/{id}/intentos).
        JsonNode iniciado = estudiante.sesion().json(
                estudiante.sesion().post("/api/evaluaciones/" + id + "/intentos/iniciar", Map.of()), 201);
        String intentoId = iniciado.required("intentoId").asText();
        List<Map<String, Object>> respuestas = new ArrayList<>();
        for (JsonNode p : iniciado.path("preguntas")) {
            respuestas.add(Map.of(
                    "preguntaId", p.required("id").asText(),
                    "opcionIds", List.of(p.path("opciones").get(0).required("id").asText())));
        }
        JsonNode entregado = estudiante.sesion().json(
                estudiante.sesion().post("/api/evaluaciones/" + id + "/intentos/" + intentoId + "/entregar",
                        Map.of("version", iniciado.required("version").asLong(), "respuestas", respuestas)),
                200);
        assertThat(entregado.required("puntajeObtenido").decimalValue()).isEqualByComparingTo("3.00");

        // Archivar -> ya no visible para estudiante -> Restaurar desde archivo vuelve a BORRADOR -> bloqueo de edición por intentos históricos.
        JsonNode archivada = admin.json(
                admin.cambiar("PATCH", "/api/admin/actividades/" + id + "/estado",
                        Map.of("version", publicada.required("version").asLong(), "accion", "ARCHIVAR")),
                200);
        assertThat(archivada.required("estado").asText()).isEqualTo("ARCHIVADA");
        estudiante.sesion().problema(estudiante.sesion().get("/api/actividades/" + id), 403);

        JsonNode restauradaArchivo = admin.json(
                admin.cambiar("PATCH", "/api/admin/actividades/" + id + "/estado",
                        Map.of("version", archivada.required("version").asLong(), "accion", "RESTAURAR")),
                200);
        assertThat(restauradaArchivo.required("estado").asText()).isEqualTo("BORRADOR");

        admin.problema(admin.cambiar("PUT", "/api/admin/actividades/" + id,
                entradaActividad("Intento Alterar Historial", restauradaArchivo.required("version").asLong(), true)),
                409);

        // Enviar a papelera y recuperar a BORRADOR conservando intentos históricos.
        assertThat(admin.cambiar("DELETE", "/api/admin/actividades/" + id, Map.of()).statusCode()).isEqualTo(204);
        JsonNode papelera = admin.json(admin.get("/api/admin/papelera?tipo=ACTIVIDAD_GENERAL"), 200);
        assertThat(papelera.path("items").findValuesAsText("id")).contains(id);
        Long versionEliminada = sql.queryForObject("select version from recurso_educativo where id = ?",
                Long.class, UUID.fromString(id));
        admin.problema(admin.post("/api/admin/papelera/ACTIVIDAD_GENERAL/" + id + "/eliminar-definitivamente",
                Map.of("version", versionEliminada)), 409);

        JsonNode recuperada = admin.json(
                admin.post("/api/admin/papelera/ACTIVIDAD_GENERAL/" + id + "/restaurar", Map.of()), 200);
        assertThat(recuperada.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(sql.queryForObject("select count(*) from intento_actividad where actividad_id=?",
                Integer.class, UUID.fromString(id))).isEqualTo(1);
    }

    @Test
    void videosEducativosValidanYoutubeYSeVinculanPorAnatomia() throws Exception {
        var admin = sesionAdmin();
        var estudiante = estudianteAutenticado();
        UUID unidadOjo = Actividad.OJO_ID;
        UUID modeloOjo = UUID.fromString("00000000-0000-0000-0000-000000000101");
        UUID estructuraIris = UUID.fromString("00000000-0000-0000-0000-000000000203");

        // Rechaza URL no autorizada / protocolo inseguro.
        admin.problema(admin.post("/api/admin/videos", Map.of(
                "titulo", "Video inválido",
                "descripcion", "Descripción válida",
                "unidadId", unidadOjo.toString(),
                "urlExterna", "http://evil.example/watch?v=dQw4w9WgXcQ",
                "fuente", "Fuente prueba",
                "publicar", true,
                "version", 0)), 400);

        JsonNode creado = admin.json(admin.post("/api/admin/videos", Map.of(
                "titulo", "Funcionamiento del iris",
                "descripcion", "Video educativo sobre el iris humano.",
                "unidadId", unidadOjo.toString(),
                "modeloId", modeloOjo.toString(),
                "urlExterna", "https://youtu.be/dQw4w9WgXcQ",
                "fuente", "Canal Anatómico Sintético",
                "licencia", "Licencia estándar de YouTube",
                "publicar", true,
                "version", 0)), 201);
        String videoId = creado.required("id").asText();
        sql.update("update video_educativo set estructura_id = ? where id = ?::uuid", estructuraIris, videoId);
        assertThat(creado.required("youtubeVideoId").asText()).isEqualTo("dQw4w9WgXcQ");
        assertThat(creado.required("estado").asText()).isEqualTo("PUBLICADA");
        JsonNode videosModelo = admin.json(admin.get("/api/admin/videos?modeloId=" + modeloOjo + "&estado=PUBLICADA&size=3"), 200);
        assertThat(videosModelo.path("items").findValuesAsText("id")).contains(videoId);
        assertThat(videosModelo.path("items").findValuesAsText("estado")).containsOnly("PUBLICADA");
        JsonNode videosBorrador = admin.json(admin.get("/api/admin/videos?modeloId=" + modeloOjo + "&estado=BORRADOR&size=3"), 200);
        assertThat(videosBorrador.path("items").findValuesAsText("id")).doesNotContain(videoId);

        // Estudiante autenticado puede consultar publicados; anónimo recibe 401.
        var anonimo = navegador();
        anonimo.problema(anonimo.get("/api/videos/publicados?unidadId=" + unidadOjo), 401);
        JsonNode publicados = estudiante.sesion().json(
                estudiante.sesion().get("/api/videos/publicados?unidadId=" + unidadOjo + "&estructuraId=" + estructuraIris),
                200);
        assertThat(publicados.required("items").findValuesAsText("id")).contains(videoId);
        assertThat(publicados.required("totalElements").asLong()).isGreaterThanOrEqualTo(1);

        admin.problema(admin.cambiar("PUT", "/api/admin/videos/" + videoId, Map.of(
                "titulo", "Cambio rechazado en publicado",
                "descripcion", "No debe modificarse.",
                "unidadId", unidadOjo.toString(),
                "modeloId", modeloOjo.toString(),
                "urlExterna", "https://youtu.be/dQw4w9WgXcQ",
                "fuente", "Fuente prueba",
                "version", creado.required("version").asLong())), 409);
        JsonNode borradorVideo = admin.json(admin.cambiar("PATCH", "/api/admin/videos/" + videoId + "/estado", Map.of(
                "version", creado.required("version").asLong(), "accion", "BORRADOR")), 200);
        JsonNode detalleBorradorVideo = admin.json(admin.get("/api/admin/videos/" + videoId), 200);
        assertThat(detalleBorradorVideo.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(detalleBorradorVideo.required("version").asLong()).isEqualTo(borradorVideo.required("version").asLong());

        JsonNode editado = admin.json(admin.cambiar("PUT", "/api/admin/videos/" + videoId, Map.of(
                "titulo", "Funcionamiento del iris actualizado",
                "descripcion", "Descripción actualizada.",
                "unidadId", unidadOjo.toString(),
                "modeloId", modeloOjo.toString(),
                "estructuraId", estructuraIris.toString(),
                "urlExterna", "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "fuente", "Canal Anatómico Sintético",
                "licencia", "CC BY 4.0",
                "publicar", true,
                "version", detalleBorradorVideo.required("version").asLong())), 200);
        assertThat(editado.required("titulo").asText()).isEqualTo("Funcionamiento del iris actualizado");
        JsonNode republicado = admin.json(admin.cambiar("PATCH", "/api/admin/videos/" + videoId + "/estado", Map.of(
                "version", editado.required("version").asLong(), "accion", "PUBLICAR")), 200);
        assertThat(republicado.required("estado").asText()).isEqualTo("PUBLICADA");

        assertThat(admin.cambiar("DELETE", "/api/admin/videos/" + videoId, Map.of()).statusCode()).isEqualTo(204);
        sql.update("update recurso_educativo set eliminado_en = ? where id = ?::uuid",
                java.sql.Timestamp.from(Instant.now().minus(200, ChronoUnit.HOURS)), videoId);
        JsonNode publicadosDespues = estudiante.sesion().json(
                estudiante.sesion().get("/api/videos/publicados?unidadId=" + unidadOjo), 200);
        assertThat(publicadosDespues.required("items").findValuesAsText("id")).doesNotContain(videoId);

        JsonNode restaurado = admin.json(
                admin.post("/api/admin/papelera/VIDEO_GENERAL/" + videoId + "/restaurar", Map.of()), 200);
        assertThat(restaurado.required("estado").asText()).isEqualTo("BORRADOR");

        // Consulta de catálogo no expone ruta_privada.
        JsonNode catalogo = admin.json(admin.get("/api/admin/catalogo"), 200);
        assertThat(catalogo.path("unidades")).isNotEmpty();
        assertThat(catalogo.toString()).doesNotContain("rutaPrivada", "exports/");

        assertThat(admin.cambiar("DELETE", "/api/admin/videos/" + videoId, Map.of()).statusCode()).isEqualTo(204);
        JsonNode papeleraFinal = admin.json(admin.get("/api/admin/papelera?tipo=VIDEO_GENERAL"), 200);
        long versionPapelera = -1;
        for (JsonNode itemPapelera : papeleraFinal.required("items")) {
            if (videoId.equals(itemPapelera.required("id").asText())) {
                versionPapelera = itemPapelera.required("version").asLong();
                break;
            }
        }
        assertThat(versionPapelera).isGreaterThanOrEqualTo(0);
        String rutaPurgar = "/api/admin/papelera/VIDEO_GENERAL/" + videoId + "/eliminar-definitivamente";
        estudiante.sesion().problema(estudiante.sesion().post(rutaPurgar, Map.of("version", versionPapelera)), 403);
        admin.problema(admin.post(rutaPurgar, Map.of("version", versionPapelera - 1)), 409);
        assertThat(admin.post(rutaPurgar, Map.of("version", versionPapelera)).statusCode()).isEqualTo(204);
        assertThat(sql.queryForObject("select count(*) from recurso_educativo where id = ?", Integer.class,
                UUID.fromString(videoId))).isZero();
        assertThat(sql.queryForObject("select estado_nuevo from auditoria_admin where recurso_id = ? and accion = 'VIDEO_PURGADO'",
                String.class, UUID.fromString(videoId))).isEqualTo("PURGADO");
        JsonNode auditoriaPurga = admin.json(admin.get(
                "/api/admin/auditoria?recursoTipo=VIDEO_GENERAL&accion=VIDEO_PURGADO&q=Funcionamiento"), 200);
        assertThat(auditoriaPurga.required("items").get(0).required("estadoNuevo").asText()).isEqualTo("PURGADO");
    }
}
