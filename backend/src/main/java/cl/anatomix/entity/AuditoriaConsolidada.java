package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.Immutable;

/**
 * Proyección JPA inmutable de solo lectura respaldada por la vista SQL {@code v_auditoria_consolidada}
 * (definida en la migración Flyway {@code V16}).
 *
 * <p>Unifica los eventos de auditoría administrativa, recuperación administrativa y papelera D18
 * para permitir filtrado y paginación directa en PostgreSQL sin consolidación en memoria. Al estar
 * anotada con {@link Immutable} y consultarse mediante un repositorio estrictamente de lectura, no
 * admite operaciones de escritura ni borrado.
 */
@Entity
@Immutable
@Table(name = "v_auditoria_consolidada")
public class AuditoriaConsolidada {
    @Id
    private UUID id;

    @Column(name = "ocurrido_en", nullable = false)
    private Instant ocurridoEn;

    @Column(name = "actor_id")
    private UUID actorId;

    @Column(name = "actor_nombre", length = 160)
    private String actorNombre;

    @Column(name = "actor_sistema", length = 140)
    private String actorSistema;

    @Column(nullable = false, length = 50)
    private String accion;

    @Column(name = "recurso_tipo", nullable = false, length = 40)
    private String recursoTipo;

    @Column(name = "recurso_id")
    private UUID recursoId;

    @Column(name = "recurso_nombre", length = 400)
    private String recursoNombre;

    @Column(name = "estado_anterior", length = 40)
    private String estadoAnterior;

    @Column(name = "estado_nuevo", length = 40)
    private String estadoNuevo;

    @Column(length = 2000)
    private String observacion;

    @Column(nullable = false, length = 40)
    private String fuente;

    protected AuditoriaConsolidada() {}

    public UUID getId() { return id; }
    public Instant getOcurridoEn() { return ocurridoEn; }
    public UUID getActorId() { return actorId; }
    public String getActorNombre() { return actorNombre; }
    public String getActorSistema() { return actorSistema; }
    public String getAccion() { return accion; }
    public String getRecursoTipo() { return recursoTipo; }
    public UUID getRecursoId() { return recursoId; }
    public String getRecursoNombre() { return recursoNombre; }
    public String getEstadoAnterior() { return estadoAnterior; }
    public String getEstadoNuevo() { return estadoNuevo; }
    public String getObservacion() { return observacion; }
    public String getFuente() { return fuente; }
}
