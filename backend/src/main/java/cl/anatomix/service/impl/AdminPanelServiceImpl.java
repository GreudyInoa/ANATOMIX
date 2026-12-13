package cl.anatomix.service.impl;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.config.PapeleraD18Properties;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.ArchivoPendientePurga;
import cl.anatomix.entity.AuditoriaAdmin;
import cl.anatomix.entity.AuditoriaConsolidada;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.PerfilDocente;
import cl.anatomix.entity.RecursoEducativo;
import cl.anatomix.entity.SolicitudDocente;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.entity.VideoEducativo;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.ArchivoPendientePurgaRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.IntentoPracticaCursoRepository;
import cl.anatomix.repository.AuditoriaAdminRepository;
import cl.anatomix.repository.AuditoriaConsolidadaRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.PerfilDocenteRepository;
import cl.anatomix.repository.RecursoEducativoRepository;
import cl.anatomix.repository.RecursoCursoRepository;
import cl.anatomix.repository.SolicitudDocenteRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.repository.VideoEducativoRepository;
import cl.anatomix.service.AdminPanelService;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link AdminPanelService} optimizada para consultas paginadas en PostgreSQL
 * sin cargas en memoria ni consultas N+1.
 *
 * <p>Integra la vista de solo lectura {@link AuditoriaConsolidada} ({@code v_auditoria_consolidada})
 * para {@link #resumen} y {@link #listarAuditoria}, la consulta polimórfica sobre herencia
 * {@code JOINED} en {@link RecursoEducativoRepository#buscarPapeleraAdmin} para
 * {@link #listarPapelera}, la precarga por lotes de roles ({@code buscarRolesPorUsuarioIds}) para
 * evitar avisos {@code HHH90003004} en {@link #listarUsuarios} y consultas por lotes ({@code IN})
 * para {@link #catalogo}.
 */
@Service
@Transactional(readOnly = true)
public class AdminPanelServiceImpl implements AdminPanelService {
    private static final String COMO_ADMIN = "hasAuthority('ADMIN') and #actor.toString() == authentication.name";
    private static final Set<String> ROLES_FILTRO = Set.of("ESTUDIANTE", "DOCENTE", "ADMIN");
    private static final Set<String> ESTADOS_USUARIO = Set.of("ACTIVO", "BLOQUEADO", "ELIMINADO");
    private static final Set<String> ORDENES_USUARIO = Set.of("creadoEn", "nombre", "emailNormalizado");
    private static final Set<String> ORDENES_PAPELERA = Set.of("eliminadoEn", "titulo", "actualizadoEn", "creadoEn");
    private static final Set<String> ORDENES_AUDITORIA = Set.of("ocurridoEn", "accion", "recursoTipo");

    private final UsuarioRepository usuarios;
    private final PerfilDocenteRepository perfilesDocente;
    private final SolicitudDocenteRepository solicitudes;
    private final ActividadRepository actividades;
    private final VideoEducativoRepository videos;
    private final RecursoEducativoRepository recursosEducativos;
    private final UnidadAnatomicaRepository unidades;
    private final ModeloAnatomicoRepository modelos;
    private final EstructuraAnatomicaRepository estructuras;
    private final AuditoriaAdminRepository auditoriaAdmin;
    private final AuditoriaConsolidadaRepository auditoriaConsolidada;
    private final ArchivoPendientePurgaRepository archivosPendientes;
    private final CursoActividadRepository cursosActividad;
    private final IntentoActividadRepository intentosActividad;
    private final IntentoPracticaCursoRepository intentosPractica;
    private final RecursoCursoRepository recursosCurso;
    private final EntityManager em;
    private final PapeleraD18Properties propiedadesPapelera;

    public AdminPanelServiceImpl(
            UsuarioRepository usuarios,
            PerfilDocenteRepository perfilesDocente,
            SolicitudDocenteRepository solicitudes,
            ActividadRepository actividades,
            VideoEducativoRepository videos,
            RecursoEducativoRepository recursosEducativos,
            UnidadAnatomicaRepository unidades,
            ModeloAnatomicoRepository modelos,
            EstructuraAnatomicaRepository estructuras,
            AuditoriaAdminRepository auditoriaAdmin,
            AuditoriaConsolidadaRepository auditoriaConsolidada,
            ArchivoPendientePurgaRepository archivosPendientes,
            CursoActividadRepository cursosActividad,
            IntentoActividadRepository intentosActividad,
            IntentoPracticaCursoRepository intentosPractica,
            RecursoCursoRepository recursosCurso,
            EntityManager em,
            PapeleraD18Properties propiedadesPapelera) {
        this.usuarios = usuarios;
        this.perfilesDocente = perfilesDocente;
        this.solicitudes = solicitudes;
        this.actividades = actividades;
        this.videos = videos;
        this.recursosEducativos = recursosEducativos;
        this.unidades = unidades;
        this.modelos = modelos;
        this.estructuras = estructuras;
        this.auditoriaAdmin = auditoriaAdmin;
        this.auditoriaConsolidada = auditoriaConsolidada;
        this.archivosPendientes = archivosPendientes;
        this.cursosActividad = cursosActividad;
        this.intentosActividad = intentosActividad;
        this.intentosPractica = intentosPractica;
        this.recursosCurso = recursosCurso;
        this.em = em;
        this.propiedadesPapelera = propiedadesPapelera;
    }

    /**
     * {@inheritDoc}
     *
     * <p>Obtiene la actividad reciente con {@code LIMIT 6} directo sobre {@code v_auditoria_consolidada}.
     */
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

        List<AdminDtos.AuditoriaItemOut> recientes = auditoriaConsolidada
                .buscar("", "", "", null, null, null,
                        PageRequest.of(0, 6, Sort.by(Sort.Order.desc("ocurridoEn"), Sort.Order.asc("id"))))
                .stream()
                .map(this::mapearAuditoria)
                .toList();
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

    /**
     * {@inheritDoc}
     *
     * <p>Pagina en SQL sin fetch join de colecciones y precarga roles y última solicitud por lotes
     * para mantener un número constante de consultas y evitar {@code HHH90003004}.
     */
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
        Sort orden = resolverOrden(sort, "creadoEn,desc", ORDENES_USUARIO, false);
        Page<Usuario> pagina = usuarios.buscarAdmin(texto, filtroRol, filtroEstado, PageRequest.of(page, size, orden));
        List<UUID> ids = pagina.getContent().stream().map(Usuario::getId).toList();
        Map<UUID, Set<String>> rolesPorUsuario = new HashMap<>();
        Map<UUID, SolicitudDocente> ultimaPorUsuario = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Object[] fila : usuarios.buscarRolesPorUsuarioIds(ids)) {
                rolesPorUsuario.computeIfAbsent((UUID) fila[0], k -> new HashSet<>())
                        .add((String) fila[1]);
            }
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
                    ordenarRoles(rolesPorUsuario.getOrDefault(u.getId(), Set.of())),
                    u.getEstado(),
                    u.getCreadoEn(),
                    ultima != null,
                    ultima != null ? ultima.getEstado().name() : null);
        }));
    }

    /** {@inheritDoc} */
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

    /**
     * {@inheritDoc}
     *
     * <p>Carga unidades, conteos, modelos y estructuras en consultas por lotes constantes ({@code O(1)})
     * sin incurrir en N+1 por unidad o modelo.
     */
    @Override
    @PreAuthorize(COMO_ADMIN)
    public AdminDtos.CatalogoAdminOut catalogo(UUID actor) {
        adminVigente(actor);
        List<UnidadAnatomica> todasUnidades = unidades.findAll(
                Sort.by(Sort.Order.asc("nombre"), Sort.Order.asc("id")));
        if (todasUnidades.isEmpty()) {
            return new AdminDtos.CatalogoAdminOut(List.of());
        }

        Map<UUID, Long> actPorUnidad = new HashMap<>();
        for (Object[] fila : actividades.contarGeneralesPublicadasPorUnidad()) {
            actPorUnidad.put((UUID) fila[0], ((Number) fila[1]).longValue());
        }
        Map<UUID, Long> vidPorUnidad = new HashMap<>();
        for (Object[] fila : videos.contarPublicadosPorUnidad()) {
            vidPorUnidad.put((UUID) fila[0], ((Number) fila[1]).longValue());
        }

        List<UUID> unidadIds = todasUnidades.stream().map(UnidadAnatomica::getId).toList();
        List<ModeloAnatomico> todosModelos = modelos.findByUnidadIdInOrderByVersionActivoDescIdAsc(unidadIds);
        Map<UUID, List<AdminDtos.EstructuraCatalogoOut>> estructurasPorModelo = new LinkedHashMap<>();
        if (!todosModelos.isEmpty()) {
            List<UUID> modeloIds = todosModelos.stream().map(ModeloAnatomico::getId).toList();
            for (EstructuraAnatomica e : estructuras.findByModeloIdInOrderByOrdenAscIdAsc(modeloIds)) {
                estructurasPorModelo.computeIfAbsent(e.getModeloId(), k -> new ArrayList<>())
                        .add(new AdminDtos.EstructuraCatalogoOut(
                                e.getId(), e.getMeshKey(), e.getNombre(), e.getOrden()));
            }
        }

        Map<UUID, List<AdminDtos.ModeloCatalogoOut>> modelosPorUnidad = new LinkedHashMap<>();
        for (ModeloAnatomico m : todosModelos) {
            modelosPorUnidad.computeIfAbsent(m.getUnidadId(), k -> new ArrayList<>())
                    .add(new AdminDtos.ModeloCatalogoOut(
                            m.getId(),
                            m.getVersionActivo(),
                            m.getEstado(),
                            m.getAutor(),
                            m.getLicencia(),
                            estructurasPorModelo.getOrDefault(m.getId(), List.of())));
        }

        List<AdminDtos.UnidadCatalogoOut> salida = todasUnidades.stream()
                .map(u -> new AdminDtos.UnidadCatalogoOut(
                        u.getId(),
                        u.getNombre(),
                        u.getSlug(),
                        u.getEstado(),
                        actPorUnidad.getOrDefault(u.getId(), 0L),
                        vidPorUnidad.getOrDefault(u.getId(), 0L),
                        modelosPorUnidad.getOrDefault(u.getId(), List.of())))
                .toList();
        return new AdminDtos.CatalogoAdminOut(salida);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Aplica paginación polimórfica directa en PostgreSQL mediante
     * {@link RecursoEducativoRepository#buscarPapeleraAdmin} y resuelve nombres de unidades y actores por lotes.
     */
    @Override
    @PreAuthorize(COMO_ADMIN)
    public PageDto<AdminDtos.PapeleraItemOut> listarPapelera(
            UUID actor, String tipo, String q, int page, int size, String sort) {
        adminVigente(actor);
        if (page < 0 || size < 1 || size > 50) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa la paginación solicitada.");
        }
        String filtroTipo = tipo == null ? "" : tipo.trim().toUpperCase(Locale.ROOT);
        if (!filtroTipo.isEmpty() && !Set.of("ACTIVIDAD_GENERAL", "VIDEO_GENERAL").contains(filtroTipo)) {
            throw error(HttpStatus.BAD_REQUEST, "Tipo de recurso inválido.");
        }
        String texto = limpiarTexto(q, 160);
        boolean proximosAVencer = "vencimiento,asc".equals(sort);
        Sort orden = proximosAVencer ? Sort.unsorted()
                : resolverOrden(sort, "eliminadoEn,desc", ORDENES_PAPELERA, true);

        Page<RecursoEducativo> pagina = proximosAVencer
                ? recursosEducativos.buscarPapeleraAdminProximosAVencer(
                        filtroTipo, texto, PageRequest.of(page, size))
                : recursosEducativos.buscarPapeleraAdmin(
                        filtroTipo, texto, PageRequest.of(page, size, orden));
        List<RecursoEducativo> contenido = pagina.getContent();
        if (contenido.isEmpty()) {
            return PageDto.de(pagina.map(r -> null));
        }

        Set<UUID> unidadIds = new HashSet<>();
        Set<UUID> actorIds = new HashSet<>();
        for (RecursoEducativo r : contenido) {
            UUID unidadId = r.getUnidadId();
            if (unidadId != null) unidadIds.add(unidadId);
            if (r.getEliminadoPor() != null) actorIds.add(r.getEliminadoPor());
        }

        Map<UUID, String> unidadNombre = unidadIds.isEmpty() ? Map.of()
                : unidades.findAllById(unidadIds).stream()
                        .collect(Collectors.toMap(UnidadAnatomica::getId, UnidadAnatomica::getNombre));
        Map<UUID, String> actorNombre = actorIds.isEmpty() ? Map.of()
                : usuarios.findAllByIdIn(actorIds).stream()
                        .collect(Collectors.toMap(Usuario::getId, Usuario::getNombre));

        return PageDto.de(pagina.map(r -> {
            boolean esVideo = r instanceof VideoEducativo;
            UUID unidadId = r.getUnidadId();
            return new AdminDtos.PapeleraItemOut(
                    r.getId(),
                    esVideo ? "VIDEO_GENERAL" : "ACTIVIDAD_GENERAL",
                    r.getTitulo(),
                    r.getEstado(),
                    unidadNombre.getOrDefault(unidadId, "Modelo no disponible"),
                    r.getEliminadoEn(),
                    r.getEliminadoPor() != null ? actorNombre.get(r.getEliminadoPor()) : null,
                    r.getVersion(),
                    esVideo && r.getEliminadoEn() != null
                            ? r.getEliminadoEn().plus(propiedadesPapelera.retencionAdminVideo()) : null);
        }));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Ejecuta la restauración y el registro en {@link AuditoriaAdmin} en una sola transacción de escritura.
     */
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

    /**
     * {@inheritDoc}
     *
     * <p>Delega el filtrado dinámico y la paginación SQL a {@link AuditoriaConsolidadaRepository#buscar}.
     */
    @Override
    @PreAuthorize(COMO_ADMIN)
    public PageDto<AdminDtos.AuditoriaItemOut> listarAuditoria(UUID actor, String q, String accion, String recursoTipo,
            UUID actorFiltro, Instant desde, Instant hasta, int page, int size, String sort) {
        adminVigente(actor);
        if (page < 0 || size < 1 || size > 50) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa la paginación solicitada.");
        }
        String texto = limpiarTexto(q, 160).toLowerCase(Locale.ROOT);
        String filtroAccion = accion == null ? "" : accion.trim().toUpperCase(Locale.ROOT);
        String filtroTipo = recursoTipo == null ? "" : recursoTipo.trim().toUpperCase(Locale.ROOT);
        Sort orden = resolverOrden(sort, "ocurridoEn,desc", ORDENES_AUDITORIA, false);

        Page<AuditoriaConsolidada> pagina = auditoriaConsolidada.buscar(
                texto, filtroAccion, filtroTipo, actorFiltro, desde, hasta, PageRequest.of(page, size, orden));
        return PageDto.de(pagina.map(this::mapearAuditoria));
    }

    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public void eliminarPapeleraDefinitivamente(UUID actor, String tipo, UUID recursoId, long version) {
        adminVigente(actor);
        String tipoNormalizado = tipo == null ? "" : tipo.trim().toUpperCase(Locale.ROOT);
        if ("ACTIVIDAD_GENERAL".equals(tipoNormalizado)) {
            Actividad actividad = actividades.findById(recursoId)
                    .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Actividad no encontrada."));
            if (!Actividad.ORIGEN_ADMIN.equals(actividad.getOrigen())
                    || !Actividad.MODO_PUBLICA.equals(actividad.getModo()) || actividad.getCursoId() != null) {
                throw error(HttpStatus.FORBIDDEN, "No puedes eliminar recursos privados de docentes o cursos.");
            }
            validarPapeleraYVersion(actividad, version);
            if (intentosActividad.existsByActividadId(recursoId)
                    || intentosPractica.countRespuestasPorActividad(recursoId) > 0
                    || cursosActividad.countTodosLosCursosPorActividad(recursoId) > 0) {
                throw error(HttpStatus.CONFLICT,
                        "La actividad conserva asociaciones o historial académico y no puede eliminarse definitivamente.");
            }
            String titulo = actividad.getTitulo();
            em.flush();
            em.clear();
            int eliminados = em.createNativeQuery("DELETE FROM recurso_educativo WHERE id = :id AND version = :version AND estado = 'ELIMINADA'")
                    .setParameter("id", recursoId).setParameter("version", version).executeUpdate();
            if (eliminados != 1) throw error(HttpStatus.CONFLICT, "La actividad cambió; actualiza la papelera.");
            auditoriaAdmin.save(AuditoriaAdmin.porActor(actor, "ACTIVIDAD_PURGADA", "ACTIVIDAD_GENERAL",
                    recursoId, titulo, Actividad.ESTADO_ELIMINADA, "PURGADO",
                    "Eliminación permanente desde papelera; sin historial ni asociaciones académicas."));
            return;
        }
        if ("VIDEO_GENERAL".equals(tipoNormalizado)) {
            VideoEducativo video = videos.findById(recursoId)
                    .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Video educativo no encontrado."));
            validarPapeleraYVersion(video, version);
            if (video.getRutaPrivada() != null
                    && videos.countByRutaPrivadaAndIdNot(video.getRutaPrivada(), recursoId) == 0
                    && recursosCurso.countByRutaPrivada(video.getRutaPrivada()) == 0) {
                archivosPendientes.saveAndFlush(new ArchivoPendientePurga(recursoId, video.getRutaPrivada()));
            }
            String titulo = video.getTitulo();
            em.flush();
            em.clear();
            int eliminados = em.createNativeQuery("DELETE FROM recurso_educativo WHERE id = :id AND version = :version AND estado = 'ELIMINADA'")
                    .setParameter("id", recursoId).setParameter("version", version).executeUpdate();
            if (eliminados != 1) throw error(HttpStatus.CONFLICT, "El video cambió; actualiza la papelera.");
            auditoriaAdmin.save(AuditoriaAdmin.porActor(actor, "VIDEO_PURGADO", "VIDEO_GENERAL",
                    recursoId, titulo, VideoEducativo.ESTADO_ELIMINADA, "PURGADO",
                    "Eliminación permanente desde papelera; archivo privado encolado para limpieza."));
            return;
        }
        throw error(HttpStatus.BAD_REQUEST, "Tipo de recurso no admitido en la papelera administrativa.");
    }

    private void validarPapeleraYVersion(RecursoEducativo recurso, long version) {
        if (!"ELIMINADA".equals(recurso.getEstado())) {
            throw error(HttpStatus.CONFLICT, "El recurso no está en la papelera.");
        }
        if (recurso.getVersion() != version) {
            throw error(HttpStatus.CONFLICT, "El recurso cambió; actualiza la papelera.");
        }
    }

    private AdminDtos.AuditoriaItemOut mapearAuditoria(AuditoriaConsolidada item) {
        if ("PAPELERA_CURSO".equals(item.getRecursoTipo())) {
            return new AdminDtos.AuditoriaItemOut(
                    item.getId(), item.getOcurridoEn(), null, null, "Sistema",
                    item.getAccion(), item.getRecursoTipo(), null, "Curso docente",
                    null, item.getEstadoNuevo(), null, item.getFuente());
        }
        return new AdminDtos.AuditoriaItemOut(
                item.getId(),
                item.getOcurridoEn(),
                item.getActorId(),
                item.getActorNombre(),
                item.getActorSistema(),
                item.getAccion(),
                item.getRecursoTipo(),
                item.getRecursoId(),
                item.getRecursoNombre(),
                item.getEstadoAnterior(),
                item.getEstadoNuevo(),
                item.getObservacion(),
                item.getFuente());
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

    private Sort resolverOrden(String sort, String defecto, Set<String> camposPermitidos, boolean nullsLastFecha) {
        String valor = sort == null || sort.isBlank() ? defecto : sort;
        String[] partes = valor.split(",", -1);
        if (partes.length != 2 || !camposPermitidos.contains(partes[0])) {
            throw error(HttpStatus.BAD_REQUEST, "Orden de listado inválido.");
        }
        Sort.Direction direccion = Sort.Direction.fromOptionalString(partes[1])
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "Dirección de orden inválida."));
        Sort.Order principal = new Sort.Order(direccion, partes[0]);
        if (nullsLastFecha && "eliminadoEn".equals(partes[0])) {
            principal = principal.nullsLast();
        }
        return Sort.by(principal, Sort.Order.asc("id"));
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
