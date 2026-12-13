package cl.anatomix;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;

/** Un cliente por sesión real. Las aserciones de estado no imprimen cookies ni cuerpos sensibles. */
final class NavegadorDePrueba {
    private final URI base;
    private final ObjectMapper mapper;
    private final CookieManager cookies = new CookieManager();
    private final HttpClient cliente = HttpClient.newBuilder().cookieHandler(cookies)
            .connectTimeout(Duration.ofSeconds(5)).build();
    private String cabeceraCsrf;
    private String tokenCsrf;

    NavegadorDePrueba(int puerto, ObjectMapper mapper) {
        base = URI.create("http://127.0.0.1:" + puerto);
        this.mapper = mapper;
    }

    HttpRequest.Builder peticion(String ruta) {
        return HttpRequest.newBuilder(base.resolve(ruta)).timeout(Duration.ofSeconds(20));
    }

    HttpResponse<byte[]> enviar(HttpRequest.Builder solicitud) throws Exception {
        return cliente.send(solicitud.build(), HttpResponse.BodyHandlers.ofByteArray());
    }

    HttpResponse<byte[]> get(String ruta) throws Exception {
        return enviar(peticion(ruta).GET());
    }

    HttpResponse<byte[]> renovarCsrf() throws Exception {
        var respuesta = get("/api/auth/csrf");
        var salida = json(respuesta, 200);
        cabeceraCsrf = salida.required("headerName").asText();
        tokenCsrf = salida.required("token").asText();
        assertThat(tokenCsrf.isBlank()).isFalse();
        return respuesta;
    }

    String idSesion() {
        return cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> "JSESSIONID".equals(cookie.getName()))
                .map(HttpCookie::getValue).findFirst().orElseThrow();
    }

    HttpResponse<byte[]> post(String ruta, Map<String, ?> datos) throws Exception {
        return enviar(conCsrf(peticion(ruta)).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofByteArray(mapper.writeValueAsBytes(datos))));
    }

    HttpResponse<byte[]> cambiar(String metodo, String ruta, Map<String, ?> datos) throws Exception {
        return enviar(conCsrf(peticion(ruta)).header("Content-Type", "application/json")
                .method(metodo, HttpRequest.BodyPublishers.ofByteArray(mapper.writeValueAsBytes(datos))));
    }

    HttpResponse<byte[]> solicitarDocencia(String tipo, byte[] archivo) throws Exception {
        String limite = "anatomix-" + UUID.randomUUID();
        var cuerpo = new ByteArrayOutputStream();
        var datos = Map.of("institucion", "Institución de prueba", "motivo", "Prueba automatizada",
                "correoInstitucional", "docencia@example.invalid");
        cuerpo.write(("--" + limite + "\r\nContent-Disposition: form-data; name=\"datos\"\r\n"
                + "Content-Type: application/json\r\n\r\n").getBytes(UTF_8));
        cuerpo.write(mapper.writeValueAsBytes(datos));
        cuerpo.write(("\r\n--" + limite + "\r\nContent-Disposition: form-data; name=\"archivo\"; "
                + "filename=\"comprobante.png\"\r\nContent-Type: " + tipo + "\r\n\r\n").getBytes(UTF_8));
        cuerpo.write(archivo);
        cuerpo.write(("\r\n--" + limite + "--\r\n").getBytes(UTF_8));
        return enviar(conCsrf(peticion("/api/solicitudes-docente"))
                .header("Content-Type", "multipart/form-data; boundary=" + limite)
                .POST(HttpRequest.BodyPublishers.ofByteArray(cuerpo.toByteArray())));
    }

    HttpResponse<byte[]> subirVideoLocal(Map<String, ?> datos, String tipo, byte[] archivo) throws Exception {
        String limite = "anatomix-" + UUID.randomUUID();
        var cuerpo = new ByteArrayOutputStream();
        cuerpo.write(("--" + limite + "\r\nContent-Disposition: form-data; name=\"datos\"\r\n"
                + "Content-Type: application/json\r\n\r\n").getBytes(UTF_8));
        cuerpo.write(mapper.writeValueAsBytes(datos));
        cuerpo.write(("\r\n--" + limite + "\r\nContent-Disposition: form-data; name=\"archivo\"; "
                + "filename=\"video.mp4\"\r\nContent-Type: " + tipo + "\r\n\r\n").getBytes(UTF_8));
        cuerpo.write(archivo);
        cuerpo.write(("\r\n--" + limite + "--\r\n").getBytes(UTF_8));
        return enviar(conCsrf(peticion("/api/admin/videos/local"))
                .header("Content-Type", "multipart/form-data; boundary=" + limite)
                .POST(HttpRequest.BodyPublishers.ofByteArray(cuerpo.toByteArray())));
    }

    HttpResponse<byte[]> reemplazarVideoLocal(String id, long version, String tipo, byte[] archivo) throws Exception {
        String limite = "anatomix-" + UUID.randomUUID();
        var cuerpo = new ByteArrayOutputStream();
        cuerpo.write(("--" + limite + "\r\nContent-Disposition: form-data; name=\"archivo\"; "
                + "filename=\"video.mp4\"\r\nContent-Type: " + tipo + "\r\n\r\n").getBytes(UTF_8));
        cuerpo.write(archivo);
        cuerpo.write(("\r\n--" + limite + "--\r\n").getBytes(UTF_8));
        return enviar(conCsrf(peticion("/api/admin/videos/" + id + "/archivo?version=" + version))
                .header("Content-Type", "multipart/form-data; boundary=" + limite)
                .PUT(HttpRequest.BodyPublishers.ofByteArray(cuerpo.toByteArray())));
    }

    JsonNode json(HttpResponse<byte[]> respuesta, int estado) throws Exception {
        assertThat(respuesta.statusCode()).isEqualTo(estado);
        return mapper.readTree(respuesta.body());
    }

    JsonNode problema(HttpResponse<byte[]> respuesta, int estado) throws Exception {
        JsonNode problema = json(respuesta, estado);
        assertThat(respuesta.headers().firstValue("Content-Type").orElse(""))
                .startsWith("application/problem+json");
        assertThat(problema.path("status").asInt()).isEqualTo(estado);
        return problema;
    }

    HttpRequest.Builder conCsrf(HttpRequest.Builder solicitud) {
        if (cabeceraCsrf != null) {
            solicitud.header(cabeceraCsrf, tokenCsrf);
        }
        return solicitud;
    }
}
