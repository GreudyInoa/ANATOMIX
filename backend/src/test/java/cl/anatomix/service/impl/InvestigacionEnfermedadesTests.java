package cl.anatomix.service.impl;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
class InvestigacionEnfermedadesTests {
    @Test void investigaFueraDelArticuloInicialYPersisteSoloAlGuardar() {
        var wiki = org.mockito.Mockito.mock(MediaWikiService.class);
        var medline = org.mockito.Mockito.mock(MedlinePlusService.class);
        var repo = org.mockito.Mockito.mock(cl.anatomix.repository.EnfermedadAnatomicaRepository.class);
        org.mockito.Mockito.when(wiki.buscar(org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString())).thenReturn(List.of("Queratitis"));
        org.mockito.Mockito.when(wiki.recuperar("Queratitis")).thenReturn(articulo("Queratitis", "La queratitis es una inflamación de la córnea."));
        org.mockito.Mockito.when(wiki.respaldoMedico("Queratitis")).thenReturn(true);
        org.mockito.Mockito.when(medline.buscarRelacionadas("Córnea")).thenReturn(new MedlinePlusService.Busqueda(List.of(), List.of(), false));
        org.mockito.Mockito.when(medline.verificarEnfermedad(org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyList())).thenReturn(new MedlinePlusService.Busqueda(List.of(), List.of(), false));
        org.mockito.Mockito.when(repo.findAll()).thenReturn(List.of());
        org.mockito.Mockito.when(repo.saveAndFlush(org.mockito.ArgumentMatchers.any())).thenAnswer(i -> i.getArgument(0));
        var servicio = new InvestigacionEnfermedadesService(wiki, medline, repo, new com.fasterxml.jackson.databind.ObjectMapper());
        var resultado = servicio.investigar(List.of("Córnea"), "Ojo humano", List.of());
        assertThat(resultado.temas()).hasSize(1);
        org.mockito.Mockito.verify(repo, org.mockito.Mockito.never()).saveAndFlush(org.mockito.ArgumentMatchers.any());
        var guardada = servicio.guardar(resultado.temas().getFirst().id());
        assertThat(guardada.getMedlineplusId()).isNull();
        assertThat(guardada.getContenido()).contains("wikipediaId", "CC BY-SA");
    }
    @Test void exigePatologiaEspecificaYRelacionAnatomica() {
        assertThat(InvestigacionEnfermedadesService.relacionada(articulo("Queratitis", "La queratitis es una inflamación de la córnea."), List.of("Córnea"))).isTrue();
        assertThat(InvestigacionEnfermedadesService.relacionada(articulo("Queratitis", "La queratitis es una inflamación de otro tejido."), List.of("Retina"))).isFalse();
        assertThat(InvestigacionEnfermedadesService.relacionada(articulo("Cristalino", "El cristalino es una estructura ocular. Las cataratas son una enfermedad del cristalino."), List.of("Cristalino"))).isFalse();
        assertThat(InvestigacionEnfermedadesService.relacionada(articulo("Enfermedades oculares", "Las enfermedades afectan a la córnea."), List.of("Córnea"))).isFalse();
        assertThat(InvestigacionEnfermedadesService.relacionada(articulo("Patología", "Es una enfermedad de la retina a excepción de la fóvea."), List.of("Fóvea"))).isFalse();
    }
    private MediaWikiService.Articulo articulo(String titulo, String texto) {
        return new MediaWikiService.Articulo(1, titulo, texto, "123", "https://es.wikipedia.org/w/index.php?oldid=123", Instant.now(), List.of(), false);
    }
}
