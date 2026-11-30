package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Registro inmutable de envío a papelera, restauración o purga definitiva D18. Sobrevive a la purga del curso. */
@Entity
@Table(name = "auditoria_papelera_curso")
public class AuditoriaPapeleraCurso {
    public static final String ACCION_ENVIADO = "ENVIADO_PAPELERA";
    public static final String ACCION_RESTAURADO = "RESTAURADO";
    public static final String ACCION_PURGADO = "PURGADO_D18";
    public static final String ACCION_ERROR_PURGA = "ERROR_PURGA_D18";

    @Id
    private UUID id;

    @Column(name = "curso_id", nullable = false, updatable = false)
    private UUID cursoId;

    @Column(name = "docente_usuario_id", nullable = false, updatable = false)
    private UUID docenteId;

    @Column(name = "curso_nombre", nullable = false, updatable = false, length = 200)
    private String cursoNombre;

    @Column(nullable = false, updatable = false, length = 30)
    private String accion;

    @Column(name = "actor_usuario_id", updatable = false)
    private UUID actorUsuarioId;

    @Column(name = "actor_sistema", updatable = false, length = 60)
    private String actorSistema;

    @Column(name = "eliminado_en", updatable = false)
    private Instant eliminadoEn;

    @Column(name = "ocurrido_en", nullable = false, updatable = false)
    private Instant ocurridoEn;

    @Column(nullable = false, updatable = false, length = 500)
    private String detalle;

    protected AuditoriaPapeleraCurso() {}

    public static AuditoriaPapeleraCurso porUsuario(UUID cursoId, UUID docenteId, String cursoNombre,
            String accion, UUID actorUsuarioId, Instant eliminadoEn, String detalle) {
        AuditoriaPapeleraCurso reg = new AuditoriaPapeleraCurso();
        reg.id = UUID.randomUUID();
        reg.cursoId = cursoId;
        reg.docenteId = docenteId;
        reg.cursoNombre = recortar(cursoNombre, 200);
        reg.accion = accion;
        reg.actorUsuarioId = actorUsuarioId;
        reg.eliminadoEn = eliminadoEn;
        reg.ocurridoEn = Instant.now();
        reg.detalle = recortar(detalle, 500);
        return reg;
    }

    public static AuditoriaPapeleraCurso porSistema(UUID cursoId, UUID docenteId, String cursoNombre,
            String accion, String actorSistema, Instant eliminadoEn, String detalle) {
        AuditoriaPapeleraCurso reg = new AuditoriaPapeleraCurso();
        reg.id = UUID.randomUUID();
        reg.cursoId = cursoId;
        reg.docenteId = docenteId;
        reg.cursoNombre = recortar(cursoNombre, 200);
        reg.accion = accion;
        reg.actorSistema = recortar(actorSistema, 60);
        reg.eliminadoEn = eliminadoEn;
        reg.ocurridoEn = Instant.now();
        reg.detalle = recortar(detalle, 500);
        return reg;
    }

    private static String recortar(String texto, int max) {
        if (texto == null || texto.isBlank()) return "-";
        String limpio = texto.trim();
        return limpio.length() <= max ? limpio : limpio.substring(0, max);
    }

    public UUID getId() { return id; }
    public UUID getCursoId() { return cursoId; }
    public UUID getDocenteId() { return docenteId; }
    public String getCursoNombre() { return cursoNombre; }
    public String getAccion() { return accion; }
    public UUID getActorUsuarioId() { return actorUsuarioId; }
    public String getActorSistema() { return actorSistema; }
    public Instant getEliminadoEn() { return eliminadoEn; }
    public Instant getOcurridoEn() { return ocurridoEn; }
    public String getDetalle() { return detalle; }
}
