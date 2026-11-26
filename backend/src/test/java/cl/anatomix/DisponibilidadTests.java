package cl.anatomix;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({DisponibilidadTests.ControladorDePrueba.class, DisponibilidadTests.AccesoDePrueba.class})
class DisponibilidadTests extends PostgresDePrueba {

    @LocalServerPort
    private int puerto;

    @Autowired
    private ObjectMapper mapper;

    private final HttpClient cliente = HttpClient.newHttpClient();

    private HttpResponse<String> solicitar(String metodo, String ruta) throws Exception {
        var peticion = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + puerto + ruta))
                .method(metodo, HttpRequest.BodyPublishers.noBody()).build();
        return cliente.send(peticion, HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void arrancaYExponeSoloElEstadoDelProceso() throws Exception {
        var respuesta = solicitar("GET", "/api/estado");
        assertThat(respuesta.statusCode()).isEqualTo(200);
        assertThat(mapper.readTree(respuesta.body())).isEqualTo(mapper.readTree("""
                {"estado":"disponible"}
                """));
    }

    @Test
    void rutaDesconocidaDevuelveProblemaEnEspanol() throws Exception {
        var respuesta = solicitar("GET", "/ausente?dato=privado");
        assertThat(respuesta.statusCode()).isEqualTo(404);
        assertThat(respuesta.headers().firstValue("Content-Type").orElseThrow())
                .startsWith("application/problem+json");
        JsonNode problema = mapper.readTree(respuesta.body());
        assertThat(problema.path("status").asInt()).isEqualTo(404);
        assertThat(problema.path("title").asText()).isEqualTo("Recurso no encontrado");
        assertThat(problema.path("code").asText()).isEqualTo("RECURSO_NO_ENCONTRADO");
        assertThat(problema.path("instance").asText()).isEqualTo("/ausente");
        assertThat(UUID.fromString(problema.path("traceId").asText())).isNotNull();
        assertThat(respuesta.body()).doesNotContain("privado", "stackTrace", "exception");
    }

    @Test
    void conservaLaCabeceraAllowParaUnMetodoNoAdmitido() throws Exception {
        var navegador = new NavegadorDePrueba(puerto, mapper);
        navegador.renovarCsrf();
        var respuesta = navegador.post("/api/estado", java.util.Map.of());
        assertThat(respuesta.statusCode()).isEqualTo(405);
        assertThat(respuesta.headers().firstValue("Allow").orElseThrow()).contains("GET");
        assertThat(mapper.readTree(respuesta.body()).path("code").asText())
                .isEqualTo("METODO_NO_PERMITIDO");
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class AccesoDePrueba {
        @Bean
        @Order(-1)
        SecurityFilterChain accesoAlFalloSintetico(HttpSecurity http) throws Exception {
            return http.securityMatcher("/prueba/fallo")
                    .authorizeHttpRequests(reglas -> reglas.anyRequest().permitAll()).build();
        }
    }

    @Test
    void falloInesperadoOcultaElDetalleInterno() throws Exception {
        var respuesta = solicitar("GET", "/prueba/fallo");
        assertThat(respuesta.statusCode()).isEqualTo(500);
        assertThat(mapper.readTree(respuesta.body()).path("code").asText()).isEqualTo("ERROR_INTERNO");
        assertThat(respuesta.body()).doesNotContain("detalle de prueba", "IllegalStateException");
    }

    @RestController
    static class ControladorDePrueba {
        @GetMapping("/prueba/fallo")
        public void fallar() {
            throw new IllegalStateException("detalle de prueba");
        }
    }
}
