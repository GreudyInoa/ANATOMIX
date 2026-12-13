package cl.anatomix.service.impl;

import cl.anatomix.entity.EnfermedadAnatomica;
import cl.anatomix.repository.EnfermedadAnatomicaRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service
public class InvestigacionEnfermedadesService {
    private final MediaWikiService wiki;
    private final MedlinePlusService medline;
    private final EnfermedadAnatomicaRepository repositorio;
    private final ObjectMapper json;
    private final Map<String, MediaWikiService.Articulo> candidatos = new java.util.concurrent.ConcurrentHashMap<>();
    public InvestigacionEnfermedadesService(MediaWikiService wiki, MedlinePlusService medline,
            EnfermedadAnatomicaRepository repositorio, ObjectMapper json) {
        this.wiki = wiki; this.medline = medline; this.repositorio = repositorio; this.json = json;
    }

    public record Resultado(List<MedlinePlusService.Tema> temas, List<cl.anatomix.dto.ContenidoAnatomicoDtos.Fuente> fuentes, boolean incompleto) {}

    public Resultado investigar(List<String> nombres, String organo, List<String> iniciales) {
        Instant limite = Instant.now().plusSeconds(35);
        Map<String, MedlinePlusService.Tema> temas = new LinkedHashMap<>();
        List<cl.anatomix.dto.ContenidoAnatomicoDtos.Fuente> fuentes = new ArrayList<>();
        Set<String> titulos = new LinkedHashSet<>();
        boolean incompleto = false;
        for (String nombre : nombres.stream().distinct().limit(2).toList()) {
            try { titulos.addAll(wiki.buscar(nombre, organo + " (patología OR enfermedad OR trastorno OR alteración)")); }
            catch (ResponseStatusException ex) { incompleto = true; }
            try {
                var busqueda = medline.buscarRelacionadas(nombre.length() > 80 ? nombre.substring(0, 80) : nombre);
                if (busqueda == null) continue;
                java.util.stream.Stream.concat(busqueda.resultados().stream(), busqueda.relacionados().stream())
                        .forEach(t -> titulos.add(t.nombre()));
                incompleto |= busqueda.errorExterno();
            } catch (ResponseStatusException ex) { incompleto = true; }
            if (Instant.now().isAfter(limite)) break;
        }
        titulos.addAll(iniciales);
        for (String titulo : titulos.stream().limit(12).toList()) {
            if (Instant.now().isAfter(limite)) { incompleto = true; break; }
            try {
                var articulo = wiki.recuperar(titulo);
                boolean relacionada = relacionada(articulo, nombres);
                var verificacion = medline.verificarEnfermedad(titulo, relacionada ? List.of() : nombres);
                if (!verificacion.resultados().isEmpty()) {
                    for (var tema : verificacion.resultados()) {
                        if (temas.putIfAbsent(tema.id(), tema) != null) continue;
                        fuentes.add(new cl.anatomix.dto.ContenidoAnatomicoDtos.Fuente("MedlinePlus · " + tema.nombre(),
                                tema.urlFuente(), Instant.now(), tema.medlineplusId(), List.of("enfermedadesIds:" + tema.id()), false));
                        if (relacionada) fuentes.add(fuente(articulo, tema.id()));
                    }
                } else if (!verificacion.errorExterno() && relacionada && wiki.respaldoMedico(articulo.titulo())) {
                    String id = "wikipedia:" + articulo.id();
                    candidatos.entrySet().removeIf(e -> e.getValue().consultadoEn().plus(Duration.ofHours(24)).isBefore(Instant.now()));
                    if (candidatos.size() < 512) {
                        candidatos.put(id, articulo);
                        var local = existente(articulo);
                        String identidad = local.map(EnfermedadAnatomica::getId).orElse(id);
                        temas.putIfAbsent(identidad, new MedlinePlusService.Tema(identidad, articulo.titulo(), resumen(articulo),
                                List.of(), articulo.url(), null, true, false));
                        fuentes.add(fuente(articulo, identidad));
                    }
                }
            } catch (ResponseStatusException ex) { incompleto = true; }
        }
        return new Resultado(List.copyOf(temas.values()), fuentes, incompleto);
    }

