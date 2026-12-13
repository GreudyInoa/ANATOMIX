package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Registro inmutable de operaciones administrativas autorizadas; nunca almacena secretos ni documentos privados. */
@Entity
@Table(name = "auditoria_admin")
public class AuditoriaAdmin {
    @Id
    private UUID id;

    @Column(name = "actor_usuario_id", updatable = false)
    private UUID actorUsuarioId;

    @Column(name = "actor_sistema", updatable = false, length = 60)
    private String actorSistema;

    @Column(nullable = false, updatable = false, length = 50)
    private String accion;

    @Column(name = "recurso_tipo", nullable = false, updatable = false, length = 40)
    private String recursoTipo;

    @Column(name = "recurso_id", updatable = false)
    private UUID recursoId;

    @Column(name = "recurso_nombre", updatable = false, length = 220)
    private String recursoNombre;

    @Column(name = "estado_anterior", updatable = false, length = 40)
    private String estadoAnterior;

    @Column(name = "estado_nuevo", updatable = false, length = 40)
    private String estadoNuevo;

    @Column(updatable = false, length = 1000)
    private String observacion;

    @Column(name = "ocurrido_en", nullable = false, updatable = false)
    private Instant ocurridoEn;

    protected AuditoriaAdmin() {}

    public static AuditoriaAdmin porActor(UUID actorUsuarioId, String accion, String recursoTipo,
            UUID recursoId, String recursoNombre, String estadoAnterior, String estadoNuevo, String observacion) {
        AuditoriaAdmin reg = new AuditoriaAdmin();
        reg.id = UUID.randomUUID();
        reg.actorUsuarioId = actorUsuarioId;
        reg.accion = recortar(accion, 50);
        reg.recursoTipo = recortar(recursoTipo, 40);
        reg.recursoId = recursoId;
        reg.recursoNombre = recortarOpcional(recursoNombre, 220);
        reg.estadoAnterior = recortarOpcional(estadoAnterior, 40);
        reg.estadoNuevo = recortarOpcional(estadoNuevo, 40);
        reg.observacion = recortarOpcional(observacion, 1000);
        reg.ocurridoEn = Instant.now();
        return reg;
    }

    public static AuditoriaAdmin porSistema(String sistema, String accion, String recursoTipo,
            UUID recursoId, String recursoNombre, String estadoAnterior, String estadoNuevo) {
        AuditoriaAdmin reg = porActor(null, accion, recursoTipo, recursoId, recursoNombre,
                estadoAnterior, estadoNuevo, null);
        reg.actorSistema = recortar(sistema, 60);
        return reg;
    }

    private static String recortar(String valor, int max) {
        if (valor == null || valor.isBlank()) return "-";
        String limpio = valor.trim();
        return limpio.length() <= max ? limpio : limpio.substring(0, max);
    }

    private static String recortarOpcional(String valor, int max) {
        if (valor == null || valor.isBlank()) return null;
        String limpio = valor.trim();
        return limpio.length() <= max ? limpio : limpio.substring(0, max);
    }

    public UUID getId() { return id; }
    public UUID getActorUsuarioId() { return actorUsuarioId; }
    public String getActorSistema() { return actorSistema; }
    public String getAccion() { return accion; }
    public String getRecursoTipo() { return recursoTipo; }
    public UUID getRecursoId() { return recursoId; }
    public String getRecursoNombre() { return recursoNombre; }
    public String getEstadoAnterior() { return estadoAnterior; }
    public String getEstadoNuevo() { return estadoNuevo; }
    public String getObservacion() { return observacion; }
    public Instant getOcurridoEn() { return ocurridoEn; }
}
