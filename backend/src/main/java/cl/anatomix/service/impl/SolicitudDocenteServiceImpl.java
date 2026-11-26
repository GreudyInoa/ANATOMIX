package cl.anatomix.service.impl;

import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.SolicitudDocenteIn;
import cl.anatomix.dto.SolicitudDocenteOut;
import cl.anatomix.entity.DocumentoDocente;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.entity.PerfilDocente;
import cl.anatomix.entity.SolicitudDocente;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.DocumentoDocenteRepository;
import cl.anatomix.repository.PerfilDocenteRepository;
import cl.anatomix.repository.SolicitudDocenteRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.SolicitudDocenteService;
import cl.anatomix.validation.ComprobantePng;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class SolicitudDocenteServiceImpl implements SolicitudDocenteService {
    private static final Set<String> ORDENES = Set.of("creadoEn", "estado", "institucion");
    private static final String COMO_ESTUDIANTE = "hasAuthority('ESTUDIANTE') and #actor.toString() == authentication.name";
    private static final String COMO_ADMIN = "hasAuthority('ADMIN') and #actor.toString() == authentication.name";
    private final UsuarioRepository usuarios;
    private final SolicitudDocenteRepository solicitudes;
    private final DocumentoDocenteRepository documentos;
    private final PerfilDocenteRepository docentes;

    public SolicitudDocenteServiceImpl(UsuarioRepository usuarios, SolicitudDocenteRepository solicitudes,
            DocumentoDocenteRepository documentos, PerfilDocenteRepository docentes) {
        this.usuarios = usuarios;
        this.solicitudes = solicitudes;
        this.documentos = documentos;
        this.docentes = docentes;
    }

    /** La fila del estudiante serializa la comprobación de expediente abierto con la promoción. */
    @Override
    @Transactional
    @PreAuthorize(COMO_ESTUDIANTE)
    public SolicitudDocenteOut presentar(UUID actor, SolicitudDocenteIn datos, MultipartFile archivo) {
        Usuario estudiante = autorizar(usuarios.bloquear(actor), "ESTUDIANTE");
        if (estudiante.getRoles().contains("DOCENTE")) {
            throw conflicto("Esta cuenta ya tiene capacidad docente.");
        }
        if (solicitudes.existsBySolicitanteIdAndEstado(actor, EstadoSolicitud.PENDIENTE)) {
            throw conflicto("Ya tienes una solicitud pendiente.");
        }
        if (datos.institucion().indexOf(0) >= 0 || datos.motivo().indexOf(0) >= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Revisa la institución y el motivo.");
        }
        byte[] contenido = ComprobantePng.recodificar(archivo);
        SolicitudDocente solicitud = solicitudes.saveAndFlush(new SolicitudDocente(actor, datos.institucion(),
                datos.motivo(), datos.correoInstitucional()));
        documentos.save(new DocumentoDocente(solicitud.getId(), contenido));
        return SolicitudDocenteOut.de(solicitud);
    }

    @Override
    @PreAuthorize(COMO_ESTUDIANTE)
    public SolicitudDocenteOut ultimaPropia(UUID actor) {
        autorizar(usuarios.findById(actor), "ESTUDIANTE");
        return solicitudes.findFirstBySolicitanteIdOrderByCreadoEnDescIdDesc(actor)
                .map(SolicitudDocenteOut::de).orElseThrow(this::ausente);
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public PageDto<SolicitudDocenteOut> listar(UUID actor, EstadoSolicitud estado, String q, int page, int size,
            String sort) {
        autorizar(usuarios.findById(actor), "ADMIN");
        String texto = q.strip();
        if (page < 0 || size < 1 || size > 50 || (long) page * size > Integer.MAX_VALUE || texto.length() > 180
                || texto.indexOf(0) >= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Revisa la búsqueda o la paginación.");
        }
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !ORDENES.contains(partes[0])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden de listado inválido.");
        }
        Sort.Direction direccion = Sort.Direction.fromOptionalString(partes[1]).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dirección de orden inválida."));
        Sort orden = Sort.by(direccion, partes[0]).and(Sort.by("id"));
        var pagina = solicitudes.buscar(estado, texto, PageRequest.of(page, size, orden));
        return PageDto.de(pagina.map(SolicitudDocenteOut::de));
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public SolicitudDocenteOut detalle(UUID actor, UUID solicitudId) {
        autorizar(usuarios.findById(actor), "ADMIN");
        return solicitudes.findById(solicitudId).map(SolicitudDocenteOut::de).orElseThrow(this::ausente);
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public byte[] documento(UUID actor, UUID solicitudId) {
        autorizar(usuarios.findById(actor), "ADMIN");
        return documentos.findById(solicitudId).map(DocumentoDocente::getContenido).orElseThrow(this::ausente);
    }

    /** El bloqueo del expediente permite una decisión única. Perfil, capacidad y decisión comparten commit. */
    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public SolicitudDocenteOut decidir(UUID actor, UUID solicitudId, EstadoSolicitud estado, String motivo) {
        autorizar(usuarios.findById(actor), "ADMIN");
        SolicitudDocente solicitud = solicitudes.bloquear(solicitudId).orElseThrow(this::ausente);
        if (solicitud.getEstado() != EstadoSolicitud.PENDIENTE) {
            throw conflicto("La solicitud ya fue resuelta.");
        }
        String comentario = motivo == null || motivo.isBlank() ? null : motivo.strip();
        if (estado == null || estado == EstadoSolicitud.PENDIENTE
                || (estado != EstadoSolicitud.APROBADA && comentario == null)
                || (comentario != null && (comentario.length() > 2000 || comentario.indexOf(0) >= 0))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Revisa el motivo de la decisión.");
        }
        solicitud.resolver(estado, actor, comentario);
        if (estado == EstadoSolicitud.APROBADA) {
            Usuario estudiante = usuarios.bloquear(solicitud.getSolicitanteId()).orElseThrow(this::ausente);
            if (!estudiante.estaActivo() || !estudiante.getRoles().contains("ESTUDIANTE")
                    || estudiante.getRoles().contains("DOCENTE")) {
                throw conflicto("La cuenta no admite una aprobación docente.");
            }
            estudiante.concederRol("DOCENTE");
            docentes.save(new PerfilDocente(solicitud));
        }
        return SolicitudDocenteOut.de(solicitud);
    }

    private Usuario autorizar(Optional<Usuario> cuenta, String rol) {
        Usuario usuario = cuenta.filter(Usuario::estaActivo).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!usuario.getRoles().contains(rol)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes permiso para esta operación.");
        }
        return usuario;
    }

    private ResponseStatusException ausente() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró la solicitud.");
    }

    private ResponseStatusException conflicto(String motivo) {
        return new ResponseStatusException(HttpStatus.CONFLICT, motivo);
    }
}
