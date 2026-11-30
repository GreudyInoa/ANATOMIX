package cl.anatomix.entity;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Registro inmutable de una recuperación administrativa local. Nunca contiene credenciales. */
@Entity
@Table(name = "auditoria_recuperacion_admin")
public class AuditoriaRecuperacionAdmin {
    @Id
    private UUID id;
    @Column(name = "usuario_id", nullable = false, updatable = false)
    private UUID usuarioId;
    @Column(nullable = false, updatable = false, length = 120)
    private String operador;
    @Column(name = "recuperado_en", nullable = false, updatable = false)
    private Instant recuperadoEn;

    protected AuditoriaRecuperacionAdmin() {}

    public AuditoriaRecuperacionAdmin(UUID usuarioId, String operador, Instant recuperadoEn) {
        this.id = UUID.randomUUID();
        this.usuarioId = usuarioId;
        this.operador = operador;
        this.recuperadoEn = recuperadoEn;
    }

    public UUID getId() { return id; }
    public UUID getUsuarioId() { return usuarioId; }
    public String getOperador() { return operador; }
    public Instant getRecuperadoEn() { return recuperadoEn; }
}
