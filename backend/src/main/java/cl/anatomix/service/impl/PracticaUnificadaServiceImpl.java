package cl.anatomix.service.impl;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.PracticaUnificadaDtos;
import cl.anatomix.dto.PreguntaMotorOut;
import cl.anatomix.dto.RespuestaEvaluacionIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.CursoActividad;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.IntentoActividad;
import cl.anatomix.entity.IntentoPracticaCurso;
import cl.anatomix.entity.OpcionRespuesta;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.entity.RespuestaPracticaCurso;
import cl.anatomix.entity.TipoPregunta;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.IntentoPracticaCursoRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.MotorPreguntasService;
import cl.anatomix.service.PracticaUnificadaService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Implementación JPA de {@link PracticaUnificadaService} con precarga de opciones en bloque y bloqueo optimista sobre {@link IntentoPracticaCurso}. */
@Service
@Transactional(readOnly = true)
public class PracticaUnificadaServiceImpl implements PracticaUnificadaService {
    private final CursoRepository cursos;
    private final InscripcionCursoRepository inscripciones;
    private final CursoActividadRepository cursoActividades;
    private final ActividadRepository actividades;
    private final IntentoPracticaCursoRepository intentosPractica;
    private final IntentoActividadRepository intentosHistoricos;
    private final UsuarioRepository usuarios;
    private final MotorPreguntasService motorPreguntas;
    private final PoliticaPlazosCurso politicaPlazos;

    public PracticaUnificadaServiceImpl(
            CursoRepository cursos,
            InscripcionCursoRepository inscripciones,
            CursoActividadRepository cursoActividades,
            ActividadRepository actividades,
            IntentoPracticaCursoRepository intentosPractica,
            IntentoActividadRepository intentosHistoricos,
            UsuarioRepository usuarios,
            MotorPreguntasService motorPreguntas,
            PoliticaPlazosCurso politicaPlazos) {
        this.cursos = cursos;
        this.inscripciones = inscripciones;
        this.cursoActividades = cursoActividades;
        this.actividades = actividades;
        this.intentosPractica = intentosPractica;
        this.intentosHistoricos = intentosHistoricos;
        this.usuarios = usuarios;
        this.motorPreguntas = motorPreguntas;
        this.politicaPlazos = politicaPlazos;
    }

