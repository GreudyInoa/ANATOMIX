package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** Cola persistente y recuperable para borrar archivos privados exclusivos tras el commit de purga D18. */
@Entity
@Table(name = "archivo_pendiente_purga")
public class ArchivoPendientePurga {
    public static final String PENDIENTE = "PENDIENTE";
    public static final String ELIMINADO = "ELIMINADO";
    public static final String ERROR_PERMANENTE = "ERROR_PERMANENTE";

    @Id
    private UUID id;

    @Column(name = "curso_id", nullable = false, updatable = false)
    private UUID cursoId;

    @Column(name = "ruta_privada", nullable = false, updatable = false, length = 255)
    private String rutaPrivada;

    @Column(nullable = false, length = 20)
    private String estado;

    @Column(nullable = false)
    private int intentos;

    @Column(name = "proximo_reintento_en", nullable = false)
    private Instant proximoReintentoEn;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn;

    @Column(name = "actualizado_en", nullable = false)
    private Instant actualizadoEn;

    @Column(name = "ultimo_error", length = 240)
    private String ultimoError;

    @Version
    private long version;

    protected ArchivoPendientePurga() {}

    public ArchivoPendientePurga(UUID cursoId, String rutaPrivada) {
        Instant ahora = Instant.now();
        this.id = UUID.randomUUID();
        this.cursoId = cursoId;
        this.rutaPrivada = rutaPrivada;
        this.estado = PENDIENTE;
        this.intentos = 0;
        this.proximoReintentoEn = ahora;
        this.creadoEn = ahora;
        this.actualizadoEn = ahora;
    }

    public UUID getId() { return id; }
    public UUID getCursoId() { return cursoId; }
    public String getRutaPrivada() { return rutaPrivada; }
    public String getEstado() { return estado; }
    public int getIntentos() { return intentos; }
    public Instant getProximoReintentoEn() { return proximoReintentoEn; }
    public Instant getCreadoEn() { return creadoEn; }
    public Instant getActualizadoEn() { return actualizadoEn; }
    public String getUltimoError() { return ultimoError; }
    public long getVersion() { return version; }

    public void marcarEliminado() {
        Instant ahora = Instant.now();
        this.estado = ELIMINADO;
        this.ultimoError = null;
        this.actualizadoEn = ahora;
    }

    public void registrarFallo(String errorSanitizado, int maxReintentos) {
        Instant ahora = Instant.now();
        this.intentos++;
        this.actualizadoEn = ahora;
        this.ultimoError = errorSanitizado == null ? "IOError"
                : (errorSanitizado.length() <= 240 ? errorSanitizado : errorSanitizado.substring(0, 240));
        if (this.intentos >= maxReintentos) {
            this.estado = ERROR_PERMANENTE;
            return;
        }
        long minutosBackoff = Math.min(60L, 5L * this.intentos);
        this.proximoReintentoEn = ahora.plus(Duration.ofMinutes(minutosBackoff));
    }
}
