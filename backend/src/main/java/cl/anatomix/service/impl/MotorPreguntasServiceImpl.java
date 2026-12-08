package cl.anatomix.service.impl;

import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.PreguntaMotorOut;
import cl.anatomix.dto.RespuestaEvaluacionIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.OpcionRespuesta;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.entity.RespuestaIntento;
import cl.anatomix.entity.TipoPregunta;
import cl.anatomix.service.MotorPreguntasService;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación de dominio sin estado de {@link MotorPreguntasService} compartida por actividades
 * generales, prácticas de curso y examen final.
 *
 * <p>Soporta exclusivamente {@link TipoPregunta#ALTERNATIVAS} (2 a 6 opciones, selección única o
 * múltiple) y {@link TipoPregunta#VERDADERO_FALSO} (opciones canónicas «Verdadero» y «Falso»).
 */
@Service
public class MotorPreguntasServiceImpl implements MotorPreguntasService {

    /** {@inheritDoc} */
    @Override
    public void validarPregunta(PreguntaMotorIn p) {
        if (p == null) {
            throw error(HttpStatus.BAD_REQUEST, "La pregunta no puede ser nula.");
        }
        TipoPregunta tipo = resolverTipo(p.tipo());
        validarTextoObligatorio(p.enunciado(), "Ingresa el enunciado de la pregunta.");
        validarTextoOpcional(p.explicacion(), "La retroalimentación contiene caracteres inválidos.");
        if (p.puntos() == null || p.puntos().compareTo(new BigDecimal("0.01")) < 0) {
            throw error(HttpStatus.BAD_REQUEST, "El puntaje de cada pregunta debe ser mayor que cero.");
        }
        if (p.opciones() == null) {
            throw error(HttpStatus.BAD_REQUEST, "Indica las opciones de respuesta de la pregunta.");
        }

        if (tipo == TipoPregunta.VERDADERO_FALSO) {
            if (p.seleccionMultiple()) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Verdadero/Falso no admite selección múltiple.");
            }
            if (p.opciones().size() != 2) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Las preguntas de Verdadero/Falso requieren exactamente dos opciones (Verdadero y Falso).");
            }
            long correctas = p.opciones().stream().filter(PreguntaMotorIn.OpcionIn::correcta).count();
            if (correctas != 1) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Selecciona si la respuesta correcta es Verdadero o Falso.");
            }
            Set<String> etiquetas = p.opciones().stream()
                    .map(o -> o.texto() == null ? "" : o.texto().trim().toLowerCase(Locale.ROOT))
                    .collect(Collectors.toSet());
            if (!etiquetas.equals(Set.of("verdadero", "falso"))) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Las opciones de Verdadero/Falso deben ser «Verdadero» y «Falso».");
            }
            return;
        }

        // ALTERNATIVAS (una o varias respuestas correctas)
        if (p.opciones().size() < 2 || p.opciones().size() > 6) {
            throw error(HttpStatus.BAD_REQUEST,
                    "Cada pregunta de alternativas requiere entre 2 y 6 opciones.");
        }
        Set<String> textos = new HashSet<>();
        long correctas = 0;
        for (PreguntaMotorIn.OpcionIn o : p.opciones()) {
            validarTextoObligatorio(o.texto(), "Ingresa un texto válido en cada alternativa.");
            String normalizado = o.texto().trim().toLowerCase(Locale.ROOT);
            if (!textos.add(normalizado)) {
                throw error(HttpStatus.BAD_REQUEST, "Hay alternativas repetidas en la misma pregunta.");
            }
            if (o.correcta()) {
                correctas++;
            }
        }
        if (p.seleccionMultiple()) {
            if (correctas < 1) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Marca al menos una alternativa correcta en selección múltiple.");
            }
        } else {
            if (correctas != 1) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Marca exactamente una alternativa correcta.");
            }
        }
    }

    /** {@inheritDoc} */
    @Override
    public void validarListaPreguntas(List<PreguntaMotorIn> preguntas, int min, int max) {
        if (preguntas == null || preguntas.size() < min || preguntas.size() > max) {
            throw error(HttpStatus.BAD_REQUEST,
                    "Se requieren entre " + min + " y " + max + " preguntas.");
        }
        Set<String> enunciados = new HashSet<>();
        for (PreguntaMotorIn p : preguntas) {
            validarPregunta(p);
            String norm = p.enunciado().trim().toLowerCase(Locale.ROOT);
            if (!enunciados.add(norm)) {
                throw error(HttpStatus.BAD_REQUEST, "Hay preguntas con el mismo enunciado.");
            }
        }
    }

    /** {@inheritDoc} */
    @Override
    public Pregunta construirPregunta(PreguntaMotorIn entrada, int orden) {
        TipoPregunta tipo = resolverTipo(entrada.tipo());
        boolean multiple = tipo == TipoPregunta.ALTERNATIVAS && entrada.seleccionMultiple();
        Pregunta pregunta = new Pregunta(
                tipo.name(),
                entrada.enunciado(),
                entrada.explicacion(),
                entrada.puntos(),
                orden,
                multiple);
        poblarOpciones(pregunta, tipo, entrada.opciones());
        return pregunta;
    }

    /** {@inheritDoc} */
    @Override
    public List<Pregunta> construirPreguntas(List<PreguntaMotorIn> entradas) {
        List<Pregunta> resultado = new ArrayList<>(entradas.size());
        for (int i = 0; i < entradas.size(); i++) {
            resultado.add(construirPregunta(entradas.get(i), i));
        }
        return resultado;
    }

    /** {@inheritDoc} */
    @Override
    public void aplicarCambiosEnPregunta(Pregunta destino, PreguntaMotorIn entrada) {
        TipoPregunta tipo = resolverTipo(entrada.tipo());
        boolean multiple = tipo == TipoPregunta.ALTERNATIVAS && entrada.seleccionMultiple();
        destino.actualizarContenido(
                tipo.name(),
                entrada.enunciado(),
                entrada.explicacion(),
                entrada.puntos(),
                multiple);
        poblarOpciones(destino, tipo, entrada.opciones());
    }

    /** {@inheritDoc} */
    @Override
    public String derivarTipoPractica(List<PreguntaMotorIn> entradas, String fallback) {
        if (entradas == null || entradas.isEmpty()) {
            return fallback != null && !fallback.isBlank() ? fallback : Actividad.PRACTICA_QUIZ;
        }
        boolean tieneAlternativas = false;
        boolean tieneVf = false;
        for (PreguntaMotorIn p : entradas) {
            TipoPregunta tipo = resolverTipo(p.tipo());
            if (tipo == TipoPregunta.VERDADERO_FALSO) {
                tieneVf = true;
            } else {
                tieneAlternativas = true;
            }
        }
        if (tieneAlternativas && tieneVf) {
            return Actividad.PRACTICA_MIXTA;
        }
        if (tieneVf) {
            return Actividad.PRACTICA_VERDADERO_FALSO;
        }
        return Actividad.PRACTICA_QUIZ;
    }

    /** {@inheritDoc} */
    @Override
    public PreguntaMotorOut mapearSalida(Pregunta p, boolean incluirSolucion) {
        List<PreguntaMotorOut.OpcionOut> opcionesOut = p.getOpciones().stream()
                .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                .map(o -> new PreguntaMotorOut.OpcionOut(
                        o.getId(),
                        o.getTexto(),
                        o.getOrden(),
                        incluirSolucion ? o.isCorrecta() : null))
                .toList();
        return new PreguntaMotorOut(
                p.getId(),
                p.getTipo(),
                p.getEnunciado(),
                incluirSolucion ? p.getExplicacion() : null,
                p.getPuntos(),
                p.getOrden(),
                p.isSeleccionMultiple(),
                (int) p.getOpciones().stream().filter(OpcionRespuesta::isCorrecta).count(),
                opcionesOut);
    }

    /** {@inheritDoc} */
    @Override
    public BigDecimal calcularPuntajeMaximo(Actividad actividad) {
        return actividad.getPreguntas().stream()
                .map(Pregunta::getPuntos)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** {@inheritDoc} */
    @Override
    public ResultadoCorreccion corregirRespuestas(Actividad actividad, List<RespuestaEvaluacionIn> respuestasIn,
            boolean exigirTodasRespondidas) {
        return corregirRespuestas(actividad, respuestasIn, exigirTodasRespondidas, 1);
    }

    @Override
    public ResultadoCorreccion corregirRespuestas(Actividad actividad, List<RespuestaEvaluacionIn> respuestasIn,
            boolean exigirTodasRespondidas, int politicaPuntuacion) {
        if (respuestasIn == null) {
            throw error(HttpStatus.BAD_REQUEST, "Envía las respuestas de la evaluación.");
        }
        Map<UUID, Pregunta> preguntasPorId = actividad.getPreguntas().stream()
                .collect(Collectors.toMap(Pregunta::getId, Function.identity()));
        Map<UUID, List<UUID>> recibidas = indexarRespuestas(preguntasPorId, respuestasIn);

        if (exigirTodasRespondidas && recibidas.size() != preguntasPorId.size()) {
            throw error(HttpStatus.BAD_REQUEST,
                    "Responde todas las preguntas antes de entregar.");
        }

        List<Pregunta> ordenadas = actividad.getPreguntas().stream()
                .sorted(Comparator.comparingInt(Pregunta::getOrden))
                .toList();

        List<RespuestaIntento> entidades = new ArrayList<>(ordenadas.size());
        BigDecimal totalObtenido = BigDecimal.ZERO;
        BigDecimal totalMaximo = BigDecimal.ZERO;

        for (Pregunta pregunta : ordenadas) {
            totalMaximo = totalMaximo.add(pregunta.getPuntos());
            List<UUID> elegidasIds = recibidas.getOrDefault(pregunta.getId(), List.of());
            ResultadoPregunta evaluada = evaluarPregunta(pregunta, elegidasIds, exigirTodasRespondidas, politicaPuntuacion);
            totalObtenido = totalObtenido.add(evaluada.puntos());
            entidades.add(new RespuestaIntento(
                    pregunta, evaluada.seleccionadas(), evaluada.correcta(), evaluada.puntos()));
        }

        return new ResultadoCorreccion(totalObtenido, totalMaximo, entidades);
    }

    /** {@inheritDoc} */
    @Override
    public List<OpcionRespuesta> validarOpcionesSeleccionadas(Pregunta pregunta, List<UUID> elegidasIds,
            boolean obligatoria) {
        if (elegidasIds == null || elegidasIds.isEmpty()) {
            if (obligatoria) {
                throw error(HttpStatus.BAD_REQUEST, "Responde todas las preguntas antes de entregar.");
            }
            return List.of();
        }

        Map<UUID, OpcionRespuesta> opcionesPorId = pregunta.getOpciones().stream()
                .collect(Collectors.toMap(OpcionRespuesta::getId, Function.identity()));

        Set<UUID> unicas = new LinkedHashSet<>();
        List<OpcionRespuesta> seleccionadas = new ArrayList<>(elegidasIds.size());
        for (UUID opId : elegidasIds) {
            if (!unicas.add(opId)) {
                throw error(HttpStatus.BAD_REQUEST,
                        "No puedes seleccionar la misma alternativa más de una vez.");
            }
            OpcionRespuesta opcion = opcionesPorId.get(opId);
            if (opcion == null) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Una alternativa seleccionada no pertenece a su pregunta.");
            }
            seleccionadas.add(opcion);
        }

        boolean esMultiple = TipoPregunta.ALTERNATIVAS.name().equals(pregunta.getTipo())
                && pregunta.isSeleccionMultiple();
        if (!esMultiple && seleccionadas.size() > 1) {
            throw error(HttpStatus.BAD_REQUEST,
                    "Esta pregunta admite solo una respuesta.");
        }
        long maximo = pregunta.getOpciones().stream().filter(OpcionRespuesta::isCorrecta).count();
        if (esMultiple && seleccionadas.size() > maximo) {
            throw error(HttpStatus.BAD_REQUEST, "Selecciona como máximo " + maximo + " respuestas.");
        }
        return seleccionadas;
    }

    /** {@inheritDoc} */
    @Override
    public ResultadoPregunta evaluarPregunta(Pregunta pregunta, List<UUID> elegidasIds, boolean obligatoria) {
        return evaluarPregunta(pregunta, elegidasIds, obligatoria, 1);
    }

    @Override
    public ResultadoPregunta evaluarPregunta(Pregunta pregunta, List<UUID> elegidasIds, boolean obligatoria,
            int politicaPuntuacion) {
        List<OpcionRespuesta> seleccionadas = validarOpcionesSeleccionadas(pregunta, elegidasIds, obligatoria);
        Set<UUID> marcadas = seleccionadas.stream()
                .map(OpcionRespuesta::getId)
                .collect(Collectors.toSet());
        Set<UUID> correctasIds = pregunta.getOpciones().stream()
                .filter(OpcionRespuesta::isCorrecta)
                .map(OpcionRespuesta::getId)
                .collect(Collectors.toSet());

        boolean correcta = !correctasIds.isEmpty() && marcadas.equals(correctasIds);
        BigDecimal puntosPregunta = correcta ? pregunta.getPuntos() : BigDecimal.ZERO;
        if (!correcta && politicaPuntuacion >= 2 && pregunta.isSeleccionMultiple() && !correctasIds.isEmpty()) {
            long aciertos = marcadas.stream().filter(correctasIds::contains).count();
            puntosPregunta = pregunta.getPuntos().multiply(BigDecimal.valueOf(aciertos))
                    .divide(BigDecimal.valueOf(correctasIds.size()), 2, java.math.RoundingMode.HALF_UP);
        }
        return new ResultadoPregunta(seleccionadas, correcta, puntosPregunta);
    }

    /** {@inheritDoc} */
    @Override
    public List<RespuestaIntento> construirBorradorRespuestas(Actividad actividad,
            List<RespuestaEvaluacionIn> entradas) {
        if (entradas == null) {
            throw error(HttpStatus.BAD_REQUEST, "Envía las respuestas de la evaluación.");
        }
        Map<UUID, Pregunta> preguntasPorId = actividad.getPreguntas().stream()
                .collect(Collectors.toMap(Pregunta::getId, Function.identity()));
        Map<UUID, List<UUID>> recibidas = indexarRespuestas(preguntasPorId, entradas);

        List<RespuestaIntento> resultado = new ArrayList<>();
        for (Map.Entry<UUID, List<UUID>> par : recibidas.entrySet()) {
            List<UUID> elegidasIds = par.getValue();
            if (elegidasIds == null || elegidasIds.isEmpty()) {
                continue;
            }
            Pregunta pregunta = preguntasPorId.get(par.getKey());
            List<OpcionRespuesta> seleccionadas = validarOpcionesSeleccionadas(pregunta, elegidasIds, false);
            resultado.add(new RespuestaIntento(pregunta, seleccionadas, false, BigDecimal.ZERO));
        }
        return resultado;
    }

    private Map<UUID, List<UUID>> indexarRespuestas(Map<UUID, Pregunta> preguntasPorId,
            List<RespuestaEvaluacionIn> entradas) {
        Map<UUID, List<UUID>> recibidas = new HashMap<>();
        for (RespuestaEvaluacionIn item : entradas) {
            if (!preguntasPorId.containsKey(item.preguntaId())) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Una pregunta enviada no pertenece a esta evaluación.");
            }
            if (recibidas.putIfAbsent(item.preguntaId(), item.opcionIds()) != null) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Cada pregunta debe enviarse una sola vez.");
            }
        }
        return recibidas;
    }

    /** {@inheritDoc} */
    @Override
    public void verificarEnunciadoUnicoEnActividad(Actividad actividad, String enunciado, UUID preguntaIdExcluida) {
        String objetivo = enunciado.trim().toLowerCase(Locale.ROOT);
        boolean duplicado = actividad.getPreguntas().stream()
                .filter(p -> preguntaIdExcluida == null || !p.getId().equals(preguntaIdExcluida))
                .anyMatch(p -> p.getEnunciado().trim().toLowerCase(Locale.ROOT).equals(objetivo));
        if (duplicado) {
            throw error(HttpStatus.CONFLICT, "Ya existe otra pregunta con este enunciado en la evaluación.");
        }
    }

    private void poblarOpciones(Pregunta pregunta, TipoPregunta tipo, List<PreguntaMotorIn.OpcionIn> opciones) {
        if (tipo == TipoPregunta.VERDADERO_FALSO) {
            boolean verdaderoEsCorrecta = opciones.stream()
                    .anyMatch(o -> o.correcta() && "verdadero".equals(o.texto().trim().toLowerCase(Locale.ROOT)));
            pregunta.agregar(new OpcionRespuesta("Verdadero", 0, verdaderoEsCorrecta));
            pregunta.agregar(new OpcionRespuesta("Falso", 1, !verdaderoEsCorrecta));
            return;
        }
        for (int j = 0; j < opciones.size(); j++) {
            PreguntaMotorIn.OpcionIn o = opciones.get(j);
            pregunta.agregar(new OpcionRespuesta(o.texto(), j, o.correcta()));
        }
    }

    private TipoPregunta resolverTipo(String codigo) {
        try {
            return TipoPregunta.desdeCodigo(codigo);
        } catch (IllegalArgumentException ex) {
            throw error(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
    }

    private void validarTextoObligatorio(String texto, String mensaje) {
        if (texto == null || texto.isBlank() || texto.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, mensaje);
        }
    }

    private void validarTextoOpcional(String texto, String mensaje) {
        if (texto != null && texto.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, mensaje);
        }
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
