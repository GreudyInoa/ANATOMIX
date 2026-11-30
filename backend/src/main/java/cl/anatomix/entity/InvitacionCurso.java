package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/**
 * Invitación privada vinculada a un {@link Curso} publicado.
 * Cada curso admite como máximo una invitación en estado {@code ACTIVA}.
 * Al regenerar o cambiar el curso a borrador/eliminado, la invitación previa se revoca sin expulsar inscritos.
 */
@Entity
@Table(name = "invitacion_curso")
public class InvitacionCurso {
    public static final String ACTIVA = "ACTIVA";
    public static final String REVOCADA = "REVOCADA";
    public static final String MOTIVO_REGENERADA = "REGENERADA";
    public static final String MOTIVO_CURSO_EN_BORRADOR = "CURSO_EN_BORRADOR";
    public static final String MOTIVO_CURSO_ELIMINADO = "CURSO_ELIMINADO";

    @Id
    private UUID id;

    @Column(name = "curso_id", nullable = false, updatable = false)
    private UUID cursoId;

    @Column(nullable = false, updatable = false, length = 32)
    private String codigo;

    @Column(name = "codigo_sha256", nullable = false, updatable = false, length = 64)
    private String codigoSha256;

    @Column(nullable = false, length = 20)
    private String estado;

    @Column(name = "expira_en")
    private Instant expiraEn;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn;

    @Column(name = "creado_por", nullable = false, updatable = false)
    private UUID creadoPor;

    @Column(name = "actualizado_en", nullable = false)
    private Instant actualizadoEn;

    @Column(name = "actualizado_por", nullable = false)
    private UUID actualizadoPor;

    @Column(name = "revocada_en")
    private Instant revocadaEn;

    @Column(name = "revocada_por")
    private UUID revocadaPor;

    @Column(name = "motivo_revocacion", length = 40)
    private String motivoRevocacion;

    @Version
    private long version;

    protected InvitacionCurso() {}

    public InvitacionCurso(UUID cursoId, String codigo, String codigoSha256, UUID actor, Instant expiraEn) {
        Instant ahora = Instant.now();
        this.id = UUID.randomUUID();
        this.cursoId = cursoId;
        this.codigo = codigo;
        this.codigoSha256 = codigoSha256;
        this.estado = ACTIVA;
        this.expiraEn = expiraEn;
        this.creadoEn = ahora;
        this.creadoPor = actor;
        this.actualizadoEn = ahora;
        this.actualizadoPor = actor;
    }

    public UUID getId() { return id; }
    public UUID getCursoId() { return cursoId; }
    public String getCodigo() { return codigo; }
    public String getCodigoSha256() { return codigoSha256; }
    public String getEstado() { return estado; }
    public Instant getExpiraEn() { return expiraEn; }
    public Instant getCreadoEn() { return creadoEn; }
    public UUID getCreadoPor() { return creadoPor; }
    public Instant getActualizadoEn() { return actualizadoEn; }
    public UUID getActualizadoPor() { return actualizadoPor; }
    public Instant getRevocadaEn() { return revocadaEn; }
    public UUID getRevocadaPor() { return revocadaPor; }
    public String getMotivoRevocacion() { return motivoRevocacion; }
    public long getVersion() { return version; }

    public boolean estaActiva() { return ACTIVA.equals(estado); }

    public boolean estaExpirada(Instant ahora) {
        return expiraEn != null && !expiraEn.isAfter(ahora);
    }

    public boolean estaVigente(Instant ahora) {
        return estaActiva() && !estaExpirada(ahora);
    }

    public void revocar(UUID actor, String motivo) {
        if (!estaActiva()) return;
        Instant ahora = Instant.now();
        this.estado = REVOCADA;
        this.revocadaEn = ahora;
        this.revocadaPor = actor;
        this.motivoRevocacion = motivo;
        this.actualizadoEn = ahora;
        this.actualizadoPor = actor;
    }

    @Override
    public String toString() {
        return "InvitacionCurso[id=" + id + ", cursoId=" + cursoId + ", estado=" + estado + "]";
    }
}
