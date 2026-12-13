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

    @Column(name = "url_externa", length = 500)
    private String urlExterna;

    @Column(name = "youtube_video_id", length = 16)
    private String youtubeVideoId;

    @Column(name = "ruta_privada", length = 200)
    private String rutaPrivada;

    @Column(name = "tamano_bytes")
    private Long tamanoBytes;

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
        this.descripcion = descripcion == null ? "" : descripcion.trim();
        this.unidadId = unidadId;
        this.modeloId = modeloId;
        this.estructuraId = modeloId != null ? estructuraId : null;
        this.urlExterna = urlExterna;
        this.youtubeVideoId = youtubeVideoId;
        this.fuente = fuente == null ? "" : fuente.trim();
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

    public void usarArchivoLocal(String clave, long tamano, UUID actor) {
        rutaPrivada = clave;
        tamanoBytes = tamano;
        urlExterna = null;
        youtubeVideoId = null;
        tocar(actor);
    }

    public void usarYoutube(String url, String videoId, UUID actor) {
        rutaPrivada = null;
        tamanoBytes = null;
        urlExterna = url;
        youtubeVideoId = videoId;
        tocar(actor);
    }

    public void eliminar(UUID actor) {
        marcarEliminado(actor);
    }

    @Override
    public UUID getUnidadId() { return unidadId; }
    public UUID getModeloId() { return modeloId; }
    public UUID getEstructuraId() { return estructuraId; }
    public String getUrlExterna() { return urlExterna; }
    public String getYoutubeVideoId() { return youtubeVideoId; }
    public String getRutaPrivada() { return rutaPrivada; }
    public Long getTamanoBytes() { return tamanoBytes; }
    public String getFuente() { return fuente; }
    public String getLicencia() { return licencia; }
}
