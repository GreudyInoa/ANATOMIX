package cl.anatomix.service.impl;

import cl.anatomix.dto.EstadoInscripcionIn;
import cl.anatomix.dto.EstudianteDetalleOut;
import cl.anatomix.dto.EstudianteDocenteOut;
import cl.anatomix.dto.EstudiantesDocentePaginaOut;
import cl.anatomix.dto.InscripcionDocenteFila;
import cl.anatomix.dto.SolicitudAmpliacionOut;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.IntentoActividad;
import cl.anatomix.entity.IntentoPracticaCurso;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.SolicitudAmpliacionCurso;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.IntentoPracticaCursoRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.SolicitudAmpliacionCursoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.EstudianteDocenteService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.JpaSort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link EstudianteDocenteService}.
 *
 * <p>Consolida por lotes las prácticas activas, exámenes, puntajes máximos, intentos individuales
 * e intentos de práctica unificada correspondientes a la página consultada para evitar consultas
 * N+1 por estudiante, verificando rol {@code DOCENTE} vigente y propiedad del curso en cada operación.
 */
@Service
@Transactional(readOnly = true)
public class EstudianteDocenteServiceImpl implements EstudianteDocenteService {
    private static final Set<String> ESTADOS_INSCRIPCION = Set.of(InscripcionCurso.ACTIVA, InscripcionCurso.CANCELADA);

    private final InscripcionCursoRepository inscripciones;
    private final CursoRepository cursos;
    private final UsuarioRepository usuarios;
    private final CursoActividadRepository cursoActividades;
    private final ActividadRepository actividades;
    private final IntentoActividadRepository intentos;
    private final IntentoPracticaCursoRepository intentosPractica;
    private final ModeloAnatomicoRepository modelos;
    private final UnidadAnatomicaRepository unidades;
    private final SolicitudAmpliacionCursoRepository solicitudesAmpliacion;
    private final PoliticaPlazosCurso politicaPlazos;

    public EstudianteDocenteServiceImpl(
            InscripcionCursoRepository inscripciones,
            CursoRepository cursos,
            UsuarioRepository usuarios,
            CursoActividadRepository cursoActividades,
            ActividadRepository actividades,
            IntentoActividadRepository intentos,
            IntentoPracticaCursoRepository intentosPractica,
            ModeloAnatomicoRepository modelos,
            UnidadAnatomicaRepository unidades,
            SolicitudAmpliacionCursoRepository solicitudesAmpliacion,
            PoliticaPlazosCurso politicaPlazos) {
        this.inscripciones = inscripciones;
        this.cursos = cursos;
        this.usuarios = usuarios;
        this.cursoActividades = cursoActividades;
        this.actividades = actividades;
        this.intentos = intentos;
        this.intentosPractica = intentosPractica;
        this.modelos = modelos;
        this.unidades = unidades;
        this.solicitudesAmpliacion = solicitudesAmpliacion;
        this.politicaPlazos = politicaPlazos;
    }

    @Override
    public EstudiantesDocentePaginaOut listar(UUID actor, String q, UUID cursoId, String estado, String orden, Pageable pagina) {
        docenteVigente(actor);
        String texto = limpiarBusqueda(q);
        String filtroEstado = limpiarEstado(estado);
        Sort sortOrden = resolverOrden(orden);
        if (cursoId != null) {
            verificarCursoPropioActivo(actor, cursoId);
        }

        Pageable paginaOrdenada = PageRequest.of(pagina.getPageNumber(), pagina.getPageSize(), sortOrden);
        Page<InscripcionDocenteFila> resultado = cursoId != null
                ? inscripciones.buscarInscripcionesDocentePorCurso(actor, cursoId, texto, filtroEstado, paginaOrdenada)
                : inscripciones.buscarInscripcionesDocente(actor, texto, filtroEstado, paginaOrdenada);

        List<InscripcionDocenteFila> filas = resultado.getContent();
        ContextoEvaluacion ctx = cargarContexto(filas);
        Set<UUID> inscripcionesConPendiente = cargarInscripcionesConSolicitudPendiente(filas);
        List<EstudianteDocenteOut> items = filas.stream()
                .map(fila -> mapearFila(fila, ctx, inscripcionesConPendiente.contains(fila.inscripcionId())))
                .toList();

        EstudiantesDocentePaginaOut.Resumen resumen = construirResumen(actor);
        List<EstudiantesDocentePaginaOut.CursoOpcion> cursosDisponibles = cursos
                .findByDocenteIdAndEstadoNotOrderByNombreAsc(actor, Curso.ELIMINADO)
                .stream()
                .map(c -> new EstudiantesDocentePaginaOut.CursoOpcion(c.getId(), c.getNombre(),
                        politicaPlazos.estadoEfectivo(c)))
                .toList();

        return new EstudiantesDocentePaginaOut(
                items,
                resultado.getNumber(),
                resultado.getSize(),
                resultado.getTotalElements(),
                resultado.getTotalPages(),
                resumen,
                cursosDisponibles);
    }