    @Override
    public PracticaUnificadaDtos.ResumenOut resumen(UUID actor, UUID cursoId) {
        AccesoPractica acceso = verificarAccesoCurso(actor, cursoId);
        Curso curso = acceso.curso();
        List<ActividadAgregada> agregadas = cargarActividadesOrdenadas(cursoId);

        int totalPreguntas = 0;
        BigDecimal puntajeMaximo = BigDecimal.ZERO;
        Set<String> modalidades = new LinkedHashSet<>();
        List<PracticaUnificadaDtos.ActividadFuente> fuentes = new ArrayList<>();
        List<UUID> actividadIds = new ArrayList<>();

        for (ActividadAgregada agg : agregadas) {
            int cant = agg.preguntas().size();
            totalPreguntas += cant;
            for (Pregunta p : agg.preguntas()) {
                puntajeMaximo = puntajeMaximo.add(p.getPuntos());
                modalidades.add(etiquetaModalidad(p));
            }
            fuentes.add(new PracticaUnificadaDtos.ActividadFuente(
                    agg.actividad().getId(),
                    agg.actividad().getTitulo(),
                    agg.actividad().getTipoPractica(),
                    cant));
            actividadIds.add(agg.actividad().getId());
        }

        List<IntentoPracticaCurso> lista = intentosPractica
                .findByUsuarioIdAndCursoIdOrderByNumeroIntentoDesc(actor, cursoId);
        Optional<IntentoPracticaCurso> activoOpt = lista.stream()
                .filter(i -> IntentoPracticaCurso.ESTADO_INICIADO.equals(i.getEstado()))
                .findFirst();
        List<IntentoPracticaCurso> entregados = lista.stream()
                .filter(i -> IntentoPracticaCurso.ESTADO_ENTREGADO.equals(i.getEstado()))
                .toList();

        int respondidasActivo = 0;
        if (activoOpt.isPresent()) {
            respondidasActivo = intentosPractica.findActivoConDetalle(actor, cursoId)
                    .map(a -> (int) a.getRespuestas().stream().filter(RespuestaPracticaCurso::isRespondida).count())
                    .orElse(0);
        }

        BigDecimal mejorPuntaje = null;
        BigDecimal puntajeMaxMejor = null;
        Integer mejorPorcentaje = null;
        for (IntentoPracticaCurso i : entregados) {
            Integer pct = CalculadoraProgresoCurso.calcularPorcentajeEntero(i.getPuntaje(), i.getPuntajeMaximo());
            if (mejorPuntaje == null || i.getPuntaje().compareTo(mejorPuntaje) > 0) {
                mejorPuntaje = i.getPuntaje();
                puntajeMaxMejor = i.getPuntajeMaximo();
            }
            if (pct != null && (mejorPorcentaje == null || pct > mejorPorcentaje)) {
                mejorPorcentaje = pct;
            }
        }

        String estado = !entregados.isEmpty()
                ? "COMPLETADA"
                : (activoOpt.isPresent() ? "EN_CURSO" : "SIN_INTENTOS");

        List<PracticaUnificadaDtos.HistorialUnificadoItem> historial = lista.stream()
                .map(i -> new PracticaUnificadaDtos.HistorialUnificadoItem(
                        i.getId(),
                        i.getNumeroIntento(),
                        i.getEstado(),
                        IntentoPracticaCurso.ESTADO_ENTREGADO.equals(i.getEstado()) ? i.getPuntaje() : null,
                        i.getPuntajeMaximo(),
                        IntentoPracticaCurso.ESTADO_ENTREGADO.equals(i.getEstado())
                                ? CalculadoraProgresoCurso.calcularPorcentajeEntero(i.getPuntaje(), i.getPuntajeMaximo())
                                : null,
                        i.getTotalPreguntas(),
                        i.getCorrectas(),
                        i.getIniciadoEn(),
                        i.getEntregadoEn()))
                .toList();

        List<PracticaUnificadaDtos.HistorialIndividualPrevio> historialPrevio = cargarHistorialPrevio(
                actor, cursoId, agregadas, actividadIds);

        boolean puedeEvaluar = politicaPlazos.puedeIniciarEvaluaciones(curso, acceso.inscripcion());

        return new PracticaUnificadaDtos.ResumenOut(
                curso.getId(),
                curso.getNombre(),
                totalPreguntas,
                puntajeMaximo,
                List.copyOf(modalidades),
                fuentes,
                estado,
                entregados.size(),
                activoOpt.isPresent(),
                activoOpt.map(IntentoPracticaCurso::getId).orElse(null),
                respondidasActivo,
                entregados.isEmpty() ? null : entregados.get(0).getId(),
                mejorPuntaje,
                puntajeMaxMejor,
                mejorPorcentaje,
                activoOpt.isPresent() || (totalPreguntas > 0 && puedeEvaluar),
                historial,
                historialPrevio);
    }

    /**
     * {@inheritDoc}
     *
     * <p>En transacción de escritura; captura {@link DataIntegrityViolationException} si dos
     * peticiones concurrentes intentan abrir simultáneamente un intento activo.
     */
    @Override
    @Transactional
    public PracticaUnificadaDtos.ActivoOut iniciarOReanudar(UUID actor, UUID cursoId) {
        AccesoPractica acceso = verificarAccesoCurso(actor, cursoId);
        Curso curso = acceso.curso();
        Optional<IntentoPracticaCurso> activoOpt = intentosPractica.findActivoConDetalle(actor, cursoId);
        if (activoOpt.isPresent()) {
            precargarOpciones(activoOpt.get());
            return mapearActivo(activoOpt.get(), curso.getNombre());
        }

        if (!politicaPlazos.puedeIniciarEvaluaciones(curso, acceso.inscripcion())) {
            throw error(HttpStatus.CONFLICT,
                    "El plazo educativo de este curso ha finalizado. No puedes iniciar un nuevo intento de práctica.");
        }

        List<ActividadAgregada> agregadas = cargarActividadesOrdenadas(cursoId);
        List<PreguntaOrdenada> todas = new ArrayList<>();
        Set<UUID> preguntasIncluidas = new LinkedHashSet<>();
        BigDecimal puntajeMaximo = BigDecimal.ZERO;
        int ordenGlobal = 0;

        for (ActividadAgregada agg : agregadas) {
            for (Pregunta p : agg.preguntas()) {
                if (preguntasIncluidas.add(p.getId())) {
                    todas.add(new PreguntaOrdenada(agg.actividad().getId(), p, ordenGlobal++));
                    puntajeMaximo = puntajeMaximo.add(p.getPuntos());
                }
            }
        }
        if (todas.isEmpty()) {
            throw error(HttpStatus.CONFLICT, "Este curso aún no tiene preguntas de práctica disponibles.");
        }

        long realizados = intentosPractica.countByUsuarioIdAndCursoId(actor, cursoId);
        IntentoPracticaCurso nuevo = IntentoPracticaCurso.iniciar(
                cursoId, actor, (int) realizados + 1, puntajeMaximo, todas.size());
        for (PreguntaOrdenada item : todas) {
            nuevo.agregarRespuesta(new RespuestaPracticaCurso(item.actividadId(), item.pregunta(), item.ordenGlobal()));
        }

        IntentoPracticaCurso guardado;
        try {
            guardado = intentosPractica.saveAndFlush(nuevo);
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya existe un intento de práctica en curso para este curso.");
        }
        return mapearActivo(guardado, curso.getNombre());
    }

