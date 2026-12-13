package cl.anatomix.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MediaWikiService {
    private static final Duration VIGENCIA = Duration.ofHours(24);
    private static final int MAX_RESPUESTA = 1_048_576;
    private final ObjectMapper json;
    private final HttpClient http;
    private final Map<String, Entrada> cache = new LinkedHashMap<>();
    private long siguienteSolicitud;
    private Instant bloqueadoHasta = Instant.MIN;

    public record Articulo(long id, String titulo, String texto, String revision, String url,
            Instant consultadoEn, List<String> enlaces, boolean ambiguo) {}
    private record Entrada(Instant fecha, Articulo articulo) {}

    @Autowired
    public MediaWikiService(ObjectMapper json) {
        this(json, HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4))
                .followRedirects(HttpClient.Redirect.NEVER).build());
    }

    MediaWikiService(ObjectMapper json, HttpClient http) { this.json = json; this.http = http; }

    public synchronized Articulo recuperar(String titulo) {
        Instant ahora = Instant.now();
        cache.entrySet().removeIf(e -> e.getValue().fecha().plus(VIGENCIA).isBefore(ahora));
        Entrada previa = cache.get(titulo);
        if (previa != null) return previa.articulo();
        JsonNode respuesta = consultar("action=query&prop=extracts%7Cinfo%7Crevisions%7Cpageprops%7Clinks"
                + "&explaintext=1&inprop=url&rvprop=ids&ppprop=disambiguation&pllimit=max&plnamespace=0"
                + "&redirects=1&titles=" + codificar(titulo));
        JsonNode pagina = respuesta.path("query").path("pages").path(0);
        Articulo articulo = null;
        if (!pagina.isMissingNode() && !pagina.has("missing")) {
            List<String> enlaces = new ArrayList<>();
            pagina.path("links").forEach(enlace -> enlaces.add(enlace.path("title").asText()));
            long id = pagina.path("pageid").asLong();
            String revision = pagina.path("revisions").path(0).path("revid").asText();
            if (id > 0 && revision.matches("[0-9]+")) {
                articulo = new Articulo(id, pagina.path("title").asText(), pagina.path("extract").asText(),
                        revision, "https://es.wikipedia.org/w/index.php?oldid=" + revision, ahora,
                        List.copyOf(enlaces), pagina.path("pageprops").has("disambiguation"));
            }
        }
        if (cache.size() >= 256) cache.remove(cache.keySet().iterator().next());
        cache.put(titulo, new Entrada(ahora, articulo));
        return articulo;
    }

    public synchronized List<String> buscar(String identidad, String contexto) {
        JsonNode respuesta = consultar("action=query&list=search&srnamespace=0&srlimit=3&srsearch="
                + codificar("\"" + identidad + "\" " + contexto));
        List<String> titulos = new ArrayList<>();
        respuesta.path("query").path("search").forEach(p -> titulos.add(p.path("title").asText()));
        return titulos;
    }

    public synchronized boolean respaldoMedico(String titulo) {
        JsonNode respuesta = consultar("action=query&prop=extlinks&ellimit=100&redirects=1&titles=" + codificar(titulo));
        for (JsonNode pagina : respuesta.path("query").path("pages")) {
            for (JsonNode enlace : pagina.path("extlinks")) {
                try {
                    URI uri = URI.create(enlace.path("url").asText());
                    String host = uri.getHost();
                    if (host != null && (host.equals("pubmed.ncbi.nlm.nih.gov") || host.equals("www.ncbi.nlm.nih.gov")
                            || host.equals("medlineplus.gov") || host.endsWith(".nih.gov")
                            || host.equals("www.msdmanuals.com") || host.equals("www.aao.org"))) return true;
                } catch (IllegalArgumentException ex) { continue; }
            }
        }
        return false;
    }

    private JsonNode consultar(String parametros) {
        if (Instant.now().isBefore(bloqueadoHasta)) throw fallo();
        try {
            long espera = siguienteSolicitud - System.currentTimeMillis();
            if (espera > 0) Thread.sleep(espera);
            siguienteSolicitud = System.currentTimeMillis() + 1500;
            var solicitud = HttpRequest.newBuilder(URI.create("https://es.wikipedia.org/w/api.php?format=json"
                    + "&formatversion=2&maxlag=5&" + parametros)).timeout(Duration.ofSeconds(10))
                    .header("User-Agent", "ANATOMIX/0.0.1 (educational anatomy; https://github.com/GreudyInoa/ANATOMIX)")
                    .header("Accept", "application/json").GET().build();
            var respuesta = http.send(solicitud, HttpResponse.BodyHandlers.ofInputStream());
            try (var cuerpo = respuesta.body()) {
                if (respuesta.statusCode() == 429 || respuesta.statusCode() == 503) {
                    long segundos = 60;
                    try { segundos = Math.max(segundos, Long.parseLong(respuesta.headers().firstValue("Retry-After").orElse("60"))); }
                    catch (NumberFormatException ex) { segundos = 300; }
                    bloqueadoHasta = Instant.now().plusSeconds(Math.min(segundos, 3600));
                    throw fallo();
                }
                if (respuesta.statusCode() != 200) throw fallo();
                byte[] bytes = cuerpo.readNBytes(MAX_RESPUESTA + 1);
                if (bytes.length > MAX_RESPUESTA) throw fallo();
                JsonNode resultado = json.readTree(bytes);
                if (resultado.has("error")) {
                    bloqueadoHasta = Instant.now().plusSeconds(60);
                    throw fallo();
                }
                return resultado;
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw fallo();
        } catch (IOException ex) { throw fallo(); }
    }

    private static String codificar(String texto) { return URLEncoder.encode(texto, StandardCharsets.UTF_8); }
    private static ResponseStatusException fallo() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Wikipedia no está disponible o ha limitado las consultas. Conserva tus cambios y vuelve a intentarlo más tarde.");
    }
}
