package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "auditoria_ficha_asignada")
public class AuditoriaFichaAsignada {
    public static final String ACCION_CREADA = "CREADA";
    public static final String ACCION_EDITADA = "EDITADA";
    public static final String ACCION_PUBLICADA = "PUBLICADA";
    public static final String ACCION_DESPUBLICADA = "DESPUBLICADA";
    public static final String ACCION_ELIMINADA = "ELIMINADA_LOGICA";
    public static final String ACCION_RESTAURADA = "RESTAURADA_BORRADOR";

    @Id
    private UUID id;

    @Column(name = "ficha_id", nullable = false, updatable = false)
    private UUID fichaId;

    @Column(name = "curso_id", nullable = false, updatable = false)
    private UUID cursoId;

    @Column(name = "inscripcion_id", nullable = false, updatable = false)
    private UUID inscripcionId;

    @Column(name = "titular_usuario_id", nullable = false, updatable = false)
    private UUID titularUsuarioId;

    @Column(name = "actor_usuario_id", nullable = false, updatable = false)
    private UUID actorUsuarioId;

    @Column(nullable = false, length = 30, updatable = false)
    private String accion;

    @Column(name = "estado_anterior", length = 20, updatable = false)
    private String estadoAnterior;

    @Column(name = "estado_nuevo", nullable = false, length = 20, updatable = false)
    private String estadoNuevo;

    @Column(name = "ficha_titulo", nullable = false, length = 200, updatable = false)
    private String fichaTitulo;

    @Column(name = "detalle_cambio", nullable = false, length = 600, updatable = false)
    private String detalleCambio;

    @Column(name = "ocurrido_en", nullable = false, updatable = false)
    private Instant ocurridoEn;

    protected AuditoriaFichaAsignada() {}

    public AuditoriaFichaAsignada(
            FichaAsignada ficha,
            UUID actorUsuarioId,
            String accion,
            String estadoAnterior,
            String detalleCambio) {
        this.id = UUID.randomUUID();
        this.fichaId = ficha.getId();
        this.cursoId = ficha.getCursoId();
        this.inscripcionId = ficha.getInscripcionId();
        this.titularUsuarioId = ficha.getTitularUsuarioId();
        this.actorUsuarioId = actorUsuarioId;
        this.accion = accion;
        this.estadoAnterior = estadoAnterior;
        this.estadoNuevo = ficha.getEstado();
        this.fichaTitulo = ficha.getTitulo();
        this.detalleCambio = detalleCambio;
        this.ocurridoEn = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getFichaId() { return fichaId; }
    public UUID getCursoId() { return cursoId; }
    public UUID getInscripcionId() { return inscripcionId; }
    public UUID getTitularUsuarioId() { return titularUsuarioId; }
    public UUID getActorUsuarioId() { return actorUsuarioId; }
    public String getAccion() { return accion; }
    public String getEstadoAnterior() { return estadoAnterior; }
    public String getEstadoNuevo() { return estadoNuevo; }
    public String getFichaTitulo() { return fichaTitulo; }
    public String getDetalleCambio() { return detalleCambio; }
    public Instant getOcurridoEn() { return ocurridoEn; }
}
