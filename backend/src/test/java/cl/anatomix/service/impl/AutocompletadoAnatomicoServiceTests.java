package cl.anatomix.service.impl;

import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AutocompletadoAnatomicoServiceTests {
    private final MediaWikiService wiki = mock(MediaWikiService.class);
    private final MedlinePlusService medline = mock(MedlinePlusService.class);
    private final InvestigacionEnfermedadesService investigacion = mock(InvestigacionEnfermedadesService.class);
    private final ModeloAnatomicoRepository modelos = mock(ModeloAnatomicoRepository.class);
    private final UnidadAnatomicaRepository unidades = mock(UnidadAnatomicaRepository.class);

    @Test
    void conservaInvestigacionPatologicaCuandoFallanAmbasFuentesAnatomicas() throws Exception {
        when(wiki.recuperar(anyString())).thenThrow(new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE));
        when(wiki.buscar(anyString(), anyString())).thenThrow(new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE));
        when(medline.buscarRelacionadas(anyString())).thenThrow(new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE));
        var tema = new MedlinePlusService.Tema("verificado", "Queratitis", "Inflamación de la córnea.", List.of(),
                "https://medlineplus.gov/spanish/", null, false, false);
        when(investigacion.investigar(anyList(), anyString(), anyList()))
                .thenReturn(new InvestigacionEnfermedadesService.Resultado(List.of(tema), List.of(), false));
        var sugerencia = servicio().sugerir(UUID.randomUUID(), estructura(), 5);
        assertThat(sugerencia.descripcion()).isNull();
        assertThat(sugerencia.funcion()).isNull();
        assertThat(sugerencia.datosClave()).isEmpty();
        assertThat(sugerencia.enfermedades()).containsExactly(tema);
        assertThat(sugerencia.avisos()).anyMatch(aviso -> aviso.contains("MedlinePlus"));
        verify(investigacion).investigar(argThat(nombres -> nombres.contains("Córnea")), anyString(), anyList());
    }

    @Test
    void conservaTextoAnatomicoAunqueLaInvestigacionDeEnfermedadesEsteIncompleta() throws Exception {
        when(wiki.recuperar(anyString())).thenReturn(new MediaWikiService.Articulo(1, "Córnea",
                "La córnea es una membrana transparente situada en la parte anterior del ojo. La córnea protege el ojo de agentes externos.",
                "123", "https://es.wikipedia.org/w/index.php?oldid=123", Instant.now(), List.of(), false));
        when(investigacion.investigar(anyList(), anyString(), anyList()))
                .thenReturn(new InvestigacionEnfermedadesService.Resultado(List.of(), List.of(), true));
        var sugerencia = servicio().sugerir(UUID.randomUUID(), estructura(), 5);
        assertThat(sugerencia.descripcion()).contains("membrana transparente");
        assertThat(sugerencia.enfermedades()).isEmpty();
        assertThat(sugerencia.avisos()).contains("Algunas fuentes no pudieron completar la consulta.");
        assertThat(sugerencia.fuentes()).anyMatch(fuente -> fuente.revision().equals("123"));
    }

    private AutocompletadoAnatomicoService servicio() throws Exception {
        var modelo = mock(ModeloAnatomico.class);
        var unidad = mock(UnidadAnatomica.class);
        when(modelo.getUnidadId()).thenReturn(UUID.randomUUID());
        when(modelos.findById(any())).thenReturn(Optional.of(modelo));
        when(unidades.findById(any())).thenReturn(Optional.of(unidad));
        when(unidad.getNombre()).thenReturn("Ojo humano");
        return new AutocompletadoAnatomicoService(wiki, new ExtractorContenidoAnatomico(), medline, modelos, unidades, new ObjectMapper(), investigacion);
    }

    private EstructuraAnatomica estructura() {
        var estructura = mock(EstructuraAnatomica.class);
        when(estructura.getId()).thenReturn(UUID.randomUUID());
        when(estructura.getModeloId()).thenReturn(UUID.fromString("00000000-0000-0000-0000-000000000101"));
        when(estructura.getMeshKey()).thenReturn("cornea");
        when(estructura.getNombre()).thenReturn("Córnea");
        return estructura;
    }
}
