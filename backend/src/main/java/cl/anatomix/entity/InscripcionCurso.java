package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/**
 * Inscripción única de un estudiante en un curso privado.
 * Se conserva intacta al regenerar invitaciones o enviar el curso a la papelera durante 168 h (D18).
 */
@Entity
@Table(name = "inscripcion_curso", uniqueConstraints = @UniqueConstraint(
        name = "ux_inscripcion_curso_estudiante_curso",
        columnNames = { "curso_id", "estudiante_usuario_id" }))
public class InscripcionCurso {
    public static final String ACTIVA = "ACTIVA";
    public static final String CANCELADA = "CANCELADA";

    @Id
    private UUID id;

    @Column(name = "curso_id", nullable = false, updatable = false)
    private UUID cursoId;

    @Column(name = "estudiante_usuario_id", nullable = false, updatable = false)
    private UUID estudianteId;

    @Column(name = "invitacion_id")
    private UUID invitacionId;

    @Column(nullable = false, length = 20)
    private String estado;

    @Column(name = "inscrito_en", nullable = false, updatable = false)
    private Instant inscritoEn;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn;

    @Column(name = "creado_por", nullable = false, updatable = false)
    private UUID creadoPor;

    @Column(name = "actualizado_en", nullable = false)
    private Instant actualizadoEn;

    @Column(name = "actualizado_por", nullable = false)
    private UUID actualizadoPor;

    @Column(name = "fecha_limite_individual")
    private Instant fechaLimiteIndividual;

    @Column(name = "ampliacion_actualizada_en")
    private Instant ampliacionActualizadaEn;

    @Column(name = "ampliacion_actualizada_por")
    private UUID ampliacionActualizadaPor;

    @Column(name = "ampliacion_comentario", length = 500)
    private String ampliacionComentario;

    @Version
    private long version;

    protected InscripcionCurso() {}

    public InscripcionCurso(UUID cursoId, UUID estudianteId, UUID invitacionId) {
        Instant ahora = Instant.now();
        this.id = UUID.randomUUID();
        this.cursoId = cursoId;
        this.estudianteId = estudianteId;
        this.invitacionId = invitacionId;
        this.estado = ACTIVA;
        this.inscritoEn = ahora;
        this.creadoEn = ahora;
        this.creadoPor = estudianteId;
        this.actualizadoEn = ahora;
        this.actualizadoPor = estudianteId;
    }

    public UUID getId() { return id; }
    public UUID getCursoId() { return cursoId; }
    public UUID getEstudianteId() { return estudianteId; }
    public UUID getInvitacionId() { return invitacionId; }
    public String getEstado() { return estado; }
    public Instant getInscritoEn() { return inscritoEn; }
    public Instant getCreadoEn() { return creadoEn; }
    public UUID getCreadoPor() { return creadoPor; }
    public Instant getActualizadoEn() { return actualizadoEn; }
    public UUID getActualizadoPor() { return actualizadoPor; }
    public Instant getFechaLimiteIndividual() { return fechaLimiteIndividual; }
    public Instant getAmpliacionActualizadaEn() { return ampliacionActualizadaEn; }
    public UUID getAmpliacionActualizadaPor() { return ampliacionActualizadaPor; }
    public String getAmpliacionComentario() { return ampliacionComentario; }
    public long getVersion() { return version; }

    public boolean estaActiva() { return ACTIVA.equals(estado); }

    public void reactivar(UUID actor, UUID nuevaInvitacionId) {
        this.estado = ACTIVA;
        this.invitacionId = nuevaInvitacionId;
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }

    public void cancelar(UUID actor) {
        this.estado = CANCELADA;
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }

    public void reactivarPorDocente(UUID actor) {
        this.estado = ACTIVA;
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }

    public void concederAmpliacion(UUID actor, Instant nuevaFechaLimite, String comentario, Instant ahora) {
        this.fechaLimiteIndividual = nuevaFechaLimite;
        this.ampliacionActualizadaEn = ahora;
        this.ampliacionActualizadaPor = actor;
        this.ampliacionComentario = comentario != null && !comentario.isBlank() ? comentario.trim() : null;
        this.actualizadoEn = ahora;
        this.actualizadoPor = actor;
    }
}