    /** {@inheritDoc} */
    @Override
    public EstudianteDetalleOut detalle(UUID actor, UUID inscripcionId) {
        docenteVigente(actor);
        InscripcionDocenteFila fila = inscripciones.buscarFilaPorInscripcionId(inscripcionId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Inscripción no encontrada."));
        verificarCursoPropioActivo(actor, fila.cursoId());
        return construirDetalle(fila);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Persiste el cambio con {@code saveAndFlush} traduciendo {@link OptimisticLockingFailureException} a HTTP 409.
     */
    @Override
    @Transactional
    public EstudianteDetalleOut cambiarEstadoInscripcion(UUID actor, UUID inscripcionId, EstadoInscripcionIn entrada) {
        docenteVigente(actor);
        String nuevoEstado = entrada.estado() == null ? "" : entrada.estado().trim();
        if (!ESTADOS_INSCRIPCION.contains(nuevoEstado)) {
            throw error(HttpStatus.BAD_REQUEST, "Estado de inscripción inválido. Usa ACTIVA o CANCELADA.");
        }
        InscripcionCurso inscripcion = inscripciones.findById(inscripcionId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Inscripción no encontrada."));
        verificarCursoPropioActivo(actor, inscripcion.getCursoId());

        if (inscripcion.getVersion() != entrada.version()) {
            throw error(HttpStatus.CONFLICT, "La inscripción cambió; actualiza la vista e inténtalo nuevamente.");
        }
        if (inscripcion.getEstado().equals(nuevoEstado)) {
            throw error(HttpStatus.CONFLICT, "La inscripción ya tiene ese estado.");
        }
        if (InscripcionCurso.CANCELADA.equals(nuevoEstado)) {
            inscripcion.cancelar(actor);
        } else {
            inscripcion.reactivarPorDocente(actor);
        }
        try {
            inscripciones.saveAndFlush(inscripcion);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "La inscripción cambió; actualiza la vista e inténtalo nuevamente.");
        }
        InscripcionDocenteFila filaActualizada = inscripciones.buscarFilaPorInscripcionId(inscripcionId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Inscripción no encontrada."));
        return construirDetalle(filaActualizada);
    }

    private EstudiantesDocentePaginaOut.Resumen construirResumen(UUID actor) {
        long estudiantesUnicos = inscripciones.countDistinctEstudiantesActivosPorDocente(actor);
        long inscripcionesActivas = inscripciones.countInscripcionesActivasPorDocente(actor);
        long cursosActivos = cursos.countByDocenteIdAndEstado(actor, Curso.PUBLICADO);
        long cursosTotales = cursos.countByDocenteIdAndEstadoNot(actor, Curso.ELIMINADO);
        long aprobados = contarAprobadosReales(actor);
        return new EstudiantesDocentePaginaOut.Resumen(
                estudiantesUnicos,
                inscripcionesActivas,
                cursosActivos,
                cursosTotales,
                aprobados);
    }

    private long contarAprobadosReales(UUID actor) {
        List<Object[]> pares = inscripciones.findParesCursoEstudianteActivosPorDocente(actor);
        if (pares.isEmpty()) {
            return 0L;
        }
        Set<UUID> cursoIds = new HashSet<>();
        Set<UUID> estudianteIds = new HashSet<>();
        for (Object[] par : pares) {
            cursoIds.add((UUID) par[0]);
            estudianteIds.add((UUID) par[1]);
        }
        List<Actividad> examenes = actividades.findExamenesActivosPorCursos(cursoIds);
        if (examenes.isEmpty()) {
            return 0L;
        }
        Map<UUID, Actividad> examenPorCurso = new HashMap<>();
        Set<UUID> examenIds = new HashSet<>();
        for (Actividad ex : examenes) {
            examenPorCurso.put(ex.getCursoId(), ex);
            examenIds.add(ex.getId());
        }
        Map<UUID, BigDecimal> maxPorExamen = cargarPuntosMaximos(examenIds);
        Map<ClaveUsuarioActividad, List<IntentoResumen>> intentosPorClave = cargarIntentos(estudianteIds, examenIds);

        long totalAprobados = 0L;
        for (Object[] par : pares) {
            UUID cid = (UUID) par[0];
            UUID uid = (UUID) par[1];
            Actividad examen = examenPorCurso.get(cid);
            if (examen == null) continue;
            List<IntentoResumen> lista = filtrarPorCurso(
                    intentosPorClave.getOrDefault(new ClaveUsuarioActividad(uid, examen.getId()), List.of()), cid);
            CalculadoraProgresoCurso.EvaluacionExamen eval = evaluarExamen(examen, lista, maxPorExamen.get(examen.getId()));
            if (CalculadoraProgresoCurso.EXAMEN_APROBADO.equals(eval.estado())) {
                totalAprobados++;
            }
        }
        return totalAprobados;
    }

    private EstudianteDetalleOut construirDetalle(InscripcionDocenteFila fila) {
        ContextoEvaluacion ctx = cargarContexto(List.of(fila));
        List<PracticaInfo> practicasCurso = ctx.practicasPorCurso().getOrDefault(fila.cursoId(), List.of());
        Actividad examen = ctx.examenPorCurso().get(fila.cursoId());

        List<EstudianteDetalleOut.PracticaResultadoOut> practicasOut = new ArrayList<>(practicasCurso.size());
        int totalPreguntasCurso = 0;
        int practicasCompletadas = 0;
        for (PracticaInfo p : practicasCurso) {
            int cantPreg = ctx.preguntasPorActividad().getOrDefault(p.actividadId(), 0);
            totalPreguntasCurso += cantPreg;
            ModeloMeta modeloMeta = p.modeloId() != null ? ctx.modelosPorId().get(p.modeloId()) : null;
            EvaluacionPracticaIndividual evalInd = evaluarPracticaIndividual(
                    fila.estudianteId(), fila.cursoId(), p.actividadId(), ctx);
            if ("COMPLETADA".equals(evalInd.estado())) {
                practicasCompletadas++;
            }
            practicasOut.add(new EstudianteDetalleOut.PracticaResultadoOut(
                    p.actividadId(),
                    p.titulo(),
                    p.tipoPractica(),
                    cantPreg,
                    p.modeloId(),
                    modeloMeta != null ? modeloMeta.nombre() : null,
                    modeloMeta != null ? modeloMeta.slug() : null,
                    evalInd.cantidadEntregados(),
                    evalInd.estado(),
                    evalInd.mejorPuntaje(),
                    evalInd.puntajeMaximo(),
                    evalInd.mejorPorcentaje(),
                    evalInd.ultimoEn()));
        }

        List<IntentoPracticaUnifResumen> listaUnif = ctx.practicasUnificadasPorClave()
                .getOrDefault(new ClaveUsuarioCurso(fila.estudianteId(), fila.cursoId()), List.of());
        EvaluacionPracticaUnif evalUnif = evaluarPracticaUnificada(!practicasCurso.isEmpty(), totalPreguntasCurso, listaUnif);
        int practicasTotal = practicasCurso.size();
        int totalActividad = listaUnif.size();
        for (PracticaInfo p : practicasCurso) {
            totalActividad += filtrarPorCurso(
                    ctx.intentosPorClave().getOrDefault(new ClaveUsuarioActividad(fila.estudianteId(), p.actividadId()), List.of()),
                    fila.cursoId()).size();
        }

        EstudianteDetalleOut.PracticaUnificadaResultadoOut practicaUnifOut = new EstudianteDetalleOut.PracticaUnificadaResultadoOut(
                !practicasCurso.isEmpty() || !listaUnif.isEmpty(),
                evalUnif.totalPreguntas(),
                evalUnif.cantidadEntregados(),
                evalUnif.estado(),
                evalUnif.mejorPuntaje(),
                evalUnif.puntajeMaximo(),
                evalUnif.mejorPorcentaje(),
                evalUnif.ultimoIntentoEn());

        EstudianteDetalleOut.ExamenResultadoOut examenOut;
        boolean examenEntregado = false;
        if (examen == null) {
            examenOut = new EstudianteDetalleOut.ExamenResultadoOut(
                    false, null, null, null, 0, CalculadoraProgresoCurso.EXAMEN_NO_DISPONIBLE, null, null, null, null);
        } else {
            List<IntentoResumen> listaEx = filtrarPorCurso(
                    ctx.intentosPorClave().getOrDefault(new ClaveUsuarioActividad(fila.estudianteId(), examen.getId()), List.of()),
                    fila.cursoId());
            CalculadoraProgresoCurso.EvaluacionExamen eval = evaluarExamen(
                    examen, listaEx, ctx.puntosMaximos().get(examen.getId()));
            boolean tieneExamenEnCurso = listaEx.stream().anyMatch(i -> IntentoActividad.ESTADO_INICIADO.equals(i.estado()));
            String estadoExamenDetalle = eval.cantidadEntregados() == 0 && tieneExamenEnCurso
                    ? "EN_CURSO"
                    : eval.estado();
            examenEntregado = eval.cantidadEntregados() > 0;
            totalActividad += listaEx.size();
            examenOut = new EstudianteDetalleOut.ExamenResultadoOut(
                    true,
                    examen.getTitulo(),
                    examen.getPorcentajeAprobacion() != null
                            ? examen.getPorcentajeAprobacion()
                            : CalculadoraProgresoCurso.UMBRAL_APROBACION_DEFECTO,
                    examen.getIntentosPermitidos(),
                    eval.cantidadEntregados(),
                    estadoExamenDetalle,
                    eval.mejorPuntaje(),
                    eval.puntajeMaximo(),
                    eval.mejorPorcentaje(),
                    eval.ultimoIntentoEn());
        }

        int bloquePracticaTotal = !practicasCurso.isEmpty() ? 1 : 0;
        int bloquePracticaCompletada = bloquePracticaTotal > 0 && (evalUnif.completada() || practicasCompletadas == practicasTotal)
                ? 1
                : 0;
        CalculadoraProgresoCurso.CalculoProgreso progreso = CalculadoraProgresoCurso.calcularProgreso(
                bloquePracticaTotal, bloquePracticaCompletada, examen != null, examenEntregado, totalActividad);

        String cursoEstadoEfectivo = estadoEfectivoCurso(fila.cursoEstado(), fila.cursoFechaFinGeneral());
        Instant fechaEfectiva = politicaPlazos.fechaLimiteEfectiva(
                fila.cursoFechaFinGeneral(), fila.fechaLimiteIndividual());
        boolean tieneAmpliacionActiva = politicaPlazos.tieneAmpliacionActiva(
                fila.cursoFechaFinGeneral(), fila.fechaLimiteIndividual());
        List<SolicitudAmpliacionOut> solicitudesOut = solicitudesAmpliacion
                .findByInscripcionIdOrderByCreadoEnDesc(fila.inscripcionId())
                .stream()
                .map(s -> new SolicitudAmpliacionOut(
                        s.getId(),
                        s.getInscripcionId(),
                        s.getCursoId(),
                        fila.cursoNombre(),
                        s.getEstudianteId(),
                        fila.nombre(),
                        fila.email(),
                        s.getMotivo(),
                        s.getEstado(),
                        s.getFechaLimiteAnterior(),
                        fechaEfectiva,
                        s.getFechaLimiteOtorgada(),
                        s.getComentarioDocente(),
                        s.getCreadoEn(),
                        s.getResueltoEn(),
                        s.getVersion()))
                .toList();

        return new EstudianteDetalleOut(
                fila.inscripcionId(),
                fila.estudianteId(),
                fila.nombre(),
                fila.email(),
                fila.cursoId(),
                fila.cursoNombre(),
                cursoEstadoEfectivo,
                fila.estadoInscripcion(),
                fila.inscritoEn(),
                fila.actualizadoEn(),
                fila.version(),
                practicasTotal,
                practicasCompletadas,
                progreso.porcentaje(),
                progreso.estado(),
                practicaUnifOut,
                practicasOut,
                examenOut,
                fila.cursoFechaFinGeneral(),
                fila.fechaLimiteIndividual(),
                fechaEfectiva,
                tieneAmpliacionActiva,
                fila.ampliacionComentario(),
                solicitudesOut);
    }

    private EstudianteDocenteOut mapearFila(
            InscripcionDocenteFila fila,
            ContextoEvaluacion ctx,
            boolean tieneSolicitudPendiente) {
        List<PracticaInfo> practicasCurso = ctx.practicasPorCurso().getOrDefault(fila.cursoId(), List.of());
        Actividad examen = ctx.examenPorCurso().get(fila.cursoId());

        List<IntentoPracticaUnifResumen> listaUnif = ctx.practicasUnificadasPorClave()
                .getOrDefault(new ClaveUsuarioCurso(fila.estudianteId(), fila.cursoId()), List.of());
        int practicasTotal = practicasCurso.size();
        int practicasCompletadas = 0;
        int totalActividad = listaUnif.size();
        for (PracticaInfo p : practicasCurso) {
            EvaluacionPracticaIndividual evalInd = evaluarPracticaIndividual(
                    fila.estudianteId(), fila.cursoId(), p.actividadId(), ctx);
            if ("COMPLETADA".equals(evalInd.estado())) {
                practicasCompletadas++;
            }
            totalActividad += filtrarPorCurso(
                    ctx.intentosPorClave().getOrDefault(new ClaveUsuarioActividad(fila.estudianteId(), p.actividadId()), List.of()),
                    fila.cursoId()).size();
        }

        String examenEstado = CalculadoraProgresoCurso.EXAMEN_NO_DISPONIBLE;
        Integer examenPorcentaje = null;
        boolean examenEntregado = false;
        if (examen != null) {
            List<IntentoResumen> listaEx = filtrarPorCurso(
                    ctx.intentosPorClave().getOrDefault(new ClaveUsuarioActividad(fila.estudianteId(), examen.getId()), List.of()),
                    fila.cursoId());
            CalculadoraProgresoCurso.EvaluacionExamen eval = evaluarExamen(
                    examen, listaEx, ctx.puntosMaximos().get(examen.getId()));
            boolean tieneExamenEnCurso = listaEx.stream().anyMatch(i -> IntentoActividad.ESTADO_INICIADO.equals(i.estado()));
            examenEstado = eval.cantidadEntregados() == 0 && tieneExamenEnCurso ? "EN_CURSO" : eval.estado();
            examenPorcentaje = eval.mejorPorcentaje();
            examenEntregado = eval.cantidadEntregados() > 0;
            totalActividad += listaEx.size();
        }

        boolean practicaUnificadaCompletada = listaUnif.stream()
                .anyMatch(i -> IntentoPracticaCurso.ESTADO_ENTREGADO.equals(i.estado()));
        int bloquePracticaTotal = !practicasCurso.isEmpty() ? 1 : 0;
        int bloquePracticaCompletada = bloquePracticaTotal > 0 && (practicaUnificadaCompletada || practicasCompletadas == practicasTotal)
                ? 1
                : 0;
        CalculadoraProgresoCurso.CalculoProgreso progreso = CalculadoraProgresoCurso.calcularProgreso(
                bloquePracticaTotal, bloquePracticaCompletada, examen != null, examenEntregado, totalActividad);

        String cursoEstadoEfectivo = estadoEfectivoCurso(fila.cursoEstado(), fila.cursoFechaFinGeneral());
        Instant fechaEfectiva = politicaPlazos.fechaLimiteEfectiva(
                fila.cursoFechaFinGeneral(), fila.fechaLimiteIndividual());
        boolean tieneAmpliacionActiva = politicaPlazos.tieneAmpliacionActiva(
                fila.cursoFechaFinGeneral(), fila.fechaLimiteIndividual());

        return new EstudianteDocenteOut(
                fila.inscripcionId(),
                fila.estudianteId(),
                fila.nombre(),
                fila.email(),
                fila.cursoId(),
                fila.cursoNombre(),
                cursoEstadoEfectivo,
                fila.estadoInscripcion(),
                fila.inscritoEn(),
                fila.version(),
                practicasTotal,
                practicasCompletadas,
                progreso.porcentaje(),
                progreso.estado(),
                examenEstado,
                examenPorcentaje,
                fila.cursoFechaFinGeneral(),
                fila.fechaLimiteIndividual(),
                fechaEfectiva,
                tieneAmpliacionActiva,
                tieneSolicitudPendiente);
    }

    private String estadoEfectivoCurso(String estadoBase, Instant fechaFinGeneral) {
        if (Curso.PUBLICADO.equals(estadoBase) && fechaFinGeneral != null
                && !politicaPlazos.ahora().isBefore(fechaFinGeneral)) {
            return Curso.FINALIZADO;
        }
        return estadoBase;
    }

    private Set<UUID> cargarInscripcionesConSolicitudPendiente(Collection<InscripcionDocenteFila> filas) {
        if (filas.isEmpty()) {
            return Set.of();
        }
        List<UUID> ids = filas.stream().map(InscripcionDocenteFila::inscripcionId).toList();
        Set<UUID> pendientes = new HashSet<>();
        for (SolicitudAmpliacionCurso s : solicitudesAmpliacion.findByInscripcionIdInOrderByCreadoEnDesc(ids)) {
            if (s.estaPendiente()) {
                pendientes.add(s.getInscripcionId());
            }
        }
        return pendientes;
    }

    private CalculadoraProgresoCurso.EvaluacionExamen evaluarExamen(
            Actividad examen, List<IntentoResumen> lista, BigDecimal maxFallback) {
        List<CalculadoraProgresoCurso.IntentoExamenDatos> datos = lista.stream()
                .map(i -> new CalculadoraProgresoCurso.IntentoExamenDatos(
                        i.estado(), i.puntaje(), i.puntajeMaximo(), i.aprobado(), i.entregadoEn(), i.iniciadoEn()))
                .toList();
        return CalculadoraProgresoCurso.evaluarExamen(examen, datos, maxFallback);
    }

    private ContextoEvaluacion cargarContexto(Collection<InscripcionDocenteFila> filas) {
        if (filas.isEmpty()) {
            return new ContextoEvaluacion(Map.of(), Map.of(), Map.of(), Map.of(), Map.of(), Map.of(), Map.of(), Map.of());
        }
        Set<UUID> cursoIds = new HashSet<>();
        Set<UUID> usuarioIds = new HashSet<>();
        for (InscripcionDocenteFila f : filas) {
            cursoIds.add(f.cursoId());
            usuarioIds.add(f.estudianteId());
        }

        Map<UUID, List<PracticaInfo>> practicasPorCurso = new LinkedHashMap<>();
        Set<UUID> actividadIds = new HashSet<>();
        Set<UUID> modeloIds = new HashSet<>();
        for (Object[] row : cursoActividades.findResumenActivasPorCursos(cursoIds)) {
            UUID cid = (UUID) row[0];
            UUID aid = (UUID) row[1];
            String titulo = (String) row[2];
            String tipoPractica = (String) row[3];
            UUID modeloId = row.length > 5 ? (UUID) row[5] : null;
            practicasPorCurso.computeIfAbsent(cid, k -> new ArrayList<>())
                    .add(new PracticaInfo(aid, titulo, tipoPractica, modeloId));
            actividadIds.add(aid);
            if (modeloId != null) {
                modeloIds.add(modeloId);
            }
        }

        Map<UUID, Actividad> examenPorCurso = new HashMap<>();
        for (Actividad ex : actividades.findExamenesActivosPorCursos(cursoIds)) {
            examenPorCurso.put(ex.getCursoId(), ex);
            actividadIds.add(ex.getId());
        }

        Map<UUID, BigDecimal> puntosMaximos = cargarPuntosMaximos(actividadIds);
        Map<UUID, Integer> preguntasPorActividad = cargarPreguntasPorActividad(actividadIds);
        Map<UUID, ModeloMeta> modelosPorId = cargarModelosMeta(modeloIds);
        Map<ClaveUsuarioActividad, List<IntentoResumen>> intentosPorClave = cargarIntentos(usuarioIds, actividadIds);
        Map<ClaveUsuarioCurso, List<IntentoPracticaUnifResumen>> practicasUnifPorClave = cargarPracticasUnificadas(usuarioIds, cursoIds);
        Map<ClaveUsuarioCursoActividad, List<IntentoPracticaActResumen>> practicasUnifPorActividad =
                cargarPracticasUnificadasPorActividad(usuarioIds, cursoIds);
        return new ContextoEvaluacion(practicasPorCurso, examenPorCurso, puntosMaximos, preguntasPorActividad,
                modelosPorId, intentosPorClave, practicasUnifPorClave, practicasUnifPorActividad);
    }

    private Map<UUID, Integer> cargarPreguntasPorActividad(Collection<UUID> actividadIds) {
        if (actividadIds.isEmpty()) return Map.of();
        Map<UUID, Integer> mapa = new HashMap<>();
        for (Object[] row : actividades.contarPreguntasPorActividades(actividadIds)) {
            mapa.put((UUID) row[0], ((Number) row[1]).intValue());
        }
        return mapa;
    }

    private Map<UUID, ModeloMeta> cargarModelosMeta(Collection<UUID> modeloIds) {
        if (modeloIds.isEmpty()) return Map.of();
        List<ModeloAnatomico> listaModelos = modelos.findAllById(modeloIds);
        Set<UUID> unidadIds = listaModelos.stream().map(ModeloAnatomico::getUnidadId).collect(Collectors.toSet());
        Map<UUID, UnidadAnatomica> unidadesPorId = unidadIds.isEmpty()
                ? Map.of()
                : unidades.findAllById(unidadIds).stream()
                        .collect(Collectors.toMap(UnidadAnatomica::getId, Function.identity()));
        Map<UUID, ModeloMeta> mapa = new HashMap<>();
        for (ModeloAnatomico m : listaModelos) {
            UnidadAnatomica u = unidadesPorId.get(m.getUnidadId());
            if (u != null) {
                mapa.put(m.getId(), new ModeloMeta(u.getNombre(), u.getSlug()));
            }
        }
        return mapa;
    }

    private Map<ClaveUsuarioCursoActividad, List<IntentoPracticaActResumen>> cargarPracticasUnificadasPorActividad(
            Collection<UUID> usuarioIds, Collection<UUID> cursoIds) {
        if (usuarioIds.isEmpty() || cursoIds.isEmpty()) return Map.of();
        Map<ClaveUsuarioCursoActividad, List<IntentoPracticaActResumen>> mapa = new HashMap<>();
        for (Object[] row : intentosPractica.findResumenPorActividadEnPracticasUnificadas(usuarioIds, cursoIds)) {
            UUID uid = (UUID) row[0];
            UUID cid = (UUID) row[1];
            UUID aid = (UUID) row[2];
            String estado = (String) row[4];
            BigDecimal puntaje = row[5] != null ? (BigDecimal) row[5] : BigDecimal.ZERO;
            BigDecimal max = row[6] != null ? (BigDecimal) row[6] : BigDecimal.ZERO;
            Instant entregadoEn = (Instant) row[7];
            Instant iniciadoEn = (Instant) row[8];
            mapa.computeIfAbsent(new ClaveUsuarioCursoActividad(uid, cid, aid), k -> new ArrayList<>())
                    .add(new IntentoPracticaActResumen(estado, puntaje, max, entregadoEn, iniciadoEn));
        }
        return mapa;
    }

    private EvaluacionPracticaIndividual evaluarPracticaIndividual(
            UUID estudianteId, UUID cursoId, UUID actividadId, ContextoEvaluacion ctx) {
        List<IntentoResumen> directos = filtrarPorCurso(
                ctx.intentosPorClave().getOrDefault(new ClaveUsuarioActividad(estudianteId, actividadId), List.of()),
                cursoId);
        List<IntentoPracticaActResumen> unificados = ctx.practicasUnifPorActividad()
                .getOrDefault(new ClaveUsuarioCursoActividad(estudianteId, cursoId, actividadId), List.of());

        int entregadosCount = 0;
        boolean tieneEnCurso = false;
        BigDecimal mejorPuntaje = null;
        BigDecimal puntajeMaximo = ctx.puntosMaximos().get(actividadId);
        Integer mejorPorcentaje = null;
        Instant ultimoEn = null;

        for (IntentoResumen ir : directos) {
            if (IntentoActividad.ESTADO_ENTREGADO.equals(ir.estado())) {
                entregadosCount++;
                BigDecimal max = ir.puntajeMaximo() != null ? ir.puntajeMaximo() : puntajeMaximo;
                if (mejorPuntaje == null || ir.puntaje().compareTo(mejorPuntaje) > 0) {
                    mejorPuntaje = ir.puntaje();
                    if (max != null) puntajeMaximo = max;
                }
                Integer pct = CalculadoraProgresoCurso.calcularPorcentajeEntero(ir.puntaje(), max);
                if (pct != null && (mejorPorcentaje == null || pct > mejorPorcentaje)) {
                    mejorPorcentaje = pct;
                }
                Instant fecha = ir.entregadoEn() != null ? ir.entregadoEn() : ir.iniciadoEn();
                if (ultimoEn == null || (fecha != null && fecha.isAfter(ultimoEn))) ultimoEn = fecha;
            } else if (IntentoActividad.ESTADO_INICIADO.equals(ir.estado())) {
                tieneEnCurso = true;
            }
        }

        for (IntentoPracticaActResumen iu : unificados) {
            if (IntentoPracticaCurso.ESTADO_ENTREGADO.equals(iu.estado())) {
                entregadosCount++;
                BigDecimal max = iu.puntajeMaximo() != null && iu.puntajeMaximo().compareTo(BigDecimal.ZERO) > 0
                        ? iu.puntajeMaximo() : puntajeMaximo;
                if (mejorPuntaje == null || iu.puntaje().compareTo(mejorPuntaje) > 0) {
                    mejorPuntaje = iu.puntaje();
                    if (max != null) puntajeMaximo = max;
                }
                Integer pct = CalculadoraProgresoCurso.calcularPorcentajeEntero(iu.puntaje(), max);
                if (pct != null && (mejorPorcentaje == null || pct > mejorPorcentaje)) {
                    mejorPorcentaje = pct;
                }
                Instant fecha = iu.entregadoEn() != null ? iu.entregadoEn() : iu.iniciadoEn();
                if (ultimoEn == null || (fecha != null && fecha.isAfter(ultimoEn))) ultimoEn = fecha;
            } else if (IntentoPracticaCurso.ESTADO_INICIADO.equals(iu.estado())) {
                tieneEnCurso = true;
            }
        }

        String estado = entregadosCount > 0 ? "COMPLETADA" : (tieneEnCurso ? "EN_CURSO" : "SIN_INTENTOS");
        return new EvaluacionPracticaIndividual(entregadosCount, estado, mejorPuntaje, puntajeMaximo, mejorPorcentaje, ultimoEn);
    }

    private Map<ClaveUsuarioCurso, List<IntentoPracticaUnifResumen>> cargarPracticasUnificadas(
            Collection<UUID> usuarioIds, Collection<UUID> cursoIds) {
        if (usuarioIds.isEmpty() || cursoIds.isEmpty()) return Map.of();
        Map<ClaveUsuarioCurso, List<IntentoPracticaUnifResumen>> mapa = new HashMap<>();
        for (Object[] row : intentosPractica.findResumenPorUsuariosYCursos(usuarioIds, cursoIds)) {
            UUID uid = (UUID) row[0];
            UUID cid = (UUID) row[1];
            String estado = (String) row[3];
            BigDecimal puntaje = row[4] != null ? (BigDecimal) row[4] : BigDecimal.ZERO;
            BigDecimal max = row[5] != null ? (BigDecimal) row[5] : BigDecimal.ZERO;
            int totalPreg = row[6] != null ? ((Number) row[6]).intValue() : 0;
            Instant entregadoEn = (Instant) row[8];
            Instant iniciadoEn = (Instant) row[9];
            mapa.computeIfAbsent(new ClaveUsuarioCurso(uid, cid), k -> new ArrayList<>())
                    .add(new IntentoPracticaUnifResumen(estado, puntaje, max, totalPreg, entregadoEn, iniciadoEn));
        }
        return mapa;
    }

    private EvaluacionPracticaUnif evaluarPracticaUnificada(
            boolean disponible, int totalPreguntasCurso, List<IntentoPracticaUnifResumen> lista) {
        if (!disponible && lista.isEmpty()) {
            return new EvaluacionPracticaUnif(false, 0, 0, "NO_DISPONIBLE", null, null, null, null);
        }
        List<IntentoPracticaUnifResumen> entregados = lista.stream()
                .filter(i -> IntentoPracticaCurso.ESTADO_ENTREGADO.equals(i.estado()))
                .toList();
        if (entregados.isEmpty()) {
            String estado = lista.isEmpty() ? "SIN_INTENTOS" : "EN_CURSO";
            int totalPreg = lista.isEmpty() ? totalPreguntasCurso : Math.max(totalPreguntasCurso, lista.get(0).totalPreguntas());
            return new EvaluacionPracticaUnif(false, totalPreg, 0, estado, null, null, null, null);
        }
        BigDecimal mejorPuntaje = null;
        BigDecimal maxRef = null;
        Integer mejorPct = null;
        int totalPreg = entregados.get(0).totalPreguntas();
        Instant ultimoEn = null;
        for (IntentoPracticaUnifResumen item : entregados) {
            if (mejorPuntaje == null || item.puntaje().compareTo(mejorPuntaje) > 0) {
                mejorPuntaje = item.puntaje();
                maxRef = item.puntajeMaximo();
            }
            Integer pct = CalculadoraProgresoCurso.calcularPorcentajeEntero(item.puntaje(), item.puntajeMaximo());
            if (pct != null && (mejorPct == null || pct > mejorPct)) {
                mejorPct = pct;
            }
            Instant f = item.entregadoEn() != null ? item.entregadoEn() : item.iniciadoEn();
            if (ultimoEn == null || (f != null && f.isAfter(ultimoEn))) ultimoEn = f;
        }
        return new EvaluacionPracticaUnif(true, totalPreg, entregados.size(), "COMPLETADA",
                mejorPuntaje, maxRef, mejorPct, ultimoEn);
    }

    private Map<UUID, BigDecimal> cargarPuntosMaximos(Collection<UUID> actividadIds) {
        if (actividadIds.isEmpty()) return Map.of();
        Map<UUID, BigDecimal> mapa = new HashMap<>();
        for (Object[] row : actividades.sumarPuntosPorActividades(actividadIds)) {
            if (row[1] != null) {
                mapa.put((UUID) row[0], (BigDecimal) row[1]);
            }
        }
        return mapa;
    }

    private Map<ClaveUsuarioActividad, List<IntentoResumen>> cargarIntentos(
            Collection<UUID> usuarioIds, Collection<UUID> actividadIds) {
        if (usuarioIds.isEmpty() || actividadIds.isEmpty()) return Map.of();
        Map<ClaveUsuarioActividad, List<IntentoResumen>> mapa = new HashMap<>();
        for (Object[] row : intentos.findResumenPorUsuariosYActividades(usuarioIds, actividadIds)) {
            UUID uid = (UUID) row[0];
            UUID aid = (UUID) row[1];
            String estado = (String) row[2];
            BigDecimal puntaje = (BigDecimal) row[3];
            BigDecimal puntajeMax = (BigDecimal) row[4];
            Boolean aprobado = (Boolean) row[5];
            Instant entregadoEn = (Instant) row[6];
            Instant iniciadoEn = (Instant) row[7];
            UUID intentoCursoId = (UUID) row[8];
            mapa.computeIfAbsent(new ClaveUsuarioActividad(uid, aid), k -> new ArrayList<>())
                    .add(new IntentoResumen(estado, puntaje, puntajeMax, aprobado, entregadoEn, iniciadoEn, intentoCursoId));
        }
        return mapa;
    }

    private List<IntentoResumen> filtrarPorCurso(List<IntentoResumen> lista, UUID cursoId) {
        return lista.stream()
                .filter(i -> i.cursoId() == null || i.cursoId().equals(cursoId))
                .toList();
    }

    private void docenteVigente(UUID actor) {
        Usuario usuario = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!usuario.getRoles().contains("DOCENTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
        }
    }

    private Curso verificarCursoPropioActivo(UUID actor, UUID cursoId) {
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para consultar estudiantes de un curso ajeno.");
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        return curso;
    }

    private String limpiarBusqueda(String q) {
        if (q == null || q.isBlank()) return "";
        String limpia = q.trim();
        if (limpia.length() > 160 || limpia.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa el texto de búsqueda.");
        }
        return limpia;
    }

    private String limpiarEstado(String estado) {
        if (estado == null || estado.isBlank()) return "";
        String limpio = estado.trim();
        if (!ESTADOS_INSCRIPCION.contains(limpio)) {
            throw error(HttpStatus.BAD_REQUEST, "Estado de filtro inválido.");
        }
        return limpio;
    }

    private Sort resolverOrden(String orden) {
        if (orden == null || orden.isBlank() || "recientes".equalsIgnoreCase(orden.trim())) {
            return JpaSort.unsafe(Sort.Direction.DESC, "i.inscritoEn").andUnsafe(Sort.Direction.ASC, "i.id");
        }
        String norm = orden.trim().toLowerCase();
        return switch (norm) {
            case "nombre_asc" -> JpaSort.unsafe(Sort.Direction.ASC, "lower(u.nombre)")
                    .andUnsafe(Sort.Direction.ASC, "i.id");
            case "nombre_desc" -> JpaSort.unsafe(Sort.Direction.DESC, "lower(u.nombre)")
                    .andUnsafe(Sort.Direction.ASC, "i.id");
            case "fecha_limite" -> JpaSort.unsafe(Sort.Direction.ASC, "coalesce(i.fechaLimiteIndividual, c.fechaFinGeneral)")
                    .andUnsafe(Sort.Direction.ASC, "lower(u.nombre)");
            default -> throw error(HttpStatus.BAD_REQUEST, "Criterio de ordenamiento inválido.");
        };
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }

    private record PracticaInfo(UUID actividadId, String titulo, String tipoPractica, UUID modeloId) {}

    private record ModeloMeta(String nombre, String slug) {}

    private record ClaveUsuarioActividad(UUID usuarioId, UUID actividadId) {}

    private record ClaveUsuarioCurso(UUID usuarioId, UUID cursoId) {}

    private record ClaveUsuarioCursoActividad(UUID usuarioId, UUID cursoId, UUID actividadId) {}

    private record IntentoPracticaActResumen(
            String estado,
            BigDecimal puntaje,
            BigDecimal puntajeMaximo,
            Instant entregadoEn,
            Instant iniciadoEn) {}

    private record EvaluacionPracticaIndividual(
            int cantidadEntregados,
            String estado,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximo,
            Integer mejorPorcentaje,
            Instant ultimoEn) {}

    private record IntentoPracticaUnifResumen(
            String estado,
            BigDecimal puntaje,
            BigDecimal puntajeMaximo,
            int totalPreguntas,
            Instant entregadoEn,
            Instant iniciadoEn) {}

    private record EvaluacionPracticaUnif(
            boolean completada,
            int totalPreguntas,
            int cantidadEntregados,
            String estado,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximo,
            Integer mejorPorcentaje,
            Instant ultimoIntentoEn) {}

    private record IntentoResumen(
            String estado,
            BigDecimal puntaje,
            BigDecimal puntajeMaximo,
            Boolean aprobado,
            Instant entregadoEn,
            Instant iniciadoEn,
            UUID cursoId) {}

    private record ContextoEvaluacion(
            Map<UUID, List<PracticaInfo>> practicasPorCurso,
            Map<UUID, Actividad> examenPorCurso,
            Map<UUID, BigDecimal> puntosMaximos,
            Map<UUID, Integer> preguntasPorActividad,
            Map<UUID, ModeloMeta> modelosPorId,
            Map<ClaveUsuarioActividad, List<IntentoResumen>> intentosPorClave,
            Map<ClaveUsuarioCurso, List<IntentoPracticaUnifResumen>> practicasUnificadasPorClave,
            Map<ClaveUsuarioCursoActividad, List<IntentoPracticaActResumen>> practicasUnifPorActividad) {}
}
