package cl.anatomix.service.impl;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import static org.assertj.core.api.Assertions.assertThat;

@EnabledIfEnvironmentVariable(named = "ANATOMIX_REVALIDAR_FUENTES", matches = "true")
class RevalidacionCoberturaRealTests {
    @Test void aplicaElFiltroFinalALasConsultasRealesConservadas() throws Exception {
        var json = new ObjectMapper().findAndRegisterModules();
        var informe = json.readTree(Path.of("target/cobertura-fuentes-reales.json").toFile());
        assertThat(informe.size()).isEqualTo(17);
        var articulos = json.readValue(Path.of("target/articulos-fuentes-reales.json").toFile(),
                new com.fasterxml.jackson.core.type.TypeReference<Map<String, MediaWikiService.Articulo>>() {});
        var catalogo = json.readTree(getClass().getResourceAsStream("/anatomia/fuentes.json"))
                .path("00000000-0000-0000-0000-000000000101").path("estructuras");
        for (var fila : informe) {
            var sugerencia = (ObjectNode) fila.path("sugerencia");
            if (sugerencia == null || sugerencia.isMissingNode()) continue;
            List<String> nombres = new ArrayList<>(List.of(fila.path("estructura").asText()));
            String clave = ExtractorContenidoAnatomico.normalizar(nombres.getFirst()).replace(' ', '_');
            catalogo.path(clave).forEach(n -> nombres.add(n.asText()));
            ArrayNode aceptadas = json.createArrayNode();
            for (var tema : sugerencia.path("enfermedades")) {
                if (!tema.path("medlineplusId").isNull()) { aceptadas.add(tema); continue; }
                var articulo = articulos.values().stream().filter(a -> a.titulo().equals(tema.path("nombre").asText())).findFirst();
                if (articulo.isPresent() && InvestigacionEnfermedadesService.relacionada(articulo.get(), nombres)) aceptadas.add(tema);
            }
            sugerencia.set("enfermedades", aceptadas);
            ((ObjectNode) fila).put("revalidadoEn", Instant.now().toString());
            ((ObjectNode) fila).put("estado", !sugerencia.path("descripcion").isNull() && !sugerencia.path("funcion").isNull()
                    && !sugerencia.path("datosClave").isEmpty() && !aceptadas.isEmpty() ? "completo" : "parcial");
        }
        json.writerWithDefaultPrettyPrinter().writeValue(Path.of("target/cobertura-fuentes-reales.json").toFile(), informe);
    }
}
