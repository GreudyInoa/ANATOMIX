package cl.anatomix.service.impl;

import cl.anatomix.dto.*;
import cl.anatomix.entity.*;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.service.ActividadService;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Protege propiedad, publicación, validez editorial y corrección en una transacción SQL. */
@Service
@Transactional(readOnly = true)
public class ActividadServiceImpl implements ActividadService {
    private final ActividadRepository actividades;
    private final IntentoActividadRepository intentos;

    public ActividadServiceImpl(ActividadRepository actividades, IntentoActividadRepository intentos) {
        this.actividades = actividades; this.intentos = intentos;
    }

    @Override public PageDto<ActividadOut> propias(UUID actor, String q, String estado, Pageable pagina) {
        if (estado != null && !Set.of("BORRADOR", "PUBLICADA").contains(estado))
            throw error(HttpStatus.BAD_REQUEST, "Estado de filtro inválido.");
        return PageDto.de(actividades.buscarPropias(actor, limpiar(q), estado == null ? "" : estado, pagina).map(a -> salida(a, false, false)));
    }

    @Override @Transactional public ActividadOut crear(UUID actor, ActividadIn entrada) {
        if (entrada.version() != 0) throw error(HttpStatus.BAD_REQUEST, "La versión inicial debe ser cero.");
        validar(entrada);
        Actividad nueva = new Actividad(actor, entrada.titulo(), entrada.descripcion());
        duplicado(actor, nueva.getTitulo(), nueva.getId());
        nueva.reemplazarPreguntas(preguntas(entrada));
        return salida(actividades.saveAndFlush(nueva), true, true);
    }

    @Override public ActividadOut detalleDocente(UUID actor, UUID id) {
        return salida(propia(actor, id), true, true);
    }

    @Override @Transactional public ActividadOut editar(UUID actor, UUID id, ActividadIn entrada) {
        Actividad actividad = propia(actor, id);
        version(actividad, entrada.version());
        if (!"BORRADOR".equals(actividad.getEstado()))
            throw error(HttpStatus.CONFLICT, "Retira la publicación antes de editar.");
        if (intentos.existsByActividadId(id))
            throw error(HttpStatus.CONFLICT, "La actividad tiene entregas; crea una nueva versión como otra actividad.");
        validar(entrada); duplicado(actor, entrada.titulo().trim(), id);
        actividad.editarTexto(entrada.titulo(), entrada.descripcion());
        actividad.reemplazarPreguntas(List.of());
        actividades.flush();
        actividad.reemplazarPreguntas(preguntas(entrada));
        return salida(actividades.saveAndFlush(actividad), true, true);
    }

    @Override @Transactional public void eliminar(UUID actor, UUID id) {
        Actividad actividad = propia(actor, id);
        actividad.eliminar(actor); actividades.saveAndFlush(actividad);
    }

    @Override @Transactional public ActividadOut publicar(UUID actor, UUID id, long version, boolean publicada) {
        Actividad actividad = propia(actor, id); version(actividad, version);
        if (publicada == "PUBLICADA".equals(actividad.getEstado()))
            throw error(HttpStatus.CONFLICT, "La actividad ya tiene ese estado.");
        if (publicada) validarCompleta(actividad);
        actividad.publicar(publicada);
        return salida(actividades.saveAndFlush(actividad), true, true);
    }

    @Override public PageDto<ActividadOut> publicadas(String q, Pageable pagina) {
        return PageDto.de(actividades.buscarPublicadas(Actividad.OJO_ID, limpiar(q), pagina)
                .map(a -> salida(a, false, false)));
    }

    @Override public ActividadOut detallePublico(UUID id) {
        Actividad actividad = existente(id);
        if (!"PUBLICADA".equals(actividad.getEstado())) throw error(HttpStatus.FORBIDDEN, "Actividad no disponible.");
        return salida(actividad, true, false);
    }

