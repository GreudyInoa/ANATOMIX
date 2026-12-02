package cl.anatomix.service.impl;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.entity.AuditoriaAdmin;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.entity.VideoEducativo;
import cl.anatomix.repository.AuditoriaAdminRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.repository.VideoEducativoRepository;
import cl.anatomix.service.AdminVideoService;
import cl.anatomix.validation.ValidadorYoutube;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link AdminVideoService}.
 *
 * <p>Valida y normaliza enlaces mediante {@link ValidadorYoutube#parsear}, verifica que las
 * unidades estén en estado {@code DISPONIBLE} y los modelos sean utilizables, precarga contexto
 * anatómico por lotes ({@code findAllById}) y audita cada mutación administrativa en
 * {@link AuditoriaAdmin} dentro de la misma transacción.
 */
@Service
@Transactional(readOnly = true)
public class AdminVideoServiceImpl implements AdminVideoService {
    private static final String COMO_ADMIN = "hasAuthority('ADMIN') and #actor.toString() == authentication.name";
    private static final Set<String> ESTADOS_FILTRO = Set.of(
            VideoEducativo.ESTADO_BORRADOR, VideoEducativo.ESTADO_PUBLICADA, VideoEducativo.ESTADO_ARCHIVADA);

    private final VideoEducativoRepository videos;
    private final UsuarioRepository usuarios;
    private final UnidadAnatomicaRepository unidades;
    private final ModeloAnatomicoRepository modelos;
    private final EstructuraAnatomicaRepository estructuras;
    private final AuditoriaAdminRepository auditoria;

    public AdminVideoServiceImpl(
            VideoEducativoRepository videos,
            UsuarioRepository usuarios,
            UnidadAnatomicaRepository unidades,
            ModeloAnatomicoRepository modelos,
            EstructuraAnatomicaRepository estructuras,
            AuditoriaAdminRepository auditoria) {
        this.videos = videos;
        this.usuarios = usuarios;
        this.unidades = unidades;
        this.modelos = modelos;
        this.estructuras = estructuras;
        this.auditoria = auditoria;
    }

    /**
     * {@inheritDoc}
     *
     * <p>Resuelve por lotes unidades, modelos y estructuras referenciados en la página actual.
     */
    @Override
    @PreAuthorize(COMO_ADMIN)
    public PageDto<AdminDtos.VideoOut> listar(UUID actor, String q, String estado, UUID unidadId, UUID estructuraId,
            Pageable pagina) {
        adminVigente(actor);
        String filtroEstado = limpiarEstado(estado);
        String texto = limpiar(q);
        Page<VideoEducativo> resultado = videos.buscarAdmin(texto, filtroEstado, unidadId, estructuraId, pagina);
        ContextoVideos ctx = cargarContexto(resultado.getContent());
        return PageDto.de(resultado.map(v -> mapear(v, ctx)));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public AdminDtos.VideoOut crear(UUID actor, AdminDtos.VideoIn entrada) {
        adminVigente(actor);
        if (entrada.version() != 0) {
            throw error(HttpStatus.BAD_REQUEST, "La versión inicial debe ser cero.");
        }
        validarTextoSeguro(entrada.titulo(), "Ingresa un título válido.");
        validarTextoSeguro(entrada.descripcion(), "Ingresa una descripción válida.");
        validarTextoSeguro(entrada.fuente(), "Ingresa la fuente o autor del video.");
        validarOpcionalSeguro(entrada.licencia(), "Revisa el texto de licencia.");
        ValidadorYoutube.ResultadoYoutube yt = ValidadorYoutube.parsear(entrada.urlExterna());
        AnatomiaVideo anatomia = validarAnatomia(entrada.unidadId(), entrada.modeloId(), entrada.estructuraId());
        boolean publicar = Boolean.TRUE.equals(entrada.publicar());

        VideoEducativo nuevo = VideoEducativo.crear(
                actor,
                entrada.titulo(),
                entrada.descripcion(),
                anatomia.unidadId(),
                anatomia.modeloId(),
                anatomia.estructuraId(),
                yt.urlNormalizada(),
                yt.videoId(),
                entrada.fuente(),
                entrada.licencia(),
                publicar);
        verificarTituloUnico(nuevo.getTitulo(), nuevo.getId());
        VideoEducativo guardado = guardar(nuevo);
        auditoria.save(AuditoriaAdmin.porActor(
                actor, "VIDEO_CREADO", "VIDEO_GENERAL", guardado.getId(),
                guardado.getTitulo(), null, guardado.getEstado(),
                "Fuente: " + guardado.getFuente()));
        return mapear(guardado, cargarContexto(List.of(guardado)));
    }

    /** {@inheritDoc} */
    @Override
    @PreAuthorize(COMO_ADMIN)
    public AdminDtos.VideoOut detalle(UUID actor, UUID id) {
        adminVigente(actor);
        VideoEducativo video = obtenerActivo(id);
        return mapear(video, cargarContexto(List.of(video)));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public AdminDtos.VideoOut editar(UUID actor, UUID id, AdminDtos.VideoIn entrada) {
        adminVigente(actor);
        VideoEducativo video = obtenerActivo(id);
        verificarVersion(video, entrada.version());
        validarTextoSeguro(entrada.titulo(), "Ingresa un título válido.");
        validarTextoSeguro(entrada.descripcion(), "Ingresa una descripción válida.");
        validarTextoSeguro(entrada.fuente(), "Ingresa la fuente o autor del video.");
        validarOpcionalSeguro(entrada.licencia(), "Revisa el texto de licencia.");
        ValidadorYoutube.ResultadoYoutube yt = ValidadorYoutube.parsear(entrada.urlExterna());
        AnatomiaVideo anatomia = validarAnatomia(entrada.unidadId(), entrada.modeloId(), entrada.estructuraId());
        verificarTituloUnico(entrada.titulo().trim(), id);

        video.editar(
                actor,
                entrada.titulo(),
                entrada.descripcion(),
                anatomia.unidadId(),
                anatomia.modeloId(),
                anatomia.estructuraId(),
                yt.urlNormalizada(),
                yt.videoId(),
                entrada.fuente(),
                entrada.licencia());
        VideoEducativo guardado = guardar(video);
        auditoria.save(AuditoriaAdmin.porActor(
                actor, "VIDEO_EDITADO", "VIDEO_GENERAL", guardado.getId(),
                guardado.getTitulo(), guardado.getEstado(), guardado.getEstado(),
                "Fuente: " + guardado.getFuente()));
        return mapear(guardado, cargarContexto(List.of(guardado)));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public AdminDtos.VideoOut cambiarEstado(UUID actor, UUID id, long version, String accion) {
        adminVigente(actor);
        VideoEducativo video = obtenerActivo(id);
        verificarVersion(video, version);
        String estadoAnterior = video.getEstado();
        String op = accion == null ? "" : accion.trim().toUpperCase(Locale.ROOT);

        String nuevoEstado;
        String accionAudit;
        switch (op) {
            case "PUBLICAR" -> {
                if (VideoEducativo.ESTADO_PUBLICADA.equals(estadoAnterior)) {
                    throw error(HttpStatus.CONFLICT, "El video ya está publicado.");
                }
                nuevoEstado = VideoEducativo.ESTADO_PUBLICADA;
                accionAudit = "VIDEO_PUBLICADO";
            }
            case "BORRADOR" -> {
                if (!VideoEducativo.ESTADO_PUBLICADA.equals(estadoAnterior)) {
                    throw error(HttpStatus.CONFLICT, "Solo se puede retirar a borrador un video publicado.");
                }
                nuevoEstado = VideoEducativo.ESTADO_BORRADOR;
                accionAudit = "VIDEO_BORRADOR";
            }
            case "ARCHIVAR" -> {
                if (VideoEducativo.ESTADO_ARCHIVADA.equals(estadoAnterior)) {
                    throw error(HttpStatus.CONFLICT, "El video ya está archivado.");
                }
                nuevoEstado = VideoEducativo.ESTADO_ARCHIVADA;
                accionAudit = "VIDEO_ARCHIVADO";
            }
            case "RESTAURAR" -> {
                if (!VideoEducativo.ESTADO_ARCHIVADA.equals(estadoAnterior)) {
                    throw error(HttpStatus.CONFLICT, "Solo se pueden restaurar desde archivo videos archivados.");
                }
                nuevoEstado = VideoEducativo.ESTADO_BORRADOR;
                accionAudit = "VIDEO_RESTAURADO";
            }
            default -> throw error(HttpStatus.BAD_REQUEST, "Acción de estado no admitida.");
        }

        video.cambiarEstado(nuevoEstado, actor);
        VideoEducativo guardado = guardar(video);
        auditoria.save(AuditoriaAdmin.porActor(
                actor, accionAudit, "VIDEO_GENERAL", guardado.getId(),
                guardado.getTitulo(), estadoAnterior, nuevoEstado, null));
        return mapear(guardado, cargarContexto(List.of(guardado)));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public void eliminar(UUID actor, UUID id) {
        adminVigente(actor);
        VideoEducativo video = obtenerActivo(id);
        String estadoAnterior = video.getEstado();
        video.eliminar(actor);
        guardar(video);
        auditoria.save(AuditoriaAdmin.porActor(
                actor, "VIDEO_ELIMINADO", "VIDEO_GENERAL", video.getId(),
                video.getTitulo(), estadoAnterior, VideoEducativo.ESTADO_ELIMINADA,
                "Enviado a papelera administrativa."));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Aplica paginación SQL directa mediante {@link VideoEducativoRepository#listarPublicados}
     * y precarga el contexto anatómico de la página por lotes.
     */
    @Override
    public PageDto<AdminDtos.VideoOut> listarPublicados(
            UUID actor,
            UUID unidadId,
            UUID estructuraId,
            String estructuraMeshKey,
            boolean soloGenerales,
            String q,
            Pageable pagina) {
        usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        String texto = limpiar(q);
        String meshKey = limpiar(estructuraMeshKey);
        Page<VideoEducativo> resultado = videos.listarPublicados(
                unidadId, estructuraId, meshKey, soloGenerales, texto, pagina);
        ContextoVideos ctx = cargarContexto(resultado.getContent());
        return PageDto.de(resultado.map(v -> mapear(v, ctx)));
    }

    private VideoEducativo obtenerActivo(UUID id) {
        VideoEducativo video = videos.findById(id)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Video educativo no encontrado."));
        if (VideoEducativo.ESTADO_ELIMINADA.equals(video.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Video educativo no encontrado.");
        }
        return video;
    }

    private void adminVigente(UUID actor) {
        Usuario usuario = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!usuario.getRoles().contains("ADMIN")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere acceso administrativo vigente.");
        }
    }

    private void verificarVersion(VideoEducativo video, long version) {
        if (video.getVersion() != version) {
            throw error(HttpStatus.CONFLICT, "El video cambió; actualiza la vista e inténtalo nuevamente.");
        }
    }

    private void verificarTituloUnico(String titulo, UUID excluirId) {
        if (videos.existeTituloActivo(titulo, excluirId)) {
            throw error(HttpStatus.CONFLICT, "Ya existe un video educativo activo con ese título.");
        }
    }

    private VideoEducativo guardar(VideoEducativo video) {
        try {
            return videos.saveAndFlush(video);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El video cambió; actualiza la vista e inténtalo nuevamente.");
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya existe un video educativo activo con ese título.");
        }
    }

    private record AnatomiaVideo(UUID unidadId, UUID modeloId, UUID estructuraId) {}

    private AnatomiaVideo validarAnatomia(UUID unidadId, UUID modeloId, UUID estructuraId) {
        UnidadAnatomica unidad = unidades.findById(unidadId)
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "La unidad anatómica seleccionada no existe."));
        if (!UnidadAnatomica.DISPONIBLE.equals(unidad.getEstado())) {
            throw error(HttpStatus.BAD_REQUEST, "Solo se pueden asociar videos a unidades anatómicas disponibles.");
        }
        if (modeloId == null) {
            if (estructuraId != null) {
                throw error(HttpStatus.BAD_REQUEST, "Selecciona un modelo anatómico antes de vincular una estructura.");
            }
            return new AnatomiaVideo(unidad.getId(), null, null);
        }
        ModeloAnatomico modelo = modelos.findById(modeloId)
                .filter(ModeloAnatomico::estaUtilizable)
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "El modelo anatómico seleccionado no está disponible."));
        if (!modelo.getUnidadId().equals(unidad.getId())) {
            throw error(HttpStatus.BAD_REQUEST, "El modelo seleccionado no pertenece a la unidad anatómica elegida.");
        }
        if (estructuraId == null) {
            return new AnatomiaVideo(unidad.getId(), modelo.getId(), null);
        }
        EstructuraAnatomica estructura = estructuras.findById(estructuraId)
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "La estructura anatómica seleccionada no existe."));
        if (!estructura.getModeloId().equals(modelo.getId())) {
            throw error(HttpStatus.BAD_REQUEST, "La estructura seleccionada no pertenece al modelo elegido.");
        }
        return new AnatomiaVideo(unidad.getId(), modelo.getId(), estructura.getId());
    }

    private record ContextoVideos(
            Map<UUID, UnidadAnatomica> unidades,
            Map<UUID, ModeloAnatomico> modelos,
            Map<UUID, EstructuraAnatomica> estructuras) {}

    private ContextoVideos cargarContexto(Collection<VideoEducativo> lista) {
        if (lista.isEmpty()) {
            return new ContextoVideos(Map.of(), Map.of(), Map.of());
        }
        Set<UUID> unidadIds = lista.stream().map(VideoEducativo::getUnidadId).filter(Objects::nonNull)
                .collect(Collectors.toCollection(HashSet::new));
        Set<UUID> modeloIds = lista.stream().map(VideoEducativo::getModeloId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<UUID> estructuraIds = lista.stream().map(VideoEducativo::getEstructuraId).filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<UUID, UnidadAnatomica> uMap = unidadIds.isEmpty() ? Map.of()
                : unidades.findAllById(unidadIds).stream()
                        .collect(Collectors.toMap(UnidadAnatomica::getId, Function.identity()));
        Map<UUID, ModeloAnatomico> mMap = modeloIds.isEmpty() ? Map.of()
                : modelos.findAllById(modeloIds).stream()
                        .collect(Collectors.toMap(ModeloAnatomico::getId, Function.identity()));
        Map<UUID, EstructuraAnatomica> eMap = estructuraIds.isEmpty() ? Map.of()
                : estructuras.findAllById(estructuraIds).stream()
                        .collect(Collectors.toMap(EstructuraAnatomica::getId, Function.identity()));
        return new ContextoVideos(uMap, mMap, eMap);
    }

    private AdminDtos.VideoOut mapear(VideoEducativo v, ContextoVideos ctx) {
        UnidadAnatomica u = ctx.unidades().get(v.getUnidadId());
        ModeloAnatomico m = v.getModeloId() != null ? ctx.modelos().get(v.getModeloId()) : null;
        EstructuraAnatomica e = v.getEstructuraId() != null ? ctx.estructuras().get(v.getEstructuraId()) : null;
        return new AdminDtos.VideoOut(
                v.getId(),
                v.getTitulo(),
                v.getDescripcion(),
                v.getEstado(),
                v.getUnidadId(),
                u != null ? u.getNombre() : "Unidad anatómica",
                u != null ? u.getSlug() : "",
                v.getModeloId(),
                m != null ? m.getVersionActivo() : null,
                v.getEstructuraId(),
                e != null ? e.getNombre() : null,
                v.getUrlExterna(),
                v.getYoutubeVideoId(),
                v.getFuente(),
                v.getLicencia(),
                v.getVersion(),
                v.getCreadoEn(),
                v.getActualizadoEn());
    }

    private String limpiarEstado(String estado) {
        if (estado == null || estado.isBlank()) return "";
        String limpio = estado.trim();
        if (!ESTADOS_FILTRO.contains(limpio)) {
            throw error(HttpStatus.BAD_REQUEST, "Estado de filtro inválido.");
        }
        return limpio;
    }

    private String limpiar(String q) {
        if (q == null || q.isBlank()) return "";
        String limpia = q.trim();
        if (limpia.length() > 160 || limpia.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa el texto de búsqueda.");
        }
        return limpia;
    }

    private void validarTextoSeguro(String texto, String mensaje) {
        if (texto == null || texto.isBlank() || texto.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, mensaje);
        }
    }

    private void validarOpcionalSeguro(String texto, String mensaje) {
        if (texto != null && texto.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, mensaje);
        }
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
