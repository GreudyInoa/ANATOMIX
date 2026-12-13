package cl.anatomix.service.impl;

import cl.anatomix.entity.ContenidoEstructura;
import cl.anatomix.entity.EnfermedadAnatomica;
import cl.anatomix.repository.ContenidoEstructuraRepository;
import cl.anatomix.repository.EnfermedadAnatomicaRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.text.Normalizer;
import java.util.Comparator;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

@Service
public class MedlinePlusService {
    private static final Logger LOG = LoggerFactory.getLogger(MedlinePlusService.class);
    private static final Duration VIGENCIA = Duration.ofHours(24);
    private static final int MAX_XML = 1_048_576;
    private final HttpClient http;
    private final EnfermedadAnatomicaRepository enfermedades;
    private final ContenidoEstructuraRepository contenidos;
    private final ObjectMapper json;
    private final Map<String, Cache> cache = new HashMap<>();
    private final Map<String, Candidato> candidatos = new HashMap<>();
    private long siguienteSolicitud;

    public record Tema(String id, String nombre, String resumen, List<String> sinonimos, String urlFuente,
            String medlineplusId, boolean externo, boolean seleccionado) {}
    public record Busqueda(List<Tema> resultados, List<Tema> relacionados, boolean errorExterno) {}
    private record Cache(Instant fecha, List<Tema> temas) {}
    private record Candidato(Instant fecha, Tema tema) {}

