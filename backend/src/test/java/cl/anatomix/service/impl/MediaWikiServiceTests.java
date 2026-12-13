package cl.anatomix.service.impl;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayInputStream;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class MediaWikiServiceTests {
    @Test
    @SuppressWarnings("unchecked")
    void usaHttpsControladoRedireccionesIdentidadRevisionYCache() throws Exception {
        var http = mock(HttpClient.class);
        var respuesta = (HttpResponse<java.io.InputStream>) mock(HttpResponse.class);
        when(respuesta.statusCode()).thenReturn(200);
        when(respuesta.body()).thenReturn(new ByteArrayInputStream("""
                {"query":{"redirects":[{"from":"Esclera","to":"Esclerótica"}],"pages":[{
                "pageid":12,"title":"Esclerótica","extract":"Membrana del ojo.",
                "revisions":[{"revid":123}],"links":[{"title":"Glaucoma"}]}]}}
                """.getBytes(StandardCharsets.UTF_8)));
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenAnswer(invocacion -> {
            HttpRequest solicitud = invocacion.getArgument(0);
            assertThat(solicitud.uri().getHost()).isEqualTo("es.wikipedia.org");
            assertThat(solicitud.uri().getScheme()).isEqualTo("https");
            assertThat(solicitud.uri().getQuery()).contains("redirects=1", "maxlag=5");
            return respuesta;
        });
        var servicio = new MediaWikiService(new ObjectMapper(), http);
        var articulo = servicio.recuperar("Esclera");
        assertThat(articulo.revision()).isEqualTo("123");
        assertThat(articulo.url()).endsWith("oldid=123");
        assertThat(servicio.recuperar("Esclera")).isSameAs(articulo);
        verify(http, times(1)).send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void respetaLimiteExternoSinReintentosInmediatos() throws Exception {
        var http = mock(HttpClient.class);
        var respuesta = (HttpResponse<java.io.InputStream>) mock(HttpResponse.class);
        when(respuesta.statusCode()).thenReturn(429);
        when(respuesta.headers()).thenReturn(HttpHeaders.of(Map.of("Retry-After", List.of("120")), (a, b) -> true));
        when(respuesta.body()).thenReturn(new ByteArrayInputStream(new byte[0]));
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(respuesta);
        var servicio = new MediaWikiService(new ObjectMapper(), http);
        assertThatThrownBy(() -> servicio.recuperar("Retina")).hasMessageContaining("503");
        assertThatThrownBy(() -> servicio.recuperar("Pupila")).hasMessageContaining("503");
        verify(http, times(1)).send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class));
    }
}
