package cl.anatomix;

import cl.anatomix.entity.Actividad;
import cl.anatomix.service.ProvisionAdminService;
import cl.anatomix.service.AdminVideoService;
import cl.anatomix.service.PurgaPapeleraService;
import cl.anatomix.service.AlmacenamientoMaterialesService;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.InputStream;
import java.net.http.HttpRequest;
import java.util.Map;
import java.util.UUID;
import java.time.Instant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@TestPropertySource(properties = "anatomix.materiales.directorio=./target/test-uploads-video")
class VideosLocalesHttpTests extends PruebasHttp {
    private static final String MODELO_OJO_ID = "00000000-0000-0000-0000-000000000101";
    private static final String EMAIL = correoNuevo();
    private static final String PASSWORD = UUID.randomUUID().toString();
    private static UUID adminId;

    @Autowired AdminVideoService videos;
    @Autowired PurgaPapeleraService purga;
    @Autowired AlmacenamientoMaterialesService almacenamiento;

    @BeforeAll
    static void provision(@Autowired ProvisionAdminService provision) {
        adminId = provision.provisionar(EMAIL, PASSWORD);
    }

    private NavegadorDePrueba admin() throws Exception {
        var navegador = navegador();
        autenticar(new Cuenta(adminId, EMAIL, PASSWORD, navegador));
        return navegador;
    }

    private byte[] videoValido() throws Exception {
        try (InputStream entrada = getClass().getResourceAsStream("/video-local-valido.mp4")) {
            return entrada.readAllBytes();
        }
    }

