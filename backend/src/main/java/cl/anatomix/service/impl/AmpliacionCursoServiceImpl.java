package cl.anatomix.service.impl;

import cl.anatomix.dto.AmpliacionDirectaIn;
import cl.anatomix.dto.EstudianteDetalleOut;
import cl.anatomix.dto.RechazarAmpliacionIn;
import cl.anatomix.dto.ResolverAmpliacionIn;
import cl.anatomix.dto.SolicitudAmpliacionIn;
import cl.anatomix.dto.SolicitudAmpliacionOut;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.SolicitudAmpliacionCurso;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.SolicitudAmpliacionCursoRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.AmpliacionCursoService;
import cl.anatomix.service.EstudianteDocenteService;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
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
 * Implementación transaccional de {@link AmpliacionCursoService}.
 *
 * <p>Gestiona solicitudes estudiantiles de ampliación individual y resoluciones o concesiones
 * directas del docente propietario. Nunca altera la duración general del curso, el plazo de otros
 * estudiantes, intentos consumidos, respuestas ni calificaciones previas.
 */
@Service
@Transactional(readOnly = true)
public class AmpliacionCursoServiceImpl implements AmpliacionCursoService {
    private static final Set<String> ESTADOS_VALIDOS = Set.of(
            SolicitudAmpliacionCurso.PENDIENTE,
            SolicitudAmpliacionCurso.APROBADA,
            SolicitudAmpliacionCurso.RECHAZADA);

    private final SolicitudAmpliacionCursoRepository solicitudes;
    private final InscripcionCursoRepository inscripciones;
    private final CursoRepository cursos;
    private final UsuarioRepository usuarios;
    private final PoliticaPlazosCurso politicaPlazos;
    private final EstudianteDocenteService estudianteDocenteService;

    public AmpliacionCursoServiceImpl(
            SolicitudAmpliacionCursoRepository solicitudes,
            InscripcionCursoRepository inscripciones,
            CursoRepository cursos,
            UsuarioRepository usuarios,
            PoliticaPlazosCurso politicaPlazos,
            EstudianteDocenteService estudianteDocenteService) {
        this.solicitudes = solicitudes;
        this.inscripciones = inscripciones;
        this.cursos = cursos;
        this.usuarios = usuarios;
        this.politicaPlazos = politicaPlazos;
        this.estudianteDocenteService = estudianteDocenteService;
    }

    @Override
    @Transactional
    public SolicitudAmpliacionOut solicitar(UUID actor, UUID cursoId, SolicitudAmpliacionIn entrada) {
        Usuario estudiante = estudianteActivo(actor);
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Este curso no admite solicitudes de ampliación en su estado actual.");
        }
        InscripcionCurso inscripcion = inscripciones
                .findByCursoIdAndEstudianteIdAndEstado(cursoId, actor, InscripcionCurso.ACTIVA)
                .orElseThrow(() -> error(HttpStatus.FORBIDDEN,
                        "Necesitas una inscripción activa en este curso para solicitar una ampliación."));

        Instant limiteGeneral = politicaPlazos.fechaLimiteGeneral(curso);
        if (limiteGeneral == null) {
            throw error(HttpStatus.CONFLICT, "Este curso no tiene una fecha límite configurada.");
        }
        if (solicitudes.existsByInscripcionIdAndEstado(inscripcion.getId(), SolicitudAmpliacionCurso.PENDIENTE)) {
            throw error(HttpStatus.CONFLICT, "Ya tienes una solicitud de ampliación pendiente para este curso.");
        }

