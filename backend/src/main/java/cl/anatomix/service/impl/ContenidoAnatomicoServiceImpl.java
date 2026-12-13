package cl.anatomix.service.impl;

import cl.anatomix.dto.ContenidoAnatomicoDtos;
import cl.anatomix.entity.AuditoriaAdmin;
import cl.anatomix.entity.ContenidoEstructura;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.AuditoriaAdminRepository;
import cl.anatomix.repository.ContenidoEstructuraRepository;
import cl.anatomix.repository.EnfermedadAnatomicaRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.ContenidoAnatomicoService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class ContenidoAnatomicoServiceImpl implements ContenidoAnatomicoService {
    private final ModeloAnatomicoRepository modelos;
    private final EstructuraAnatomicaRepository estructuras;
    private final ContenidoEstructuraRepository contenidos;
    private final EnfermedadAnatomicaRepository enfermedades;
    private final UsuarioRepository usuarios;
    private final AuditoriaAdminRepository auditoria;
    private final ObjectMapper json;
    private final MedlinePlusService medlinePlus;
    private final AutocompletadoAnatomicoService autocompletado;
    private final InvestigacionEnfermedadesService investigacion;

    public ContenidoAnatomicoServiceImpl(ModeloAnatomicoRepository modelos, EstructuraAnatomicaRepository estructuras,
            ContenidoEstructuraRepository contenidos, EnfermedadAnatomicaRepository enfermedades,
            UsuarioRepository usuarios, AuditoriaAdminRepository auditoria, ObjectMapper json,
            MedlinePlusService medlinePlus, AutocompletadoAnatomicoService autocompletado, InvestigacionEnfermedadesService investigacion) {
        this.modelos = modelos;
        this.estructuras = estructuras;
        this.contenidos = contenidos;
        this.enfermedades = enfermedades;
        this.usuarios = usuarios;
        this.auditoria = auditoria;
        this.json = json;
        this.medlinePlus = medlinePlus;
        this.autocompletado = autocompletado;
        this.investigacion = investigacion;
    }

    @Override
    public ContenidoAnatomicoDtos.Modelo modelo(UUID modeloId) {
        if (!modelos.existsById(modeloId)) throw error(HttpStatus.NOT_FOUND, "Modelo anatómico no encontrado.");
        List<EstructuraAnatomica> inventario = estructuras.findByModeloIdOrderByOrdenAsc(modeloId);
        Map<UUID, ContenidoAnatomicoDtos.Estructura> porId = new HashMap<>();
        if (!inventario.isEmpty()) {
            for (ContenidoEstructura fila : contenidos.findByEstructuraIdIn(inventario.stream().map(EstructuraAnatomica::getId).toList())) {
                porId.put(fila.getEstructuraId(), leer(fila.getContenido(), ContenidoAnatomicoDtos.Estructura.class));
            }
        }
        Map<String, ContenidoAnatomicoDtos.Estructura> salida = new LinkedHashMap<>();
        for (EstructuraAnatomica estructura : inventario) {
            var contenido = porId.get(estructura.getId());
            if (contenido == null) throw error(HttpStatus.CONFLICT, "Falta contenido educativo para una estructura del modelo.");
            salida.put(estructura.getMeshKey(), conIdentidad(estructura, contenido));
        }
        Map<String, JsonNode> enfermedadesOut = new LinkedHashMap<>();
        Set<String> asociadas = salida.values().stream().flatMap(valor -> valor.enfermedadesIds().stream())
                .collect(java.util.stream.Collectors.toSet());
        enfermedades.findAllById(asociadas).forEach(fila -> enfermedadesOut.put(fila.getId(), leer(fila.getContenido(), JsonNode.class)));
        return new ContenidoAnatomicoDtos.Modelo(salida, enfermedadesOut);
    }

    @Override
    public ContenidoAnatomicoDtos.Detalle detalle(UUID estructuraId) {
        EstructuraAnatomica estructura = estructuras.findById(estructuraId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Estructura anatómica no encontrada."));
        ContenidoEstructura contenido = contenidos.findById(estructuraId)
                .orElseThrow(() -> error(HttpStatus.CONFLICT, "La estructura no tiene contenido educativo."));
        return new ContenidoAnatomicoDtos.Detalle(estructuraId.toString(), estructura.getMeshKey(),
                conIdentidad(estructura, leer(contenido.getContenido(), ContenidoAnatomicoDtos.Estructura.class)), contenido.getVersion());
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('ADMIN')")
    public ContenidoAnatomicoDtos.Detalle editar(UUID actor, UUID estructuraId, ContenidoAnatomicoDtos.Edicion entrada) {
        exigirAdmin(actor);
        EstructuraAnatomica estructura = estructuras.findById(estructuraId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Estructura anatómica no encontrada."));
        ContenidoEstructura fila = contenidos.findById(estructuraId)
                .orElseThrow(() -> error(HttpStatus.CONFLICT, "La estructura no tiene contenido educativo."));
        if (fila.getVersion() != entrada.version()) throw error(HttpStatus.CONFLICT, "El contenido cambió. Recarga antes de guardar.");
        if (entrada.datosClave().size() > 20 || entrada.enfermedadesIds().size() > 30) {
            throw error(HttpStatus.BAD_REQUEST, "Se excedió el número de datos o enfermedades.");
        }
        Set<String> ids = new java.util.HashSet<>(entrada.enfermedadesIds());
        if (ids.size() != entrada.enfermedadesIds().size()) {
            throw error(HttpStatus.BAD_REQUEST, "Hay enfermedades relacionadas desconocidas o duplicadas.");
        }
        var anterior = leer(fila.getContenido(), ContenidoAnatomicoDtos.Estructura.class);
        var fuentes = autocompletado.fuentesAceptadas(actor, estructuraId, entrada, anterior);
        List<String> resueltas = new java.util.ArrayList<>();
        for (String id : entrada.enfermedadesIds()) {
            if (id.startsWith("wikipedia:")) {
                resueltas.add(investigacion.guardar(id).getId());
            } else if (id.startsWith("medlineplus:")) {
                var tema = medlinePlus.candidato(id);
                resueltas.add(medlinePlus.nueva(tema).getId());
            } else {
                if (!enfermedades.existsById(id)) throw error(HttpStatus.BAD_REQUEST, "Enfermedad relacionada desconocida.");
                resueltas.add(id);
            }
        }
        if (new java.util.HashSet<>(resueltas).size() != resueltas.size()) {
            throw error(HttpStatus.BAD_REQUEST, "Hay enfermedades relacionadas duplicadas.");
        }
        Map<String, String> identificadoresResueltos = new HashMap<>();
        for (int i = 0; i < resueltas.size(); i++) identificadoresResueltos.put(entrada.enfermedadesIds().get(i), resueltas.get(i));
        fuentes = fuentes.stream().map(fuente -> new ContenidoAnatomicoDtos.Fuente(fuente.nombre(), fuente.url(),
                fuente.consultadoEn(), fuente.revision(), fuente.campos().stream().map(campo -> {
                    if (!campo.startsWith("enfermedadesIds:")) return campo;
                    String id = campo.substring("enfermedadesIds:".length());
                    return "enfermedadesIds:" + identificadoresResueltos.getOrDefault(id, id);
                }).toList(), fuente.adaptado())).toList();
        var nuevo = new ContenidoAnatomicoDtos.Estructura(estructura.getNombre(), entrada.descripcion().trim(),
                entrada.funcion().trim(), anterior.capa(), entrada.datosClave().stream().map(String::trim).toList(),
                anterior.informacionAmpliada(), anterior.relacionAnatomica(), resueltas, fuentes);
        fila.actualizar(escribir(nuevo));
        contenidos.saveAndFlush(fila);
        auditoria.save(AuditoriaAdmin.porActor(actor, "CONTENIDO_ESTRUCTURA_EDITADO", "ESTRUCTURA_ANATOMICA",
                estructuraId, nuevo.nombre(), null, null, "Campos educativos actualizados; versión anterior " + entrada.version() + "."));
        return new ContenidoAnatomicoDtos.Detalle(estructuraId.toString(), estructura.getMeshKey(), nuevo, fila.getVersion());
    }

    @Override
    @PreAuthorize("hasAuthority('ADMIN')")
    public MedlinePlusService.Busqueda buscarEnfermedades(UUID actor, String termino) {
        exigirAdmin(actor);
        return medlinePlus.buscar(termino);
    }

    @Override
    @PreAuthorize("hasAuthority('ADMIN')")
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    public ContenidoAnatomicoDtos.Sugerencia autocompletar(UUID actor, UUID estructuraId) {
        exigirAdmin(actor);
        var estructura = estructuras.findById(estructuraId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Estructura anatómica no encontrada."));
        var contenido = contenidos.findById(estructuraId)
                .orElseThrow(() -> error(HttpStatus.CONFLICT, "La estructura no tiene contenido educativo."));
        return autocompletado.sugerir(actor, estructura, contenido.getVersion());
    }

    private void exigirAdmin(UUID actor) {
        if (!usuarios.findById(actor).filter(Usuario::estaActivo).map(u -> u.getRoles().contains("ADMIN")).orElse(false)) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere una cuenta administrativa activa.");
        }
    }

    private ContenidoAnatomicoDtos.Estructura conIdentidad(EstructuraAnatomica estructura, ContenidoAnatomicoDtos.Estructura contenido) {
        return new ContenidoAnatomicoDtos.Estructura(estructura.getNombre(), contenido.descripcion(), contenido.funcion(),
                contenido.capa(), contenido.datosClave(), contenido.informacionAmpliada(), contenido.relacionAnatomica(),
                contenido.enfermedadesIds(), contenido.fuentes());
    }

    private <T> T leer(String valor, Class<T> tipo) {
        try { return json.readValue(valor, tipo); }
        catch (JsonProcessingException ex) { throw error(HttpStatus.INTERNAL_SERVER_ERROR, "Contenido educativo inválido en la base de datos."); }
    }

    private String escribir(Object valor) {
        try { return json.writeValueAsString(valor); }
        catch (JsonProcessingException ex) { throw error(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo serializar el contenido educativo."); }
    }

    private static ResponseStatusException error(HttpStatus estado, String mensaje) {
        return new ResponseStatusException(estado, mensaje);
    }
}
