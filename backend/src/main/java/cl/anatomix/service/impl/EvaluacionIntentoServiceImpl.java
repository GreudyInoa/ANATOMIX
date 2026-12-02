package cl.anatomix.service.impl;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.EvaluacionResumenEstudianteOut;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.IntentoEvaluacionActivoOut;
import cl.anatomix.dto.IntentoEvaluacionResultadoOut;
import cl.anatomix.dto.PreguntaMotorOut;
import cl.anatomix.dto.RespuestaEvaluacionIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.IntentoActividad;
import cl.anatomix.entity.OpcionRespuesta;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.entity.RespuestaIntento;
import cl.anatomix.entity.TipoPregunta;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.EvaluacionIntentoService;
import cl.anatomix.service.MotorPreguntasService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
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

/**
 * Implementación JPA de {@link EvaluacionIntentoService} para el ciclo de vida de intentos de
 * evaluación.
 *
 * <p>Aplica umbral por defecto de 70 % y 1 intento para exámenes sin límite explícito, margen de
 * gracia de red de 10 segundos en entregas vencidas y política diferenciada de visibilidad de
 * soluciones (siempre visibles tras entrega en actividades/prácticas; en exámenes únicamente tras
 * aprobar o agotar intentos). Las operaciones que pueden cerrar intentos expirados abren
 * transacción de escritura, mientras que {@link #resultado} permanece {@code readOnly = true}.
 */
@Service
@Transactional(readOnly = true)
public class EvaluacionIntentoServiceImpl implements EvaluacionIntentoService {
    private static final int GRACIA_RED_SEGUNDOS = 10;
    private static final int UMBRAL_EXAMEN_DEFECTO = 70;

    private final ActividadRepository actividades;
    private final CursoRepository cursos;
    private final CursoActividadRepository cursoActividades;
    private final InscripcionCursoRepository inscripciones;
    private final IntentoActividadRepository intentos;
    private final UsuarioRepository usuarios;
    private final MotorPreguntasService motorPreguntas;

    public EvaluacionIntentoServiceImpl(
            ActividadRepository actividades,
            CursoRepository cursos,
            CursoActividadRepository cursoActividades,
            InscripcionCursoRepository inscripciones,
            IntentoActividadRepository intentos,
            UsuarioRepository usuarios,
            MotorPreguntasService motorPreguntas) {
        this.actividades = actividades;
        this.cursos = cursos;
        this.cursoActividades = cursoActividades;
        this.inscripciones = inscripciones;
        this.intentos = intentos;
        this.usuarios = usuarios;
        this.motorPreguntas = motorPreguntas;
    }