        Instant ahora = politicaPlazos.ahora();
        Instant limiteActual = politicaPlazos.fechaLimiteEfectiva(curso, inscripcion);
        SolicitudAmpliacionCurso nueva = new SolicitudAmpliacionCurso(
                inscripcion.getId(),
                curso.getId(),
                actor,
                entrada.motivo(),
                limiteActual,
                ahora);
        SolicitudAmpliacionCurso guardada;
        try {
            guardada = solicitudes.saveAndFlush(nueva);
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya tienes una solicitud de ampliación pendiente para este curso.");
        }
        return mapear(guardada, curso, estudiante, inscripcion);
    }

    @Override
    public List<SolicitudAmpliacionOut> misSolicitudes(UUID actor, UUID cursoId) {
        Usuario estudiante = estudianteActivo(actor);
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        InscripcionCurso inscripcion = inscripciones
                .findByCursoIdAndEstudianteIdAndEstado(cursoId, actor, InscripcionCurso.ACTIVA)
                .orElseThrow(() -> error(HttpStatus.FORBIDDEN,
                        "Necesitas una inscripción activa para consultar las solicitudes de este curso."));
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.FORBIDDEN, "Este curso no está disponible actualmente.");
        }
        return solicitudes.findByInscripcionIdOrderByCreadoEnDesc(inscripcion.getId()).stream()
                .map(s -> mapear(s, curso, estudiante, inscripcion))
                .toList();
    }

    @Override
    public List<SolicitudAmpliacionOut> listarPorDocente(UUID actor, UUID cursoId, String estado) {
        docenteActivo(actor);
        String filtroEstado = limpiarEstado(estado);
        if (cursoId != null) {
            cursoPropioActivo(actor, cursoId);
        }
        List<SolicitudAmpliacionCurso> lista = solicitudes.buscarPorDocente(actor, cursoId, filtroEstado);
        if (lista.isEmpty()) {
            return List.of();
        }
        Set<UUID> cursoIds = new HashSet<>();
        Set<UUID> estudianteIds = new HashSet<>();
        Set<UUID> inscripcionIds = new HashSet<>();
        for (SolicitudAmpliacionCurso s : lista) {
            cursoIds.add(s.getCursoId());
            estudianteIds.add(s.getEstudianteId());
            inscripcionIds.add(s.getInscripcionId());
        }
        Map<UUID, Curso> cursosPorId = cursos.findAllById(cursoIds).stream()
                .collect(Collectors.toMap(Curso::getId, Function.identity()));
        Map<UUID, Usuario> usuariosPorId = usuarios.findAllByIdIn(estudianteIds).stream()
                .collect(Collectors.toMap(Usuario::getId, Function.identity()));
        Map<UUID, InscripcionCurso> inscripcionesPorId = inscripciones.findAllById(inscripcionIds).stream()
                .collect(Collectors.toMap(InscripcionCurso::getId, Function.identity()));
        return lista.stream()
                .map(s -> mapear(s, cursosPorId.get(s.getCursoId()), usuariosPorId.get(s.getEstudianteId()),
                        inscripcionesPorId.get(s.getInscripcionId())))
                .toList();
    }

    @Override
    @Transactional
    public SolicitudAmpliacionOut aprobar(UUID actor, UUID solicitudId, ResolverAmpliacionIn entrada) {
        docenteActivo(actor);
        SolicitudAmpliacionCurso solicitud = solicitudes.bloquearPorId(solicitudId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Solicitud de ampliación no encontrada."));
        Curso curso = cursoPropioActivo(actor, solicitud.getCursoId());
        if (!solicitud.estaPendiente()) {
            throw error(HttpStatus.CONFLICT, "Esta solicitud ya fue resuelta anteriormente.");
        }
        if (solicitud.getVersion() != entrada.version()) {
            throw error(HttpStatus.CONFLICT, "La solicitud cambió; actualiza la vista e inténtalo nuevamente.");
        }
        InscripcionCurso inscripcion = inscripciones.findById(solicitud.getInscripcionId())
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Inscripción no encontrada."));
        if (!inscripcion.estaActiva()) {
            throw error(HttpStatus.CONFLICT, "La inscripción del estudiante ya no está activa.");
        }

        Instant ahora = politicaPlazos.ahora();
        Instant limiteActual = politicaPlazos.fechaLimiteEfectiva(curso, inscripcion);
        validarNuevaFechaLimite(entrada.nuevaFechaLimite(), limiteActual, ahora);

        inscripcion.concederAmpliacion(actor, entrada.nuevaFechaLimite(), entrada.comentario(), ahora);
        solicitud.aprobar(actor, limiteActual, entrada.nuevaFechaLimite(), entrada.comentario(), ahora);

        try {
            inscripciones.saveAndFlush(inscripcion);
            SolicitudAmpliacionCurso guardada = solicitudes.saveAndFlush(solicitud);
            Usuario estudiante = usuarios.findById(solicitud.getEstudianteId()).orElse(null);
            return mapear(guardada, curso, estudiante, inscripcion);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "La solicitud cambió por una operación concurrente.");
        }
    }

    @Override
    @Transactional
    public SolicitudAmpliacionOut rechazar(UUID actor, UUID solicitudId, RechazarAmpliacionIn entrada) {
        docenteActivo(actor);
        SolicitudAmpliacionCurso solicitud = solicitudes.bloquearPorId(solicitudId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Solicitud de ampliación no encontrada."));
        Curso curso = cursoPropioActivo(actor, solicitud.getCursoId());
        if (!solicitud.estaPendiente()) {
            throw error(HttpStatus.CONFLICT, "Esta solicitud ya fue resuelta anteriormente.");
        }
        if (solicitud.getVersion() != entrada.version()) {
            throw error(HttpStatus.CONFLICT, "La solicitud cambió; actualiza la vista e inténtalo nuevamente.");
        }

        Instant ahora = politicaPlazos.ahora();
        solicitud.rechazar(actor, entrada.comentario(), ahora);
        try {
            SolicitudAmpliacionCurso guardada = solicitudes.saveAndFlush(solicitud);
            Usuario estudiante = usuarios.findById(solicitud.getEstudianteId()).orElse(null);
            InscripcionCurso inscripcion = inscripciones.findById(solicitud.getInscripcionId()).orElse(null);
            return mapear(guardada, curso, estudiante, inscripcion);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "La solicitud cambió por una operación concurrente.");
        }
    }

    @Override
    @Transactional
    public EstudianteDetalleOut concederDirecta(UUID actor, UUID inscripcionId, AmpliacionDirectaIn entrada) {
        docenteActivo(actor);
        InscripcionCurso inscripcion = inscripciones.findById(inscripcionId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Inscripción no encontrada."));
        Curso curso = cursoPropioActivo(actor, inscripcion.getCursoId());
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Solo puedes ampliar el plazo en cursos publicados o finalizados.");
        }
        if (!inscripcion.estaActiva()) {
            throw error(HttpStatus.CONFLICT, "Solo puedes ampliar el plazo a inscripciones activas.");
        }
        if (inscripcion.getVersion() != entrada.version()) {
            throw error(HttpStatus.CONFLICT, "La inscripción cambió; actualiza la vista e inténtalo nuevamente.");
        }

        Instant ahora = politicaPlazos.ahora();
        Instant limiteActual = politicaPlazos.fechaLimiteEfectiva(curso, inscripcion);
        validarNuevaFechaLimite(entrada.nuevaFechaLimite(), limiteActual, ahora);

        inscripcion.concederAmpliacion(actor, entrada.nuevaFechaLimite(), entrada.comentario(), ahora);
        try {
            inscripciones.saveAndFlush(inscripcion);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "La inscripción cambió por una operación concurrente.");
        }
        return estudianteDocenteService.detalle(actor, inscripcionId);
    }

    private void validarNuevaFechaLimite(Instant nuevaFecha, Instant limiteActual, Instant ahora) {
        if (nuevaFecha == null || !nuevaFecha.isAfter(ahora)) {
            throw error(HttpStatus.BAD_REQUEST, "La nueva fecha límite debe ser posterior al momento actual.");
        }
        if (limiteActual != null && !nuevaFecha.isAfter(limiteActual)) {
            throw error(HttpStatus.BAD_REQUEST,
                    "La nueva fecha límite debe ser posterior al plazo efectivo actual del estudiante.");
        }
    }

    private SolicitudAmpliacionOut mapear(
            SolicitudAmpliacionCurso s,
            Curso curso,
            Usuario estudiante,
            InscripcionCurso inscripcion) {
        Instant limiteActual = politicaPlazos.fechaLimiteEfectiva(curso, inscripcion);
        return new SolicitudAmpliacionOut(
                s.getId(),
                s.getInscripcionId(),
                s.getCursoId(),
                curso != null ? curso.getNombre() : "Curso",
                s.getEstudianteId(),
                estudiante != null ? estudiante.getNombre() : "Estudiante",
                estudiante != null ? estudiante.getEmailNormalizado() : "",
                s.getMotivo(),
                s.getEstado(),
                s.getFechaLimiteAnterior(),
                limiteActual,
                s.getFechaLimiteOtorgada(),
                s.getComentarioDocente(),
                s.getCreadoEn(),
                s.getResueltoEn(),
                s.getVersion());
    }

    private Usuario estudianteActivo(UUID actor) {
        Usuario u = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!u.getRoles().contains("ESTUDIANTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere una cuenta estudiantil vigente.");
        }
        return u;
    }

    private void docenteActivo(UUID actor) {
        boolean vigente = usuarios.findById(actor).filter(Usuario::estaActivo)
                .map(u -> u.getRoles().contains("DOCENTE"))
                .orElse(false);
        if (!vigente) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
        }
    }

    private Curso cursoPropioActivo(UUID actor, UUID cursoId) {
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso sobre este curso.");
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        return curso;
    }

    private String limpiarEstado(String estado) {
        if (estado == null || estado.isBlank()) {
            return "";
        }
        String norm = estado.trim().toUpperCase();
        if (!ESTADOS_VALIDOS.contains(norm)) {
            throw error(HttpStatus.BAD_REQUEST, "Estado de solicitud inválido.");
        }
        return norm;
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
