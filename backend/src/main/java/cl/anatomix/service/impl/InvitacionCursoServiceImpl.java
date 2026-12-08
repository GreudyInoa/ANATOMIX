package cl.anatomix.service.impl;

import cl.anatomix.dto.InvitacionCursoOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.ParticipanteCursoOut;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.InvitacionCurso;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.InvitacionCursoRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.security.CodigosInvitacion;
import cl.anatomix.service.InvitacionCursoService;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link InvitacionCursoService}.
 *
 * <p>Verifica rol {@code DOCENTE} vigente y propiedad del curso, genera códigos únicos almacenando
 * su digest SHA-256 mediante {@link CodigosInvitacion} y construye el enlace completo utilizando
 * el origen configurado en {@code anatomix.origen}.
 */
@Service
@Transactional(readOnly = true)
public class InvitacionCursoServiceImpl implements InvitacionCursoService {
    private static final int MAX_REINTENTOS_CODIGO = 12;

    private final CursoRepository cursos;
    private final InvitacionCursoRepository invitaciones;
    private final InscripcionCursoRepository inscripciones;
    private final UsuarioRepository usuarios;
    private final PoliticaPlazosCurso politicaPlazos;
    private final String origenBase;

    public InvitacionCursoServiceImpl(
            CursoRepository cursos,
            InvitacionCursoRepository invitaciones,
            InscripcionCursoRepository inscripciones,
            UsuarioRepository usuarios,
            PoliticaPlazosCurso politicaPlazos,
            @Value("${anatomix.origen:http://localhost:5173}") String origenAplicacion) {
        this.cursos = cursos;
        this.invitaciones = invitaciones;
        this.inscripciones = inscripciones;
        this.usuarios = usuarios;
        this.politicaPlazos = politicaPlazos;
        this.origenBase = (origenAplicacion == null || origenAplicacion.isBlank()
                ? "http://localhost:5173" : origenAplicacion.trim()).replaceAll("/+$", "");
    }

    /**
     * {@inheritDoc}
     *
     * <p>Abre transacción de escritura porque puede crear la invitación inicial para un curso publicado.
     */
    @Override
    @Transactional
    public InvitacionCursoOut obtener(UUID actor, UUID cursoId) {
        docente(actor);
        Curso curso = cursoPropioActivo(actor, cursoId);
        long cantidadInscritos = inscripciones.countByCursoIdAndEstado(curso.getId(), InscripcionCurso.ACTIVA);
        if (!Curso.PUBLICADO.equals(curso.getEstado()) || politicaPlazos.estaFinalizadoGeneral(curso)) {
            return new InvitacionCursoOut(
                    curso.getId(),
                    curso.getNombre(),
                    politicaPlazos.estadoEfectivo(curso),
                    null,
                    null,
                    null,
                    "INACTIVA",
                    false,
                    null,
                    null,
                    0L,
                    cantidadInscritos);
        }
        InvitacionCurso vigente = invitaciones.findByCursoIdAndEstado(curso.getId(), InvitacionCurso.ACTIVA)
                .orElseGet(() -> crearNuevaInvitacion(actor, curso.getId()));
        return salida(curso, vigente, cantidadInscritos);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public InvitacionCursoOut regenerar(UUID actor, UUID cursoId) {
        docente(actor);
        Curso curso = cursoPropioActivo(actor, cursoId);
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Solo los cursos publicados pueden generar o regenerar invitaciones.");
        }
        if (politicaPlazos.estaFinalizadoGeneral(curso)) {
            throw error(HttpStatus.CONFLICT,
                    "Este curso ya finalizó su período educativo y no admite nuevas invitaciones.");
        }
        List<InvitacionCurso> activas = invitaciones.findAllByCursoIdAndEstado(curso.getId(), InvitacionCurso.ACTIVA);
        for (InvitacionCurso previa : activas) {
            previa.revocar(actor, InvitacionCurso.MOTIVO_REGENERADA);
        }
        if (!activas.isEmpty()) {
            invitaciones.saveAll(activas);
            invitaciones.flush();
        }
        InvitacionCurso nueva = crearNuevaInvitacion(actor, curso.getId());
        long cantidadInscritos = inscripciones.countByCursoIdAndEstado(curso.getId(), InscripcionCurso.ACTIVA);
        return salida(curso, nueva, cantidadInscritos);
    }

    /** {@inheritDoc} */
    @Override
    public PageDto<ParticipanteCursoOut> participantes(UUID actor, UUID cursoId, String q, String orden,
            Pageable pagina) {
        docente(actor);
        cursoPropioActivo(actor, cursoId);
        Pageable sinOrden = PageRequest.of(pagina.getPageNumber(), pagina.getPageSize());
        String filtro = limpiar(q);
        Page<ParticipanteCursoOut> resultado = "nombre".equals(orden)
                ? inscripciones.buscarParticipantesPorNombre(cursoId, filtro, sinOrden)
                : inscripciones.buscarParticipantesRecientes(cursoId, filtro, sinOrden);
        return PageDto.de(resultado);
    }

    private InvitacionCurso crearNuevaInvitacion(UUID actor, UUID cursoId) {
        for (int intento = 0; intento < MAX_REINTENTOS_CODIGO; intento++) {
            String codigo = CodigosInvitacion.generar();
            String digest = CodigosInvitacion.sha256(codigo);
            if (!invitaciones.existsByCodigoSha256(digest)) {
                return invitaciones.saveAndFlush(new InvitacionCurso(cursoId, codigo, digest, actor, null));
            }
        }
        throw error(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo generar un código único de invitación.");
    }

    private InvitacionCursoOut salida(Curso curso, InvitacionCurso invitacion, long cantidadInscritos) {
        boolean activa = invitacion.estaActiva() && Curso.PUBLICADO.equals(curso.getEstado());
        String enlace = origenBase + "/unirse/" + invitacion.getCodigo();
        return new InvitacionCursoOut(
                curso.getId(),
                curso.getNombre(),
                curso.getEstado(),
                invitacion.getId(),
                invitacion.getCodigo(),
                enlace,
                invitacion.getEstado(),
                activa,
                invitacion.getCreadoEn(),
                invitacion.getExpiraEn(),
                invitacion.getVersion(),
                cantidadInscritos);
    }

    private void docente(UUID actor) {
        boolean vigente = usuarios.findById(actor).filter(Usuario::estaActivo)
                .map(u -> u.getRoles().contains("DOCENTE")).orElse(false);
        if (!vigente) throw error(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
    }

    private Curso cursoPropioActivo(UUID actor, UUID cursoId) {
        Optional<Curso> encontrado = cursos.findById(cursoId);
        Curso curso = encontrado.orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) throw error(HttpStatus.FORBIDDEN, "Curso ajeno.");
        if (Curso.ELIMINADO.equals(curso.getEstado())) throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        return curso;
    }

    private String limpiar(String q) {
        return q == null || q.isBlank() ? "" : q.trim();
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