    @Override @Transactional public IntentoActividadOut responder(UUID actor, UUID id, IntentoActividadIn entrada) {
        Actividad actividad = existente(id);
        if (!"PUBLICADA".equals(actividad.getEstado())) throw error(HttpStatus.FORBIDDEN, "Actividad no disponible.");
        if (intentos.existsByUsuarioIdAndActividadId(actor, id))
            throw error(HttpStatus.CONFLICT, "Ya entregaste esta actividad.");
        Map<UUID, UUID> elegidas = new HashMap<>();
        for (var r : entrada.respuestas()) {
            if (elegidas.putIfAbsent(r.preguntaId(), r.opcionId()) != null)
                throw error(HttpStatus.BAD_REQUEST, "Cada pregunta debe responderse una vez.");
        }
        if (elegidas.size() != actividad.getPreguntas().size())
            throw error(HttpStatus.BAD_REQUEST, "Responde todas las preguntas de la actividad.");
        List<RespuestaIntento> respuestas = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (Pregunta pregunta : actividad.getPreguntas()) {
            UUID elegida = elegidas.get(pregunta.getId());
            OpcionRespuesta opcion = pregunta.getOpciones().stream().filter(o -> o.getId().equals(elegida))
                    .findFirst().orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "Una alternativa no pertenece a su pregunta."));
            var respuesta = new RespuestaIntento(pregunta, opcion);
            respuestas.add(respuesta); total = total.add(respuesta.getPuntos());
        }
        IntentoActividad intento = new IntentoActividad(actor, actividad, total);
        respuestas.forEach(intento::agregar);
        intentos.saveAndFlush(intento);
        BigDecimal maximo = actividad.getPreguntas().stream().map(Pregunta::getPuntos)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        List<IntentoActividadOut.RespuestaOut> detalle = respuestas.stream().map(r -> new IntentoActividadOut.RespuestaOut(
                r.getPregunta().getId(), r.isCorrecta(), r.getPuntos(),
                r.getPregunta().getOpciones().stream().filter(OpcionRespuesta::isCorrecta).findFirst().orElseThrow().getId(),
                r.getPregunta().getExplicacion())).toList();
        return new IntentoActividadOut(intento.getId(), total, maximo, detalle);
    }

    private Actividad existente(UUID id) {
        return actividades.detalle(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Actividad no encontrada."));
    }
    private Actividad propia(UUID actor, UUID id) {
        Actividad actividad = existente(id);
        if (!actividad.getDocenteId().equals(actor)) throw error(HttpStatus.FORBIDDEN, "Actividad ajena.");
        if ("ELIMINADA".equals(actividad.getEstado())) throw error(HttpStatus.NOT_FOUND, "Actividad no encontrada.");
        return actividad;
    }
    private void version(Actividad actividad, long version) {
        if (actividad.getVersion() != version) throw error(HttpStatus.CONFLICT, "La actividad cambió; actualiza la vista.");
    }
    private void duplicado(UUID actor, String titulo, UUID id) {
        if (actividades.existsByDocenteIdAndTituloIgnoreCaseAndEstadoNotAndIdNot(actor, titulo, "ELIMINADA", id))
            throw error(HttpStatus.CONFLICT, "Ya tienes una actividad activa con ese título.");
    }
    private void validar(ActividadIn entrada) {
        if (entrada.preguntas().size() > 3) throw error(HttpStatus.BAD_REQUEST, "Se permiten hasta tres preguntas.");
        Set<String> enunciados = new HashSet<>();
        for (var pregunta : entrada.preguntas()) {
            if (!enunciados.add(pregunta.enunciado().trim().toLowerCase(Locale.ROOT)))
                throw error(HttpStatus.BAD_REQUEST, "Hay preguntas duplicadas.");
            if (pregunta.opciones().stream().filter(ActividadIn.OpcionIn::correcta).count() != 1)
                throw error(HttpStatus.BAD_REQUEST, "Cada pregunta requiere una alternativa correcta.");
            Set<String> textos = new HashSet<>();
            for (var opcion : pregunta.opciones())
                if (!textos.add(opcion.texto().trim().toLowerCase(Locale.ROOT)))
                    throw error(HttpStatus.BAD_REQUEST, "Hay alternativas duplicadas.");
        }
    }
    private void validarCompleta(Actividad actividad) {
        if (actividad.getPreguntas().size() != 3 || actividad.getPreguntas().stream()
                .anyMatch(p -> p.getOpciones().size() != 4))
            throw error(HttpStatus.CONFLICT, "Publicar requiere tres preguntas con cuatro alternativas cada una.");
    }
    private List<Pregunta> preguntas(ActividadIn entrada) {
        List<Pregunta> nuevas = new ArrayList<>();
        for (int i = 0; i < entrada.preguntas().size(); i++) {
            var p = entrada.preguntas().get(i);
            Pregunta pregunta = new Pregunta(p.enunciado(), p.explicacion(), p.puntos(), i);
            for (int j = 0; j < p.opciones().size(); j++) {
                var o = p.opciones().get(j); pregunta.agregar(new OpcionRespuesta(o.texto(), j, o.correcta()));
            }
            nuevas.add(pregunta);
        }
        return nuevas;
    }
    private ActividadOut salida(Actividad actividad, boolean detalle, boolean docente) {
        List<ActividadOut.PreguntaOut> preguntas = detalle ? actividad.getPreguntas().stream()
                .map(p -> new ActividadOut.PreguntaOut(p.getId(), p.getEnunciado(),
                        docente ? p.getExplicacion() : null, p.getPuntos(), p.getOrden(),
                        p.getOpciones().stream().map(o -> new ActividadOut.OpcionOut(o.getId(), o.getTexto(),
                                o.getOrden(), docente ? o.isCorrecta() : null)).toList())).toList() : List.of();
        return new ActividadOut(actividad.getId(), actividad.getTitulo(), actividad.getDescripcion(),
                actividad.getEstado(), actividad.getUnidadId(), actividad.getDocenteId(), actividad.getVersion(),
                actividad.getCreadoEn(), actividad.getActualizadoEn(), preguntas);
    }
    private String limpiar(String q) { return q == null || q.isBlank() ? "" : q.trim(); }
    private ResponseStatusException error(HttpStatus status, String mensaje) { return new ResponseStatusException(status, mensaje); }
}
