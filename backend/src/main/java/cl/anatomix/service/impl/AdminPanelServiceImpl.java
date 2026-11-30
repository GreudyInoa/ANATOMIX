package cl.anatomix.service.impl;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.AuditoriaAdmin;
import cl.anatomix.entity.AuditoriaPapeleraCurso;
import cl.anatomix.entity.AuditoriaRecuperacionAdmin;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.PerfilDocente;
import cl.anatomix.entity.SolicitudDocente;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.entity.VideoEducativo;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.AuditoriaAdminRepository;
import cl.anatomix.repository.AuditoriaPapeleraCursoRepository;
import cl.anatomix.repository.AuditoriaRecuperacionAdminRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.PerfilDocenteRepository;
import cl.anatomix.repository.SolicitudDocenteRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.repository.VideoEducativoRepository;
import cl.anatomix.service.AdminPanelService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class AdminPanelServiceImpl implements AdminPanelService {
    private static final String COMO_ADMIN = "hasAuthority('ADMIN') and #actor.toString() == authentication.name";
    private static final Set<String> ROLES_FILTRO = Set.of("ESTUDIANTE", "DOCENTE", "ADMIN");
    private static final Set<String> ESTADOS_USUARIO = Set.of("ACTIVO", "BLOQUEADO", "ELIMINADO");
    private static final Set<String> ORDENES_USUARIO = Set.of("creadoEn", "nombre", "emailNormalizado");

    private final UsuarioRepository usuarios;
    private final PerfilDocenteRepository perfilesDocente;
    private final SolicitudDocenteRepository solicitudes;
    private final ActividadRepository actividades;
    private final VideoEducativoRepository videos;
    private final UnidadAnatomicaRepository unidades;
    private final ModeloAnatomicoRepository modelos;
    private final EstructuraAnatomicaRepository estructuras;
    private final AuditoriaAdminRepository auditoriaAdmin;
    private final AuditoriaRecuperacionAdminRepository auditoriaRecuperacion;
    private final AuditoriaPapeleraCursoRepository auditoriaPapeleraCurso;

    public AdminPanelServiceImpl(
            UsuarioRepository usuarios,
            PerfilDocenteRepository perfilesDocente,
            SolicitudDocenteRepository solicitudes,
            ActividadRepository actividades,
            VideoEducativoRepository videos,
            UnidadAnatomicaRepository unidades,
            ModeloAnatomicoRepository modelos,
            EstructuraAnatomicaRepository estructuras,
            AuditoriaAdminRepository auditoriaAdmin,
            AuditoriaRecuperacionAdminRepository auditoriaRecuperacion,
            AuditoriaPapeleraCursoRepository auditoriaPapeleraCurso) {
        this.usuarios = usuarios;
        this.perfilesDocente = perfilesDocente;
        this.solicitudes = solicitudes;
        this.actividades = actividades;
        this.videos = videos;
        this.unidades = unidades;
        this.modelos = modelos;
        this.estructuras = estructuras;
        this.auditoriaAdmin = auditoriaAdmin;
        this.auditoriaRecuperacion = auditoriaRecuperacion;
        this.auditoriaPapeleraCurso = auditoriaPapeleraCurso;
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public AdminDtos.ResumenPanelOut resumen(UUID actor) {
        adminVigente(actor);
        long totalUsuarios = usuarios.contarTodos();
        long docentesVigentes = usuarios.contarDocentesVigentes();
        long solPendientes = solicitudes.countByEstado(EstadoSolicitud.PENDIENTE);
        long solAprobadas = solicitudes.countByEstado(EstadoSolicitud.APROBADA);
        long solCorreccion = solicitudes.countByEstado(EstadoSolicitud.CORRECCION_SOLICITADA);
        long solRechazadas = solicitudes.countByEstado(EstadoSolicitud.RECHAZADA);
        long actPublicadas = actividades.countByOrigenAndModoAndEstado(
                Actividad.ORIGEN_ADMIN, Actividad.MODO_PUBLICA, Actividad.ESTADO_PUBLICADA);
        long actTotal = actividades.countByOrigenAndModoAndEstadoNot(
                Actividad.ORIGEN_ADMIN, Actividad.MODO_PUBLICA, Actividad.ESTADO_ELIMINADA);
        long actPapelera = actividades.countByOrigenAndModoAndEstado(
                Actividad.ORIGEN_ADMIN, Actividad.MODO_PUBLICA, Actividad.ESTADO_ELIMINADA);
        long vidPublicados = videos.countByEstado(VideoEducativo.ESTADO_PUBLICADA);
        long vidTotal = videos.countByEstadoNot(VideoEducativo.ESTADO_ELIMINADA);
        long vidPapelera = videos.countByEstado(VideoEducativo.ESTADO_ELIMINADA);

        List<AdminDtos.AuditoriaItemOut> recientes = consolidarAuditoria().stream().limit(6).toList();
        return new AdminDtos.ResumenPanelOut(
                totalUsuarios,
                docentesVigentes,
                solPendientes,
                solAprobadas,
                solCorreccion,
                solRechazadas,
                actPublicadas,
                actTotal,
                vidPublicados,
                vidTotal,
                actPapelera + vidPapelera,
                recientes);
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public PageDto<AdminDtos.UsuarioItemOut> listarUsuarios(UUID actor, String q, String rol, String estado,
            int page, int size, String sort) {
        adminVigente(actor);
        String texto = limpiarTexto(q, 160);
        String filtroRol = rol == null ? "" : rol.trim().toUpperCase(Locale.ROOT);
        if (!filtroRol.isEmpty() && !ROLES_FILTRO.contains(filtroRol)) {
            throw error(HttpStatus.BAD_REQUEST, "Rol de filtro inválido.");
        }
        String filtroEstado = estado == null ? "" : estado.trim().toUpperCase(Locale.ROOT);
        if (!filtroEstado.isEmpty() && !ESTADOS_USUARIO.contains(filtroEstado)) {
            throw error(HttpStatus.BAD_REQUEST, "Estado de filtro inválido.");
        }
        if (page < 0 || size < 1 || size > 50) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa la paginación solicitada.");
        }
        Sort orden = resolverOrdenUsuario(sort);
        Page<Usuario> pagina = usuarios.buscarAdmin(texto, filtroRol, filtroEstado, PageRequest.of(page, size, orden));
        List<UUID> ids = pagina.getContent().stream().map(Usuario::getId).toList();
        Map<UUID, SolicitudDocente> ultimaPorUsuario = new HashMap<>();
        if (!ids.isEmpty()) {
            for (SolicitudDocente s : solicitudes.findBySolicitanteIdInOrderByCreadoEnDescIdDesc(ids)) {
                ultimaPorUsuario.putIfAbsent(s.getSolicitanteId(), s);
            }
        }
        return PageDto.de(pagina.map(u -> {
            SolicitudDocente ultima = ultimaPorUsuario.get(u.getId());
            return new AdminDtos.UsuarioItemOut(
                    u.getId(),
                    u.getNombre(),
                    u.getEmailNormalizado(),
                    ordenarRoles(u.getRoles()),
                    u.getEstado(),
                    u.getCreadoEn(),
                    ultima != null,
                    ultima != null ? ultima.getEstado().name() : null);
        }));
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public AdminDtos.UsuarioDetalleOut detalleUsuario(UUID actor, UUID usuarioId) {
        adminVigente(actor);
        Usuario usuario = usuarios.findById(usuarioId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Usuario no encontrado."));
        PerfilDocente perfil = perfilesDocente.findById(usuarioId).orElse(null);
        List<AdminDtos.SolicitudResumenOut> historial = solicitudes
                .findBySolicitanteIdOrderByCreadoEnDescIdDesc(usuarioId)
                .stream()
                .map(s -> new AdminDtos.SolicitudResumenOut(
                        s.getId(),
                        s.getInstitucion(),
                        s.getCorreoInstitucional(),
                        s.getEstado().name(),
                        s.getCreadoEn(),
                        s.getDecididoEn(),
                        s.getMotivoDecision()))
                .toList();
        return new AdminDtos.UsuarioDetalleOut(
                usuario.getId(),
                usuario.getNombre(),
                usuario.getEmailNormalizado(),
                ordenarRoles(usuario.getRoles()),
                usuario.getEstado(),
                usuario.getCreadoEn(),
                perfil != null ? perfil.getInstitucion() : null,
                perfil != null ? perfil.getAprobadoEn() : null,
                historial);
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public AdminDtos.CatalogoAdminOut catalogo(UUID actor) {
        adminVigente(actor);
        List<UnidadAnatomica> todasUnidades = unidades.findAll(Sort.by(Sort.Direction.ASC, "nombre"));
        Map<UUID, Long> actPorUnidad = new HashMap<>();
        for (Object[] fila : actividades.contarGeneralesPublicadasPorUnidad()) {
            actPorUnidad.put((UUID) fila[0], ((Number) fila[1]).longValue());
        }
        Map<UUID, Long> vidPorUnidad = new HashMap<>();
        for (Object[] fila : videos.contarPublicadosPorUnidad()) {
            vidPorUnidad.put((UUID) fila[0], ((Number) fila[1]).longValue());
        }

        List<AdminDtos.UnidadCatalogoOut> salida = todasUnidades.stream().map(u -> {
            List<AdminDtos.ModeloCatalogoOut> listaModelos = modelos
                    .findByUnidadIdOrderByVersionActivoDesc(u.getId())
                    .stream()
                    .map(m -> new AdminDtos.ModeloCatalogoOut(
                            m.getId(),
                            m.getVersionActivo(),
                            m.getEstado(),
                            m.getAutor(),
                            m.getLicencia(),
                            estructuras.findByModeloIdOrderByOrdenAsc(m.getId()).stream()
                                    .map(e -> new AdminDtos.EstructuraCatalogoOut(
                                            e.getId(), e.getMeshKey(), e.getNombre(), e.getOrden()))
                                    .toList()))
                    .toList();
            return new AdminDtos.UnidadCatalogoOut(
                    u.getId(),
                    u.getNombre(),
                    u.getSlug(),
                    u.getEstado(),
                    actPorUnidad.getOrDefault(u.getId(), 0L),
                    vidPorUnidad.getOrDefault(u.getId(), 0L),
                    listaModelos);
        }).toList();
        return new AdminDtos.CatalogoAdminOut(salida);
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public PageDto<AdminDtos.PapeleraItemOut> listarPapelera(UUID actor, String tipo, String q, int page, int size) {
        adminVigente(actor);
        if (page < 0 || size < 1 || size > 50) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa la paginación solicitada.");
        }
        String filtroTipo = tipo == null ? "" : tipo.trim().toUpperCase(Locale.ROOT);
        if (!filtroTipo.isEmpty() && !Set.of("ACTIVIDAD_GENERAL", "VIDEO_GENERAL").contains(filtroTipo)) {
            throw error(HttpStatus.BAD_REQUEST, "Tipo de recurso inválido.");
        }
        String texto = limpiarTexto(q, 160).toLowerCase(Locale.ROOT);

        List<Actividad> actEliminadas = filtroTipo.isEmpty() || "ACTIVIDAD_GENERAL".equals(filtroTipo)
                ? actividades.findByOrigenAndModoAndEstadoOrderByEliminadoEnDesc(
                        Actividad.ORIGEN_ADMIN, Actividad.MODO_PUBLICA, Actividad.ESTADO_ELIMINADA)
                : List.of();
        List<VideoEducativo> vidEliminados = filtroTipo.isEmpty() || "VIDEO_GENERAL".equals(filtroTipo)
                ? videos.findByEstadoOrderByEliminadoEnDesc(VideoEducativo.ESTADO_ELIMINADA)
                : List.of();

        Set<UUID> unidadIds = new HashSet<>();
        Set<UUID> actorIds = new HashSet<>();
        actEliminadas.forEach(a -> {
            if (a.getUnidadId() != null) unidadIds.add(a.getUnidadId());
            if (a.getEliminadoPor() != null) actorIds.add(a.getEliminadoPor());
        });
        vidEliminados.forEach(v -> {
            if (v.getUnidadId() != null) unidadIds.add(v.getUnidadId());
            if (v.getEliminadoPor() != null) actorIds.add(v.getEliminadoPor());
        });

        Map<UUID, String> unidadNombre = unidadIds.isEmpty() ? Map.of()
                : unidades.findAllById(unidadIds).stream()
                        .collect(Collectors.toMap(UnidadAnatomica::getId, UnidadAnatomica::getNombre));
        Map<UUID, String> actorNombre = actorIds.isEmpty() ? Map.of()
                : usuarios.findAllByIdIn(actorIds).stream()
                        .collect(Collectors.toMap(Usuario::getId, Usuario::getNombre));

        List<AdminDtos.PapeleraItemOut> todos = new ArrayList<>();
        for (Actividad a : actEliminadas) {
            if (!texto.isEmpty() && !a.getTitulo().toLowerCase(Locale.ROOT).contains(texto)) continue;
            todos.add(new AdminDtos.PapeleraItemOut(
                    a.getId(),
                    "ACTIVIDAD_GENERAL",
                    a.getTitulo(),
                    a.getEstado(),
                    unidadNombre.getOrDefault(a.getUnidadId(), "Ojo humano"),
                    a.getEliminadoEn(),
                    a.getEliminadoPor() != null ? actorNombre.get(a.getEliminadoPor()) : null,
                    a.getVersion()));
        }
        for (VideoEducativo v : vidEliminados) {
            if (!texto.isEmpty() && !v.getTitulo().toLowerCase(Locale.ROOT).contains(texto)) continue;
            todos.add(new AdminDtos.PapeleraItemOut(
                    v.getId(),
                    "VIDEO_GENERAL",
                    v.getTitulo(),
                    v.getEstado(),
                    unidadNombre.getOrDefault(v.getUnidadId(), "Unidad anatómica"),
                    v.getEliminadoEn(),
                    v.getEliminadoPor() != null ? actorNombre.get(v.getEliminadoPor()) : null,
                    v.getVersion()));
        }

        todos.sort(Comparator.comparing(
                AdminDtos.PapeleraItemOut::eliminadoEn,
                Comparator.nullsLast(Comparator.reverseOrder())));
        return paginarMemoria(todos, page, size);
    }

    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public AdminDtos.RestauradoOut restaurarPapelera(UUID actor, String tipo, UUID recursoId) {
        adminVigente(actor);
        String tipoNorm = tipo == null ? "" : tipo.trim().toUpperCase(Locale.ROOT);
        if ("ACTIVIDAD_GENERAL".equals(tipoNorm)) {
            Actividad actividad = actividades.findById(recursoId)
                    .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Actividad no encontrada."));
            if (!Actividad.ORIGEN_ADMIN.equals(actividad.getOrigen())
                    || !Actividad.MODO_PUBLICA.equals(actividad.getModo())
                    || actividad.getCursoId() != null) {
                throw error(HttpStatus.FORBIDDEN, "No tienes permiso para restaurar recursos privados de docentes o cursos.");
            }
            if (!Actividad.ESTADO_ELIMINADA.equals(actividad.getEstado())) {
                throw error(HttpStatus.CONFLICT, "La actividad no se encuentra en la papelera.");
            }
            if (actividades.existeTituloGeneralActivo(actividad.getTitulo(), actividad.getId())) {
                throw error(HttpStatus.CONFLICT,
                        "Ya existe otra actividad general activa con el mismo título. Renómbrala antes de restaurar.");
            }
            actividad.restaurarABorrador(actor);
            Actividad guardada = actividades.saveAndFlush(actividad);
            auditoriaAdmin.save(AuditoriaAdmin.porActor(
                    actor, "ACTIVIDAD_RECUPERADA", "ACTIVIDAD_GENERAL", guardada.getId(),
                    guardada.getTitulo(), Actividad.ESTADO_ELIMINADA, Actividad.ESTADO_BORRADOR,
                    "Recuperada desde papelera en estado borrador."));
            return new AdminDtos.RestauradoOut(guardada.getId(), "ACTIVIDAD_GENERAL", guardada.getEstado(), guardada.getVersion());
        }
        if ("VIDEO_GENERAL".equals(tipoNorm)) {
            VideoEducativo video = videos.findById(recursoId)
                    .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Video educativo no encontrado."));
            if (!VideoEducativo.ESTADO_ELIMINADA.equals(video.getEstado())) {
                throw error(HttpStatus.CONFLICT, "El video no se encuentra en la papelera.");
            }
            if (videos.existeTituloActivo(video.getTitulo(), video.getId())) {
                throw error(HttpStatus.CONFLICT,
                        "Ya existe otro video educativo activo con el mismo título. Renómbralo antes de restaurar.");
            }
            video.restaurarABorrador(actor);
            VideoEducativo guardado = videos.saveAndFlush(video);
            auditoriaAdmin.save(AuditoriaAdmin.porActor(
                    actor, "VIDEO_RECUPERADO", "VIDEO_GENERAL", guardado.getId(),
                    guardado.getTitulo(), VideoEducativo.ESTADO_ELIMINADA, VideoEducativo.ESTADO_BORRADOR,
                    "Recuperado desde papelera en estado borrador."));
            return new AdminDtos.RestauradoOut(guardado.getId(), "VIDEO_GENERAL", guardado.getEstado(), guardado.getVersion());
        }
        throw error(HttpStatus.BAD_REQUEST, "Tipo de recurso no admitido en la papelera administrativa.");
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public PageDto<AdminDtos.AuditoriaItemOut> listarAuditoria(UUID actor, String q, String accion, String recursoTipo,
            UUID actorFiltro, Instant desde, Instant hasta, int page, int size) {
        adminVigente(actor);
        if (page < 0 || size < 1 || size > 50) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa la paginación solicitada.");
        }
        String texto = limpiarTexto(q, 160).toLowerCase(Locale.ROOT);
        String filtroAccion = accion == null ? "" : accion.trim().toUpperCase(Locale.ROOT);
        String filtroTipo = recursoTipo == null ? "" : recursoTipo.trim().toUpperCase(Locale.ROOT);

        List<AdminDtos.AuditoriaItemOut> filtrados = consolidarAuditoria().stream()
                .filter(item -> filtroAccion.isEmpty() || filtroAccion.equalsIgnoreCase(item.accion()))
                .filter(item -> filtroTipo.isEmpty() || filtroTipo.equalsIgnoreCase(item.recursoTipo()))
                .filter(item -> actorFiltro == null || Objects.equals(actorFiltro, item.actorId()))
                .filter(item -> desde == null || !item.ocurridoEn().isBefore(desde))
                .filter(item -> hasta == null || !item.ocurridoEn().isAfter(hasta))
                .filter(item -> texto.isEmpty() || coincideAuditoria(item, texto))
                .toList();
        return paginarMemoria(filtrados, page, size);
    }

    private List<AdminDtos.AuditoriaItemOut> consolidarAuditoria() {
        List<AuditoriaAdmin> regsAdmin = auditoriaAdmin.findAllByOrderByOcurridoEnDescIdAsc();
        List<SolicitudDocente> decisiones = solicitudes.findByDecididoEnIsNotNullOrderByDecididoEnDesc();
        List<AuditoriaRecuperacionAdmin> recuperaciones = auditoriaRecuperacion.findAllByOrderByRecuperadoEnDesc();
        List<AuditoriaPapeleraCurso> papeleraCursos = auditoriaPapeleraCurso.findAllByOrderByOcurridoEnDescIdAsc();

        Set<UUID> solicitudesYaEnAudit = regsAdmin.stream()
                .filter(r -> "SOLICITUD_DOCENTE".equals(r.getRecursoTipo()) && r.getRecursoId() != null)
                .map(AuditoriaAdmin::getRecursoId)
                .collect(Collectors.toSet());

        Set<UUID> usuarioIds = new HashSet<>();
        regsAdmin.forEach(r -> { if (r.getActorUsuarioId() != null) usuarioIds.add(r.getActorUsuarioId()); });
        decisiones.forEach(s -> {
            usuarioIds.add(s.getSolicitanteId());
            if (s.getDecididoPor() != null) usuarioIds.add(s.getDecididoPor());
        });
        recuperaciones.forEach(r -> usuarioIds.add(r.getUsuarioId()));
        papeleraCursos.forEach(p -> { if (p.getActorUsuarioId() != null) usuarioIds.add(p.getActorUsuarioId()); });

        Map<UUID, Usuario> mapaUsuarios = usuarioIds.isEmpty() ? Map.of()
                : usuarios.findAllByIdIn(usuarioIds).stream()
                        .collect(Collectors.toMap(Usuario::getId, Function.identity()));

        List<AdminDtos.AuditoriaItemOut> lista = new ArrayList<>();
        for (AuditoriaAdmin r : regsAdmin) {
            Usuario actor = r.getActorUsuarioId() != null ? mapaUsuarios.get(r.getActorUsuarioId()) : null;
            lista.add(new AdminDtos.AuditoriaItemOut(
                    r.getId(),
                    r.getOcurridoEn(),
                    r.getActorUsuarioId(),
                    actor != null ? actor.getNombre() : null,
                    r.getActorSistema(),
                    r.getAccion(),
                    r.getRecursoTipo(),
                    r.getRecursoId(),
                    r.getRecursoNombre(),
                    r.getEstadoAnterior(),
                    r.getEstadoNuevo(),
                    r.getObservacion(),
                    "AUDITORIA_ADMIN"));
        }

        for (SolicitudDocente s : decisiones) {
            if (solicitudesYaEnAudit.contains(s.getId())) continue;
            Usuario revisor = s.getDecididoPor() != null ? mapaUsuarios.get(s.getDecididoPor()) : null;
            Usuario solicitante = mapaUsuarios.get(s.getSolicitanteId());
            String accion = switch (s.getEstado()) {
                case APROBADA -> "SOLICITUD_APROBADA";
                case RECHAZADA -> "SOLICITUD_RECHAZADA";
                case CORRECCION_SOLICITADA -> "SOLICITUD_CORRECCION";
                default -> "SOLICITUD_DECISION";
            };
            String nombreRecurso = solicitante != null
                    ? solicitante.getNombre() + " · " + s.getInstitucion()
                    : s.getInstitucion();
            lista.add(new AdminDtos.AuditoriaItemOut(
                    s.getId(),
                    s.getDecididoEn(),
                    s.getDecididoPor(),
                    revisor != null ? revisor.getNombre() : null,
                    null,
                    accion,
                    "SOLICITUD_DOCENTE",
                    s.getId(),
                    nombreRecurso,
                    EstadoSolicitud.PENDIENTE.name(),
                    s.getEstado().name(),
                    s.getMotivoDecision(),
                    "SOLICITUD_DOCENTE"));
        }

        for (AuditoriaRecuperacionAdmin r : recuperaciones) {
            Usuario afectado = mapaUsuarios.get(r.getUsuarioId());
            lista.add(new AdminDtos.AuditoriaItemOut(
                    r.getId(),
                    r.getRecuperadoEn(),
                    r.getUsuarioId(),
                    afectado != null ? afectado.getNombre() : null,
                    "CLI local (" + r.getOperador() + ")",
                    "RECUPERACION_ADMIN",
                    "CUENTA_ADMIN",
                    r.getUsuarioId(),
                    afectado != null ? afectado.getEmailNormalizado() : "Cuenta administrativa",
                    null,
                    "SESIONES_ROTADAS",
                    "Recuperación local ejecutada por operador autorizado.",
                    "AUDITORIA_RECUPERACION"));
        }

        for (AuditoriaPapeleraCurso p : papeleraCursos) {
            Usuario actor = p.getActorUsuarioId() != null ? mapaUsuarios.get(p.getActorUsuarioId()) : null;
            lista.add(new AdminDtos.AuditoriaItemOut(
                    p.getId(),
                    p.getOcurridoEn(),
                    p.getActorUsuarioId(),
                    actor != null ? actor.getNombre() : null,
                    p.getActorSistema(),
                    p.getAccion(),
                    "PAPELERA_CURSO",
                    p.getCursoId(),
                    p.getCursoNombre(),
                    null,
                    p.getAccion(),
                    p.getDetalle(),
                    "AUDITORIA_PAPELERA_CURSO"));
        }

        lista.sort(Comparator.comparing(
                AdminDtos.AuditoriaItemOut::ocurridoEn,
                Comparator.nullsLast(Comparator.reverseOrder())));
        return lista;
    }

    private boolean coincideAuditoria(AdminDtos.AuditoriaItemOut item, String texto) {
        return contiene(item.actorNombre(), texto)
                || contiene(item.actorSistema(), texto)
                || contiene(item.accion(), texto)
                || contiene(item.recursoTipo(), texto)
                || contiene(item.recursoNombre(), texto)
                || contiene(item.observacion(), texto);
    }

    private boolean contiene(String valor, String texto) {
        return valor != null && valor.toLowerCase(Locale.ROOT).contains(texto);
    }

    private <T> PageDto<T> paginarMemoria(List<T> items, int page, int size) {
        long total = items.size();
        int totalPages = total == 0 ? 0 : (int) Math.ceil((double) total / size);
        int desde = page * size;
        if (desde >= items.size()) {
            return new PageDto<>(List.of(), page, size, total, totalPages);
        }
        int hasta = Math.min(desde + size, items.size());
        return new PageDto<>(items.subList(desde, hasta), page, size, total, totalPages);
    }

    private List<String> ordenarRoles(Set<String> roles) {
        List<String> orden = List.of("ADMIN", "DOCENTE", "ESTUDIANTE");
        return roles.stream()
                .sorted(Comparator.comparingInt(r -> {
                    int idx = orden.indexOf(r);
                    return idx >= 0 ? idx : 99;
                }))
                .toList();
    }

    private Sort resolverOrdenUsuario(String sort) {
        String valor = sort == null || sort.isBlank() ? "creadoEn,desc" : sort;
        String[] partes = valor.split(",", -1);
        if (partes.length != 2 || !ORDENES_USUARIO.contains(partes[0])) {
            throw error(HttpStatus.BAD_REQUEST, "Orden de listado inválido.");
        }
        Sort.Direction direccion = Sort.Direction.fromOptionalString(partes[1])
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "Dirección de orden inválida."));
        return Sort.by(direccion, partes[0]).and(Sort.by("id"));
    }

    private void adminVigente(UUID actor) {
        Usuario usuario = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!usuario.getRoles().contains("ADMIN")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere acceso administrativo vigente.");
        }
    }

    private String limpiarTexto(String q, int max) {
        if (q == null || q.isBlank()) return "";
        String limpio = q.trim();
        if (limpio.length() > max || limpio.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa el texto de búsqueda.");
        }
        return limpio;
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
