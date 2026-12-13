package cl.anatomix.service.impl;

import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import static org.mockito.Mockito.*;

@EnabledIfEnvironmentVariable(named = "ANATOMIX_VERIFICAR_FUENTES", matches = "true")
class CoberturaFuentesRealesTests {
    @Test
    void evaluaLasDiecisieteIdentidadesConServiciosExternosReales() throws Exception {
        var json = new ObjectMapper().findAndRegisterModules();
        var modelos = mock(ModeloAnatomicoRepository.class);
        var unidades = mock(UnidadAnatomicaRepository.class);
        var modelo = mock(ModeloAnatomico.class);
        var unidad = mock(UnidadAnatomica.class);
        UUID modeloId = UUID.fromString("00000000-0000-0000-0000-000000000101");
        UUID unidadId = UUID.randomUUID();
        when(modelos.findById(modeloId)).thenReturn(Optional.of(modelo));
        when(modelo.getUnidadId()).thenReturn(unidadId);
        when(unidades.findById(unidadId)).thenReturn(Optional.of(unidad));
        when(unidad.getNombre()).thenReturn("Ojo humano");
        var enfermedades = mock(EnfermedadAnatomicaRepository.class);
        when(enfermedades.findAll()).thenReturn(List.of());
        var medline = new MedlinePlusService(enfermedades, mock(ContenidoEstructuraRepository.class), json);
        boolean reutilizar = "true".equals(System.getenv("ANATOMIX_REUSAR_FUENTES"));
        Map<String, MediaWikiService.Articulo> articulos = new LinkedHashMap<>();
        Path archivoArticulos = Path.of("target/articulos-fuentes-reales.json");
        if (reutilizar && Files.exists(archivoArticulos)) {
            articulos.putAll(json.readValue(archivoArticulos.toFile(),
                    new com.fasterxml.jackson.core.type.TypeReference<Map<String, MediaWikiService.Articulo>>() {}));
        }
        var wiki = new MediaWikiService(json) {
            @Override public synchronized Articulo recuperar(String titulo) {
                Articulo previo = articulos.get(titulo);
                if (previo != null && previo.consultadoEn().plus(java.time.Duration.ofHours(24)).isAfter(Instant.now())) return previo;
                Articulo articulo = super.recuperar(titulo);
                if (articulo != null) {
                    articulos.put(titulo, articulo);
                    try { json.writerWithDefaultPrettyPrinter().writeValue(Path.of("target/articulos-fuentes-reales.json").toFile(), articulos); }
                    catch (java.io.IOException ex) { throw new IllegalStateException(ex); }
                }
                return articulo;
            }
        };
        var servicio = new AutocompletadoAnatomicoService(wiki,
                new ExtractorContenidoAnatomico(), medline, modelos, unidades, json,
                new InvestigacionEnfermedadesService(wiki, medline, enfermedades, json));
        String[] nombres = {"Esclerótica", "Córnea", "Retina", "Pupila", "Nervio óptico", "Iris", "Cristalino", "Coroides",
                "Humor vítreo", "Humor acuoso", "Cuerpo ciliar", "Procesos ciliares", "Ligamentos suspensorios", "Disco óptico", "Mácula", "Fóvea", "Limbo"};
        String[] claves = {"esclerotica", "cornea", "retina", "pupila", "nervio_optico", "iris", "cristalino", "coroides",
                "humor_vitreo", "humor_acuoso", "cuerpo_ciliar", "procesos_ciliares", "ligamentos_suspensorios", "disco_optico", "macula", "fovea", "limbo"};
        List<Map<String, Object>> informe = new ArrayList<>();
        for (int i = 0; i < nombres.length; i++) {
            if (i > 0 && !reutilizar) Thread.sleep(12_000);
            var estructura = mock(EstructuraAnatomica.class);
            when(estructura.getId()).thenReturn(UUID.randomUUID());
            when(estructura.getModeloId()).thenReturn(modeloId);
            when(estructura.getMeshKey()).thenReturn(claves[i]);
            when(estructura.getNombre()).thenReturn(nombres[i]);
            Map<String, Object> fila = new LinkedHashMap<>();
            fila.put("estructura", nombres[i]);
            fila.put("consultadoEn", Instant.now().toString());
            try {
                var sugerencia = servicio.sugerir(UUID.randomUUID(), estructura, 0);
                fila.put("sugerencia", sugerencia);
                boolean hayContenido = sugerencia.descripcion() != null || sugerencia.funcion() != null
                        || !sugerencia.datosClave().isEmpty() || !sugerencia.enfermedades().isEmpty();
                fila.put("estado", sugerencia.descripcion() != null && sugerencia.funcion() != null
                        && !sugerencia.datosClave().isEmpty() && !sugerencia.enfermedades().isEmpty() ? "completo" : hayContenido ? "parcial" : "sin contenido verificable");
            } catch (Exception ex) {
                fila.put("estado", "sin resultado");
                fila.put("error", ex.getMessage());
            }
            informe.add(fila);
            Files.createDirectories(Path.of("target"));
            json.writerWithDefaultPrettyPrinter().writeValue(Path.of("target/cobertura-fuentes-reales.json").toFile(), informe);
            System.out.println("Cobertura real: " + nombres[i] + " · " + fila.get("estado"));
        }
    }
}
