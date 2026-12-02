package cl.anatomix.service.impl;

import cl.anatomix.dto.EstadoInscripcionIn;
import cl.anatomix.dto.EstudianteDetalleOut;
import cl.anatomix.dto.EstudianteDocenteOut;
import cl.anatomix.dto.EstudiantesDocentePaginaOut;
import cl.anatomix.dto.InscripcionDocenteFila;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.IntentoActividad;
import cl.anatomix.entity.IntentoPracticaCurso;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.IntentoPracticaCursoRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.EstudianteDocenteService;
import java.math.BigDecimal;
import java.math.RoundingMode;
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
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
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
    private static final String PROGRESO_NO_DISPONIBLE = "NO_DISPONIBLE";
    private static final String PROGRESO_SIN_ACTIVIDAD = "SIN_ACTIVIDAD";
    private static final String PROGRESO_CON_PROGRESO = "CON_PROGRESO";
    private static final String EXAMEN_NO_DISPONIBLE = "NO_DISPONIBLE";
    private static final String EXAMEN_PENDIENTE = "PENDIENTE";
    private static final String EXAMEN_APROBADO = "APROBADO";
    private static final String EXAMEN_REPROBADO = "REPROBADO";
    private static final int UMBRAL_DEFECTO = 70;

    private final InscripcionCursoRepository inscripciones;
    private final CursoRepository cursos;
    private final UsuarioRepository usuarios;
    private final CursoActividadRepository cursoActividades;
    private final ActividadRepository actividades;
    private final IntentoActividadRepository intentos;
    private final IntentoPracticaCursoRepository intentosPractica;

    public EstudianteDocenteServiceImpl(
            InscripcionCursoRepository inscripciones,
            CursoRepository cursos,
            UsuarioRepository usuarios,
            CursoActividadRepository cursoActividades,
            ActividadRepository actividades,
            IntentoActividadRepository intentos,
            IntentoPracticaCursoRepository intentosPractica) {
        this.inscripciones = inscripciones;
        this.cursos = cursos;
        this.usuarios = usuarios;
        this.cursoActividades = cursoActividades;
        this.actividades = actividades;
        this.intentos = intentos;
        this.intentosPractica = intentosPractica;
    }

    /**
     * {@inheritDoc}
     *
     * <p>Resuelve el contexto de evaluación por lotes para la página actual y calcula el resumen
     * global del docente incluyendo aprobaciones reales en exámenes finales.
     */
    @Override
    public EstudiantesDocentePaginaOut listar(UUID actor, String q, UUID cursoId, String estado, Pageable pagina) {
        docenteVigente(actor);
        String texto = limpiarBusqueda(q);
        String filtroEstado = limpiarEstado(estado);
        if (cursoId != null) {
            verificarCursoPropioActivo(actor, cursoId);
        }

        Pageable sinOrden = PageRequest.of(pagina.getPageNumber(), pagina.getPageSize());
        Page<InscripcionDocenteFila> resultado = cursoId != null
                ? inscripciones.buscarInscripcionesDocentePorCurso(actor, cursoId, texto, filtroEstado, sinOrden)
                : inscripciones.buscarInscripcionesDocente(actor, texto, filtroEstado, sinOrden);

        List<InscripcionDocenteFila> filas = resultado.getContent();
        ContextoEvaluacion ctx = cargarContexto(filas);
        List<EstudianteDocenteOut> items = filas.stream()
                .map(fila -> mapearFila(fila, ctx))
                .toList();

        EstudiantesDocentePaginaOut.Resumen resumen = construirResumen(actor);
        List<EstudiantesDocentePaginaOut.CursoOpcion> cursosDisponibles = cursos
                .findByDocenteIdAndEstadoNotOrderByNombreAsc(actor, Curso.ELIMINADO)
                .stream()
                .map(c -> new EstudiantesDocentePaginaOut.CursoOpcion(c.getId(), c.getNombre(), c.getEstado()))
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
            EvaluacionExamen eval = evaluarExamen(examen, lista, maxPorExamen.get(examen.getId()));
            if (EXAMEN_APROBADO.equals(eval.estado())) {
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
        for (PracticaInfo p : practicasCurso) {
            List<IntentoResumen> lista = filtrarPorCurso(
                    ctx.intentosPorClave().getOrDefault(new ClaveUsuarioActividad(fila.estudianteId(), p.actividadId()), List.of()),
                    fila.cursoId());
            List<IntentoResumen> entregados = lista.stream()
                    .filter(i -> IntentoActividad.ESTADO_ENTREGADO.equals(i.estado()))
                    .toList();
            BigDecimal maxFallback = ctx.puntosMaximos().get(p.actividadId());
            BigDecimal mejorPuntaje = null;
            BigDecimal puntajeMaximo = maxFallback;
            Instant ultimoEn = null;
            for (IntentoResumen ir : entregados) {
                if (mejorPuntaje == null || ir.puntaje().compareTo(mejorPuntaje) > 0) {
                    mejorPuntaje = ir.puntaje();
                    if (ir.puntajeMaximo() != null) {
                        puntajeMaximo = ir.puntajeMaximo();
                    }
                }
                Instant fechaIntento = ir.entregadoEn() != null ? ir.entregadoEn() : ir.iniciadoEn();
                if (ultimoEn == null || (fechaIntento != null && fechaIntento.isAfter(ultimoEn))) {
                    ultimoEn = fechaIntento;
                }
            }
            String estadoPractica = entregados.isEmpty()
                    ? (lista.isEmpty() ? "SIN_INTENTOS" : "EN_CURSO")
                    : "COMPLETADA";
            practicasOut.add(new EstudianteDetalleOut.PracticaResultadoOut(
                    p.actividadId(),
                    p.titulo(),
                    p.tipoPractica(),
                    entregados.size(),
                    estadoPractica,
                    mejorPuntaje,
                    puntajeMaximo,
                    ultimoEn));
        }

        List<IntentoPracticaUnifResumen> listaUnif = ctx.practicasUnificadasPorClave()
                .getOrDefault(new ClaveUsuarioCurso(fila.estudianteId(), fila.cursoId()), List.of());
        EvaluacionPracticaUnif evalUnif = evaluarPracticaUnificada(!practicasCurso.isEmpty(), listaUnif);
        int practicasTotal = !practicasCurso.isEmpty() ? 1 : 0;
        int practicasCompletadas = evalUnif.completada() ? 1 : 0;
        int totalActividad = listaUnif.size();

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
                    false, null, null, null, 0, EXAMEN_NO_DISPONIBLE, null, null, null, null);
        } else {
            List<IntentoResumen> listaEx = filtrarPorCurso(
                    ctx.intentosPorClave().getOrDefault(new ClaveUsuarioActividad(fila.estudianteId(), examen.getId()), List.of()),
                    fila.cursoId());
            EvaluacionExamen eval = evaluarExamen(examen, listaEx, ctx.puntosMaximos().get(examen.getId()));
            examenEntregado = eval.cantidadEntregados() > 0;
            totalActividad += listaEx.size();
            examenOut = new EstudianteDetalleOut.ExamenResultadoOut(
                    true,
                    examen.getTitulo(),
                    examen.getPorcentajeAprobacion() != null ? examen.getPorcentajeAprobacion() : UMBRAL_DEFECTO,
                    examen.getIntentosPermitidos(),
                    eval.cantidadEntregados(),
                    eval.estado(),
                    eval.mejorPuntaje(),
                    eval.puntajeMaximo(),
                    eval.mejorPorcentaje(),
                    eval.ultimoIntentoEn());
        }

        CalculoProgreso progreso = calcularProgreso(practicasTotal, practicasCompletadas,
                examen != null, examenEntregado, totalActividad);

        return new EstudianteDetalleOut(
                fila.inscripcionId(),
                fila.estudianteId(),
                fila.nombre(),
                fila.email(),
                fila.cursoId(),
                fila.cursoNombre(),
                fila.cursoEstado(),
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
                examenOut);
    }

    private EstudianteDocenteOut mapearFila(InscripcionDocenteFila fila, ContextoEvaluacion ctx) {
        List<PracticaInfo> practicasCurso = ctx.practicasPorCurso().getOrDefault(fila.cursoId(), List.of());
        Actividad examen = ctx.examenPorCurso().get(fila.cursoId());

        List<IntentoPracticaUnifResumen> listaUnif = ctx.practicasUnificadasPorClave()
                .getOrDefault(new ClaveUsuarioCurso(fila.estudianteId(), fila.cursoId()), List.of());
        EvaluacionPracticaUnif evalUnif = evaluarPracticaUnificada(!practicasCurso.isEmpty(), listaUnif);
        int practicasTotal = !practicasCurso.isEmpty() ? 1 : 0;
        int practicasCompletadas = evalUnif.completada() ? 1 : 0;
        int totalActividad = listaUnif.size();

        String examenEstado = EXAMEN_NO_DISPONIBLE;
        Integer examenPorcentaje = null;
        boolean examenEntregado = false;
        if (examen != null) {
            List<IntentoResumen> listaEx = filtrarPorCurso(
                    ctx.intentosPorClave().getOrDefault(new ClaveUsuarioActividad(fila.estudianteId(), examen.getId()), List.of()),
                    fila.cursoId());
            EvaluacionExamen eval = evaluarExamen(examen, listaEx, ctx.puntosMaximos().get(examen.getId()));
            examenEstado = eval.estado();
            examenPorcentaje = eval.mejorPorcentaje();
            examenEntregado = eval.cantidadEntregados() > 0;
            totalActividad += listaEx.size();
        }

        CalculoProgreso progreso = calcularProgreso(practicasTotal, practicasCompletadas,
                examen != null, examenEntregado, totalActividad);

        return new EstudianteDocenteOut(
                fila.inscripcionId(),
                fila.estudianteId(),
                fila.nombre(),
                fila.email(),
                fila.cursoId(),
                fila.cursoNombre(),
                fila.cursoEstado(),
                fila.estadoInscripcion(),
                fila.inscritoEn(),
                fila.version(),
                practicasTotal,
                practicasCompletadas,
                progreso.porcentaje(),
                progreso.estado(),
                examenEstado,
                examenPorcentaje);
    }

    private CalculoProgreso calcularProgreso(int practicasTotal, int practicasCompletadas,
            boolean tieneExamen, boolean examenEntregado, int totalEntregados) {
        int totalEvaluables = practicasTotal + (tieneExamen ? 1 : 0);
        if (totalEvaluables == 0) {
            return new CalculoProgreso(null, PROGRESO_NO_DISPONIBLE);
        }
        if (totalEntregados == 0) {
            return new CalculoProgreso(null, PROGRESO_SIN_ACTIVIDAD);
        }
        int completados = practicasCompletadas + (examenEntregado ? 1 : 0);
        int porcentaje = (int) Math.min(100, Math.round((completados * 100.0) / totalEvaluables));
        return new CalculoProgreso(porcentaje, PROGRESO_CON_PROGRESO);
    }

    private EvaluacionExamen evaluarExamen(Actividad examen, List<IntentoResumen> lista, BigDecimal maxFallback) {
        List<IntentoResumen> entregados = lista.stream()
                .filter(i -> IntentoActividad.ESTADO_ENTREGADO.equals(i.estado()))
                .toList();
        if (entregados.isEmpty()) {
            return new EvaluacionExamen(EXAMEN_PENDIENTE, 0, null, maxFallback, null, null);
        }
        int umbral = examen.getPorcentajeAprobacion() != null ? examen.getPorcentajeAprobacion() : UMBRAL_DEFECTO;
        boolean algunAprobado = false;
        BigDecimal mejorPuntaje = null;
        BigDecimal puntajeMaximoRef = maxFallback;
        Integer mejorPorcentaje = null;
        Instant ultimoEn = null;

        for (IntentoResumen ir : entregados) {
            BigDecimal max = ir.puntajeMaximo() != null && ir.puntajeMaximo().compareTo(BigDecimal.ZERO) > 0
                    ? ir.puntajeMaximo()
                    : maxFallback;
            Integer pct = null;
            if (max != null && max.compareTo(BigDecimal.ZERO) > 0) {
                pct = ir.puntaje()
                        .multiply(BigDecimal.valueOf(100))
                        .divide(max, 0, RoundingMode.HALF_UP)
                        .intValue();
                pct = Math.max(0, Math.min(100, pct));
            }
            boolean intentoAprobado = Boolean.TRUE.equals(ir.aprobado())
                    || (ir.aprobado() == null && pct != null && pct >= umbral);
            if (intentoAprobado) {
                algunAprobado = true;
            }
            if (mejorPuntaje == null || ir.puntaje().compareTo(mejorPuntaje) > 0) {
                mejorPuntaje = ir.puntaje();
                puntajeMaximoRef = max;
            }
            if (pct != null && (mejorPorcentaje == null || pct > mejorPorcentaje)) {
                mejorPorcentaje = pct;
            }
            Instant fechaIntento = ir.entregadoEn() != null ? ir.entregadoEn() : ir.iniciadoEn();
            if (ultimoEn == null || (fechaIntento != null && fechaIntento.isAfter(ultimoEn))) {
                ultimoEn = fechaIntento;
            }
        }
        String estado = algunAprobado ? EXAMEN_APROBADO : EXAMEN_REPROBADO;
        return new EvaluacionExamen(estado, entregados.size(), mejorPuntaje, puntajeMaximoRef, mejorPorcentaje, ultimoEn);
    }

    private ContextoEvaluacion cargarContexto(Collection<InscripcionDocenteFila> filas) {
        if (filas.isEmpty()) {
            return new ContextoEvaluacion(Map.of(), Map.of(), Map.of(), Map.of(), Map.of());
        }
        Set<UUID> cursoIds = new HashSet<>();
        Set<UUID> usuarioIds = new HashSet<>();
        for (InscripcionDocenteFila f : filas) {
            cursoIds.add(f.cursoId());
            usuarioIds.add(f.estudianteId());
        }

        Map<UUID, List<PracticaInfo>> practicasPorCurso = new LinkedHashMap<>();
        Set<UUID> actividadIds = new HashSet<>();
        for (Object[] row : cursoActividades.findResumenActivasPorCursos(cursoIds)) {
            UUID cid = (UUID) row[0];
            UUID aid = (UUID) row[1];
            String titulo = (String) row[2];
            String tipoPractica = (String) row[3];
            practicasPorCurso.computeIfAbsent(cid, k -> new ArrayList<>())
                    .add(new PracticaInfo(aid, titulo, tipoPractica));
            actividadIds.add(aid);
        }

        Map<UUID, Actividad> examenPorCurso = new HashMap<>();
        for (Actividad ex : actividades.findExamenesActivosPorCursos(cursoIds)) {
            examenPorCurso.put(ex.getCursoId(), ex);
            actividadIds.add(ex.getId());
        }

        Map<UUID, BigDecimal> puntosMaximos = cargarPuntosMaximos(actividadIds);
        Map<ClaveUsuarioActividad, List<IntentoResumen>> intentosPorClave = cargarIntentos(usuarioIds, actividadIds);
        Map<ClaveUsuarioCurso, List<IntentoPracticaUnifResumen>> practicasUnifPorClave = cargarPracticasUnificadas(usuarioIds, cursoIds);
        return new ContextoEvaluacion(practicasPorCurso, examenPorCurso, puntosMaximos, intentosPorClave, practicasUnifPorClave);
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

    private EvaluacionPracticaUnif evaluarPracticaUnificada(boolean disponible, List<IntentoPracticaUnifResumen> lista) {
        if (!disponible && lista.isEmpty()) {
            return new EvaluacionPracticaUnif(false, 0, 0, "NO_DISPONIBLE", null, null, null, null);
        }
        List<IntentoPracticaUnifResumen> entregados = lista.stream()
                .filter(i -> IntentoPracticaCurso.ESTADO_ENTREGADO.equals(i.estado()))
                .toList();
        if (entregados.isEmpty()) {
            String estado = lista.isEmpty() ? "SIN_INTENTOS" : "EN_CURSO";
            int totalPreg = lista.isEmpty() ? 0 : lista.get(0).totalPreguntas();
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
            if (item.puntajeMaximo().compareTo(BigDecimal.ZERO) > 0) {
                int pct = item.puntaje().multiply(BigDecimal.valueOf(100))
                        .divide(item.puntajeMaximo(), 0, RoundingMode.HALF_UP).intValue();
                pct = Math.max(0, Math.min(100, pct));
                if (mejorPct == null || pct > mejorPct) mejorPct = pct;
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

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }

    private record PracticaInfo(UUID actividadId, String titulo, String tipoPractica) {}

    private record ClaveUsuarioActividad(UUID usuarioId, UUID actividadId) {}

    private record ClaveUsuarioCurso(UUID usuarioId, UUID cursoId) {}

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
            Map<ClaveUsuarioActividad, List<IntentoResumen>> intentosPorClave,
            Map<ClaveUsuarioCurso, List<IntentoPracticaUnifResumen>> practicasUnificadasPorClave) {}

    private record CalculoProgreso(Integer porcentaje, String estado) {}

    private record EvaluacionExamen(
            String estado,
            int cantidadEntregados,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximo,
            Integer mejorPorcentaje,
            Instant ultimoIntentoEn) {}
}