    @Override
    @Transactional
    public GuardarRespuestasOut guardarRespuestas(UUID actor, UUID cursoId, UUID intentoId, GuardarRespuestasIn entrada) {
        verificarAccesoCurso(actor, cursoId);
        IntentoPracticaCurso intento = intentosPractica.findDetallePorIdYCurso(intentoId, cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Intento de práctica no encontrado."));
        verificarPropiedad(actor, intento);
        if (!IntentoPracticaCurso.ESTADO_INICIADO.equals(intento.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Esta práctica ya fue entregada.");
        }
        if (intento.getVersion() != entrada.version()) {
            throw error(HttpStatus.CONFLICT, "El avance cambió desde otra pestaña; recarga la práctica.");
        }
        precargarOpciones(intento);

        Map<UUID, RespuestaPracticaCurso> porPregunta = intento.getRespuestas().stream()
                .collect(Collectors.toMap(r -> r.getPregunta().getId(), Function.identity(), (a, b) -> a));

        Map<UUID, List<UUID>> recibidas = validarMapaRespuestas(entrada.respuestas(), porPregunta);
        for (Map.Entry<UUID, RespuestaPracticaCurso> par : porPregunta.entrySet()) {
            RespuestaPracticaCurso row = par.getValue();
            if (row.isComprobada()) continue;
            List<UUID> elegidasIds = recibidas.getOrDefault(par.getKey(), List.of());
            List<OpcionRespuesta> elegidas = motorPreguntas.validarOpcionesSeleccionadas(
                    row.getPregunta(), elegidasIds, false);
            row.guardarSeleccion(elegidas);
        }

        try {
            IntentoPracticaCurso guardado = intentosPractica.saveAndFlush(intento);
            int respondidas = (int) guardado.getRespuestas().stream()
                    .filter(RespuestaPracticaCurso::isRespondida)
                    .count();
            Instant ahora = Instant.now();
            return new GuardarRespuestasOut(guardado.getId(), guardado.getVersion(), ahora, ahora, respondidas);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El intento cambió por una operación concurrente.");
        }
    }

    @Override
    @Transactional
    public PracticaUnificadaDtos.ComprobarPreguntaOut comprobarPregunta(
            UUID actor, UUID cursoId, UUID intentoId, UUID preguntaId,
            PracticaUnificadaDtos.ComprobarPreguntaIn entrada) {
        verificarAccesoCurso(actor, cursoId);
        IntentoPracticaCurso intento = intentosPractica.findDetallePorIdYCurso(intentoId, cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Intento de práctica no encontrado."));
        verificarPropiedad(actor, intento);
        if (!IntentoPracticaCurso.ESTADO_INICIADO.equals(intento.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Esta práctica ya fue entregada.");
        }
        if (intento.getVersion() != entrada.version()) {
            throw error(HttpStatus.CONFLICT, "El avance cambió desde otra pestaña; recarga la práctica.");
        }
        precargarOpciones(intento);

        Map<UUID, RespuestaPracticaCurso> porPregunta = intento.getRespuestas().stream()
                .collect(Collectors.toMap(r -> r.getPregunta().getId(), Function.identity(), (a, b) -> a));
        RespuestaPracticaCurso row = porPregunta.get(preguntaId);
        if (row == null) {
            throw error(HttpStatus.BAD_REQUEST, "La pregunta no pertenece a esta práctica.");
        }
        if (row.isComprobada()) {
            throw error(HttpStatus.CONFLICT, "Esta pregunta ya fue comprobada en este intento.");
        }
        if (entrada.opcionIds() == null || entrada.opcionIds().isEmpty()) {
            throw error(HttpStatus.BAD_REQUEST, "Selecciona al menos una respuesta antes de comprobar.");
        }

        MotorPreguntasService.ResultadoPregunta evaluada = motorPreguntas.evaluarPregunta(
                row.getPregunta(), entrada.opcionIds(), true, intento.getPoliticaPuntuacion());
        row.comprobar(evaluada.seleccionadas(), evaluada.correcta(), evaluada.puntos());

        try {
            IntentoPracticaCurso guardado = intentosPractica.saveAndFlush(intento);
            return mapearComprobada(guardado, row);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El intento cambió por una operación concurrente.");
        }
    }

    @Override
    @Transactional
    public PracticaUnificadaDtos.ResultadoOut entregar(UUID actor, UUID cursoId, UUID intentoId,
            EntregarEvaluacionIn entrada) {
        Curso curso = verificarAccesoCurso(actor, cursoId).curso();
        IntentoPracticaCurso intento = intentosPractica.findDetallePorIdYCurso(intentoId, cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Intento de práctica no encontrado."));
        verificarPropiedad(actor, intento);
        if (!IntentoPracticaCurso.ESTADO_INICIADO.equals(intento.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Este intento de práctica ya fue entregado.");
        }
        if (intento.getVersion() != entrada.version()) {
            throw error(HttpStatus.CONFLICT, "El intento cambió por una operación concurrente.");
        }
        precargarOpciones(intento);

        Map<UUID, RespuestaPracticaCurso> porPregunta = intento.getRespuestas().stream()
                .collect(Collectors.toMap(r -> r.getPregunta().getId(), Function.identity(), (a, b) -> a));
        Map<UUID, List<UUID>> recibidas = validarMapaRespuestas(entrada.respuestas(), porPregunta);

        List<RespuestaPracticaCurso> ordenadas = intento.getRespuestas().stream()
                .sorted(Comparator.comparingInt(RespuestaPracticaCurso::getOrdenGlobal))
                .toList();

        int pendientesComprobar = 0;
        int primerIndicePendiente = -1;
        for (int i = 0; i < ordenadas.size(); i++) {
            RespuestaPracticaCurso row = ordenadas.get(i);
            if (row.isComprobada()) {
                continue;
            }
            List<UUID> elegidasIds = recibidas.getOrDefault(row.getPregunta().getId(), List.of());
            boolean tieneSeleccion = !elegidasIds.isEmpty() || row.isRespondida();
            if (tieneSeleccion) {
                if (primerIndicePendiente < 0) {
                    primerIndicePendiente = i;
                }
                pendientesComprobar++;
            }
        }
        if (pendientesComprobar > 0) {
            throw new cl.anatomix.exception.ComprobacionesPendientesException(pendientesComprobar, primerIndicePendiente);
        }

        BigDecimal totalObtenido = BigDecimal.ZERO;
        BigDecimal totalMaximo = BigDecimal.ZERO;
        int correctas = 0;

        for (RespuestaPracticaCurso row : ordenadas) {
            Pregunta pregunta = row.getPregunta();
            if (row.isComprobada()) {
                totalObtenido = totalObtenido.add(row.getPuntos());
                totalMaximo = totalMaximo.add(pregunta.getPuntos());
                if (row.isCorrecta()) correctas++;
                continue;
            }
            MotorPreguntasService.ResultadoPregunta evaluada = motorPreguntas.evaluarPregunta(
                    pregunta, List.of(), false, intento.getPoliticaPuntuacion());

            row.calificar(evaluada.seleccionadas(), evaluada.correcta(), evaluada.puntos());
            totalObtenido = totalObtenido.add(evaluada.puntos());
            totalMaximo = totalMaximo.add(pregunta.getPuntos());
            if (evaluada.correcta()) correctas++;
        }

        intento.entregar(totalObtenido, totalMaximo, correctas);
        IntentoPracticaCurso guardado;
        try {
            guardado = intentosPractica.saveAndFlush(intento);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "Este intento ya fue procesado de forma concurrente.");
        }
        return mapearResultado(guardado, curso.getNombre());
    }

    @Override
    public PracticaUnificadaDtos.ResultadoOut resultado(UUID actor, UUID cursoId, UUID intentoId) {
        Curso curso = verificarAccesoCurso(actor, cursoId).curso();
        IntentoPracticaCurso intento = intentosPractica.findDetallePorIdYCurso(intentoId, cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Intento de práctica no encontrado."));
        verificarPropiedad(actor, intento);
        if (!IntentoPracticaCurso.ESTADO_ENTREGADO.equals(intento.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Este intento todavía no ha sido entregado.");
        }
        precargarOpciones(intento);
        return mapearResultado(intento, curso.getNombre());
    }

    private void precargarOpciones(IntentoPracticaCurso intento) {
        List<UUID> ids = intento.getRespuestas().stream()
                .map(r -> r.getPregunta().getId())
                .distinct()
                .toList();
        if (!ids.isEmpty()) {
            intentosPractica.findPreguntasConOpciones(ids);
        }
    }

    private record ActividadAgregada(Actividad actividad, List<Pregunta> preguntas) {}
    private record PreguntaOrdenada(UUID actividadId, Pregunta pregunta, int ordenGlobal) {}

    private List<ActividadAgregada> cargarActividadesOrdenadas(UUID cursoId) {
        List<CursoActividad> vinculos = cursoActividades.findActivasPorCurso(cursoId);
        List<ActividadAgregada> resultado = new ArrayList<>();
        for (CursoActividad ca : vinculos) {
            Actividad act = ca.getActividad();
            if (Actividad.MODO_EXAMEN_CURSO.equals(act.getModo())) continue;
            Actividad detallada = actividades.detalle(act.getId()).orElse(act);
            List<Pregunta> ordenadas = detallada.getPreguntas().stream()
                    .sorted(Comparator.comparingInt(Pregunta::getOrden))
                    .toList();
            if (!ordenadas.isEmpty()) {
                resultado.add(new ActividadAgregada(detallada, ordenadas));
            }
        }
        return resultado;
    }

    private List<PracticaUnificadaDtos.HistorialIndividualPrevio> cargarHistorialPrevio(
            UUID actor, UUID cursoId, List<ActividadAgregada> agregadas, List<UUID> actividadIds) {
        if (actividadIds.isEmpty()) return List.of();
        Map<UUID, String> titulos = agregadas.stream()
                .collect(Collectors.toMap(a -> a.actividad().getId(), a -> a.actividad().getTitulo(), (a, b) -> a));

        Map<UUID, List<Object[]>> porAct = new LinkedHashMap<>();
        for (Object[] fila : intentosHistoricos.findResumenPorUsuariosYActividades(List.of(actor), actividadIds)) {
            UUID aid = (UUID) fila[1];
            String estado = (String) fila[2];
            UUID intentoCursoId = (UUID) fila[8];
            if (!IntentoActividad.ESTADO_ENTREGADO.equals(estado)) continue;
            if (intentoCursoId != null && !intentoCursoId.equals(cursoId)) continue;
            porAct.computeIfAbsent(aid, ignored -> new ArrayList<>()).add(fila);
        }

        List<PracticaUnificadaDtos.HistorialIndividualPrevio> salida = new ArrayList<>();
        for (Map.Entry<UUID, List<Object[]>> par : porAct.entrySet()) {
            BigDecimal mejor = null;
            BigDecimal max = null;
            Instant ultimo = null;
            for (Object[] f : par.getValue()) {
                BigDecimal p = f[3] != null ? (BigDecimal) f[3] : BigDecimal.ZERO;
                BigDecimal m = (BigDecimal) f[4];
                Instant fecha = f[6] != null ? (Instant) f[6] : (Instant) f[7];
                if (mejor == null || p.compareTo(mejor) > 0) {
                    mejor = p;
                    max = m;
                }
                if (ultimo == null || (fecha != null && fecha.isAfter(ultimo))) {
                    ultimo = fecha;
                }
            }
            salida.add(new PracticaUnificadaDtos.HistorialIndividualPrevio(
                    par.getKey(),
                    titulos.getOrDefault(par.getKey(), "Actividad previa"),
                    par.getValue().size(),
                    mejor,
                    max,
                    ultimo));
        }
        return salida;
    }

    private PracticaUnificadaDtos.ActivoOut mapearActivo(IntentoPracticaCurso intento, String cursoNombre) {
        Map<UUID, String> titulosActividad = cargarTitulosActividades(intento.getRespuestas());
        List<PracticaUnificadaDtos.PreguntaUnificadaOut> preguntasOut = new ArrayList<>();
        Map<UUID, List<UUID>> guardadas = new LinkedHashMap<>();
        Map<UUID, PracticaUnificadaDtos.ComprobarPreguntaOut> comprobadas = new LinkedHashMap<>();

        List<RespuestaPracticaCurso> ordenadas = intento.getRespuestas().stream()
                .sorted(Comparator.comparingInt(RespuestaPracticaCurso::getOrdenGlobal))
                .toList();

        for (RespuestaPracticaCurso row : ordenadas) {
            PreguntaMotorOut segura = motorPreguntas.mapearSalida(row.getPregunta(), false);
            preguntasOut.add(new PracticaUnificadaDtos.PreguntaUnificadaOut(
                    segura.id(),
                    row.getActividadId(),
                    titulosActividad.getOrDefault(row.getActividadId(), "Práctica del curso"),
                    row.getOrdenGlobal(),
                    segura.tipo(),
                    segura.enunciado(),
                    segura.puntos(),
                    segura.seleccionMultiple(),
                    segura.cantidadRespuestasCorrectas(),
                    segura.opciones()));
            if (!row.getOpcionesSeleccionadas().isEmpty()) {
                guardadas.put(segura.id(), row.getOpcionesSeleccionadas().stream()
                        .map(OpcionRespuesta::getId)
                        .toList());
            }
            if (row.isComprobada()) {
                comprobadas.put(segura.id(), mapearComprobada(intento, row));
            }
        }

        return new PracticaUnificadaDtos.ActivoOut(
                intento.getId(),
                intento.getCursoId(),
                cursoNombre,
                intento.getNumeroIntento(),
                intento.getIniciadoEn(),
                intento.getPuntajeMaximo(),
                intento.getTotalPreguntas(),
                intento.getVersion(),
                preguntasOut,
                guardadas,
                comprobadas);
    }

    private PracticaUnificadaDtos.ComprobarPreguntaOut mapearComprobada(
            IntentoPracticaCurso intento, RespuestaPracticaCurso row) {
        Pregunta p = row.getPregunta();
        List<UUID> seleccionadas = row.getOpcionesSeleccionadas().stream()
                .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                .map(OpcionRespuesta::getId)
                .toList();
        List<OpcionRespuesta> correctasOps = p.getOpciones().stream()
                .filter(OpcionRespuesta::isCorrecta)
                .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                .toList();
        List<UUID> correctasIds = correctasOps.stream().map(OpcionRespuesta::getId).toList();
        List<String> correctasTextos = correctasOps.stream().map(OpcionRespuesta::getTexto).toList();
        boolean parcial = !row.isCorrecta() && row.getPuntos().compareTo(BigDecimal.ZERO) > 0;
        return new PracticaUnificadaDtos.ComprobarPreguntaOut(
                intento.getId(),
                intento.getVersion(),
                p.getId(),
                row.isCorrecta(),
                parcial,
                row.getPuntos(),
                row.getPuntosMaximos(),
                seleccionadas,
                correctasIds,
                correctasTextos,
                p.getExplicacion());
    }

    private PracticaUnificadaDtos.ResultadoOut mapearResultado(IntentoPracticaCurso intento, String cursoNombre) {
        Map<UUID, String> titulosActividad = cargarTitulosActividades(intento.getRespuestas());
        List<RespuestaPracticaCurso> ordenadas = intento.getRespuestas().stream()
                .sorted(Comparator.comparingInt(RespuestaPracticaCurso::getOrdenGlobal))
                .toList();

        List<PracticaUnificadaDtos.ResultadoPreguntaOut> preguntasOut = ordenadas.stream()
                .map(row -> {
                    Pregunta p = row.getPregunta();
                    List<OpcionRespuesta> seleccionadasOps = row.getOpcionesSeleccionadas().stream()
                            .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                            .toList();
                    List<UUID> seleccionadas = seleccionadasOps.stream().map(OpcionRespuesta::getId).toList();
                    List<String> seleccionadasTextos = seleccionadasOps.stream().map(OpcionRespuesta::getTexto).toList();
                    List<OpcionRespuesta> correctasOps = p.getOpciones().stream()
                            .filter(OpcionRespuesta::isCorrecta)
                            .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                            .toList();
                    List<UUID> correctasIds = correctasOps.stream().map(OpcionRespuesta::getId).toList();
                    List<String> correctasTextos = correctasOps.stream().map(OpcionRespuesta::getTexto).toList();
                    return new PracticaUnificadaDtos.ResultadoPreguntaOut(
                            p.getId(),
                            row.getActividadId(),
                            titulosActividad.getOrDefault(row.getActividadId(), "Práctica del curso"),
                            row.getOrdenGlobal(),
                            p.getEnunciado(),
                            row.isCorrecta(),
                            row.getPuntos(),
                            row.getPuntosMaximos(),
                            seleccionadas,
                            correctasIds,
                            seleccionadasTextos,
                            correctasTextos,
                            p.getExplicacion());
                })
                .toList();

        BigDecimal porcentajeGlobal = CalculadoraProgresoCurso.calcularPorcentajeDecimal(
                intento.getPuntaje(), intento.getPuntajeMaximo());
        int total = intento.getTotalPreguntas();
        int correctas = intento.getCorrectas();

        return new PracticaUnificadaDtos.ResultadoOut(
                intento.getId(),
                intento.getCursoId(),
                cursoNombre,
                intento.getNumeroIntento(),
                total,
                correctas,
                Math.max(0, total - correctas),
                intento.getPuntaje(),
                intento.getPuntajeMaximo(),
                porcentajeGlobal,
                intento.getEntregadoEn(),
                preguntasOut);
    }

    private Map<UUID, String> cargarTitulosActividades(java.util.Collection<RespuestaPracticaCurso> filas) {
        Set<UUID> ids = filas.stream().map(RespuestaPracticaCurso::getActividadId).collect(Collectors.toSet());
        if (ids.isEmpty()) return Map.of();
        return actividades.findAllById(ids).stream()
                .collect(Collectors.toMap(Actividad::getId, Actividad::getTitulo));
    }

    private Map<UUID, List<UUID>> validarMapaRespuestas(
            List<RespuestaEvaluacionIn> entradas,
            Map<UUID, RespuestaPracticaCurso> porPregunta) {
        Map<UUID, List<UUID>> recibidas = new HashMap<>();
        for (RespuestaEvaluacionIn item : entradas) {
            if (!porPregunta.containsKey(item.preguntaId())) {
                throw error(HttpStatus.BAD_REQUEST, "Una pregunta enviada no pertenece a esta práctica.");
            }
            if (recibidas.putIfAbsent(item.preguntaId(), item.opcionIds()) != null) {
                throw error(HttpStatus.BAD_REQUEST, "Cada pregunta debe enviarse una sola vez.");
            }
        }
        return recibidas;
    }

    private String etiquetaModalidad(Pregunta p) {
        if (TipoPregunta.VERDADERO_FALSO.name().equals(p.getTipo())) return "Verdadero o falso";
        return p.isSeleccionMultiple() ? "Selección múltiple" : "Alternativas";
    }

    private record AccesoPractica(Curso curso, InscripcionCurso inscripcion) {}

    private AccesoPractica verificarAccesoCurso(UUID actor, UUID cursoId) {
        Usuario u = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!u.getRoles().contains("ESTUDIANTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere una cuenta estudiantil vigente.");
        }
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        InscripcionCurso inscripcion = inscripciones
                .findByCursoIdAndEstudianteIdAndEstado(cursoId, actor, InscripcionCurso.ACTIVA)
                .orElseThrow(() -> error(HttpStatus.FORBIDDEN,
                        "Necesitas una inscripción activa para acceder a la práctica de este curso."));
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.FORBIDDEN, "Este curso no está disponible actualmente.");
        }
        return new AccesoPractica(curso, inscripcion);
    }

    private void verificarPropiedad(UUID actor, IntentoPracticaCurso intento) {
        if (!intento.getUsuarioId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a este intento de práctica.");
        }
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