    @Test
    void cargaPersisteReproducePorRangosYProtegeEstados() throws Exception {
        var admin = admin();
        var estudiante = registrar();
        autenticar(estudiante);
        byte[] contenido = videoValido();
        Map<String, Object> datos = Map.of(
                "titulo", "MP4 prueba " + UUID.randomUUID(),
                "descripcion", "",
                "unidadId", Actividad.OJO_ID.toString(),
                "modeloId", MODELO_OJO_ID,
                "fuente", "",
                "publicar", true,
                "version", 0);
        JsonNode creado = admin.json(admin.subirVideoLocal(datos, "video/mp4", contenido), 201);
        String id = creado.required("id").asText();
        assertThat(creado.required("archivoLocal").asBoolean()).isTrue();
        assertThat(creado.required("descripcion").asText()).isEmpty();
        assertThat(creado.required("fuente").asText()).isEmpty();
        assertThat(creado.required("tamanoBytes").asLong()).isEqualTo(contenido.length);
        assertThat(creado.path("youtubeVideoId").isNull()).isTrue();
        admin.problema(admin.cambiar("PUT", "/api/admin/videos/" + id + "/local", Map.of(
                "titulo", "Cambio rechazado", "descripcion", "", "unidadId", Actividad.OJO_ID.toString(),
                "modeloId", MODELO_OJO_ID, "fuente", "", "version", creado.required("version").asLong())), 409);
        admin.problema(admin.reemplazarVideoLocal(id, creado.required("version").asLong(), "video/mp4", contenido), 409);
        assertThat(admin.json(admin.get("/api/admin/videos/" + id), 200).required("archivoLocal").asBoolean()).isTrue();
        assertThat(estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?modeloId=" + MODELO_OJO_ID), 200)
                .required("items").findValuesAsText("id")).contains(id);
        String clave = sql.queryForObject("select ruta_privada from video_educativo where id = ?::uuid", String.class, id);
        assertThat(clave).startsWith("videos/" + id + "/");

        String ruta = "/api/videos/" + id + "/archivo";
        var parcial = estudiante.sesion().enviar(estudiante.sesion().peticion(ruta)
                .header("Range", "bytes=0-31").GET());
        assertThat(parcial.statusCode()).isEqualTo(206);
        assertThat(parcial.body()).hasSize(32);
        assertThat(parcial.headers().firstValue("Content-Range").orElse("")).startsWith("bytes 0-31/");
        assertThat(estudiante.sesion().get(ruta).body()).containsExactly(contenido);
        assertThat(estudiante.sesion().enviar(estudiante.sesion().peticion(ruta)
                .header("Range", "bytes=999999-").GET()).statusCode()).isEqualTo(416);
        assertThat(navegador().get(ruta).statusCode()).isEqualTo(401);
        assertThat(estudiante.sesion().get("/api/admin/videos/" + id + "/archivo").statusCode()).isEqualTo(403);

        JsonNode retirado = admin.json(admin.cambiar("PATCH", "/api/admin/videos/" + id + "/estado", Map.of(
                "version", creado.required("version").asLong(), "accion", "BORRADOR")), 200);
        JsonNode detalleBorrador = admin.json(admin.get("/api/admin/videos/" + id), 200);
        assertThat(detalleBorrador.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(detalleBorrador.required("version").asLong()).isEqualTo(retirado.required("version").asLong());
        String tituloEditado = "MP4 actualizado " + UUID.randomUUID();
        Map<String, Object> entradaEdicion = Map.of(
                "titulo", tituloEditado, "descripcion", "Información actualizada.",
                "unidadId", Actividad.OJO_ID.toString(), "modeloId", MODELO_OJO_ID,
                "fuente", "Autor de prueba", "version", detalleBorrador.required("version").asLong());
        JsonNode editado = admin.json(admin.cambiar("PUT", "/api/admin/videos/" + id + "/local", entradaEdicion), 200);
        assertThat(editado.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(admin.json(admin.get("/api/admin/videos/" + id), 200).required("titulo").asText()).isEqualTo(tituloEditado);
        admin.problema(admin.cambiar("PUT", "/api/admin/videos/" + id + "/local", entradaEdicion), 409);
        JsonNode republicado = admin.json(admin.cambiar("PATCH", "/api/admin/videos/" + id + "/estado", Map.of(
                "version", editado.required("version").asLong(), "accion", "PUBLICAR")), 200);
        assertThat(republicado.required("estado").asText()).isEqualTo("PUBLICADA");

        JsonNode borrador = admin.json(admin.subirVideoLocal(Map.of(
                "titulo", "MP4 borrador " + UUID.randomUUID(), "descripcion", "",
                "unidadId", Actividad.OJO_ID.toString(), "modeloId", MODELO_OJO_ID,
                "fuente", "", "publicar", false, "version", 0), "video/mp4", contenido), 201);
        String idBorrador = borrador.required("id").asText();
        assertThat(borrador.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(estudiante.sesion().get("/api/videos/" + idBorrador + "/archivo").statusCode()).isEqualTo(404);
        assertThat(estudiante.sesion().get("/api/videos/" + idBorrador + "/miniatura").statusCode()).isEqualTo(404);
        assertThat(navegador().get("/api/videos/" + idBorrador + "/miniatura").statusCode()).isEqualTo(401);
        assertThat(estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?modeloId=" + MODELO_OJO_ID), 200)
                .required("items").findValuesAsText("id")).doesNotContain(idBorrador);
        JsonNode publicado = admin.json(admin.cambiar("PATCH", "/api/admin/videos/" + idBorrador + "/estado",
                Map.of("version", borrador.required("version").asLong(), "accion", "PUBLICAR")), 200);
        assertThat(publicado.required("estado").asText()).isEqualTo("PUBLICADA");
        assertThat(estudiante.sesion().get("/api/videos/" + idBorrador + "/archivo").statusCode()).isEqualTo(200);

        assertThat(admin.cambiar("DELETE", "/api/admin/videos/" + id, Map.of()).statusCode()).isEqualTo(204);
        assertThat(estudiante.sesion().get(ruta).statusCode()).isEqualTo(404);
        assertThat(sql.queryForObject("select ruta_privada from video_educativo where id = ?::uuid", String.class, id))
                .isNotBlank();
        assertThat(almacenamiento.cargar(clave).exists()).isTrue();
        assertThat(videos.purgarVencidos(Instant.now().plusSeconds(2))).isGreaterThanOrEqualTo(1);
        assertThat(sql.queryForObject("select count(*) from auditoria_admin where recurso_id = ?::uuid and accion = 'VIDEO_PURGADO' and actor_sistema = 'SCHEDULER_D18'",
                Long.class, id)).isEqualTo(1L);
        assertThat(sql.queryForObject("select estado_nuevo from auditoria_admin where recurso_id = ?::uuid and accion = 'VIDEO_PURGADO' and actor_sistema = 'SCHEDULER_D18'",
                String.class, id)).isEqualTo("PURGADO");
        UUID pendiente = sql.queryForObject("select id from archivo_pendiente_purga where ruta_privada = ?",
                UUID.class, clave);
        assertThat(purga.procesarArchivoPendiente(pendiente)).isTrue();
        assertThatThrownBy(() -> almacenamiento.cargar(clave)).hasMessageContaining("404");
    }

    @Test
    void rechazaContenidoYFormatoInvalidosYConservaYoutube() throws Exception {
        var admin = admin();
        admin.problema(admin.post("/api/admin/videos", Map.of(
                "titulo", "Sin modelo " + UUID.randomUUID(), "descripcion", "Video de prueba",
                "unidadId", Actividad.OJO_ID.toString(), "urlExterna", "https://youtu.be/dQw4w9WgXcQ",
                "fuente", "Prueba", "publicar", false, "version", 0)), 400);
        admin.problema(admin.post("/api/admin/videos", Map.of(
                "titulo", "Estructura no permitida " + UUID.randomUUID(), "descripcion", "Video de prueba",
                "unidadId", Actividad.OJO_ID.toString(), "modeloId", MODELO_OJO_ID,
                "estructuraId", "00000000-0000-0000-0000-000000000203",
                "urlExterna", "https://youtu.be/dQw4w9WgXcQ",
                "fuente", "Prueba", "publicar", false, "version", 0)), 400);
        assertThat(admin.enviar(admin.peticion("/api/admin/videos/local")
                .header("Content-Type", "multipart/form-data; boundary=x")
                .POST(HttpRequest.BodyPublishers.ofString("--x--"))).statusCode()).isEqualTo(403);
        Map<String, Object> datos = Map.of("titulo", "Video inválido " + UUID.randomUUID(),
                "descripcion", "Video de prueba", "unidadId", Actividad.OJO_ID.toString(),
                "modeloId", MODELO_OJO_ID,
                "fuente", "Prueba", "publicar", false, "version", 0);
        admin.problema(admin.subirVideoLocal(datos, "video/mp4", new byte[] {1, 2, 3}), 400);
        admin.problema(admin.subirVideoLocal(datos, "application/octet-stream", videoValido()), 400);
        var datosConCampoYoutube = new java.util.HashMap<>(datos);
        datosConCampoYoutube.put("urlExterna", "");
        JsonNode errorContrato = admin.problema(admin.subirVideoLocal(datosConCampoYoutube, "video/mp4", videoValido()), 400);
        assertThat(errorContrato.required("fieldErrors").toString()).contains("cuerpo");
        var youtube = admin.json(admin.post("/api/admin/videos", Map.of(
                "titulo", "YouTube prueba " + UUID.randomUUID(), "descripcion", "",
                "unidadId", Actividad.OJO_ID.toString(), "urlExterna", "https://youtu.be/dQw4w9WgXcQ",
                "modeloId", MODELO_OJO_ID,
                "fuente", "", "publicar", true, "version", 0)), 201);
        assertThat(youtube.required("youtubeVideoId").asText()).isEqualTo("dQw4w9WgXcQ");
        assertThat(youtube.required("fuente").asText()).isEmpty();
        assertThat(youtube.required("descripcion").asText()).isEmpty();
        assertThat(youtube.required("estado").asText()).isEqualTo("PUBLICADA");
        var borradorSinAutor = admin.json(admin.post("/api/admin/videos", Map.of(
                "titulo", "YouTube sin autor " + UUID.randomUUID(),
                "unidadId", Actividad.OJO_ID.toString(), "urlExterna", "https://youtu.be/dQw4w9WgXcQ",
                "modeloId", MODELO_OJO_ID, "publicar", false, "version", 0)), 201);
        assertThat(borradorSinAutor.required("fuente").asText()).isEmpty();
        assertThat(borradorSinAutor.required("descripcion").asText()).isEmpty();
        assertThat(borradorSinAutor.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(youtube.required("archivoLocal").asBoolean()).isFalse();
        assertThat(admin.get("/api/admin/videos/" + youtube.required("id").asText() + "/archivo").statusCode())
                .isEqualTo(404);
    }

    @Test
    void reemplazoInvalidoConservaArchivoYReemplazoValidoEncolaAnterior() throws Exception {
        var admin = admin();
        byte[] mp4 = videoValido();
        JsonNode creado = admin.json(admin.subirVideoLocal(Map.of(
                "titulo", "Reemplazo MP4 " + UUID.randomUUID(),
                "descripcion", "Video local de prueba.",
                "unidadId", Actividad.OJO_ID.toString(),
                "modeloId", MODELO_OJO_ID,
                "fuente", "Prueba", "publicar", false, "version", 0), "video/mp4", mp4), 201);
        String id = creado.required("id").asText();
        long version = creado.required("version").asLong();
        String anterior = sql.queryForObject("select ruta_privada from video_educativo where id = ?::uuid", String.class, id);
        var miniaturaAnterior = cl.anatomix.service.impl.MiniaturasVideo.imagenDe(
                almacenamiento.cargar(anterior).getFile().toPath());
        java.nio.file.Files.write(miniaturaAnterior, new byte[] {(byte) 0xff, (byte) 0xd8, (byte) 0xff});
        admin.problema(admin.reemplazarVideoLocal(id, version, "video/mp4", new byte[] {1, 2, 3}), 400);
        assertThat(sql.queryForObject("select ruta_privada from video_educativo where id = ?::uuid", String.class, id))
                .isEqualTo(anterior);
        JsonNode reemplazado = admin.json(admin.reemplazarVideoLocal(id, version, "video/mp4", mp4), 200);
        assertThat(reemplazado.required("version").asLong()).isGreaterThan(version);
        String nuevo = sql.queryForObject("select ruta_privada from video_educativo where id = ?::uuid", String.class, id);
        assertThat(nuevo).isNotEqualTo(anterior);
        String estructuraHistorica = "00000000-0000-0000-0000-000000000203";
        sql.update("update video_educativo set estructura_id = ?::uuid where id = ?::uuid", estructuraHistorica, id);
        JsonNode metadatos = admin.json(admin.cambiar("PUT", "/api/admin/videos/" + id + "/local", Map.of(
                "titulo", "Video local actualizado " + UUID.randomUUID(),
                "descripcion", "Descripción educativa actualizada.",
                "unidadId", Actividad.OJO_ID.toString(),
                "modeloId", MODELO_OJO_ID,
                "fuente", "Autor de prueba",
                "version", reemplazado.required("version").asLong())), 200);
        assertThat(metadatos.required("archivoLocal").asBoolean()).isTrue();
        assertThat(sql.queryForObject("select estructura_id::text from video_educativo where id = ?::uuid", String.class, id))
                .isEqualTo(estructuraHistorica);
        assertThat(sql.queryForObject("select ruta_privada from video_educativo where id = ?::uuid", String.class, id))
                .isEqualTo(nuevo);
        UUID pendiente = sql.queryForObject("select id from archivo_pendiente_purga where ruta_privada = ?",
                UUID.class, anterior);
        assertThat(purga.procesarArchivoPendiente(pendiente)).isTrue();
        assertThatThrownBy(() -> almacenamiento.cargar(anterior)).hasMessageContaining("404");
        assertThat(java.nio.file.Files.exists(miniaturaAnterior)).isFalse();
        assertThat(almacenamiento.cargar(nuevo).exists()).isTrue();
    }
}
