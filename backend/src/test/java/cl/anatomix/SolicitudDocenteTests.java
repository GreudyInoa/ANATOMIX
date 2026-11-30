package cl.anatomix;

import cl.anatomix.service.ProvisionAdminService;
import com.fasterxml.jackson.databind.JsonNode;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageTypeSpecifier;
import javax.imageio.metadata.IIOMetadataNode;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SolicitudDocenteTests extends PruebasHttp {
    private static final String LISTADO = "/api/admin/solicitudes-docente";
    private static final String PROPIA = "/api/me/solicitud-docente";
    private static final String MARCA = "ANATOMIX-metadato-sintetico";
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

    private Cuenta estudiante() throws Exception {
        var cuenta = registrar();
        autenticar(cuenta);
        return cuenta;
    }

    private JsonNode solicitar(Cuenta cuenta) throws Exception {
        return cuenta.sesion().json(cuenta.sesion().solicitarDocencia("image/png", png(2, 2)), 201);
    }

    private static byte[] png(int ancho, int alto) throws Exception {
        var imagen = new BufferedImage(ancho, alto, BufferedImage.TYPE_BYTE_GRAY);
        var escritor = ImageIO.getImageWritersByFormatName("png").next();
        var datos = new ByteArrayOutputStream();
        try (var salida = ImageIO.createImageOutputStream(datos)) {
            var parametros = escritor.getDefaultWriteParam();
            var metadatos = escritor.getDefaultImageMetadata(new ImageTypeSpecifier(imagen), parametros);
            var raiz = new IIOMetadataNode("javax_imageio_png_1.0");
            var texto = new IIOMetadataNode("tEXt");
            var entrada = new IIOMetadataNode("tEXtEntry");
            entrada.setAttribute("keyword", "Comment");
            entrada.setAttribute("value", MARCA);
            texto.appendChild(entrada);
            raiz.appendChild(texto);
            metadatos.mergeTree(raiz.getNodeName(), raiz);
            escritor.setOutput(salida);
            escritor.write(null, new IIOImage(imagen, null, metadatos), parametros);
        } finally {
            escritor.dispose();
        }
        return datos.toByteArray();
    }

    @Test
    void provisionRepetidaNoCreaSegundaCuentaNiCambiaLaClave(@Autowired ProvisionAdminService provision)
            throws Exception {
        String otro = correoNuevo();
        assertThatThrownBy(() -> provision.provisionar(otro, UUID.randomUUID().toString()))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> provision.provisionar(ADMIN_EMAIL, UUID.randomUUID().toString()))
                .isInstanceOf(ResponseStatusException.class);
        assertThat(sql.queryForObject("select count(*) from usuario where email_normalizado=?", Integer.class, otro))
                .isZero();
        assertThat(sql.queryForObject("select usuario_id from provision_admin_inicial where id=1", UUID.class))
                .isEqualTo(adminId);
        var admin = sesionAdmin();
        admin.json(admin.get(LISTADO), 200);
    }

    @Test
    void soloAdminRevisaLosDocumentosYLaAprobacionConservaLaIdentidad() throws Exception {
        var solicitante = estudiante();
        var cliente = solicitante.sesion();
        var tercero = estudiante();
        cliente.problema(cliente.get(PROPIA), 404);
        var expediente = solicitar(solicitante);
        String id = expediente.required("id").asText();
        String detalle = LISTADO + "/" + id;
        assertThat(expediente.required("estado").asText()).isEqualTo("PENDIENTE");
        assertThat(expediente.required("solicitanteId").asText()).isEqualTo(solicitante.id().toString());
        assertThat(cliente.json(cliente.get(PROPIA), 200).required("id").asText()).isEqualTo(id);
        var ajeno = tercero.sesion();
        ajeno.problema(ajeno.get(PROPIA), 404);
        cliente.problema(cliente.solicitarDocencia("image/png", png(2, 2)), 409);
        verificarCapacidades(cliente, "ESTUDIANTE");

        var anonimo = navegador();
        anonimo.problema(anonimo.get(detalle + "/documento"), 401);
        cliente.problema(cliente.get("/api/docente/actividades"), 403);
        cliente.problema(cliente.get(LISTADO), 403);
        cliente.problema(cliente.get(detalle + "/documento"), 403);
        ajeno.problema(ajeno.post(detalle + "/aprobar", Map.of()), 403);
        var admin = sesionAdmin();
        var pagina = admin.json(admin.get(LISTADO + "?estado=PENDIENTE&page=0&size=50"), 200);
        assertThat(pagina.path("items").findValuesAsText("id")).contains(id);
        assertThat(admin.json(admin.get(detalle), 200).required("estado").asText()).isEqualTo("PENDIENTE");
        var documento = admin.get(detalle + "/documento");
        assertThat(documento.statusCode()).isEqualTo(200);
        assertThat(documento.headers().firstValue("Content-Type")).contains("image/png");
        assertThat(documento.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        assertThat(new String(documento.body(), StandardCharsets.ISO_8859_1)).doesNotContain(MARCA);
        assertThat(ImageIO.read(new ByteArrayInputStream(documento.body())).getWidth()).isEqualTo(2);

        var decision = admin.json(admin.post(detalle + "/aprobar", Map.of("motivo", "Revisión de prueba")), 200);
        assertThat(decision.required("estado").asText()).isEqualTo("APROBADA");
        assertThat(decision.required("decididoPor").asText()).isEqualTo(adminId.toString());
        assertThat(OffsetDateTime.parse(decision.required("decididoEn").asText())).isNotNull();
        verificarCapacidades(cliente, "ESTUDIANTE", "DOCENTE");
        assertThat(cliente.json(cliente.get("/api/auth/me"), 200).required("usuarioId").asText())
                .isEqualTo(solicitante.id().toString());
        assertThat(sql.queryForObject("select count(*) from perfil_estudiante where usuario_id=?",
                Integer.class, solicitante.id())).isOne();
        assertThat(sql.queryForObject("select solicitud_aprobada_id from perfil_docente where usuario_id=?",
                UUID.class, solicitante.id())).isEqualTo(UUID.fromString(id));
        assertThat(cliente.get("/api/docente/actividades").statusCode()).isEqualTo(200);
        cliente.problema(cliente.get(LISTADO), 403);
        admin.problema(admin.post(detalle + "/rechazar", Map.of("motivo", "Decisión repetida")), 409);
        admin.problema(admin.get(LISTADO + "/" + UUID.randomUUID() + "/documento"), 404);
        sql.update("delete from usuario_rol where usuario_id=? and rol='DOCENTE'", solicitante.id());
        verificarCapacidades(cliente, "ESTUDIANTE");
        cliente.problema(cliente.get("/api/docente/actividades"), 403);
        assertThat(cliente.json(cliente.get("/api/auth/me"), 200).required("usuarioId").asText())
                .isEqualTo(solicitante.id().toString());
    }

    @Test
    void correccionYRechazoPermitenNuevaSolicitudSinAlterarDecisionesPrevias() throws Exception {
        var cuenta = estudiante();
        var admin = sesionAdmin();
        for (var accion : List.of("correccion", "rechazar")) {
            String id = solicitar(cuenta).required("id").asText();
            String detalle = LISTADO + "/" + id;
            String motivo = "Antecedentes sintéticos insuficientes";
            admin.problema(admin.post(detalle + "/" + accion, Map.of()), 400);
            var revision = admin.json(admin.post(detalle + "/" + accion, Map.of("motivo", motivo)), 200);
            String esperado = accion.equals("correccion") ? "CORRECCION_SOLICITADA" : "RECHAZADA";
            assertThat(revision.required("estado").asText()).isEqualTo(esperado);
            assertThat(revision.required("motivoDecision").asText()).isEqualTo(motivo);
            admin.problema(admin.post(detalle + "/aprobar", Map.of()), 409);
        }
        String nuevo = solicitar(cuenta).required("id").asText();
        assertThat(cuenta.sesion().json(cuenta.sesion().get(PROPIA), 200).required("id").asText()).isEqualTo(nuevo);
        assertThat(sql.queryForList("select estado from solicitud_docente where solicitante_id=?", String.class,
                cuenta.id())).containsExactlyInAnyOrder("CORRECCION_SOLICITADA", "RECHAZADA", "PENDIENTE");
        verificarCapacidades(cuenta.sesion(), "ESTUDIANTE");
    }

    @Test
    void rechazaArchivosInvalidosSinDejarExpedientesHuerfanos() throws Exception {
        var cuenta = estudiante();
        var cliente = cuenta.sesion();
        cliente.problema(cliente.solicitarDocencia("image/jpeg", png(2, 2)), 415);
        cliente.problema(cliente.solicitarDocencia("image/png", new byte[]{1, 2, 3}), 415);
        cliente.problema(cliente.solicitarDocencia("image/png", png(2001, 2000)), 413);
        cliente.problema(cliente.solicitarDocencia("image/png", new byte[2 * 1024 * 1024 + 1]), 413);
        assertThat(sql.queryForObject("select count(*) from solicitud_docente where solicitante_id=?",
                Integer.class, cuenta.id())).isZero();
    }

    @Test
    void falloAlInsertarPerfilRevierteEstadoRolYActor() throws Exception {
        var cuenta = estudiante();
        UUID solicitud = UUID.fromString(solicitar(cuenta).required("id").asText());
        var admin = sesionAdmin();
        // El CHECK afecta exclusivamente a esta identidad UUID del contenedor de pruebas.
        sql.execute("alter table perfil_docente add constraint prueba_perfil_falla "
                + "check (usuario_id <> '" + cuenta.id() + "'::uuid)");
        try {
            var respuesta = admin.post(LISTADO + "/" + solicitud + "/aprobar", Map.of());
            assertThat(respuesta.statusCode()).isIn(409, 500);
            var pendiente = admin.json(admin.get(LISTADO + "/" + solicitud), 200);
            assertThat(pendiente.required("estado").asText()).isEqualTo("PENDIENTE");
            assertThat(pendiente.path("decididoPor").asText("")).isEmpty();
            assertThat(sql.queryForObject("select count(*) from perfil_docente where usuario_id=?",
                    Integer.class, cuenta.id())).isZero();
            verificarCapacidades(cuenta.sesion(), "ESTUDIANTE");
        } finally {
            sql.execute("alter table perfil_docente drop constraint prueba_perfil_falla");
        }
        admin.json(admin.post(LISTADO + "/" + solicitud + "/aprobar", Map.of()), 200);
    }

    @Test
    void solicitudesYDecisionesConcurrentesSoloSeAplicanUnaVez() throws Exception {
        var cuenta = estudiante();
        var otraSesion = new Cuenta(cuenta.id(), cuenta.email(), cuenta.password(), navegador());
        autenticar(otraSesion);
        byte[] archivo = png(2, 2);
        assertThat(simultaneas(() -> cuenta.sesion().solicitarDocencia("image/png", archivo).statusCode(),
                () -> otraSesion.sesion().solicitarDocencia("image/png", archivo).statusCode()))
                .containsExactlyInAnyOrder(201, 409);
        String id = cuenta.sesion().json(cuenta.sesion().get(PROPIA), 200).required("id").asText();
        var primerAdmin = sesionAdmin();
        var segundoAdmin = sesionAdmin();
        String detalle = LISTADO + "/" + id;
        assertThat(simultaneas(() -> primerAdmin.post(detalle + "/aprobar", Map.of()).statusCode(),
                () -> segundoAdmin.post(detalle + "/rechazar", Map.of("motivo", "Prueba concurrente")).statusCode()))
                .containsExactlyInAnyOrder(200, 409);
        var decision = primerAdmin.json(primerAdmin.get(detalle), 200);
        String estado = decision.required("estado").asText();
        assertThat(estado).isIn("APROBADA", "RECHAZADA");
        assertThat(decision.required("decididoPor").asText()).isEqualTo(adminId.toString());
        int esperados = estado.equals("APROBADA") ? 1 : 0;
        assertThat(sql.queryForObject("select count(*) from perfil_docente where usuario_id=?",
                Integer.class, cuenta.id())).isEqualTo(esperados);
        assertThat(sql.queryForObject("select count(*) from usuario_rol where usuario_id=? and rol='DOCENTE'",
                Integer.class, cuenta.id())).isEqualTo(esperados);
    }

    private void verificarCapacidades(NavegadorDePrueba cliente, String... capacidades) throws Exception {
        JsonNode perfil = cliente.json(cliente.get("/api/auth/me"), 200);
        assertThat(mapper.convertValue(perfil.required("capacidades"), String[].class))
                .containsExactlyInAnyOrder(capacidades);
    }

    private static List<Integer> simultaneas(Callable<Integer> primera, Callable<Integer> segunda) throws Exception {
        var listas = new CountDownLatch(2);
        var salida = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var resultados = List.of(primera, segunda).stream().map(operacion -> executor.submit(() -> {
                listas.countDown();
                assertThat(salida.await(10, TimeUnit.SECONDS)).isTrue();
                return operacion.call();
            })).toList();
            assertThat(listas.await(10, TimeUnit.SECONDS)).isTrue();
            salida.countDown();
            return List.of(resultados.get(0).get(30, TimeUnit.SECONDS), resultados.get(1).get(30, TimeUnit.SECONDS));
        }
    }
}