    static boolean relacionada(MediaWikiService.Articulo articulo, List<String> nombres) {
        if (articulo == null || articulo.ambiguo() || ExtractorContenidoAnatomico.normalizar(articulo.titulo())
                .matches(".*\\b(enfermedades|problemas|salud|pruebas|procedimientos|anatomia)\\b.*")) return false;
        String inicio = resumen(articulo);
        if (nombres.stream().anyMatch(n -> ExtractorContenidoAnatomico.normalizar(n).equals(ExtractorContenidoAnatomico.normalizar(articulo.titulo())))) return false;
        String definicion = ExtractorContenidoAnatomico.normalizar(inicio.split("(?<=[.!?])\\s+")[0]);
        if (!definicion.matches(".*\\b(enfermedad|trastorno|alteracion|inflamacion|lesion|degeneracion|desprendimiento|opacidad|infeccion|separacion)\\b.*")) return false;
        return Arrays.stream(inicio.split("(?<=[.!?])\\s+")).anyMatch(frase ->
                nombres.stream().anyMatch(n -> ExtractorContenidoAnatomico.contiene(frase, n))
                && !ExtractorContenidoAnatomico.normalizar(frase).matches(".*\\b(excepto|excepcion|excluye|salvo|respeta|respetada|respetado|respetando|intacta|intacto|no afecta|sin afectar|permanece normal)\\b.*")
                && ExtractorContenidoAnatomico.normalizar(frase).matches(".*\\b(enfermedad|trastorno|alteracion|inflamacion|lesion|degeneracion|desprendimiento|opacidad|infeccion)\\b.*"));
    }

    private static String resumen(MediaWikiService.Articulo articulo) {
        String texto = articulo.texto().split("\\n\\s*\\n")[0].replaceAll("<[^>]*>", " ").replaceAll("[\\p{Cf}]", "").replaceAll("\\s+", " ").trim();
        if (texto.length() <= 2000) return texto;
        int fin = texto.lastIndexOf('.', 2000);
        return fin > 0 ? texto.substring(0, fin + 1) : "";
    }

    private static cl.anatomix.dto.ContenidoAnatomicoDtos.Fuente fuente(MediaWikiService.Articulo a, String id) {
        return new cl.anatomix.dto.ContenidoAnatomicoDtos.Fuente("Wikipedia · " + a.titulo(), a.url(), a.consultadoEn(), a.revision(), List.of("enfermedadesIds:" + id), false);
    }

    public EnfermedadAnatomica guardar(String id) {
        var a = candidatos.get(id);
        if (a == null || a.consultadoEn().plus(Duration.ofHours(24)).isBefore(Instant.now()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Vuelve a autocompletar para verificar la enfermedad.");
        var existente = existente(a);
        if (existente.isPresent()) return existente.get();
        var fila = new EnfermedadAnatomica(null, a.titulo(), resumen(a), a.url(), a.consultadoEn(), "{}");
        actualizar(fila, a);
        return repositorio.saveAndFlush(fila);
    }

    private Optional<EnfermedadAnatomica> existente(MediaWikiService.Articulo articulo) {
        return repositorio.findAll().stream().filter(f -> {
            if (f.getContenido().contains("\"wikipediaId\":\"" + articulo.id() + "\"")) return true;
            try {
                String nombre = f.getNombre() == null ? json.readTree(f.getContenido()).path("nombre").asText() : f.getNombre();
                return ExtractorContenidoAnatomico.normalizar(nombre).equals(ExtractorContenidoAnatomico.normalizar(articulo.titulo()));
            } catch (java.io.IOException ex) { return false; }
        }).findFirst();
    }

    private void actualizar(EnfermedadAnatomica fila, MediaWikiService.Articulo a) {
        var nodo = json.createObjectNode();
        nodo.put("id", fila.getId()); nodo.put("nombre", a.titulo()); nodo.put("resumen", resumen(a));
        nodo.put("fuente", "Wikipedia · autores del artículo, CC BY-SA 4.0"); nodo.put("urlFuente", a.url());
        nodo.put("wikipediaId", Long.toString(a.id())); nodo.put("revision", a.revision());
        fila.actualizar(a.titulo(), resumen(a), a.url(), a.consultadoEn(), nodo.toString());
    }

    @Scheduled(initialDelay = 300000, fixedDelay = 3600000)
    @Transactional
    public void actualizarAsociadas() {
        for (var fila : repositorio.findAll()) {
            if (fila.getMedlineplusId() != null || !fila.getContenido().contains("\"wikipediaId\"")
                    || fila.getConsultadoEn().plus(Duration.ofHours(24)).isAfter(Instant.now())) continue;
            try {
                var a = wiki.recuperar(fila.getNombre());
                var anterior = json.readTree(fila.getContenido());
                if (a != null && !a.ambiguo() && Long.toString(a.id()).equals(anterior.path("wikipediaId").asText())
                        && wiki.respaldoMedico(a.titulo())) actualizar(fila, a);
            } catch (Exception ex) { /* La última ficha verificada se conserva ante fallos del proveedor. */ }
        }
    }
}
