package cl.anatomix;

import cl.anatomix.service.ProvisionAdminService;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

class ContenidoAnatomicoHttpTests extends PruebasHttp {
    private static final String ESTRUCTURA = "00000000-0000-0000-0000-000000000202";
    private static final String MODELO = "00000000-0000-0000-0000-000000000101";
    private static final String ADMIN_EMAIL = correoNuevo();
    private static final String ADMIN_PASSWORD = UUID.randomUUID().toString();

    @BeforeAll
    static void admin(@Autowired ProvisionAdminService provision) {
        provision.provisionar(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    @Test
    void edicionPersisteYLaLeeElContratoDelExplorador() throws Exception {
        Cuenta estudiante = registrar();
        autenticar(estudiante);
        NavegadorDePrueba admin = navegador();
        admin.renovarCsrf();
        admin.json(admin.post("/api/auth/login", Map.of("email", ADMIN_EMAIL, "password", ADMIN_PASSWORD)), 200);
        admin.renovarCsrf();
        String ruta = "/api/admin/catalogo/estructuras/" + ESTRUCTURA + "/educacion";
        JsonNode original = admin.json(admin.get(ruta), 200);
        String nombreOriginal = sql.queryForObject("SELECT nombre FROM estructura_anatomica WHERE id = ?", String.class, UUID.fromString(ESTRUCTURA));
        Map<String, Object> cambio = Map.of(
                "descripcion", "Descripción persistente de prueba.",
                "funcion", "Función persistente de prueba.",
                "datosClave", List.of("Dato persistente uno", "Dato persistente dos"),
                "enfermedadesIds", List.of("iritis"),
                "version", original.required("version").asLong());

        estudiante.sesion().problema(estudiante.sesion().cambiar("PUT", ruta, cambio), 403);
        estudiante.sesion().problema(estudiante.sesion().get(ruta), 403);
        estudiante.sesion().problema(estudiante.sesion().get("/api/admin/catalogo/enfermedades/buscar?q=glaucoma"), 403);
        var identidadAlterada = new java.util.LinkedHashMap<>(cambio);
        identidadAlterada.put("nombre", "Nombre incompatible de prueba");
        admin.problema(admin.cambiar("PUT", ruta, identidadAlterada), 400);
        assertThat(admin.json(admin.get(ruta), 200)).isEqualTo(original);
        JsonNode guardado = admin.json(admin.cambiar("PUT", ruta, cambio), 200);
        assertThat(guardado.path("contenido").path("nombre").asText()).isEqualTo(nombreOriginal);
        assertThat(guardado.path("version").asLong()).isGreaterThan(original.path("version").asLong());
        admin.problema(admin.cambiar("PUT", ruta, cambio), 409);

        JsonNode recargado = admin.json(admin.get(ruta), 200);
        assertThat(recargado.path("contenido").path("descripcion").asText()).isEqualTo("Descripción persistente de prueba.");
        JsonNode explorador = estudiante.sesion().json(estudiante.sesion().get(
                "/api/anatomia/modelos/" + MODELO + "/educacion"), 200);
        assertThat(explorador.path("estructuras").path("cornea").path("nombre").asText()).isEqualTo(nombreOriginal);
        assertThat(explorador.path("estructuras").path("cornea").path("datosClave").size()).isEqualTo(2);
        assertThat(explorador.path("enfermedades").path("iritis").path("queEs").asText()).isNotBlank();
        assertThat(explorador.path("estructuras").path("pupila").path("nombre").asText()).isEqualTo("Pupila");
        assertThat(sql.queryForObject("SELECT count(*) FROM auditoria_admin WHERE recurso_id = ? AND accion = 'CONTENIDO_ESTRUCTURA_EDITADO'", Long.class, UUID.fromString(ESTRUCTURA))).isEqualTo(1L);
        assertThat(sql.queryForObject("SELECT count(*) FROM enfermedad_anatomica WHERE id IN ('iritis','conjuntivitis','cataratas','glaucoma','uveitis') AND medlineplus_id IS NULL", Long.class)).isEqualTo(5L);
    }

    @Test
    void lecturaUsaIdentidadOriginalSinReescribirContenidoHistorico() throws Exception {
        UUID id = UUID.fromString("00000000-0000-0000-0000-000000000203");
        String original = sql.queryForObject("SELECT contenido FROM contenido_estructura WHERE estructura_id = ?", String.class, id);
        var historico = (com.fasterxml.jackson.databind.node.ObjectNode) mapper.readTree(original);
        historico.put("nombre", "Nombre incompatible introducido por una prueba");
        sql.update("UPDATE contenido_estructura SET contenido = ? WHERE estructura_id = ?", historico.toString(), id);
        try {
            var admin = navegador();
            admin.renovarCsrf();
            admin.json(admin.post("/api/auth/login", Map.of("email", ADMIN_EMAIL, "password", ADMIN_PASSWORD)), 200);
            var detalle = admin.json(admin.get("/api/admin/catalogo/estructuras/" + id + "/educacion"), 200);
            assertThat(detalle.path("contenido").path("nombre").asText()).isEqualTo("Iris");
            assertThat(detalle.path("contenido").path("descripcion")).isEqualTo(historico.path("descripcion"));
            assertThat(sql.queryForObject("SELECT contenido FROM contenido_estructura WHERE estructura_id = ?", String.class, id)).isEqualTo(historico.toString());
        } finally { sql.update("UPDATE contenido_estructura SET contenido = ? WHERE estructura_id = ?", original, id); }
    }
}
