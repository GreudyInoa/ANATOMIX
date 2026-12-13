package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AdminDtos {
    private AdminDtos() {}

    public record ResumenPanelOut(
            long usuariosRegistrados,
            long docentesVigentes,
            long solicitudesPendientes,
            long solicitudesAprobadas,
            long solicitudesCorreccion,
            long solicitudesRechazadas,
            long actividadesGeneralesPublicadas,
            long actividadesGeneralesTotal,
            long videosPublicados,
            long videosTotal,
            long enPapelera,
            List<AuditoriaItemOut> actividadReciente) {}

    public record ResumenSolicitudesOut(
            long total,
            long pendientes,
            long correccionSolicitada,
            long aprobadas,
            long rechazadas) {}

    public record UsuarioItemOut(
            UUID id,
            String nombre,
            String email,
            List<String> roles,
            String estado,
            Instant creadoEn,
            boolean tieneSolicitudDocente,
            String estadoUltimaSolicitud) {}

    public record UsuarioDetalleOut(
            UUID id,
            String nombre,
            String email,
            List<String> roles,
            String estado,
            Instant creadoEn,
            String institucionDocente,
            Instant docenteAprobadoEn,
            List<SolicitudResumenOut> solicitudesDocente) {}

    public record SolicitudResumenOut(
            UUID id,
            String institucion,
            String correoInstitucional,
            String estado,
            Instant creadoEn,
            Instant decididoEn,
            String motivoDecision) {}

    public record CambioEstadoRecursoIn(
            @NotNull(message = "Indica la versión actual del recurso.")
            Long version,
            @NotBlank(message = "Indica la acción de estado solicitada.")
            @Size(max = 30, message = "Acción de estado inválida.")
            String accion) {}

    public record VideoIn(
            @NotBlank(message = "Ingresa el título del video.")
            @Size(max = 200, message = "El título no puede superar 200 caracteres.")
            String titulo,
            @Size(max = 2000, message = "La descripción no puede superar 2000 caracteres.")
            String descripcion,
            @NotNull(message = "Selecciona una unidad anatómica.")
            UUID unidadId,
            UUID modeloId,
            UUID estructuraId,
            @NotBlank(message = "Ingresa el enlace HTTPS de YouTube.")
            @Size(max = 500, message = "El enlace no puede superar 500 caracteres.")
            String urlExterna,
            @Size(max = 200, message = "La fuente no puede superar 200 caracteres.")
            String fuente,
            @Size(max = 250, message = "La licencia no puede superar 250 caracteres.")
            String licencia,
            Boolean publicar,
            @NotNull(message = "Indica la versión del video.")
            Long version) {}

    public record VideoOut(
            UUID id,
            String titulo,
            String descripcion,
            String estado,
            UUID unidadId,
            String unidadNombre,
            String unidadSlug,
            UUID modeloId,
            String modeloVersion,
            UUID estructuraId,
            String estructuraNombre,
            String urlExterna,
            String youtubeVideoId,
            String fuente,
            String licencia,
            long version,
            Instant creadoEn,
            Instant actualizadoEn,
            boolean archivoLocal,
            Long tamanoBytes) {}

    public record VideoLocalIn(
            @NotBlank @Size(max = 200) String titulo,
            @Size(max = 2000) String descripcion,
            @NotNull UUID unidadId,
            UUID modeloId,
            UUID estructuraId,
            @Size(max = 200) String fuente,
            @Size(max = 250) String licencia,
            Boolean publicar,
            @NotNull Long version) {}

    public record CatalogoAdminOut(
            List<UnidadCatalogoOut> unidades) {}

    public record UnidadCatalogoOut(
            UUID id,
            String nombre,
            String slug,
            String estado,
            long actividadesPublicadas,
            long videosPublicados,
            List<ModeloCatalogoOut> modelos) {}

    public record ModeloCatalogoOut(
            UUID id,
            String versionActivo,
            String estado,
            String autor,
            String licencia,
            List<EstructuraCatalogoOut> estructuras) {}

    public record EstructuraCatalogoOut(
            UUID id,
            String meshKey,
            String nombre,
            int orden) {}

    public record PapeleraItemOut(
            UUID id,
            String tipo,
            String nombre,
            String estado,
            String unidadNombre,
            Instant eliminadoEn,
            String eliminadoPorNombre,
            long version,
            Instant expiraEn) {}

    public record RestauradoOut(
            UUID id,
            String tipo,
            String estado,
            long version) {}

    public record AuditoriaItemOut(
            UUID id,
            Instant ocurridoEn,
            UUID actorId,
            String actorNombre,
            String actorSistema,
            String accion,
            String recursoTipo,
            UUID recursoId,
            String recursoNombre,
            String estadoAnterior,
            String estadoNuevo,
            String observacion,
            String origenRegistro) {}
}
