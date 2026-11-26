package cl.anatomix.entity;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;

@Entity
public class SolicitudDocente {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    private UUID solicitanteId;
    private String institucion;
    private String motivo;
    private String correoInstitucional;
    @Enumerated(EnumType.STRING)
    private EstadoSolicitud estado;
    private Instant creadoEn;
    private UUID decididoPor;
    private Instant decididoEn;
    private String motivoDecision;
    @Version
    private long version;

    protected SolicitudDocente() {}

    public SolicitudDocente(UUID solicitanteId, String institucion, String motivo, String correoInstitucional) {
        this.solicitanteId = solicitanteId;
        this.institucion = institucion;
        this.motivo = motivo;
        this.correoInstitucional = correoInstitucional;
        this.estado = EstadoSolicitud.PENDIENTE;
        this.creadoEn = Instant.now();
    }

    public void resolver(EstadoSolicitud nuevoEstado, UUID actor, String comentario) {
        this.estado = nuevoEstado;
        this.decididoPor = actor;
        this.decididoEn = Instant.now();
        this.motivoDecision = comentario;
    }

    public UUID getId() { return id; }
    public UUID getSolicitanteId() { return solicitanteId; }
    public String getInstitucion() { return institucion; }
    public String getMotivo() { return motivo; }
    public String getCorreoInstitucional() { return correoInstitucional; }
    public EstadoSolicitud getEstado() { return estado; }
    public Instant getCreadoEn() { return creadoEn; }
    public UUID getDecididoPor() { return decididoPor; }
    public Instant getDecididoEn() { return decididoEn; }
    public String getMotivoDecision() { return motivoDecision; }
}