    /**
     * {@inheritDoc}
     *
     * <p>Ejecuta en transacción de escritura porque cierra automáticamente cualquier intento
     * activo cuyo plazo {@code expiraEn} ya haya vencido.
     */
    @Override
    @Transactional
    public EvaluacionResumenEstudianteOut resumen(UUID actor, UUID actividadId, UUID cursoId, boolean soloExamen) {
        ContextoAcceso ctx = verificarAccesoContexto(actor, actividadId, cursoId, soloExamen);
        Actividad actividad = ctx.actividad();
        cerrarIntentoExpiradoSiExiste(actor, actividad, cursoId);

        List<IntentoActividad> lista = intentos.listarEnContexto(actor, actividad.getId(), cursoId);
        Optional<IntentoActividad> activo = lista.stream()
                .filter(i -> IntentoActividad.ESTADO_INICIADO.equals(i.getEstado()))
                .findFirst();

        Integer maxIntentos = resolverMaxIntentos(actividad);
        int utilizados = lista.size();
        Integer restantes = maxIntentos != null ? Math.max(0, maxIntentos - utilizados) : null;
        BigDecimal puntajeMax = motorPreguntas.calcularPuntajeMaximo(actividad);

        List<IntentoActividad> entregados = lista.stream()
                .filter(i -> IntentoActividad.ESTADO_ENTREGADO.equals(i.getEstado()))
                .toList();

        Integer mejorPorcentaje = null;
        boolean algunAprobado = false;
        for (IntentoActividad i : entregados) {
            Integer pct = calcularPorcentajeEntero(i.getPuntaje(),
                    i.getPuntajeMaximo() != null ? i.getPuntajeMaximo() : puntajeMax);
            if (pct != null && (mejorPorcentaje == null || pct > mejorPorcentaje)) {
                mejorPorcentaje = pct;
            }
            if (Boolean.TRUE.equals(i.getAprobado())) {
                algunAprobado = true;
            }
        }

        String estadoReal;
        if (Actividad.MODO_EXAMEN_CURSO.equals(actividad.getModo())) {
            estadoReal = entregados.isEmpty() ? "PENDIENTE" : (algunAprobado ? "APROBADO" : "REPROBADO");
        } else {
            estadoReal = !entregados.isEmpty() ? "COMPLETADA" : (activo.isPresent() ? "EN_CURSO" : "SIN_INTENTOS");
        }

        boolean tienePreguntas = !actividad.getPreguntas().isEmpty();
        boolean puedeIniciar = tienePreguntas
                && (activo.isPresent() || maxIntentos == null || utilizados < maxIntentos);

        List<EvaluacionResumenEstudianteOut.IntentoHistorialItem> historial = lista.stream()
                .map(i -> {
                    BigDecimal max = i.getPuntajeMaximo() != null ? i.getPuntajeMaximo() : puntajeMax;
                    Integer pct = IntentoActividad.ESTADO_ENTREGADO.equals(i.getEstado())
                            ? calcularPorcentajeEntero(i.getPuntaje(), max)
                            : null;
                    return new EvaluacionResumenEstudianteOut.IntentoHistorialItem(
                            i.getId(),
                            i.getNumeroIntento(),
                            i.getEstado(),
                            IntentoActividad.ESTADO_ENTREGADO.equals(i.getEstado()) ? i.getPuntaje() : null,
                            max,
                            pct,
                            i.getAprobado(),
                            i.getIniciadoEn(),
                            i.getEntregadoEn());
                })
                .toList();

        return new EvaluacionResumenEstudianteOut(
                actividad.getId(),
                cursoId,
                ctx.curso() != null ? ctx.curso().getNombre() : null,
                actividad.getTitulo(),
                actividad.getDescripcion(),
                actividad.getModo(),
                actividad.getTipoPractica(),
                actividad.getPreguntas().size(),
                puntajeMax,
                actividad.getTiempoLimiteMinutos(),
                maxIntentos,
                actividad.getPorcentajeAprobacion(),
                utilizados,
                restantes,
                activo.isPresent(),
                activo.map(IntentoActividad::getId).orElse(null),
                activo.map(IntentoActividad::getExpiraEn).orElse(null),
                Instant.now(),
                estadoReal,
                mejorPorcentaje,
                puedeIniciar,
                historial);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public EvaluacionResumenEstudianteOut resumenExamenCurso(UUID actor, UUID cursoId) {
        Actividad examen = actividades.findExamenActivoPorCurso(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Este curso no tiene un examen final configurado."));
        return resumen(actor, examen.getId(), cursoId, true);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public IntentoEvaluacionActivoOut iniciar(UUID actor, UUID actividadId) {
        return iniciarOReanudar(actor, actividadId, null, false);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Si existía un intento activo vencido lo cierra antes de crear uno nuevo y traduce
     * colisiones concurrentes de unicidad ({@link DataIntegrityViolationException}) a HTTP 409.
     */
    @Override
    @Transactional
    public IntentoEvaluacionActivoOut iniciarOReanudar(UUID actor, UUID actividadId, UUID cursoId, boolean soloExamen) {
        ContextoAcceso ctx = verificarAccesoContexto(actor, actividadId, cursoId, soloExamen);
        Actividad actividad = ctx.actividad();
        if (actividad.getPreguntas().isEmpty()) {
            throw error(HttpStatus.CONFLICT, "La evaluación aún no contiene preguntas.");
        }

        Optional<IntentoActividad> activoOpt = intentos.findActivoEnContexto(actor, actividad.getId(), cursoId);
        if (activoOpt.isPresent()) {
            IntentoActividad activo = activoOpt.get();
            if (activo.getExpiraEn() != null && Instant.now().isAfter(activo.getExpiraEn())) {
                finalizarPorVencimiento(activo, actividad);
            } else {
                return construirActivoOut(activo, actividad);
            }
        }

        Integer maxIntentos = resolverMaxIntentos(actividad);
        long realizados = intentos.contarEnContexto(actor, actividad.getId(), cursoId);
        if (maxIntentos != null && realizados >= maxIntentos) {
            throw error(HttpStatus.CONFLICT, "Alcanzaste el límite máximo de intentos permitidos.");
        }

        Instant expiraEn = actividad.getTiempoLimiteMinutos() != null
                ? Instant.now().plus(actividad.getTiempoLimiteMinutos(), ChronoUnit.MINUTES)
                : null;
        BigDecimal puntajeMaximo = motorPreguntas.calcularPuntajeMaximo(actividad);

        IntentoActividad nuevo = IntentoActividad.iniciar(
                actor, actividad, cursoId, (int) realizados + 1, expiraEn, puntajeMaximo);
        IntentoActividad guardado;
        try {
            guardado = intentos.saveAndFlush(nuevo);
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya existe un intento concurrente para esta evaluación.");
        }
        return construirActivoOut(guardado, actividad);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public IntentoEvaluacionActivoOut iniciarOReanudarExamenCurso(UUID actor, UUID cursoId) {
        Actividad examen = actividades.findExamenActivoPorCurso(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Este curso no tiene un examen final configurado."));
        return iniciarOReanudar(actor, examen.getId(), cursoId, true);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Si el intento ya venció al intentar guardar, finaliza la evaluación con el borrador previo
     * y responde HTTP 409; también captura {@link OptimisticLockingFailureException}.
     */
    @Override
    @Transactional
    public GuardarRespuestasOut guardarRespuestas(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId,
            GuardarRespuestasIn entrada) {
        ContextoAcceso ctx = verificarAccesoContexto(actor, actividadId, cursoId, false);
        Actividad actividad = ctx.actividad();
        IntentoActividad intento = intentos.findDetallePorIdYActividad(intentoId, actividad.getId())
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Intento no encontrado."));
        verificarPropiedadYContextoIntento(actor, intento, cursoId);

        if (!IntentoActividad.ESTADO_INICIADO.equals(intento.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Este intento ya fue entregado y no puede modificarse.");
        }
        if (intento.getVersion() != entrada.version()) {
            throw error(HttpStatus.CONFLICT, "El intento se actualizó desde otra pestaña; recarga la evaluación.");
        }
        if (intento.getExpiraEn() != null && Instant.now().isAfter(intento.getExpiraEn())) {
            finalizarPorVencimiento(intento, actividad);
            throw error(HttpStatus.CONFLICT, "El tiempo límite expiró y tus respuestas guardadas fueron entregadas.");
        }

        List<RespuestaIntento> borrador = construirBorrador(actividad, entrada.respuestas());
        intento.guardarBorrador(borrador);
        try {
            IntentoActividad guardado = intentos.saveAndFlush(intento);
            Instant ahora = Instant.now();
            return new GuardarRespuestasOut(
                    guardado.getId(),
                    guardado.getVersion(),
                    ahora,
                    ahora,
                    borrador.size());
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El intento cambió por una operación concurrente.");
        }
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public IntentoEvaluacionResultadoOut entregar(UUID actor, UUID actividadId, UUID intentoId,
            EntregarEvaluacionIn entrada) {
        return entregarEnContexto(actor, actividadId, intentoId, null, entrada);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Aplica la ventana de gracia de 10 segundos, corrige mediante {@link MotorPreguntasService}
     * y persiste el resultado con {@code saveAndFlush} dentro de la transacción.
     */
    @Override
    @Transactional
    public IntentoEvaluacionResultadoOut entregarEnContexto(UUID actor, UUID actividadId, UUID intentoId,
            UUID cursoId, EntregarEvaluacionIn entrada) {
        ContextoAcceso ctx = verificarAccesoContexto(actor, actividadId, cursoId, false);
        Actividad actividad = ctx.actividad();
        IntentoActividad intento = intentos.findDetallePorIdYActividad(intentoId, actividad.getId())
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Intento no encontrado."));
        verificarPropiedadYContextoIntento(actor, intento, cursoId);

        if (!IntentoActividad.ESTADO_INICIADO.equals(intento.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Este intento ya fue entregado.");
        }
        if (intento.getVersion() != entrada.version()) {
            throw error(HttpStatus.CONFLICT, "El intento cambió por una operación concurrente.");
        }

        Instant ahora = Instant.now();
        boolean vencido = intento.getExpiraEn() != null && ahora.isAfter(intento.getExpiraEn());
        boolean fueraDeGracia = intento.getExpiraEn() != null
                && ahora.isAfter(intento.getExpiraEn().plusSeconds(GRACIA_RED_SEGUNDOS));

        List<RespuestaEvaluacionIn> respuestasAEvaluar = fueraDeGracia
                ? extraerRespuestasDesdeBorrador(intento)
                : entrada.respuestas();
        boolean exigirTodas = !vencido;

        MotorPreguntasService.ResultadoCorreccion correccion = motorPreguntas.corregirRespuestas(
                actividad, respuestasAEvaluar, exigirTodas);

        return persistirYMapearEntrega(intento, actividad, correccion, vencido);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Hereda la transacción de solo lectura definida a nivel de clase.
     */
    @Override
    public IntentoEvaluacionResultadoOut resultado(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId) {
        ContextoAcceso ctx = verificarAccesoContexto(actor, actividadId, cursoId, false);
        Actividad actividad = ctx.actividad();
        IntentoActividad intento = intentos.findDetallePorIdYActividad(intentoId, actividad.getId())
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Intento no encontrado."));
        verificarPropiedadYContextoIntento(actor, intento, cursoId);

        if (!IntentoActividad.ESTADO_ENTREGADO.equals(intento.getEstado())) {
            throw error(HttpStatus.CONFLICT, "El intento aún no ha sido entregado.");
        }

        Integer maxIntentos = resolverMaxIntentos(actividad);
        long realizados = intentos.contarEnContexto(actor, actividad.getId(), cursoId);
        Integer restantes = maxIntentos != null ? Math.max(0, maxIntentos - (int) realizados) : null;
        boolean mostrarSoluciones = debeMostrarSoluciones(actividad, intento.getAprobado(), restantes);

        BigDecimal max = intento.getPuntajeMaximo() != null
                ? intento.getPuntajeMaximo()
                : motorPreguntas.calcularPuntajeMaximo(actividad);
        BigDecimal porcentaje = calcularPorcentajeDecimal(intento.getPuntaje(), max);

        Map<UUID, RespuestaIntento> porPregunta = intento.getRespuestas().stream()
                .collect(Collectors.toMap(r -> r.getPregunta().getId(), Function.identity(), (a, b) -> a));

        List<IntentoEvaluacionResultadoOut.ResultadoPreguntaOut> detalle = actividad.getPreguntas().stream()
                .sorted(Comparator.comparingInt(Pregunta::getOrden))
                .map(p -> mapearPreguntaResultado(p, porPregunta.get(p.getId()), mostrarSoluciones))
                .toList();

        return new IntentoEvaluacionResultadoOut(
                intento.getId(),
                actividad.getId(),
                intento.getCursoId(),
                actividad.getTitulo(),
                actividad.getModo(),
                intento.getNumeroIntento(),
                maxIntentos,
                restantes,
                intento.getPuntaje(),
                max,
                porcentaje,
                actividad.getPorcentajeAprobacion(),
                intento.getAprobado(),
                mostrarSoluciones,
                false,
                intento.getEntregadoEn(),
                detalle);
    }

    private void cerrarIntentoExpiradoSiExiste(UUID actor, Actividad actividad, UUID cursoId) {
        Optional<IntentoActividad> activoOpt = intentos.findActivoEnContexto(actor, actividad.getId(), cursoId);
        if (activoOpt.isPresent()) {
            IntentoActividad activo = activoOpt.get();
            if (activo.getExpiraEn() != null && Instant.now().isAfter(activo.getExpiraEn())) {
                finalizarPorVencimiento(activo, actividad);
            }
        }
    }

    private IntentoEvaluacionResultadoOut finalizarPorVencimiento(IntentoActividad intento, Actividad actividad) {
        List<RespuestaEvaluacionIn> borrador = extraerRespuestasDesdeBorrador(intento);
        MotorPreguntasService.ResultadoCorreccion correccion = motorPreguntas.corregirRespuestas(
                actividad, borrador, false);
        return persistirYMapearEntrega(intento, actividad, correccion, true);
    }

    private IntentoEvaluacionResultadoOut persistirYMapearEntrega(
            IntentoActividad intento,
            Actividad actividad,
            MotorPreguntasService.ResultadoCorreccion correccion,
            boolean cerradoPorTiempo) {
        BigDecimal porcentaje = calcularPorcentajeDecimal(correccion.puntajeObtenido(), correccion.puntajeMaximo());
        Integer minimoAprobacion = actividad.getPorcentajeAprobacion();
        if (minimoAprobacion == null && Actividad.MODO_EXAMEN_CURSO.equals(actividad.getModo())) {
            minimoAprobacion = UMBRAL_EXAMEN_DEFECTO;
        }
        Boolean aprobado = minimoAprobacion != null
                ? porcentaje.compareTo(BigDecimal.valueOf(minimoAprobacion)) >= 0
                : null;

        intento.entregar(correccion.puntajeObtenido(), correccion.puntajeMaximo(), aprobado, correccion.respuestas());
        IntentoActividad guardado;
        try {
            guardado = intentos.saveAndFlush(intento);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El intento ya fue procesado de forma concurrente.");
        }

        Integer maxIntentos = resolverMaxIntentos(actividad);
        long realizados = intentos.contarEnContexto(intento.getUsuarioId(), actividad.getId(), intento.getCursoId());
        Integer restantes = maxIntentos != null ? Math.max(0, maxIntentos - (int) realizados) : null;
        boolean mostrarSoluciones = debeMostrarSoluciones(actividad, aprobado, restantes);

        List<IntentoEvaluacionResultadoOut.ResultadoPreguntaOut> detalle = correccion.respuestas().stream()
                .map(r -> mapearPreguntaResultado(r.getPregunta(), r, mostrarSoluciones))
                .toList();

        return new IntentoEvaluacionResultadoOut(
                guardado.getId(),
                actividad.getId(),
                guardado.getCursoId(),
                actividad.getTitulo(),
                actividad.getModo(),
                guardado.getNumeroIntento(),
                maxIntentos,
                restantes,
                correccion.puntajeObtenido(),
                correccion.puntajeMaximo(),
                porcentaje,
                minimoAprobacion,
                aprobado,
                mostrarSoluciones,
                cerradoPorTiempo,
                guardado.getEntregadoEn(),
                detalle);
    }

    private IntentoEvaluacionActivoOut construirActivoOut(IntentoActividad intento, Actividad actividad) {
        // Nunca revelar soluciones ni retroalimentación mientras el intento está activo.
        List<PreguntaMotorOut> preguntasSeguras = actividad.getPreguntas().stream()
                .sorted(Comparator.comparingInt(Pregunta::getOrden))
                .map(p -> motorPreguntas.mapearSalida(p, false))
                .toList();

        Map<UUID, List<UUID>> guardadas = new LinkedHashMap<>();
        for (RespuestaIntento r : intento.getRespuestas()) {
            List<UUID> ids = r.getOpcionesSeleccionadas().stream()
                    .map(OpcionRespuesta::getId)
                    .toList();
            if (ids.isEmpty() && r.getOpcion() != null) {
                ids = List.of(r.getOpcion().getId());
            }
            if (!ids.isEmpty()) {
                guardadas.put(r.getPregunta().getId(), ids);
            }
        }

        return new IntentoEvaluacionActivoOut(
                intento.getId(),
                actividad.getId(),
                intento.getCursoId(),
                actividad.getTitulo(),
                actividad.getDescripcion(),
                actividad.getModo(),
                intento.getNumeroIntento(),
                resolverMaxIntentos(actividad),
                actividad.getTiempoLimiteMinutos(),
                intento.getIniciadoEn(),
                intento.getExpiraEn(),
                Instant.now(),
                intento.getPuntajeMaximo() != null ? intento.getPuntajeMaximo() : motorPreguntas.calcularPuntajeMaximo(actividad),
                intento.getVersion(),
                preguntasSeguras,
                guardadas);
    }

    private List<RespuestaIntento> construirBorrador(Actividad actividad, List<RespuestaEvaluacionIn> entradas) {
        Map<UUID, Pregunta> preguntasPorId = actividad.getPreguntas().stream()
                .collect(Collectors.toMap(Pregunta::getId, Function.identity()));
        Map<UUID, List<UUID>> recibidas = new HashMap<>();
        for (RespuestaEvaluacionIn item : entradas) {
            if (!preguntasPorId.containsKey(item.preguntaId())) {
                throw error(HttpStatus.BAD_REQUEST, "Una pregunta enviada no pertenece a esta evaluación.");
            }
            if (recibidas.putIfAbsent(item.preguntaId(), item.opcionIds()) != null) {
                throw error(HttpStatus.BAD_REQUEST, "Cada pregunta debe enviarse una sola vez.");
            }
        }

        List<RespuestaIntento> resultado = new ArrayList<>();
        for (Map.Entry<UUID, List<UUID>> par : recibidas.entrySet()) {
            List<UUID> elegidasIds = par.getValue();
            if (elegidasIds == null || elegidasIds.isEmpty()) continue;
            Pregunta pregunta = preguntasPorId.get(par.getKey());
            Map<UUID, OpcionRespuesta> opcionesPorId = pregunta.getOpciones().stream()
                    .collect(Collectors.toMap(OpcionRespuesta::getId, Function.identity()));
            Set<UUID> unicas = new LinkedHashSet<>();
            List<OpcionRespuesta> seleccionadas = new ArrayList<>();
            for (UUID opId : elegidasIds) {
                if (!unicas.add(opId)) {
                    throw error(HttpStatus.BAD_REQUEST, "No puedes seleccionar la misma alternativa más de una vez.");
                }
                OpcionRespuesta opcion = opcionesPorId.get(opId);
                if (opcion == null) {
                    throw error(HttpStatus.BAD_REQUEST, "Una alternativa seleccionada no pertenece a su pregunta.");
                }
                seleccionadas.add(opcion);
            }
            boolean esMultiple = TipoPregunta.ALTERNATIVAS.name().equals(pregunta.getTipo())
                    && pregunta.isSeleccionMultiple();
            if (!esMultiple && seleccionadas.size() > 1) {
                throw error(HttpStatus.BAD_REQUEST, "Esta pregunta admite solo una respuesta.");
            }
            resultado.add(new RespuestaIntento(pregunta, seleccionadas, false, BigDecimal.ZERO));
        }
        return resultado;
    }

    private List<RespuestaEvaluacionIn> extraerRespuestasDesdeBorrador(IntentoActividad intento) {
        List<RespuestaEvaluacionIn> lista = new ArrayList<>();
        for (RespuestaIntento r : intento.getRespuestas()) {
            List<UUID> ids = r.getOpcionesSeleccionadas().stream()
                    .map(OpcionRespuesta::getId)
                    .toList();
            if (ids.isEmpty() && r.getOpcion() != null) {
                ids = List.of(r.getOpcion().getId());
            }
            lista.add(new RespuestaEvaluacionIn(r.getPregunta().getId(), ids));
        }
        return lista;
    }

    private IntentoEvaluacionResultadoOut.ResultadoPreguntaOut mapearPreguntaResultado(
            Pregunta p, RespuestaIntento r, boolean mostrarSoluciones) {
        List<OpcionRespuesta> seleccionadasOps = r == null ? List.of() : r.getOpcionesSeleccionadas().stream()
                .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                .toList();
        if (seleccionadasOps.isEmpty() && r != null && r.getOpcion() != null) {
            seleccionadasOps = List.of(r.getOpcion());
        }
        List<UUID> seleccionadas = seleccionadasOps.stream().map(OpcionRespuesta::getId).toList();
        List<String> seleccionadasTextos = seleccionadasOps.stream().map(OpcionRespuesta::getTexto).toList();

        List<OpcionRespuesta> correctasOps = mostrarSoluciones
                ? p.getOpciones().stream()
                        .filter(OpcionRespuesta::isCorrecta)
                        .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                        .toList()
                : List.of();
        List<UUID> correctasIds = correctasOps.stream().map(OpcionRespuesta::getId).toList();
        List<String> correctasTextos = correctasOps.stream().map(OpcionRespuesta::getTexto).toList();

        return new IntentoEvaluacionResultadoOut.ResultadoPreguntaOut(
                p.getId(),
                p.getEnunciado(),
                r != null && r.isCorrecta(),
                r != null ? r.getPuntos() : BigDecimal.ZERO,
                p.getPuntos(),
                seleccionadas,
                correctasIds,
                seleccionadasTextos,
                correctasTextos,
                mostrarSoluciones ? p.getExplicacion() : null);
    }

    private boolean debeMostrarSoluciones(Actividad actividad, Boolean aprobado, Integer intentosRestantes) {
        if (!Actividad.MODO_EXAMEN_CURSO.equals(actividad.getModo())) {
            return true;
        }
        return Boolean.TRUE.equals(aprobado) || (intentosRestantes != null && intentosRestantes <= 0);
    }

    private Integer resolverMaxIntentos(Actividad actividad) {
        if (Actividad.MODO_EXAMEN_CURSO.equals(actividad.getModo())) {
            return actividad.getIntentosPermitidos() != null ? actividad.getIntentosPermitidos() : 1;
        }
        return actividad.getIntentosPermitidos();
    }

    private BigDecimal calcularPorcentajeDecimal(BigDecimal obtenido, BigDecimal maximo) {
        if (maximo == null || maximo.compareTo(BigDecimal.ZERO) <= 0) return BigDecimal.ZERO;
        return obtenido.multiply(BigDecimal.valueOf(100)).divide(maximo, 2, RoundingMode.HALF_UP);
    }

    private Integer calcularPorcentajeEntero(BigDecimal obtenido, BigDecimal maximo) {
        if (maximo == null || maximo.compareTo(BigDecimal.ZERO) <= 0 || obtenido == null) return null;
        int pct = obtenido.multiply(BigDecimal.valueOf(100)).divide(maximo, 0, RoundingMode.HALF_UP).intValue();
        return Math.max(0, Math.min(100, pct));
    }

    private record ContextoAcceso(Actividad actividad, Curso curso) {}

    private ContextoAcceso verificarAccesoContexto(UUID actor, UUID actividadId, UUID cursoId, boolean soloExamen) {
        Usuario usuario = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));

        Actividad actividad = actividades.detalle(actividadId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Evaluación no encontrada."));
        if (Actividad.ESTADO_ELIMINADA.equals(actividad.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Evaluación no encontrada.");
        }

        if (cursoId == null) {
            if (!Actividad.MODO_PUBLICA.equals(actividad.getModo())
                    || !Actividad.ESTADO_PUBLICADA.equals(actividad.getEstado())) {
                throw error(HttpStatus.FORBIDDEN, "Esta evaluación privada requiere inscripción activa en un curso.");
            }
            return new ContextoAcceso(actividad, null);
        }

        if (!usuario.getRoles().contains("ESTUDIANTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere una cuenta estudiantil vigente.");
        }

        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        if (!inscripciones.existsByCursoIdAndEstudianteIdAndEstado(cursoId, actor, InscripcionCurso.ACTIVA)) {
            throw error(HttpStatus.FORBIDDEN, "Necesitas una inscripción activa para rendir evaluaciones de este curso.");
        }
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.FORBIDDEN, "Este curso no está disponible actualmente.");
        }

        if (Actividad.MODO_EXAMEN_CURSO.equals(actividad.getModo())) {
            if (!cursoId.equals(actividad.getCursoId())) {
                throw error(HttpStatus.FORBIDDEN, "Este examen no pertenece al curso indicado.");
            }
            return new ContextoAcceso(actividad, curso);
        }

        if (soloExamen) {
            throw error(HttpStatus.NOT_FOUND, "Examen final no encontrado para este curso.");
        }

        if (cursoActividades.findActivaPorCursoYActividad(cursoId, actividadId).isEmpty()) {
            throw error(HttpStatus.FORBIDDEN, "Esta práctica no pertenece al curso indicado.");
        }
        return new ContextoAcceso(actividad, curso);
    }

    private void verificarPropiedadYContextoIntento(UUID actor, IntentoActividad intento, UUID cursoId) {
        if (!intento.getUsuarioId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a este intento.");
        }
        if (!Objects.equals(intento.getCursoId(), cursoId)) {
            throw error(HttpStatus.FORBIDDEN, "El intento no corresponde al contexto del curso indicado.");
        }
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
