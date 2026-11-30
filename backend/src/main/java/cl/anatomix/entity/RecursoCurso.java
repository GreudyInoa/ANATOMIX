package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.PrimaryKeyJoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/**
 * Material o video de apoyo exclusivo de un curso privado, heredado de {@link RecursoEducativo} por JOINED.
 * La baja individual es lógica y libera el archivo físico exclusivo tras el commit; la baja del curso (D18)
 * conserva intactos estos registros y sus archivos privados durante 168 h.
 */
@Entity
@Table(name = "recurso_curso")
@PrimaryKeyJoinColumn(name = "id")
public class RecursoCurso extends RecursoEducativo {
    public static final String TIPO_RECURSO = "MATERIAL_CURSO";
    public static final String SUBTIPO_ARCHIVO = "ARCHIVO";
    public static final String SUBTIPO_VIDEO_YOUTUBE = "VIDEO_YOUTUBE";
    public static final String ESTADO_BORRADOR = "BORRADOR";
    public static final String ESTADO_ELIMINADA = "ELIMINADA";

    @Column(nullable = false, updatable = false)
    private String subtipo;

    @Column(name = "modelo_id")
    private UUID modeloId;

    @Column(name = "estructura_id")
    private UUID estructuraId;

    @Column(name = "url_externa", length = 500)
    private String urlExterna;

    @Column(name = "youtube_video_id", length = 16)
    private String youtubeVideoId;

    @Column(name = "ruta_privada", length = 255)
    private String rutaPrivada;

    @Column(name = "nombre_original", length = 255)
    private String nombreOriginal;

    @Column(name = "mime_type", length = 120)
    private String mimeType;

    @Column(name = "tamano_bytes")
    private Long tamanoBytes;

    @Column(name = "sha256", length = 64)
    private String sha256;

    protected RecursoCurso() {}

    /** Crea un recurso de tipo archivo privado exclusivo del curso. */
    public static RecursoCurso crearArchivo(UUID docenteId, UUID cursoId, String titulo, String descripcion,
            UUID modeloId, UUID estructuraId, String rutaPrivada, String nombreOriginal,
            String mimeType, long tamanoBytes, String sha256) {
        RecursoCurso r = new RecursoCurso();
        r.inicializarBase(docenteId, cursoId, titulo, descripcion, SUBTIPO_ARCHIVO, modeloId, estructuraId);
        r.rutaPrivada = rutaPrivada;
        r.nombreOriginal = nombreOriginal;
        r.mimeType = mimeType;
        r.tamanoBytes = tamanoBytes;
        r.sha256 = sha256;
        return r;
    }

    /** Crea un recurso de tipo video de YouTube exclusivo del curso. */
    public static RecursoCurso crearVideoYoutube(UUID docenteId, UUID cursoId, String titulo, String descripcion,
            UUID modeloId, UUID estructuraId, String urlExterna, String youtubeVideoId) {
        RecursoCurso r = new RecursoCurso();
        r.inicializarBase(docenteId, cursoId, titulo, descripcion, SUBTIPO_VIDEO_YOUTUBE, modeloId, estructuraId);
        r.urlExterna = urlExterna;
        r.youtubeVideoId = youtubeVideoId;
        return r;
    }

    private void inicializarBase(UUID docenteId, UUID cursoId, String titulo, String descripcion,
            String subtipo, UUID modeloId, UUID estructuraId) {
        this.id = UUID.randomUUID();
        this.tipo = TIPO_RECURSO;
        this.estado = ESTADO_BORRADOR;
        this.docenteId = docenteId;
        this.cursoId = cursoId;
        this.subtipo = subtipo;
        this.creadoEn = Instant.now();
        editarMetadatos(docenteId, titulo, descripcion, modeloId, estructuraId);
    }

    public String getSubtipo() { return subtipo; }
    public UUID getModeloId() { return modeloId; }
    public UUID getEstructuraId() { return estructuraId; }
    public String getUrlExterna() { return urlExterna; }
    public String getYoutubeVideoId() { return youtubeVideoId; }
    public String getRutaPrivada() { return rutaPrivada; }
    public String getNombreOriginal() { return nombreOriginal; }
    public String getMimeType() { return mimeType; }
    public Long getTamanoBytes() { return tamanoBytes; }
    public String getSha256() { return sha256; }

    public boolean esArchivo() { return SUBTIPO_ARCHIVO.equals(subtipo); }
    public boolean esVideoYoutube() { return SUBTIPO_VIDEO_YOUTUBE.equals(subtipo); }

    public void editarMetadatos(UUID actor, String titulo, String descripcion, UUID modeloId, UUID estructuraId) {
        this.titulo = titulo.trim();
        this.descripcion = descripcion == null ? "" : descripcion.trim();
        this.modeloId = modeloId;
        this.estructuraId = modeloId == null ? null : estructuraId;
        tocar(actor);
    }

    public void actualizarVideoYoutube(UUID actor, String titulo, String descripcion,
            UUID modeloId, UUID estructuraId, String urlExterna, String youtubeVideoId) {
        editarMetadatos(actor, titulo, descripcion, modeloId, estructuraId);
        this.urlExterna = urlExterna;
        this.youtubeVideoId = youtubeVideoId;
    }

    public void reemplazarArchivo(UUID actor, String rutaPrivada, String nombreOriginal,
            String mimeType, long tamanoBytes, String sha256) {
        this.rutaPrivada = rutaPrivada;
        this.nombreOriginal = nombreOriginal;
        this.mimeType = mimeType;
        this.tamanoBytes = tamanoBytes;
        this.sha256 = sha256;
        tocar(actor);
    }

    public void limpiarAnatomia(UUID actor) {
        this.modeloId = null;
        this.estructuraId = null;
        tocar(actor);
    }

    public void limpiarEstructura(UUID actor) {
        this.estructuraId = null;
        tocar(actor);
    }

    /** Baja lógica individual; despeja rutaPrivada cuando el archivo físico exclusivo se programó para borrado. */
    public void eliminar(UUID actor) {
        this.estado = ESTADO_ELIMINADA;
        this.eliminadoEn = Instant.now();
        this.eliminadoPor = actor;
        this.rutaPrivada = null;
        tocar(actor);
    }

    private void tocar(UUID actor) {
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }
}
