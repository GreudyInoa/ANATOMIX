package cl.anatomix;

import cl.anatomix.service.ProvisionAdminService;
import cl.anatomix.service.impl.MediaWikiService;
import cl.anatomix.service.impl.MedlinePlusService;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@Import(AutocompletadoAnatomicoHttpTests.FuentesControladas.class)
class AutocompletadoAnatomicoHttpTests extends PruebasHttp {
    private static final String ESTRUCTURA = "00000000-0000-0000-0000-000000000205";
    private static final String EMAIL = correoNuevo();
    private static final String PASSWORD = UUID.randomUUID().toString();
    @Autowired MediaWikiService wiki;
    @Autowired MedlinePlusService medline;

    @TestConfiguration
    static class FuentesControladas {
        @Bean @Primary MediaWikiService wikiControlada() { return mock(MediaWikiService.class); }
        @Bean @Primary MedlinePlusService medlineControlada(cl.anatomix.repository.EnfermedadAnatomicaRepository enfermedades,
                cl.anatomix.repository.ContenidoEstructuraRepository contenidos, com.fasterxml.jackson.databind.ObjectMapper json) {
            var servicio = spy(new MedlinePlusService(enfermedades, contenidos, json));
            doReturn(new MedlinePlusService.Busqueda(List.of(), List.of(), false)).when(servicio).buscarRelacionadas(anyString());
            return servicio;
        }
    }

    @BeforeAll
    static void administrador(@Autowired ProvisionAdminService provision) {
        provision.provisionar(EMAIL, PASSWORD);
    }

    @Test
    void consultaSinPersistirGuardaAceptadasConProcedenciaYProtegeIdentidadPermisosYVersion() throws Exception {
        falloExternoConservaContenidoPersistido();
        Thread.sleep(10_100);
        var tema = new MedlinePlusService.Tema("medlineplus:6142", "Desprendimiento de retina", "Enfermedad verificada de la retina.",
                List.of(), "https://medlineplus.gov/spanish/retinaldetachment.html", "6142", true, false);
        when(wiki.recuperar("Retina")).thenReturn(new MediaWikiService.Articulo(45456, "Retina", """
                La retina es una capa sensible a la luz en el interior del ojo.
                La retina transforma la luz en impulsos nerviosos que llegan al cerebro.
                La retina contiene células que permiten distinguir colores y formas.
                == Enfermedades ==
                Desprendimiento de retina.
                """, "12345", "https://es.wikipedia.org/w/index.php?oldid=12345", Instant.now(), List.of("Desprendimiento de retina"), false));
        doReturn(new MedlinePlusService.Busqueda(List.of(tema), List.of(), false)).when(medline)
                .verificarEnfermedad(eq("Desprendimiento de retina"), anyList());
        doReturn(tema).when(medline).candidato("medlineplus:6142");
        var estudiante = registrar();
        autenticar(estudiante);
        String ruta = "/api/admin/catalogo/estructuras/" + ESTRUCTURA;
        var anonimo = navegador();
        anonimo.renovarCsrf();
        anonimo.problema(anonimo.post(ruta + "/autocompletar", Map.of()), 401);
        estudiante.sesion().problema(estudiante.sesion().post(ruta + "/autocompletar", Map.of()), 403);
        var admin = navegador();
        admin.renovarCsrf();
        admin.json(admin.post("/api/auth/login", Map.of("email", EMAIL, "password", PASSWORD)), 200);
        admin.renovarCsrf();
        var antes = admin.json(admin.get(ruta + "/educacion"), 200);
        String identidad = sql.queryForObject("SELECT nombre || mesh_key || modelo_id::text FROM estructura_anatomica WHERE id = ?", String.class, UUID.fromString(ESTRUCTURA));
        Long fichasAntes = sql.queryForObject("SELECT count(*) FROM enfermedad_anatomica", Long.class);
        var sugerencia = admin.json(admin.post(ruta + "/autocompletar", Map.of()), 200);
        assertThat(sugerencia.path("descripcion").asText()).contains("retina");
        assertThat(sugerencia.path("enfermedades").get(0).path("id").asText()).isEqualTo("medlineplus:6142");
        assertThat(admin.json(admin.get(ruta + "/educacion"), 200)).isEqualTo(antes);
        assertThat(sql.queryForObject("SELECT count(*) FROM enfermedad_anatomica", Long.class)).isEqualTo(fichasAntes);
        admin.problema(admin.post(ruta + "/autocompletar", Map.of()), 429);
        Map<String, Object> edicion = new LinkedHashMap<>();
        edicion.put("descripcion", sugerencia.path("descripcion").asText());
        edicion.put("funcion", "Función revisada por el administrador.");
        edicion.put("datosClave", List.of("Dato manual que se conserva."));
        edicion.put("enfermedadesIds", List.of("uveitis", "glaucoma", "medlineplus:6142"));
        edicion.put("version", antes.path("version").asLong());
        edicion.put("sugerenciaId", UUID.randomUUID());
        admin.problema(admin.cambiar("PUT", ruta + "/educacion", edicion), 409);
        edicion.put("sugerenciaId", sugerencia.path("id").asText());
        var guardado = admin.json(admin.cambiar("PUT", ruta + "/educacion", edicion), 200);
        assertThat(guardado.path("contenido").path("fuentes").get(0).path("revision").asText()).isEqualTo("12345");
        assertThat(guardado.path("contenido").path("fuentes").get(0).path("adaptado").asBoolean()).isTrue();
        assertThat(guardado.path("contenido").path("enfermedadesIds").toString()).contains("uveitis", "glaucoma");
        String externaId = guardado.path("contenido").path("enfermedadesIds").get(2).asText();
        assertThat(externaId).doesNotStartWith("medlineplus:");
        assertThat(sql.queryForObject("SELECT medlineplus_id FROM enfermedad_anatomica WHERE id = ?", String.class, externaId)).isEqualTo("6142");
        assertThat(guardado.path("contenido").path("fuentes").get(1).path("campos").get(0).asText()).isEqualTo("enfermedadesIds:" + externaId);
        assertThat(guardado.path("meshKey")).isEqualTo(antes.path("meshKey"));
        assertThat(sql.queryForObject("SELECT nombre || mesh_key || modelo_id::text FROM estructura_anatomica WHERE id = ?", String.class, UUID.fromString(ESTRUCTURA))).isEqualTo(identidad);
        assertThat(admin.json(admin.get(ruta + "/educacion"), 200)).isEqualTo(guardado);
        admin.problema(admin.cambiar("PUT", ruta + "/educacion", edicion), 409);
    }

    private void falloExternoConservaContenidoPersistido() throws Exception {
        when(wiki.recuperar("Córnea")).thenThrow(new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "Fuente no disponible"));
        var admin = navegador();
        admin.renovarCsrf();
        admin.json(admin.post("/api/auth/login", Map.of("email", EMAIL, "password", PASSWORD)), 200);
        admin.renovarCsrf();
        String ruta = "/api/admin/catalogo/estructuras/00000000-0000-0000-0000-000000000202";
        var antes = admin.json(admin.get(ruta + "/educacion"), 200);
        admin.json(admin.post(ruta + "/autocompletar", Map.of()), 200);
        assertThat(admin.json(admin.get(ruta + "/educacion"), 200)).isEqualTo(antes);
    }
}
