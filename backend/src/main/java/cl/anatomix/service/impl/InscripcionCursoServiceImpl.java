package cl.anatomix.service.impl;

import cl.anatomix.dto.CursoEstudianteOut;
import cl.anatomix.dto.InscripcionCursoOut;
import cl.anatomix.dto.InscripcionEstudianteFila;
import cl.anatomix.dto.InscripcionResumenOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PresentacionInvitacionOut;
import cl.anatomix.dto.SolicitudAmpliacionOut;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.CursoActividad;
import cl.anatomix.entity.CursoModelo;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.IntentoActividad;
import cl.anatomix.entity.IntentoPracticaCurso;
import cl.anatomix.entity.InvitacionCurso;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.RecursoCurso;
import cl.anatomix.entity.SolicitudAmpliacionCurso;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.IntentoPracticaCursoRepository;
import cl.anatomix.repository.InvitacionCursoRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.RecursoCursoRepository;
import cl.anatomix.repository.SolicitudAmpliacionCursoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.security.CodigosInvitacion;
import cl.anatomix.security.LimitadorIntentosInvitacion;
import cl.anatomix.service.AlmacenamientoMaterialesService;
import cl.anatomix.service.InscripcionCursoService;
import cl.anatomix.service.RecursoCursoService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link InscripcionCursoService} para el acceso estudiantil a cursos privados.
 *
 * <p>Ejecuta consultas en modo {@code readOnly = true} por defecto, resuelve por lotes modelos,
 * conteos de materiales, prácticas, exámenes e intentos para evitar consultas repetitivas por curso
 * en {@link #misInscripciones}, y utiliza {@link LimitadorIntentosInvitacion} junto con
 * {@link CodigosInvitacion} para proteger la validación de códigos de invitación.
 */
@Service
@Transactional(readOnly = true)
public class InscripcionCursoServiceImpl implements InscripcionCursoService {
    private final InvitacionCursoRepository invitaciones;
    private final InscripcionCursoRepository inscripciones;
    private final CursoRepository cursos;
    private final UsuarioRepository usuarios;
    private final ModeloAnatomicoRepository modelos;
    private final UnidadAnatomicaRepository unidades;
    private final EstructuraAnatomicaRepository estructuras;
    private final RecursoCursoRepository recursosCurso;
    private final CursoActividadRepository cursoActividades;
    private final ActividadRepository actividades;
    private final IntentoActividadRepository intentos;
    private final IntentoPracticaCursoRepository intentosPractica;
    private final SolicitudAmpliacionCursoRepository solicitudesAmpliacion;
    private final AlmacenamientoMaterialesService almacenamiento;
    private final LimitadorIntentosInvitacion limitador;
    private final PoliticaPlazosCurso politicaPlazos;

    public InscripcionCursoServiceImpl(
            InvitacionCursoRepository invitaciones,
            InscripcionCursoRepository inscripciones,
            CursoRepository cursos,
            UsuarioRepository usuarios,
            ModeloAnatomicoRepository modelos,
            UnidadAnatomicaRepository unidades,
            EstructuraAnatomicaRepository estructuras,
            RecursoCursoRepository recursosCurso,
            CursoActividadRepository cursoActividades,
            ActividadRepository actividades,
            IntentoActividadRepository intentos,
            IntentoPracticaCursoRepository intentosPractica,
            SolicitudAmpliacionCursoRepository solicitudesAmpliacion,
            AlmacenamientoMaterialesService almacenamiento,
            LimitadorIntentosInvitacion limitador,
            PoliticaPlazosCurso politicaPlazos) {
        this.invitaciones = invitaciones;
        this.inscripciones = inscripciones;
        this.cursos = cursos;
        this.usuarios = usuarios;
        this.modelos = modelos;
        this.unidades = unidades;
        this.estructuras = estructuras;
        this.recursosCurso = recursosCurso;
        this.cursoActividades = cursoActividades;
        this.actividades = actividades;
        this.intentos = intentos;
        this.intentosPractica = intentosPractica;
        this.solicitudesAmpliacion = solicitudesAmpliacion;
        this.almacenamiento = almacenamiento;
        this.limitador = limitador;
        this.politicaPlazos = politicaPlazos;
    }

    /** {@inheritDoc} */
    @Override
    public PresentacionInvitacionOut previsualizar(UUID actor, String codigoRaw) {
        usuarioActivo(actor);
        InvitacionVerificada verificada = validarInvitacionActiva(actor, codigoRaw);
        Curso curso = verificada.curso();
        String docenteNombre = nombreDocente(curso.getDocenteId());
        boolean esPropietario = curso.getDocenteId().equals(actor);
        Optional<InscripcionCurso> existente = inscripciones.findByCursoIdAndEstudianteIdAndEstado(
                curso.getId(), actor, InscripcionCurso.ACTIVA);
        List<PresentacionInvitacionOut.ModeloBasico> modelosResumen = resolverModelosBasicos(List.of(curso))
                .getOrDefault(curso.getId(), List.of());
        long cantidadMateriales = recursosCurso.countByCursoIdAndEstadoNot(curso.getId(), RecursoCurso.ESTADO_ELIMINADA);
        int cantidadPracticas = cursoActividades.findActivasPorCurso(curso.getId()).size();
        boolean tieneExamen = actividades.findExamenActivoPorCurso(curso.getId()).isPresent();

        return new PresentacionInvitacionOut(
                curso.getId(),
                curso.getNombre(),
                curso.getDescripcion(),
                curso.getDuracionSemanas(),
                docenteNombre,
                modelosResumen.size(),
                cantidadMateriales,
                cantidadPracticas,
                tieneExamen,
                existente.isPresent(),
                esPropietario,
                existente.map(InscripcionCurso::getId).orElse(null),
                existente.map(InscripcionCurso::getInscritoEn).orElse(null),
                modelosResumen);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Se ejecuta en transacción de escritura y traduce {@link DataIntegrityViolationException}
     * por inscripciones concurrentes a HTTP 409.
     */
    @Override
    @Transactional
    public ResultadoInscripcion inscribirse(UUID actor, String codigoRaw) {
        estudianteActivo(actor);
        InvitacionVerificada verificada = validarInvitacionActiva(actor, codigoRaw);
        // Bloqueo pesimista sobre el curso para evitar condiciones de carrera con cambios de estado del docente.
        Curso curso = cursos.bloquearPorId(verificada.curso().getId())
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "El curso asociado ya no está disponible."));
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Este curso ya no admite nuevas inscripciones.");
        }
        if (politicaPlazos.estaFinalizadoGeneral(curso)) {
            throw error(HttpStatus.CONFLICT, "El plazo general de este curso ya finalizó y no admite nuevas inscripciones.");
        }
        InvitacionCurso invitacion = verificada.invitacion();
        if (curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.CONFLICT, "No puedes inscribirte como estudiante en tu propio curso.");
        }
        Optional<InscripcionCurso> previaOpt = inscripciones.findByCursoIdAndEstudianteId(curso.getId(), actor);
        if (previaOpt.isPresent()) {
            InscripcionCurso previa = previaOpt.get();
            if (previa.estaActiva()) {
                return new ResultadoInscripcion(salidaInscripcion(previa, curso, true), false);
            }
            previa.reactivar(actor, invitacion.getId());
            InscripcionCurso reactivada = inscripciones.saveAndFlush(previa);
            return new ResultadoInscripcion(salidaInscripcion(reactivada, curso, false), true);
        }
        try {
            InscripcionCurso nueva = inscripciones.saveAndFlush(
                    new InscripcionCurso(curso.getId(), actor, invitacion.getId()));
            return new ResultadoInscripcion(salidaInscripcion(nueva, curso, false), true);
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya tienes una inscripción registrada en este curso.");
        }
    }

    /**
     * {@inheritDoc}
     *
     * <p>Agrupa en consultas por lotes los modelos, materiales, prácticas, exámenes e intentos
     * correspondientes a los cursos de la página actual.
     */
    @Override
    public PageDto<InscripcionResumenOut> misInscripciones(UUID actor, String q, Pageable pagina) {
        estudianteActivo(actor);
        Pageable sinOrden = PageRequest.of(pagina.getPageNumber(), pagina.getPageSize());
        Page<InscripcionEstudianteFila> resultado = inscripciones.buscarCursosInscritos(actor, limpiar(q), sinOrden);
        List<InscripcionEstudianteFila> filas = resultado.getContent();
        if (filas.isEmpty()) {
            return new PageDto<>(List.of(), resultado.getNumber(), resultado.getSize(),
                    resultado.getTotalElements(), resultado.getTotalPages());
        }

        List<UUID> cursoIds = filas.stream().map(InscripcionEstudianteFila::cursoId).distinct().toList();
        List<Curso> cursosCargados = cursos.findAllById(cursoIds);
        Map<UUID, List<PresentacionInvitacionOut.ModeloBasico>> modelosPorCurso = resolverModelosBasicos(cursosCargados);

        Map<UUID, Integer> materialesPorCurso = new HashMap<>();
        for (Object[] fila : recursosCurso.contarActivosPorCursos(cursoIds)) {
            materialesPorCurso.put((UUID) fila[0], ((Number) fila[1]).intValue());
        }

        Map<UUID, List<UUID>> practicaIdsPorCurso = new HashMap<>();
        Set<UUID> actividadIds = new HashSet<>();
        for (Object[] fila : cursoActividades.findResumenActivasPorCursos(cursoIds)) {
            UUID cid = (UUID) fila[0];
            UUID aid = (UUID) fila[1];
            practicaIdsPorCurso.computeIfAbsent(cid, ignored -> new ArrayList<>()).add(aid);
            actividadIds.add(aid);
        }

        Map<UUID, Actividad> examenPorCurso = new HashMap<>();
        Set<UUID> examenIds = new HashSet<>();
        for (Actividad ex : actividades.findExamenesActivosPorCursos(cursoIds)) {
            examenPorCurso.put(ex.getCursoId(), ex);
            examenIds.add(ex.getId());
            actividadIds.add(ex.getId());
        }

        Map<UUID, BigDecimal> maxPuntos = cargarPuntosMaximos(examenIds);
        Map<UUID, List<IntentoResumen>> intentosPorActividad = cargarIntentosEstudiante(actor, actividadIds);
        Map<UUID, List<IntentoPracticaResumen>> practicasUnificadasPorCurso = cargarPracticasUnificadasEstudiante(actor, cursoIds);

        List<InscripcionResumenOut> items = filas.stream().map(fila -> {
            UUID cid = fila.cursoId();
            List<UUID> pIds = practicaIdsPorCurso.getOrDefault(cid, List.of());
            boolean tienePractica = !pIds.isEmpty();
            List<IntentoPracticaResumen> listaUnif = practicasUnificadasPorCurso.getOrDefault(cid, List.of());
            int entregadosUnif = (int) listaUnif.stream()
                    .filter(i -> IntentoPracticaCurso.ESTADO_ENTREGADO.equals(i.estado()))
                    .count();
            int practicasTotal = tienePractica ? 1 : 0;
            int practicasCompletadas = (tienePractica && entregadosUnif > 0) ? 1 : 0;
            int totalActividad = listaUnif.size();

            Actividad examen = examenPorCurso.get(cid);
            String examenEstado = CalculadoraProgresoCurso.EXAMEN_NO_DISPONIBLE;
            boolean examenEntregado = false;
            if (examen != null) {
                List<IntentoResumen> intentosExamen = filtrarPorCurso(
                        intentosPorActividad.getOrDefault(examen.getId(), List.of()), cid);
                CalculadoraProgresoCurso.EvaluacionExamen eval = evaluarExamen(
                        examen, intentosExamen, maxPuntos.get(examen.getId()));
                examenEstado = eval.estado();
                examenEntregado = eval.cantidadEntregados() > 0;
                totalActividad += intentosExamen.size();
            }
            CalculadoraProgresoCurso.CalculoProgreso prog = CalculadoraProgresoCurso.calcularProgreso(
                    practicasTotal, practicasCompletadas, examen != null, examenEntregado, totalActividad);

            Instant fechaGeneral = fila.fechaFinGeneral();
            Instant fechaIndividual = fila.fechaLimiteIndividual();
            Instant fechaEfectiva = politicaPlazos.fechaLimiteEfectiva(fechaGeneral, fechaIndividual);
            boolean tieneAmpliacion = politicaPlazos.tieneAmpliacionActiva(fechaGeneral, fechaIndividual);
            boolean generalVencido = fechaGeneral != null && !politicaPlazos.ahora().isBefore(fechaGeneral);
            boolean puedeEvaluar = fechaEfectiva == null || politicaPlazos.ahora().isBefore(fechaEfectiva);
            String estadoEducativo = !generalVencido
                    ? PoliticaPlazosCurso.EDU_VIGENTE
                    : (puedeEvaluar ? PoliticaPlazosCurso.EDU_AMPLIADO : PoliticaPlazosCurso.EDU_FINALIZADO);

            return new InscripcionResumenOut(
                    fila.inscripcionId(),
                    cid,
                    fila.cursoNombre(),
                    fila.cursoDescripcion(),
                    fila.docenteNombre(),
                    fila.duracionSemanas(),
                    fila.estadoInscripcion(),
                    fila.inscritoEn(),
                    modelosPorCurso.getOrDefault(cid, List.of()),
                    materialesPorCurso.getOrDefault(cid, 0),
                    practicasTotal,
                    practicasCompletadas,
                    examen != null,
                    prog.porcentaje(),
                    prog.estado(),
                    examenEstado,
                    estadoEducativo,
                    fechaGeneral,
                    fechaIndividual,
                    fechaEfectiva,
                    tieneAmpliacion,
                    puedeEvaluar);
        }).toList();

        return new PageDto<>(items, resultado.getNumber(), resultado.getSize(),
                resultado.getTotalElements(), resultado.getTotalPages());
    }

    /** {@inheritDoc} */
    @Override
    public CursoEstudianteOut detalleCursoInscrito(UUID actor, UUID cursoId) {
        AccesoCursoAutorizado acceso = verificarAccesoCursoPublicado(actor, cursoId);
        return construirCursoEstudiante(actor, acceso.curso(), acceso.inscripcion());
    }

    /** {@inheritDoc} */
    @Override
    public RecursoCursoService.DescargaMaterial descargarArchivoCursoInscrito(UUID actor, UUID cursoId, UUID recursoId) {
        verificarAccesoCursoPublicado(actor, cursoId);
        RecursoCurso recurso = recursosCurso
                .findByIdAndCursoIdAndEstadoNot(recursoId, cursoId, RecursoCurso.ESTADO_ELIMINADA)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Archivo no encontrado en este curso."));
        if (!recurso.esArchivo() || recurso.getRutaPrivada() == null || recurso.getMimeType() == null) {
            throw error(HttpStatus.NOT_FOUND, "Archivo no disponible.");
        }
        Resource binario = almacenamiento.cargar(recurso.getRutaPrivada());
        long bytes = recurso.getTamanoBytes() != null ? recurso.getTamanoBytes() : 0L;
        String nombre = recurso.getNombreOriginal() != null ? recurso.getNombreOriginal() : "material";
        return new RecursoCursoService.DescargaMaterial(binario, nombre, recurso.getMimeType(), bytes);
    }

    private record AccesoCursoAutorizado(Curso curso, InscripcionCurso inscripcion) {}

    private AccesoCursoAutorizado verificarAccesoCursoPublicado(UUID actor, UUID cursoId) {
        estudianteActivo(actor);
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        InscripcionCurso inscripcion = inscripciones.findByCursoIdAndEstudianteIdAndEstado(
                curso.getId(), actor, InscripcionCurso.ACTIVA)
                .orElseThrow(() -> error(HttpStatus.FORBIDDEN,
                        "Necesitas una inscripción activa para acceder a este curso privado."));
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.FORBIDDEN, "Este curso no está disponible actualmente.");
        }
        return new AccesoCursoAutorizado(curso, inscripcion);
    }

    private record InvitacionVerificada(InvitacionCurso invitacion, Curso curso) {}

    private InvitacionVerificada validarInvitacionActiva(UUID actor, String codigoRaw) {
        long marcaIntento = limitador.adquirirIntento(actor);
        String normalizado = CodigosInvitacion.normalizar(codigoRaw);
        if (normalizado == null) {
            throw error(HttpStatus.NOT_FOUND, "El código de invitación no es válido o no existe.");
        }
        String sha256 = CodigosInvitacion.sha256(normalizado);
        InvitacionCurso invitacion = invitaciones.findByCodigoSha256(sha256).orElse(null);
        if (invitacion == null) {
            throw error(HttpStatus.NOT_FOUND, "El código de invitación no es válido o no existe.");
        }
        if (!invitacion.estaActiva()) {
            throw error(HttpStatus.CONFLICT,
                    "Esta invitación fue revocada o reemplazada. Solicita el código vigente a tu docente.");
        }
        if (invitacion.estaExpirada(Instant.now())) {
            throw error(HttpStatus.CONFLICT,
                    "Esta invitación ya expiró. Solicita un nuevo código a tu docente.");
        }
        Curso curso = cursos.findById(invitacion.getCursoId()).orElse(null);
        if (curso == null || Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Este curso ya no está disponible para nuevas inscripciones.");
        }
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Este curso no está disponible actualmente.");
        }
        if (politicaPlazos.estaFinalizadoGeneral(curso)) {
            throw error(HttpStatus.CONFLICT, "Este curso ya finalizó y no admite nuevas inscripciones.");
        }
        limitador.liberarIntentoExitoso(actor, marcaIntento);
        return new InvitacionVerificada(invitacion, curso);
    }

    private CursoEstudianteOut construirCursoEstudiante(UUID actor, Curso curso, InscripcionCurso inscripcion) {
        String docenteNombre = nombreDocente(curso.getDocenteId());

        Set<UUID> modeloIds = curso.getModelos().stream()
                .map(CursoModelo::getModeloId)
                .collect(Collectors.toSet());
        List<RecursoCurso> recursosActivos = recursosCurso
                .buscarActivosPorCurso(curso.getId(), "", "", PageRequest.of(0, 50, Sort.by(Sort.Direction.ASC, "creadoEn")))
                .getContent();
        for (RecursoCurso r : recursosActivos) {
            if (r.getModeloId() != null) modeloIds.add(r.getModeloId());
        }
        Map<UUID, ModeloAnatomico> modelosPorId = modeloIds.isEmpty()
                ? Map.of()
                : modelos.findAllById(modeloIds).stream()
                        .collect(Collectors.toMap(ModeloAnatomico::getId, Function.identity()));
        Set<UUID> unidadIds = modelosPorId.values().stream()
                .map(ModeloAnatomico::getUnidadId)
                .collect(Collectors.toSet());
        Map<UUID, UnidadAnatomica> unidadesPorId = unidadIds.isEmpty()
                ? Map.of()
                : unidades.findAllById(unidadIds).stream()
                        .collect(Collectors.toMap(UnidadAnatomica::getId, Function.identity()));

        Set<UUID> estructuraRecursoIds = recursosActivos.stream()
                .map(RecursoCurso::getEstructuraId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, String> estructurasNombre = estructuraRecursoIds.isEmpty()
                ? Map.of()
                : estructuras.findAllById(estructuraRecursoIds).stream()
                        .collect(Collectors.toMap(EstructuraAnatomica::getId, EstructuraAnatomica::getNombre));

        List<CursoEstudianteOut.ModeloResumen> modelosResumen = curso.getModelos().stream()
                .sorted(Comparator.comparingInt(CursoModelo::getOrden).thenComparing(CursoModelo::getModeloId))
                .map(cm -> {
                    ModeloAnatomico m = modelosPorId.get(cm.getModeloId());
                    UnidadAnatomica u = m == null ? null : unidadesPorId.get(m.getUnidadId());
                    List<CursoEstudianteOut.EstructuraResumen> listaEstructuras = cm.getEstructuras().stream()
                            .sorted(Comparator.comparingInt(EstructuraAnatomica::getOrden))
                            .map(e -> new CursoEstudianteOut.EstructuraResumen(e.getId(), e.getNombre()))
                            .toList();
                    return new CursoEstudianteOut.ModeloResumen(
                            cm.getModeloId(),
                            u != null ? u.getNombre() : "Modelo anatómico",
                            u != null ? u.getSlug() : "",
                            m != null ? m.getVersionActivo() : "",
                            listaEstructuras);
                })
                .toList();

        List<CursoEstudianteOut.MaterialResumen> materialesResumen = recursosActivos.stream()
                .map(r -> {
                    ModeloAnatomico m = r.getModeloId() == null ? null : modelosPorId.get(r.getModeloId());
                    UnidadAnatomica u = m == null ? null : unidadesPorId.get(m.getUnidadId());
                    return new CursoEstudianteOut.MaterialResumen(
                            r.getId(),
                            r.getSubtipo(),
                            r.getTitulo(),
                            r.getDescripcion(),
                            r.getUrlExterna(),
                            r.getYoutubeVideoId(),
                            r.getNombreOriginal(),
                            r.getMimeType(),
                            r.getTamanoBytes(),
                            u != null ? u.getNombre() : null,
                            r.getEstructuraId() != null ? estructurasNombre.get(r.getEstructuraId()) : null);
                })
                .toList();

        List<CursoActividad> practicasVinculadas = cursoActividades.findActivasPorCurso(curso.getId());
        Actividad examen = actividades.findExamenActivoPorCurso(curso.getId()).orElse(null);

        Set<UUID> actividadIds = new HashSet<>();
        List<UUID> practicaIds = practicasVinculadas.stream().map(ca -> ca.getActividad().getId()).toList();
        actividadIds.addAll(practicaIds);
        if (examen != null) actividadIds.add(examen.getId());

        Map<UUID, Integer> preguntasPorActividad = new HashMap<>();
        if (!practicaIds.isEmpty()) {
            for (Object[] fila : actividades.contarPreguntasPorActividades(practicaIds)) {
                preguntasPorActividad.put((UUID) fila[0], ((Number) fila[1]).intValue());
            }
        }
        Map<UUID, BigDecimal> maxPuntos = cargarPuntosMaximos(actividadIds);
        Map<UUID, List<IntentoResumen>> intentosPorActividad = cargarIntentosEstudiante(actor, actividadIds);

        int totalPreguntasUnificada = 0;
        BigDecimal puntajeMaxUnificada = BigDecimal.ZERO;
        Set<String> modalidadesUnificadas = new java.util.LinkedHashSet<>();
        boolean tieneHistorialPrevio = false;

        List<CursoEstudianteOut.PracticaResumen> practicasResumen = new ArrayList<>(practicasVinculadas.size());
        for (CursoActividad ca : practicasVinculadas) {
            Actividad a = ca.getActividad();
            int cantPreg = preguntasPorActividad.getOrDefault(a.getId(), 0);
            totalPreguntasUnificada += cantPreg;
            BigDecimal maxAct = maxPuntos.get(a.getId());
            if (maxAct != null) puntajeMaxUnificada = puntajeMaxUnificada.add(maxAct);
            if ("VERDADERO_FALSO".equals(a.getTipoPractica())) modalidadesUnificadas.add("Verdadero o falso");
            else if ("MIXTA".equals(a.getTipoPractica())) {
                modalidadesUnificadas.add("Alternativas");
                modalidadesUnificadas.add("Verdadero o falso");
            } else if (cantPreg > 0) modalidadesUnificadas.add("Alternativas");

            List<IntentoResumen> lista = filtrarPorCurso(intentosPorActividad.getOrDefault(a.getId(), List.of()), curso.getId());
            List<IntentoResumen> entregados = lista.stream()
                    .filter(i -> IntentoActividad.ESTADO_ENTREGADO.equals(i.estado()))
                    .toList();
            Optional<IntentoResumen> activo = lista.stream()
                    .filter(i -> IntentoActividad.ESTADO_INICIADO.equals(i.estado()))
                    .findFirst();
            if (!entregados.isEmpty()) tieneHistorialPrevio = true;

            BigDecimal mejorPuntaje = null;
            BigDecimal puntajeMax = maxAct;
            for (IntentoResumen ir : entregados) {
                if (mejorPuntaje == null || ir.puntaje().compareTo(mejorPuntaje) > 0) {
                    mejorPuntaje = ir.puntaje();
                    if (ir.puntajeMaximo() != null) puntajeMax = ir.puntajeMaximo();
                }
            }
            String estadoPractica = entregados.isEmpty()
                    ? (lista.isEmpty() ? "SIN_INTENTOS" : "EN_CURSO")
                    : "COMPLETADA";
            practicasResumen.add(new CursoEstudianteOut.PracticaResumen(
                    a.getId(),
                    a.getTitulo(),
                    a.getDescripcion(),
                    a.getTipoPractica(),
                    cantPreg,
                    estadoPractica,
                    entregados.size(),
                    mejorPuntaje,
                    puntajeMax,
                    activo.isPresent(),
                    activo.map(IntentoResumen::intentoId).orElse(null),
                    entregados.isEmpty() ? null : entregados.get(0).intentoId(),
                    a.getIntentosPermitidos()));
        }

        List<IntentoPracticaCurso> intentosUnif = intentosPractica
                .findByUsuarioIdAndCursoIdOrderByNumeroIntentoDesc(actor, curso.getId());
        Optional<IntentoPracticaCurso> unifActivo = intentosUnif.stream()
                .filter(i -> IntentoPracticaCurso.ESTADO_INICIADO.equals(i.getEstado()))
                .findFirst();
        List<IntentoPracticaCurso> unifEntregados = intentosUnif.stream()
                .filter(i -> IntentoPracticaCurso.ESTADO_ENTREGADO.equals(i.getEstado()))
                .toList();

        BigDecimal mejorPuntajeUnif = null;
        BigDecimal puntajeMaxMejorUnif = null;
        Integer mejorPorcentajeUnif = null;
        for (IntentoPracticaCurso iu : unifEntregados) {
            if (mejorPuntajeUnif == null || iu.getPuntaje().compareTo(mejorPuntajeUnif) > 0) {
                mejorPuntajeUnif = iu.getPuntaje();
                puntajeMaxMejorUnif = iu.getPuntajeMaximo();
            }
            Integer pct = CalculadoraProgresoCurso.calcularPorcentajeEntero(iu.getPuntaje(), iu.getPuntajeMaximo());
            if (pct != null && (mejorPorcentajeUnif == null || pct > mejorPorcentajeUnif)) {
                mejorPorcentajeUnif = pct;
            }
        }

        String estadoPracticaCurso = !unifEntregados.isEmpty()
                ? "COMPLETADA"
                : (unifActivo.isPresent() ? "EN_CURSO" : "SIN_INTENTOS");

        CursoEstudianteOut.PracticaCursoResumen practicaCursoResumen = new CursoEstudianteOut.PracticaCursoResumen(
                totalPreguntasUnificada > 0 || unifActivo.isPresent(),
                totalPreguntasUnificada,
                puntajeMaxUnificada,
                List.copyOf(modalidadesUnificadas),
                practicasVinculadas.size(),
                estadoPracticaCurso,
                unifEntregados.size(),
                unifActivo.isPresent(),
                unifActivo.map(IntentoPracticaCurso::getId).orElse(null),
                unifEntregados.isEmpty() ? null : unifEntregados.get(0).getId(),
                mejorPuntajeUnif,
                puntajeMaxMejorUnif,
                mejorPorcentajeUnif,
                tieneHistorialPrevio);

        int practicasTotal = totalPreguntasUnificada > 0 ? 1 : 0;
        int practicasCompletadas = (totalPreguntasUnificada > 0 && !unifEntregados.isEmpty()) ? 1 : 0;
        int totalActividad = intentosUnif.size();

        // Solo metadatos generales y estado real del examen final; jamás se exponen preguntas ni claves correctas.
        CursoEstudianteOut.ExamenResumen examenResumen = null;
        String examenEstado = CalculadoraProgresoCurso.EXAMEN_NO_DISPONIBLE;
        boolean examenEntregado = false;
        if (examen != null) {
            List<IntentoResumen> listaExamen = filtrarPorCurso(
                    intentosPorActividad.getOrDefault(examen.getId(), List.of()), curso.getId());
            BigDecimal maxExamen = maxPuntos.get(examen.getId());
            CalculadoraProgresoCurso.EvaluacionExamen eval = evaluarExamen(examen, listaExamen, maxExamen);
            Optional<IntentoResumen> activoEx = listaExamen.stream()
                    .filter(i -> IntentoActividad.ESTADO_INICIADO.equals(i.estado()))
                    .findFirst();
            Optional<IntentoResumen> ultimoEntregadoEx = listaExamen.stream()
                    .filter(i -> IntentoActividad.ESTADO_ENTREGADO.equals(i.estado()))
                    .findFirst();
            int permitidos = examen.getIntentosPermitidos() != null ? examen.getIntentosPermitidos() : 1;
            int restantes = Math.max(0, permitidos - listaExamen.size());
            examenEstado = eval.estado();
            examenEntregado = eval.cantidadEntregados() > 0;
            totalActividad += listaExamen.size();
            examenResumen = new CursoEstudianteOut.ExamenResumen(
                    true,
                    examen.getId(),
                    examen.getTitulo(),
                    examen.getDescripcion(),
                    examen.getTiempoLimiteMinutos(),
                    permitidos,
                    examen.getPorcentajeAprobacion(),
                    examen.getPreguntas().size(),
                    maxExamen,
                    eval.estado(),
                    listaExamen.size(),
                    restantes,
                    eval.mejorPorcentaje(),
                    activoEx.isPresent(),
                    activoEx.map(IntentoResumen::intentoId).orElse(null),
                    ultimoEntregadoEx.map(IntentoResumen::intentoId).orElse(null));
        }

        CalculadoraProgresoCurso.CalculoProgreso prog = CalculadoraProgresoCurso.calcularProgreso(
                practicasTotal, practicasCompletadas, examen != null, examenEntregado, totalActividad);

        Usuario estudiante = usuarios.findById(actor).orElse(null);
        Instant limiteGeneral = politicaPlazos.fechaLimiteGeneral(curso);
        Instant limiteEfectivo = politicaPlazos.fechaLimiteEfectiva(curso, inscripcion);
        boolean tieneAmpliacionActiva = politicaPlazos.tieneAmpliacionActiva(curso, inscripcion);
        boolean puedeEvaluar = politicaPlazos.puedeIniciarEvaluaciones(curso, inscripcion);
        String estadoEducativo = politicaPlazos.estadoEducativoEstudiante(curso, inscripcion);
        List<SolicitudAmpliacionCurso> solicitudesLista = solicitudesAmpliacion
                .findByInscripcionIdOrderByCreadoEnDesc(inscripcion.getId());
        boolean tieneSolicitudPendiente = solicitudesLista.stream().anyMatch(SolicitudAmpliacionCurso::estaPendiente);
        boolean puedeSolicitar = limiteGeneral != null && !tieneSolicitudPendiente;
        List<SolicitudAmpliacionOut> solicitudesOut = solicitudesLista.stream()
                .map(s -> new SolicitudAmpliacionOut(
                        s.getId(),
                        s.getInscripcionId(),
                        s.getCursoId(),
                        curso.getNombre(),
                        s.getEstudianteId(),
                        estudiante != null ? estudiante.getNombre() : "Estudiante",
                        estudiante != null ? estudiante.getEmailNormalizado() : "",
                        s.getMotivo(),
                        s.getEstado(),
                        s.getFechaLimiteAnterior(),
                        limiteEfectivo,
                        s.getFechaLimiteOtorgada(),
                        s.getComentarioDocente(),
                        s.getCreadoEn(),
                        s.getResueltoEn(),
                        s.getVersion()))
                .toList();

        CursoEstudianteOut.PlazoEducativoOut plazoOut = new CursoEstudianteOut.PlazoEducativoOut(
                estadoEducativo,
                curso.getPrimeraPublicacionEn(),
                limiteGeneral,
                inscripcion.getFechaLimiteIndividual(),
                limiteEfectivo,
                tieneAmpliacionActiva,
                puedeEvaluar,
                puedeSolicitar,
                tieneSolicitudPendiente,
                inscripcion.getAmpliacionComentario());

        return new CursoEstudianteOut(
                curso.getId(),
                curso.getNombre(),
                curso.getDescripcion(),
                curso.getDuracionSemanas(),
                docenteNombre,
                inscripcion.getId(),
                inscripcion.getEstado(),
                inscripcion.getInscritoEn(),
                new CursoEstudianteOut.ProgresoResumen(
                        practicasTotal,
                        practicasCompletadas,
                        prog.porcentaje(),
                        prog.estado(),
                        examenEstado),
                modelosResumen,
                materialesResumen,
                practicaCursoResumen,
                practicasResumen,
                examenResumen,
                plazoOut,
                solicitudesOut);
    }

    private Map<UUID, List<PresentacionInvitacionOut.ModeloBasico>> resolverModelosBasicos(Collection<Curso> listaCursos) {
        if (listaCursos.isEmpty()) return Map.of();
        Set<UUID> modeloIds = new HashSet<>();
        for (Curso c : listaCursos) {
            for (CursoModelo cm : c.getModelos()) {
                modeloIds.add(cm.getModeloId());
            }
        }
        if (modeloIds.isEmpty()) return Map.of();

        Map<UUID, ModeloAnatomico> modelosPorId = modelos.findAllById(modeloIds).stream()
                .collect(Collectors.toMap(ModeloAnatomico::getId, Function.identity()));
        Set<UUID> unidadIds = modelosPorId.values().stream()
                .map(ModeloAnatomico::getUnidadId)
                .collect(Collectors.toSet());
        Map<UUID, UnidadAnatomica> unidadesPorId = unidadIds.isEmpty()
                ? Map.of()
                : unidades.findAllById(unidadIds).stream()
                        .collect(Collectors.toMap(UnidadAnatomica::getId, Function.identity()));

        Map<UUID, List<PresentacionInvitacionOut.ModeloBasico>> resultado = new HashMap<>();
        for (Curso c : listaCursos) {
            List<PresentacionInvitacionOut.ModeloBasico> lista = c.getModelos().stream()
                    .sorted(Comparator.comparingInt(CursoModelo::getOrden).thenComparing(CursoModelo::getModeloId))
                    .map(cm -> {
                        ModeloAnatomico m = modelosPorId.get(cm.getModeloId());
                        UnidadAnatomica u = m == null ? null : unidadesPorId.get(m.getUnidadId());
                        return new PresentacionInvitacionOut.ModeloBasico(
                                cm.getModeloId(),
                                u != null ? u.getNombre() : "Modelo anatómico",
                                u != null ? u.getSlug() : "");
                    })
                    .toList();
            resultado.put(c.getId(), lista);
        }
        return resultado;
    }

    private record IntentoResumen(UUID intentoId, String estado, BigDecimal puntaje, BigDecimal puntajeMaximo,
            Boolean aprobado, UUID cursoId) {}
    private record IntentoPracticaResumen(UUID intentoId, String estado, BigDecimal puntaje, BigDecimal puntajeMaximo) {}

    private Map<UUID, List<IntentoPracticaResumen>> cargarPracticasUnificadasEstudiante(UUID actor, Collection<UUID> cursoIds) {
        if (cursoIds.isEmpty()) return Map.of();
        Map<UUID, List<IntentoPracticaResumen>> mapa = new HashMap<>();
        for (Object[] fila : intentosPractica.findResumenPorUsuariosYCursos(List.of(actor), cursoIds)) {
            UUID cid = (UUID) fila[1];
            UUID intentoId = (UUID) fila[2];
            String estado = (String) fila[3];
            BigDecimal puntaje = fila[4] != null ? (BigDecimal) fila[4] : BigDecimal.ZERO;
            BigDecimal max = fila[5] != null ? (BigDecimal) fila[5] : BigDecimal.ZERO;
            mapa.computeIfAbsent(cid, ignored -> new ArrayList<>())
                    .add(new IntentoPracticaResumen(intentoId, estado, puntaje, max));
        }
        return mapa;
    }

    private Map<UUID, BigDecimal> cargarPuntosMaximos(Collection<UUID> actividadIds) {
        if (actividadIds.isEmpty()) return Map.of();
        Map<UUID, BigDecimal> maximos = new HashMap<>();
        for (Object[] fila : actividades.sumarPuntosPorActividades(actividadIds)) {
            if (fila[1] != null) {
                maximos.put((UUID) fila[0], (BigDecimal) fila[1]);
            }
        }
        return maximos;
    }

    private Map<UUID, List<IntentoResumen>> cargarIntentosEstudiante(UUID actor, Collection<UUID> actividadIds) {
        if (actividadIds.isEmpty()) return Map.of();
        Map<UUID, List<IntentoResumen>> mapa = new HashMap<>();
        for (Object[] fila : intentos.findResumenPorUsuariosYActividades(List.of(actor), actividadIds)) {
            UUID aid = (UUID) fila[1];
            String estado = (String) fila[2];
            BigDecimal puntaje = fila[3] != null ? (BigDecimal) fila[3] : BigDecimal.ZERO;
            BigDecimal max = (BigDecimal) fila[4];
            Boolean aprobado = (Boolean) fila[5];
            UUID intentoCursoId = (UUID) fila[8];
            UUID intentoId = (UUID) fila[9];
            mapa.computeIfAbsent(aid, ignored -> new ArrayList<>())
                    .add(new IntentoResumen(intentoId, estado, puntaje, max, aprobado, intentoCursoId));
        }
        return mapa;
    }

    private List<IntentoResumen> filtrarPorCurso(List<IntentoResumen> lista, UUID cursoId) {
        return lista.stream()
                .filter(i -> i.cursoId() == null || i.cursoId().equals(cursoId))
                .toList();
    }

    private CalculadoraProgresoCurso.EvaluacionExamen evaluarExamen(
            Actividad examen, List<IntentoResumen> lista, BigDecimal maxFallback) {
        List<CalculadoraProgresoCurso.IntentoExamenDatos> datos = lista.stream()
                .map(i -> new CalculadoraProgresoCurso.IntentoExamenDatos(
                        i.estado(), i.puntaje(), i.puntajeMaximo(), i.aprobado(), null, null))
                .toList();
        return CalculadoraProgresoCurso.evaluarExamen(examen, datos, maxFallback);
    }

    private InscripcionCursoOut salidaInscripcion(InscripcionCurso inscripcion, Curso curso, boolean yaExistia) {
        return new InscripcionCursoOut(
                inscripcion.getId(),
                curso.getId(),
                curso.getNombre(),
                inscripcion.getEstado(),
                inscripcion.getInscritoEn(),
                yaExistia);
    }

    private String nombreDocente(UUID docenteId) {
        return usuarios.findById(docenteId).map(Usuario::getNombre).orElse("Docente de ANATOMIX");
    }

    private Usuario usuarioActivo(UUID actor) {
        return usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.FORBIDDEN, "Tu cuenta no se encuentra activa."));
    }

    private void estudianteActivo(UUID actor) {
        Usuario u = usuarioActivo(actor);
        if (!u.getRoles().contains("ESTUDIANTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere una cuenta estudiantil vigente.");
        }
    }

    private String limpiar(String q) {
        return q == null || q.isBlank() ? "" : q.trim();
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
