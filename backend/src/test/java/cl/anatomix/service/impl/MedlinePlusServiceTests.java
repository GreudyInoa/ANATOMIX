package cl.anatomix.service.impl;

import com.fasterxml.jackson.databind.ObjectMapper;
import cl.anatomix.entity.ContenidoEstructura;
import cl.anatomix.entity.EnfermedadAnatomica;
import cl.anatomix.repository.ContenidoEstructuraRepository;
import cl.anatomix.repository.EnfermedadAnatomicaRepository;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

class MedlinePlusServiceTests {
    private final MedlinePlusService servicio = new MedlinePlusService(null, null, new ObjectMapper());

    @Test
    @SuppressWarnings("unchecked")
    void autocompletadoExigeIdentidadEspecificaRelacionAnatomicaYReutilizaHistorica() throws Exception {
        var repositorio = mock(EnfermedadAnatomicaRepository.class);
        var historica = mock(EnfermedadAnatomica.class);
        when(historica.getId()).thenReturn("cataratas");
        when(historica.getContenido()).thenReturn("{\"nombre\":\"Cataratas\"}");
        when(repositorio.findAll()).thenReturn(List.of(historica));
        var http = mock(HttpClient.class);
        String xml = """
                <nlmSearchResult><list>
                <document><content name="healthTopic"><health-topic id="1" title="Salud ocular" url="https://medlineplus.gov/spanish/eyehealth.html"><full-summary>Información sobre el cristalino y cataratas.</full-summary><also-called>Catarata</also-called></health-topic></content></document>
                <document><content name="healthTopic"><health-topic id="2" title="Cataratas" url="https://medlineplus.gov/spanish/cataract.html"><full-summary>Opacidad del cristalino.</full-summary></health-topic></content></document>
                <document><content name="healthTopic"><health-topic id="3" title="Catarata" url="https://medlineplus.gov/spanish/otra.html"><full-summary>Contenido sobre otro tejido.</full-summary></health-topic></content></document>
                </list></nlmSearchResult>
                """;
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenAnswer(invocacion -> {
            var respuesta = (HttpResponse<java.io.InputStream>) mock(HttpResponse.class);
            when(respuesta.statusCode()).thenReturn(200);
            when(respuesta.body()).thenReturn(new ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8)));
            return respuesta;
        });
        var verificada = new MedlinePlusService(repositorio, mock(ContenidoEstructuraRepository.class),
                new ObjectMapper(), http).verificarEnfermedad("Catarata", List.of("Cristalino"));
        assertThat(verificada.errorExterno()).isFalse();
        assertThat(verificada.resultados()).extracting(MedlinePlusService.Tema::id).containsExactly("cataratas");
        verify(repositorio, never()).save(any());
        verify(repositorio, never()).saveAndFlush(any());
    }

    @Test
    void leeIdentidadYTextoSeguroDeTemaEspanol() throws Exception {
        String xml = """
                <nlmSearchResult><list><document url="https://medlineplus.gov/spanish/glaucoma.html">
                <content name="healthTopic"><health-topic id="1924" title="Glaucoma" language="Spanish"
                url="https://medlineplus.gov/spanish/glaucoma.html">
                <also-called>Presión ocular alta</also-called>
                <full-summary>&lt;p&gt;Enfermedad &lt;b&gt;ocular&lt;/b&gt;.&lt;/p&gt;</full-summary>
                </health-topic></content></document></list></nlmSearchResult>
                """;
        var temas = servicio.procesarXml(xml.getBytes(StandardCharsets.UTF_8));
        assertThat(temas).hasSize(1);
        assertThat(temas.getFirst().id()).isEqualTo("medlineplus:1924");
        assertThat(temas.getFirst().resumen()).isEqualTo("Enfermedad ocular.");
        assertThat(temas.getFirst().urlFuente()).isEqualTo("https://medlineplus.gov/spanish/glaucoma.html");
        assertThat(temas.getFirst().sinonimos()).containsExactly("Presión ocular alta");
    }

    @Test
    void rechazaDtdYEntidadesExternas() {
        String xml = """
                <!DOCTYPE nlmSearchResult [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>
                <nlmSearchResult><list><document><content name="healthTopic">
                <health-topic id="1" title="Prueba" url="https://medlineplus.gov/spanish/prueba.html">
                <full-summary>&xxe;</full-summary></health-topic></content></document></list></nlmSearchResult>
                """;
        assertThatThrownBy(() -> servicio.procesarXml(xml.getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(Exception.class);
    }

    @Test
    @SuppressWarnings("unchecked")
    void actualizaSoloCuandoCoincideElIdentificadorExterno() throws Exception {
        var repositorio = mock(EnfermedadAnatomicaRepository.class);
        var contenidos = mock(ContenidoEstructuraRepository.class);
        var http = mock(HttpClient.class);
        var respuesta = (HttpResponse<java.io.InputStream>) mock(HttpResponse.class);
        var enfermedad = new EnfermedadAnatomica("1924", "Glaucoma", "Resumen anterior",
                "https://medlineplus.gov/spanish/glaucoma.html", Instant.now().minus(Duration.ofDays(2)), "{}");
        var estructura = mock(ContenidoEstructura.class);
        when(estructura.getContenido()).thenReturn("{\"enfermedadesIds\":[\"" + enfermedad.getId() + "\"]}");
        when(contenidos.findAll()).thenReturn(List.of(estructura));
        when(repositorio.findAll()).thenReturn(List.of(enfermedad));
        when(respuesta.statusCode()).thenReturn(200);
        when(respuesta.body()).thenReturn(new ByteArrayInputStream("""
                <nlmSearchResult><list><document><content name="healthTopic">
                <health-topic id="9999" title="Otro tema" url="https://medlineplus.gov/spanish/otro.html">
                <full-summary>Otro contenido</full-summary></health-topic>
                </content></document></list></nlmSearchResult>
                """.getBytes(StandardCharsets.UTF_8)), new ByteArrayInputStream("""
                <nlmSearchResult><list><document><content name="healthTopic">
                <health-topic id="1924" title="Glaucoma" url="https://medlineplus.gov/spanish/glaucoma.html">
                <full-summary>Resumen actualizado</full-summary></health-topic>
                </content></document></list></nlmSearchResult>
                """.getBytes(StandardCharsets.UTF_8)));
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(respuesta);
        var actualizador = new MedlinePlusService(repositorio, contenidos, new ObjectMapper(), http);
        actualizador.actualizarAsociadas();
        assertThat(enfermedad.getResumen()).isEqualTo("Resumen anterior");
        verify(repositorio, never()).save(any(EnfermedadAnatomica.class));
        actualizador.actualizarAsociadas();
        assertThat(enfermedad.getResumen()).isEqualTo("Resumen actualizado");
        assertThat(enfermedad.getContenido()).contains(enfermedad.getId());
        verify(repositorio).save(enfermedad);
    }

    @Test
    void conservaLaFichaCuandoFallaMedlinePlus() throws Exception {
        var repositorio = mock(EnfermedadAnatomicaRepository.class);
        var contenidos = mock(ContenidoEstructuraRepository.class);
        var http = mock(HttpClient.class);
        var enfermedad = new EnfermedadAnatomica("1924", "Glaucoma", "Resumen conservado",
                "https://medlineplus.gov/spanish/glaucoma.html", Instant.now().minus(Duration.ofDays(2)), "{}");
        var estructura = mock(ContenidoEstructura.class);
        when(estructura.getContenido()).thenReturn("{\"enfermedadesIds\":[\"" + enfermedad.getId() + "\"]}");
        when(contenidos.findAll()).thenReturn(List.of(estructura));
        when(repositorio.findAll()).thenReturn(List.of(enfermedad));
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new IOException("Sin conexión"));
        new MedlinePlusService(repositorio, contenidos, new ObjectMapper(), http).actualizarAsociadas();
        assertThat(enfermedad.getResumen()).isEqualTo("Resumen conservado");
        verify(repositorio, never()).save(any(EnfermedadAnatomica.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void ordenaCoincidenciasDirectasYSeparaTemasRelacionados() throws Exception {
        var repositorio = mock(EnfermedadAnatomicaRepository.class);
        var http = mock(HttpClient.class);
        when(repositorio.findAll()).thenReturn(List.of());
        String xml = """
                <nlmSearchResult><list>
                <document><content name="healthTopic"><health-topic id="1" title="Salud ocular" url="https://medlineplus.gov/spanish/saludocular.html"><full-summary>Información sobre cataratas.</full-summary></health-topic></content></document>
                <document><content name="healthTopic"><health-topic id="2" title="Cataratas congénitas" url="https://medlineplus.gov/spanish/cataratascongenitas.html"/></content></document>
                <document><content name="healthTopic"><health-topic id="3" title="Cataratas" url="https://medlineplus.gov/spanish/cataratas.html"/></content></document>
                </list></nlmSearchResult>
                """;
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenAnswer(ignorado -> {
            var respuesta = (HttpResponse<java.io.InputStream>) mock(HttpResponse.class);
            when(respuesta.statusCode()).thenReturn(200);
            when(respuesta.body()).thenReturn(new ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8)));
            return respuesta;
        });
        var busqueda = new MedlinePlusService(repositorio, mock(ContenidoEstructuraRepository.class),
                new ObjectMapper(), http).buscar("CÁTaRATAS");
        assertThat(busqueda.resultados()).extracting(MedlinePlusService.Tema::nombre)
                .containsExactly("Cataratas", "Cataratas congénitas");
        assertThat(busqueda.relacionados()).extracting(MedlinePlusService.Tema::nombre)
                .containsExactly("Salud ocular");
    }
}
