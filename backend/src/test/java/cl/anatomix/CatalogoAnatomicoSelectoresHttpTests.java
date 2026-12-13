package cl.anatomix;

import cl.anatomix.service.ProvisionAdminService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

class CatalogoAnatomicoSelectoresHttpTests extends PruebasHttp {
    private static final UUID UNIDAD_OJO = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID MODELO_OJO = UUID.fromString("00000000-0000-0000-0000-000000000101");
    private static final String ADMIN_EMAIL = correoNuevo();
    private static final String ADMIN_PASSWORD = UUID.randomUUID().toString();
    private static UUID adminId;

    @BeforeAll
    static void admin(@Autowired ProvisionAdminService provision) {
        adminId = provision.provisionar(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    @Test
    void ojoEnRevisionEsSeleccionableYModeloRetiradoNoAdmiteNuevasAsociaciones() throws Exception {
        UUID retirado = UUID.randomUUID();
        sql.update("""
                insert into modelo_anatomico
                (id, unidad_id, ruta_privada, formato, autor, licencia, version_activo, bytes, sha256, estado)
                values (?, ?, 'prueba.glb', 'GLB', 'Prueba', 'Prueba', ?, 1, ?, 'RETIRADO')
                """, retirado, UNIDAD_OJO, "retirado-" + retirado, "0".repeat(64));
        var admin = navegador();
        autenticar(new Cuenta(adminId, ADMIN_EMAIL, ADMIN_PASSWORD, admin));

        var catalogo = admin.json(admin.get("/api/admin/catalogo"), 200);
        var modelos = catalogo.path("unidades").get(0).path("modelos");
        assertThat(modelos.toString()).contains(MODELO_OJO.toString(), retirado.toString());

        String sufijo = UUID.randomUUID().toString();
        var videoOjo = admin.json(admin.post("/api/admin/videos", video("Video ojo " + sufijo, MODELO_OJO)), 201);
        assertThat(videoOjo.path("modeloId").asText()).isEqualTo(MODELO_OJO.toString());
        var actividadOjo = admin.json(admin.post("/api/admin/actividades", actividad("Actividad ojo " + sufijo, MODELO_OJO)), 201);
        assertThat(actividadOjo.path("modeloId").asText()).isEqualTo(MODELO_OJO.toString());

        admin.problema(admin.post("/api/admin/videos", video("Video retirado " + sufijo, retirado)), 400);
        admin.problema(admin.post("/api/admin/actividades", actividad("Actividad retirada " + sufijo, retirado)), 400);

        sql.update("update modelo_anatomico set estado = 'RETIRADO' where id = ?", MODELO_OJO);
        Map<String, Object> edicionVideo = new java.util.HashMap<>(video("Video ojo editado " + sufijo, MODELO_OJO));
        edicionVideo.put("version", videoOjo.path("version").asLong());
        var videoConservado = admin.json(admin.cambiar("PUT", "/api/admin/videos/" + videoOjo.path("id").asText(), edicionVideo), 200);
        assertThat(videoConservado.path("modeloId").asText()).isEqualTo(MODELO_OJO.toString());
        Map<String, Object> edicionActividad = new java.util.HashMap<>(actividad("Actividad ojo editada " + sufijo, MODELO_OJO));
        edicionActividad.put("version", actividadOjo.path("version").asLong());
        var actividadConservada = admin.json(admin.cambiar("PUT", "/api/admin/actividades/" + actividadOjo.path("id").asText(), edicionActividad), 200);
        assertThat(actividadConservada.path("modeloId").asText()).isEqualTo(MODELO_OJO.toString());
    }

    private static Map<String, Object> video(String titulo, UUID modeloId) {
        return Map.of("titulo", titulo, "descripcion", "Descripción de prueba", "unidadId", UNIDAD_OJO,
                "modeloId", modeloId, "urlExterna", "https://youtu.be/dQw4w9WgXcQ", "fuente", "Prueba",
                "publicar", false, "version", 0);
    }

    private static Map<String, Object> actividad(String titulo, UUID modeloId) {
        return Map.of("titulo", titulo, "descripcion", "Descripción de prueba", "modeloId", modeloId,
                "estructuraIds", List.of(), "preguntas", List.of(), "version", 0);
    }
}
