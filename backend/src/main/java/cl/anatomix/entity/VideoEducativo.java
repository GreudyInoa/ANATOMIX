package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.PrimaryKeyJoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "video_educativo")
@PrimaryKeyJoinColumn(name = "id")
public class VideoEducativo extends RecursoEducativo {
    public static final String TIPO_RECURSO = "VIDEO_GENERAL";
    public static final String ESTADO_BORRADOR = "BORRADOR";
    public static final String ESTADO_PUBLICADA = "PUBLICADA";
    public static final String ESTADO_ARCHIVADA = "ARCHIVADA";
    public static final String ESTADO_ELIMINADA = "ELIMINADA";

    @Column(name = "unidad_id", nullable = false)
    private UUID unidadId;

    @Column(name = "modelo_id")
    private UUID modeloId;

    @Column(name = "estructura_id")
    private UUID estructuraId;

    @Column(name = "url_externa", nullable = false, length = 500)
    private String urlExterna;

    @Column(name = "youtube_video_id", nullable = false, length = 16)
    private String youtubeVideoId;

    @Column(nullable = false, length = 200)
    private String fuente;

    @Column(length = 250)
    private String licencia;

    protected VideoEducativo() {}

    public static VideoEducativo crear(UUID adminId, String titulo, String descripcion, UUID unidadId,
            UUID modeloId, UUID estructuraId, String urlExterna, String youtubeVideoId,
            String fuente, String licencia, boolean publicar) {
        VideoEducativo video = new VideoEducativo();
        video.id = UUID.randomUUID();
        video.tipo = TIPO_RECURSO;
        video.estado = publicar ? ESTADO_PUBLICADA : ESTADO_BORRADOR;
        video.docenteId = adminId;
        video.cursoId = null;
        video.creadoEn = Instant.now();
        video.editar(adminId, titulo, descripcion, unidadId, modeloId, estructuraId,
                urlExterna, youtubeVideoId, fuente, licencia);
        return video;
    }

    public void editar(UUID actor, String titulo, String descripcion, UUID unidadId,
            UUID modeloId, UUID estructuraId, String urlExterna, String youtubeVideoId,
            String fuente, String licencia) {
        this.titulo = titulo.trim();
        this.descripcion = descripcion.trim();
        this.unidadId = unidadId;
        this.modeloId = modeloId;
        this.estructuraId = modeloId != null ? estructuraId : null;
        this.urlExterna = urlExterna;
        this.youtubeVideoId = youtubeVideoId;
        this.fuente = fuente.trim();
        this.licencia = (licencia == null || licencia.isBlank()) ? null : licencia.trim();
        tocar(actor);
    }

    public void cambiarEstado(String nuevoEstado, UUID actor) {
        this.estado = nuevoEstado;
        if (!ESTADO_ELIMINADA.equals(nuevoEstado)) {
            this.eliminadoEn = null;
            this.eliminadoPor = null;
        }
        tocar(actor);
    }

    public void eliminar(UUID actor) {
        this.estado = ESTADO_ELIMINADA;
        this.eliminadoEn = Instant.now();
        this.eliminadoPor = actor;
        tocar(actor);
    }

    public void restaurarABorrador(UUID actor) {
        this.estado = ESTADO_BORRADOR;
        this.eliminadoEn = null;
        this.eliminadoPor = null;
        tocar(actor);
    }

    private void tocar(UUID actor) {
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }

    public UUID getUnidadId() { return unidadId; }
    public UUID getModeloId() { return modeloId; }
    public UUID getEstructuraId() { return estructuraId; }
    public String getUrlExterna() { return urlExterna; }
    public String getYoutubeVideoId() { return youtubeVideoId; }
    public String getFuente() { return fuente; }
    public String getLicencia() { return licencia; }
}