    @Autowired
    public MedlinePlusService(EnfermedadAnatomicaRepository enfermedades,
            ContenidoEstructuraRepository contenidos, ObjectMapper json) {
        this(enfermedades, contenidos, json, HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4))
                .followRedirects(HttpClient.Redirect.NEVER).build());
    }

    MedlinePlusService(EnfermedadAnatomicaRepository enfermedades,
            ContenidoEstructuraRepository contenidos, ObjectMapper json, HttpClient http) {
        this.enfermedades = enfermedades;
        this.contenidos = contenidos;
        this.json = json;
        this.http = http;
    }

    public synchronized Busqueda buscar(String texto) {
        String termino = texto == null ? "" : texto.trim();
        if (termino.length() < 3 || termino.length() > 80) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escribe entre 3 y 80 caracteres.");
        }
        var locales = enfermedades.findAll();
        var porIdentidad = new LinkedHashMap<String, Tema>();
        String normalizado = normalizar(termino);
        for (var fila : locales) {
            String nombre = fila.getNombre();
            if (nombre == null) {
                try { nombre = json.readTree(fila.getContenido()).path("nombre").asText(); }
                catch (IOException ex) { continue; }
            }
            if (normalizar(nombre).contains(normalizado)) {
                String resumen = fila.getResumen();
                if (resumen == null) {
                    try { resumen = json.readTree(fila.getContenido()).path("resumen").asText(); }
                    catch (IOException ex) { resumen = ""; }
                }
                porIdentidad.put(fila.getMedlineplusId() == null ? fila.getId() : "medlineplus:" + fila.getMedlineplusId(),
                        new Tema(fila.getId(), nombre, resumen, List.of(), fila.getUrlFuente(), fila.getMedlineplusId(),
                                fila.getMedlineplusId() != null, false));
            }
        }
        List<Tema> remotos;
        boolean errorExterno = false;
        try { remotos = consultaCache(termino); }
        catch (ResponseStatusException ex) { remotos = List.of(); errorExterno = true; }
        for (Tema remoto : remotos) {
            if (porIdentidad.values().stream().anyMatch(local -> normalizar(local.nombre()).equals(normalizar(remoto.nombre())))) continue;
            var guardado = locales.stream().filter(fila -> remoto.medlineplusId().equals(fila.getMedlineplusId()))
                    .findFirst();
            porIdentidad.putIfAbsent(remoto.id(), guardado.map(fila -> new Tema(fila.getId(), fila.getNombre(),
                    fila.getResumen(), remoto.sinonimos(), fila.getUrlFuente(), fila.getMedlineplusId(), true, false)).orElse(remoto));
        }
        List<Tema> directos = porIdentidad.values().stream().filter(tema -> prioridad(tema, normalizado) < 5)
                .sorted(Comparator.comparingInt(tema -> prioridad(tema, normalizado))).toList();
        List<Tema> relacionados = porIdentidad.values().stream().filter(tema -> prioridad(tema, normalizado) == 5)
                .filter(tema -> normalizar(tema.resumen()).contains(normalizado)).limit(5).toList();
        return new Busqueda(directos, relacionados, errorExterno);
    }

    private static String normalizar(String valor) {
        return Normalizer.normalize(valor == null ? "" : valor, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").toLowerCase(java.util.Locale.ROOT).trim();
    }

    public synchronized Busqueda verificarEnfermedad(String nombre, List<String> identidadAnatomica) {
        List<Tema> remotos;
        try { remotos = consultaCache(nombre, true); }
        catch (ResponseStatusException ex) { return new Busqueda(List.of(), List.of(), true); }
        var verificados = new ArrayList<Tema>();
        var locales = enfermedades.findAll();
        for (Tema tema : remotos) {
            if (!(mismoNombre(tema.nombre(), nombre) || tema.sinonimos().stream().anyMatch(s -> mismoNombre(s, nombre)))
                    || normalizar(tema.nombre()).matches(".*\\b(enfermedades|problemas|salud|pruebas|procedimientos|anatomia|cirugia|donacion|cuidado|trastornos|errores|tratamiento|trasplante|examen|prevencion|diagnostico|lesiones)\\b.*")
                    || !identidadAnatomica.isEmpty() && identidadAnatomica.stream().noneMatch(n -> ExtractorContenidoAnatomico.contiene(tema.resumen().split("(?<=[.!?])\\s+")[0], n))) continue;
            var local = locales.stream().filter(f -> tema.medlineplusId().equals(f.getMedlineplusId())
                    || nombreHistorico(f).equals(normalizar(tema.nombre()))
                    || tema.sinonimos().stream().map(MedlinePlusService::normalizar).anyMatch(nombreHistorico(f)::equals))
                    .findFirst();
            verificados.add(local.map(f -> new Tema(f.getId(), tema.nombre(), tema.resumen(), tema.sinonimos(),
                    tema.urlFuente(), tema.medlineplusId(), true, false)).orElse(tema));
        }
        return new Busqueda(verificados, List.of(), false);
    }

    public synchronized Busqueda buscarRelacionadas(String identidad) {
        String clave = "estructura:" + normalizar(identidad);
        Cache previo = cache.get(clave);
        if (previo != null && previo.fecha().plus(VIGENCIA).isAfter(Instant.now())) return new Busqueda(previo.temas(), List.of(), false);
        try {
            List<Tema> temas = consultar(identidad, 1, 5);
            cache.put(clave, new Cache(Instant.now(), temas));
            return new Busqueda(temas, List.of(), false);
        } catch (ResponseStatusException ex) { return new Busqueda(List.of(), List.of(), true); }
    }

    private String nombreHistorico(EnfermedadAnatomica fila) {
        if (fila.getNombre() != null) return normalizar(fila.getNombre());
        try { return normalizar(json.readTree(fila.getContenido()).path("nombre").asText()); }
        catch (IOException ex) { return ""; }
    }

    private static boolean mismoNombre(String primero, String segundo) {
        String a = normalizar(primero);
        String b = normalizar(segundo);
        return a.equals(b) || a.equals(b + "s") || b.equals(a + "s");
    }

    private static int prioridad(Tema tema, String consulta) {
        String titulo = normalizar(tema.nombre());
        List<String> alternativos = tema.sinonimos().stream().map(MedlinePlusService::normalizar).toList();
        if (titulo.equals(consulta)) return 0;
        if (alternativos.contains(consulta)) return 1;
        if (titulo.startsWith(consulta)) return 2;
        if (alternativos.stream().anyMatch(nombre -> nombre.startsWith(consulta))) return 3;
        if (titulo.contains(consulta) || alternativos.stream().anyMatch(nombre -> nombre.contains(consulta))) return 4;
        return 5;
    }

    public synchronized Tema candidato(String id) {
        Candidato hallado = candidatos.get(id);
        if (hallado == null || hallado.fecha().plus(VIGENCIA).isBefore(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Busca nuevamente el tema de MedlinePlus antes de guardarlo.");
        }
        return hallado.tema();
    }

    public EnfermedadAnatomica nueva(Tema tema) {
        Instant ahora = Instant.now();
        return enfermedades.findByMedlineplusId(tema.medlineplusId()).orElseGet(() -> {
            var nueva = new EnfermedadAnatomica(tema.medlineplusId(), tema.nombre(),
                    tema.resumen(), tema.urlFuente(), ahora, contenido(tema));
            try {
                ObjectNode contenido = (ObjectNode) json.readTree(nueva.getContenido());
                contenido.put("id", nueva.getId());
                nueva.actualizar(tema.nombre(), tema.resumen(), tema.urlFuente(), ahora, contenido.toString());
            } catch (IOException ex) {
                throw new IllegalStateException(ex);
            }
            return enfermedades.saveAndFlush(nueva);
        });
    }

    private synchronized List<Tema> consultaCache(String termino) {
        return consultaCache(termino, false);
    }

    private synchronized List<Tema> consultaCache(String termino, boolean exacta) {
        Instant limite = Instant.now().minus(VIGENCIA);
        cache.entrySet().removeIf(entrada -> entrada.getValue().fecha().isBefore(limite));
        candidatos.entrySet().removeIf(entrada -> entrada.getValue().fecha().isBefore(limite));
        String clave = normalizar(termino);
        Cache hallado = cache.get(clave);
        if (hallado != null && hallado.fecha().plus(VIGENCIA).isAfter(Instant.now())) return hallado.temas();
        if (exacta) {
            clave = "exacta:" + clave;
            hallado = cache.get(clave);
            if (hallado != null) return hallado.temas();
        }
        Map<String, Tema> encontrados = new LinkedHashMap<>();
        boolean algunaConsultaExitosa = false;
        for (String campo : exacta ? List.of("title:", "alt-title:") : List.of("title:", "alt-title:", "")) {
            try {
                List<Tema> respuesta = exacta ? consultar(campo + termino, 1, 5) : consultar(campo + termino);
                respuesta.forEach(tema -> encontrados.putIfAbsent(tema.id(), tema));
                algunaConsultaExitosa = true;
                if (exacta && respuesta.stream().anyMatch(t -> mismoNombre(t.nombre(), termino)
                        || t.sinonimos().stream().anyMatch(s -> mismoNombre(s, termino)))) break;
            } catch (ResponseStatusException ex) {
                LOG.warn("No se pudo consultar el campo {} de MedlinePlus", campo.isEmpty() ? "general" : campo);
            }
        }
        if (!algunaConsultaExitosa) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "MedlinePlus no está disponible.");
        List<Tema> temas = List.copyOf(encontrados.values());
        Instant ahora = Instant.now();
        cache.put(clave, new Cache(ahora, temas));
        temas.forEach(tema -> candidatos.put(tema.id(), new Candidato(ahora, tema)));
        return temas;
    }

    private List<Tema> consultar(String termino) {
        return consultar(termino, 2, 8);
    }

    private List<Tema> consultar(String termino, int maxIntentos, int segundos) {
        String uri = "https://wsearch.nlm.nih.gov/ws/query?db=healthTopicsSpanish&term="
                + URLEncoder.encode(termino, StandardCharsets.UTF_8)
                + "&rettype=topic&retmax=10&tool=ANATOMIX";
        for (int intento = 0; intento < maxIntentos; intento++) {
            try {
                esperarTurno();
                var solicitud = HttpRequest.newBuilder(URI.create(uri)).timeout(Duration.ofSeconds(segundos))
                        .header("Accept", "application/xml").GET().build();
                var respuesta = http.send(solicitud, HttpResponse.BodyHandlers.ofInputStream());
                try (var entrada = respuesta.body()) {
                    if (respuesta.statusCode() == 200) {
                        byte[] bytes = entrada.readNBytes(MAX_XML + 1);
                        if (bytes.length > MAX_XML) throw new IOException("Respuesta XML demasiado grande");
                        return procesarXml(bytes);
                    }
                    if (respuesta.statusCode() < 500 && respuesta.statusCode() != 429) break;
                }
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                break;
            } catch (Exception ex) {
                LOG.warn("Falló consulta a MedlinePlus: {}", ex.getClass().getSimpleName());
            }
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "MedlinePlus no está disponible. Intenta nuevamente.");
    }

    private void esperarTurno() throws InterruptedException {
        long espera = siguienteSolicitud - System.currentTimeMillis();
        if (espera > 0) Thread.sleep(espera);
        siguienteSolicitud = System.currentTimeMillis() + 750;
    }

    List<Tema> procesarXml(byte[] bytes) throws Exception {
        var fabrica = DocumentBuilderFactory.newInstance();
        fabrica.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        fabrica.setFeature("http://xml.org/sax/features/external-general-entities", false);
        fabrica.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
        fabrica.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        fabrica.setXIncludeAware(false);
        fabrica.setExpandEntityReferences(false);
        fabrica.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        fabrica.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        var documento = fabrica.newDocumentBuilder().parse(new ByteArrayInputStream(bytes));
        if (!"nlmSearchResult".equals(documento.getDocumentElement().getTagName())) throw new IOException("XML inesperado");
        List<Tema> salida = new ArrayList<>();
        NodeList registros = documento.getElementsByTagName("health-topic");
        for (int i = 0; i < registros.getLength(); i++) {
            Element tema = (Element) registros.item(i);
            String id = tema.getAttribute("id");
            String nombre = tema.getAttribute("title");
            String url = tema.getAttribute("url");
            if (!id.matches("[0-9]{1,20}") || nombre.isBlank()
                    || !url.matches("https://medlineplus\\.gov/spanish/[a-zA-Z0-9/_-]+\\.html")) continue;
            String resumen = "";
            NodeList sumarios = tema.getElementsByTagName("full-summary");
            if (sumarios.getLength() > 0) resumen = textoSeguro(sumarios.item(0).getTextContent());
            List<String> sinonimos = new ArrayList<>();
            NodeList nombresAlternativos = tema.getElementsByTagName("also-called");
            for (int j = 0; j < nombresAlternativos.getLength(); j++) {
                sinonimos.add(limitar(nombresAlternativos.item(j).getTextContent().trim(), 220));
            }
            salida.add(new Tema("medlineplus:" + id, limitar(nombre, 220), limitar(resumen, 4000), sinonimos,
                    url, id, true, false));
        }
        return salida;
    }

    private static String textoSeguro(String html) {
        String sinEtiquetas = html.replaceAll("<[^>]*>", " ");
        return HtmlUtils.htmlUnescape(sinEtiquetas).replaceAll("\\s+", " ")
                .replaceAll("\\s+([.,;:!?])", "$1").trim();
    }

    private static String limitar(String texto, int maximo) {
        return texto.length() <= maximo ? texto : texto.substring(0, maximo);
    }

    private String contenido(Tema tema) {
        ObjectNode salida = json.createObjectNode();
        salida.put("id", tema.id());
        salida.put("nombre", tema.nombre());
        salida.put("resumen", tema.resumen());
        salida.put("urlFuente", tema.urlFuente());
        salida.put("fuente", "MedlinePlus, Biblioteca Nacional de Medicina de EE. UU.");
        return salida.toString();
    }

    @Scheduled(initialDelayString = "${anatomix.medlineplus.retraso-inicial-ms:300000}",
            fixedDelayString = "${anatomix.medlineplus.intervalo-ms:3600000}")
    @Transactional
    public synchronized void actualizarAsociadas() {
        Set<String> asociadas = new HashSet<>();
        for (ContenidoEstructura fila : contenidos.findAll()) {
            try {
                JsonNode ids = json.readTree(fila.getContenido()).path("enfermedadesIds");
                ids.forEach(id -> asociadas.add(id.asText()));
            } catch (IOException ex) {
                LOG.warn("Contenido anatómico inválido al revisar asociaciones: {}", fila.getEstructuraId());
            }
        }
        Instant limite = Instant.now().minus(VIGENCIA);
        for (EnfermedadAnatomica fila : enfermedades.findAll()) {
            if (!asociadas.contains(fila.getId()) || fila.getMedlineplusId() == null
                    || fila.getConsultadoEn() != null && fila.getConsultadoEn().isAfter(limite)) continue;
            try {
                Tema tema = consultar(fila.getNombre()).stream()
                        .filter(resultado -> fila.getMedlineplusId().equals(resultado.medlineplusId())).findFirst()
                        .orElse(null);
                if (tema == null) {
                    LOG.warn("Tema MedlinePlus no disponible para actualización: {}", fila.getMedlineplusId());
                    continue;
                }
                ObjectNode actualizado = (ObjectNode) json.readTree(contenido(tema));
                actualizado.put("id", fila.getId());
                fila.actualizar(tema.nombre(), tema.resumen(), tema.urlFuente(), Instant.now(), actualizado.toString());
                enfermedades.save(fila);
            } catch (Exception ex) {
                LOG.warn("No se pudo actualizar tema MedlinePlus {}: {}", fila.getMedlineplusId(), ex.getClass().getSimpleName());
            }
        }
    }
}
