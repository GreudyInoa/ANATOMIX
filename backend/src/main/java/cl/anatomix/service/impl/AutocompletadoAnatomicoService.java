package cl.anatomix.service.impl;

import cl.anatomix.dto.ContenidoAnatomicoDtos;
import cl.anatomix.dto.ContenidoAnatomicoDtos.Fuente;
import cl.anatomix.dto.ContenidoAnatomicoDtos.Sugerencia;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AutocompletadoAnatomicoService {
    private final MediaWikiService wiki;
    private final ExtractorContenidoAnatomico extractor;
    private final MedlinePlusService medline;
    private final InvestigacionEnfermedadesService investigacion;
    private final ModeloAnatomicoRepository modelos;
    private final UnidadAnatomicaRepository unidades;
    private final JsonNode identidades;
    private final Semaphore turno = new Semaphore(1);
    private final Map<UUID, Pendiente> pendientes = new ConcurrentHashMap<>();
    private final Map<UUID, Instant> ultimas = new ConcurrentHashMap<>();
    private final Map<UUID, Resultado> resultados = new ConcurrentHashMap<>();
    private record Pendiente(UUID actor, UUID estructura, long version, Instant fecha, Sugerencia sugerencia) {}
    private record Resultado(Instant fecha, Sugerencia sugerencia) {}

    public AutocompletadoAnatomicoService(MediaWikiService wiki, ExtractorContenidoAnatomico extractor,
            MedlinePlusService medline, ModeloAnatomicoRepository modelos, UnidadAnatomicaRepository unidades,
            ObjectMapper json, InvestigacionEnfermedadesService investigacion) throws IOException {
        this.wiki = wiki;
        this.extractor = extractor;
        this.medline = medline;
        this.investigacion = investigacion;
        this.modelos = modelos;
        this.unidades = unidades;
        try (var recurso = getClass().getResourceAsStream("/anatomia/fuentes.json")) {
            if (recurso == null) throw new IOException("Falta el catálogo de identidades anatómicas.");
            identidades = json.readTree(recurso);
        }
    }

    public Sugerencia sugerir(UUID actor, EstructuraAnatomica estructura, long version) {
        Instant ahora = Instant.now();
        ultimas.entrySet().removeIf(e -> e.getValue().isBefore(ahora.minusSeconds(60)));
        Instant ultima = ultimas.putIfAbsent(actor, ahora);
        if (ultima != null && ultima.plusSeconds(10).isAfter(ahora)) throw limite();
        if (!turno.tryAcquire()) throw limite();
        try {
            ultimas.put(actor, ahora);
            Instant caducidad = ahora.minus(Duration.ofHours(24));
            pendientes.entrySet().removeIf(e -> e.getValue().fecha().isBefore(caducidad));
            resultados.entrySet().removeIf(e -> e.getValue().fecha().isBefore(caducidad));
            Resultado previo = resultados.get(estructura.getId());
            Sugerencia sugerencia = previo == null ? recuperar(estructura) : previo.sugerencia();
            if (previo == null && sugerencia.avisos().isEmpty()) {
                if (resultados.size() >= 256) resultados.clear();
                resultados.put(estructura.getId(), new Resultado(ahora, sugerencia));
            }
            if (pendientes.size() >= 512) throw limite();
            var salida = new Sugerencia(UUID.randomUUID(), sugerencia.descripcion(), sugerencia.funcion(),
                    sugerencia.datosClave(), sugerencia.enfermedades(), sugerencia.fuentes(), sugerencia.avisos());
            var anterior = pendientes.values().stream().filter(p -> p.actor().equals(actor)
                    && p.estructura().equals(estructura.getId()) && p.version() == version)
                    .max(java.util.Comparator.comparing(Pendiente::fecha)).orElse(null);
            pendientes.put(salida.id(), new Pendiente(actor, estructura.getId(), version, ahora,
                    anterior == null ? salida : combinar(salida, anterior.sugerencia())));
            return salida;
        } finally { turno.release(); }
    }

    private Sugerencia recuperar(EstructuraAnatomica estructura) {
        Instant limite = Instant.now().plusSeconds(30);
        var modelo = modelos.findById(estructura.getModeloId()).orElseThrow();
        String organo = unidades.findById(modelo.getUnidadId()).orElseThrow().getNombre();
        JsonNode configuracion = identidades.path(estructura.getModeloId().toString());
        List<String> contexto = textos(configuracion.path("contexto"));
        if (contexto.isEmpty()) contexto = List.of(organo);
        List<String> nombres = new ArrayList<>();
        nombres.addAll(textos(configuracion.path("estructuras").path(estructura.getMeshKey())));
        nombres.add(estructura.getNombre());
        MediaWikiService.Articulo articulo = null;
        for (String nombre : nombres.stream().distinct().toList()) {
            if (Instant.now().isAfter(limite)) break;
            try {
                var candidato = wiki.recuperar(nombre);
                if (extractor.identidadValida(candidato, nombres, contexto)) { articulo = candidato; break; }
            } catch (ResponseStatusException ex) { break; }
        }
        if (articulo == null && Instant.now().isBefore(limite)) {
            try { for (String titulo : wiki.buscar(estructura.getNombre(), organo)) {
                if (Instant.now().isAfter(limite)) break;
                var candidato = wiki.recuperar(titulo);
                if (extractor.identidadValida(candidato, nombres, contexto)) { articulo = candidato; break; }
            } } catch (ResponseStatusException ex) { /* La investigación de enfermedades continúa de forma independiente. */ }
        }
        var extraccion = articulo == null ? new ExtractorContenidoAnatomico.Extraccion(null, null, List.of(), List.of()) : extractor.extraer(articulo, nombres);
        List<Fuente> anatomicas = new ArrayList<>();
        List<String> avisos = new ArrayList<>();
        if (articulo == null) {
            MedlinePlusService.Busqueda temas = null;
            try { temas = medline.buscarRelacionadas(estructura.getNombre()); }
            catch (ResponseStatusException ex) { avisos.add("No se pudo completar la consulta anatómica en MedlinePlus."); }
            if (temas != null) for (var tema : temas.resultados()) {
                if (nombres.stream().noneMatch(n -> ExtractorContenidoAnatomico.normalizar(n).equals(ExtractorContenidoAnatomico.normalizar(tema.nombre())))) continue;
                extraccion = extractor.extraerTexto(tema.resumen(), List.of(), nombres);
                anatomicas.add(new Fuente("MedlinePlus · " + tema.nombre(), tema.urlFuente(), Instant.now(), tema.medlineplusId(),
                        List.of("descripcion", "funcion", "datosClave"), false));
                break;
            }
        }
        var investigadas = investigacion.investigar(nombres, contexto.getFirst(), extraccion.enfermedades());
        var enfermedades = new LinkedHashMap<String, MedlinePlusService.Tema>();
        investigadas.temas().forEach(t -> enfermedades.put(t.id(), t));
        if (investigadas.incompleto()) avisos.add("Algunas fuentes no pudieron completar la consulta.");
        List<Fuente> fuentes = new ArrayList<>(investigadas.fuentes());
        fuentes.addAll(anatomicas);
        List<String> campos = new ArrayList<>();
        if (extraccion.descripcion() != null) campos.add("descripcion");
        if (extraccion.funcion() != null) campos.add("funcion");
        if (!extraccion.datos().isEmpty()) campos.add("datosClave");
        if (extraccion.descripcion() == null || extraccion.funcion() == null || extraccion.datos().isEmpty()) {
            avisos.add("La fuente no permite completar todos los campos con suficiente claridad. Los campos sin sugerencia se conservan.");
        }
        if (enfermedades.isEmpty()) avisos.add("No se encontraron enfermedades específicas verificables. Se conservan las asociaciones existentes.");

        if (articulo != null) fuentes.addFirst(new Fuente("Wikipedia · " + articulo.titulo(), articulo.url(), articulo.consultadoEn(),
                articulo.revision(), List.copyOf(campos), false));
        return new Sugerencia(null, extraccion.descripcion(), extraccion.funcion(), extraccion.datos(),
                List.copyOf(enfermedades.values()), fuentes, avisos);
    }

    public List<Fuente> fuentesAceptadas(UUID actor, UUID estructura, ContenidoAnatomicoDtos.Edicion entrada,
            ContenidoAnatomicoDtos.Estructura anterior) {
        List<Fuente> fuentes = new ArrayList<>(anterior.fuentes() == null ? List.of() : anterior.fuentes());
        if (entrada.sugerenciaId() == null) return fuentes;
        Pendiente pendiente = pendientes.get(entrada.sugerenciaId());
        if (pendiente == null || !pendiente.actor().equals(actor) || !pendiente.estructura().equals(estructura)
                || pendiente.version() != entrada.version() || pendiente.fecha().plus(Duration.ofHours(24)).isBefore(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La sugerencia venció o corresponde a otra edición. Vuelve a autocompletar antes de guardar.");
        }
        Sugerencia sugerencia = pendiente.sugerencia();
        List<String> campos = new ArrayList<>();
        boolean adaptado = false;
        if (sugerencia.descripcion() != null && !entrada.descripcion().trim().equals(anterior.descripcion())) {
            campos.add("descripcion"); adaptado |= !entrada.descripcion().trim().equals(sugerencia.descripcion());
        }
        if (sugerencia.funcion() != null && !entrada.funcion().trim().equals(anterior.funcion())) {
            campos.add("funcion"); adaptado |= !entrada.funcion().trim().equals(sugerencia.funcion());
        }
        if (!sugerencia.datosClave().isEmpty() && !entrada.datosClave().equals(anterior.datosClave())) {
            campos.add("datosClave"); adaptado |= !entrada.datosClave().equals(sugerencia.datosClave());
        }
        for (Fuente fuente : sugerencia.fuentes()) {
            List<String> aceptados = fuente.campos().stream().filter(c -> campos.contains(c)
                    || c.startsWith("enfermedadesIds:") && entrada.enfermedadesIds().contains(c.substring("enfermedadesIds:".length()))).toList();
            if (!aceptados.isEmpty()) {
                fuentes.removeIf(f -> f.url().equals(fuente.url()));
                fuentes.add(new Fuente(fuente.nombre(), fuente.url(), fuente.consultadoEn(), fuente.revision(),
                        List.copyOf(aceptados), adaptado));
            }
        }
        return fuentes;
    }

    private Sugerencia combinar(Sugerencia nueva, Sugerencia anterior) {
        var camposNuevos = nueva.fuentes().stream().flatMap(f -> f.campos().stream()).collect(java.util.stream.Collectors.toSet());
        Map<String, Fuente> fuentes = new LinkedHashMap<>();
        for (Fuente fuente : anterior.fuentes()) {
            List<String> campos = fuente.campos().stream().filter(c -> !camposNuevos.contains(c)).toList();
            if (!campos.isEmpty()) fuentes.put(fuente.url(), new Fuente(fuente.nombre(), fuente.url(), fuente.consultadoEn(),
                    fuente.revision(), campos, fuente.adaptado()));
        }
        for (Fuente fuente : nueva.fuentes()) {
            Fuente previa = fuentes.get(fuente.url());
            List<String> campos = new ArrayList<>(previa == null ? List.of() : previa.campos());
            campos.addAll(fuente.campos());
            fuentes.put(fuente.url(), new Fuente(fuente.nombre(), fuente.url(), fuente.consultadoEn(), fuente.revision(), campos, fuente.adaptado()));
        }
        Map<String, MedlinePlusService.Tema> enfermedades = new LinkedHashMap<>();
        anterior.enfermedades().forEach(t -> enfermedades.put(t.id(), t));
        nueva.enfermedades().forEach(t -> enfermedades.put(t.id(), t));
        return new Sugerencia(nueva.id(), nueva.descripcion() == null ? anterior.descripcion() : nueva.descripcion(),
                nueva.funcion() == null ? anterior.funcion() : nueva.funcion(),
                nueva.datosClave().isEmpty() ? anterior.datosClave() : nueva.datosClave(), List.copyOf(enfermedades.values()),
                List.copyOf(fuentes.values()), nueva.avisos());
    }

    private static List<String> textos(JsonNode nodo) {
        List<String> textos = new ArrayList<>();
        if (nodo.isArray()) nodo.forEach(n -> textos.add(n.asText()));
        return textos;
    }

    private static ResponseStatusException limite() {
        return new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                "Hay una consulta en curso o se consultó recientemente. Espera unos segundos antes de reintentar.");
    }
}
