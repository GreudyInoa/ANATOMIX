package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/** Solicitud de ampliación individual de plazo enviada por un estudiante inscrito en un curso. */
@Entity
@Table(name = "solicitud_ampliacion_curso")
public class SolicitudAmpliacionCurso {
    public static final String PENDIENTE = "PENDIENTE";
    public static final String APROBADA = "APROBADA";
    public static final String RECHAZADA = "RECHAZADA";

    @Id
    private UUID id;

    @Column(name = "inscripcion_id", nullable = false, updatable = false)
    private UUID inscripcionId;

    @Column(name = "curso_id", nullable = false, updatable = false)
    private UUID cursoId;

    @Column(name = "estudiante_usuario_id", nullable = false, updatable = false)
    private UUID estudianteId;

    @Column(nullable = false, length = 1000)
    private String motivo;

    @Column(nullable = false, length = 20)
    private String estado;

    @Column(name = "fecha_limite_anterior")
    private Instant fechaLimiteAnterior;

    @Column(name = "fecha_limite_otorgada")
    private Instant fechaLimiteOtorgada;

    @Column(name = "comentario_docente", length = 500)
    private String comentarioDocente;

    @Column(name = "resuelto_por")
    private UUID resueltoPor;

    @Column(name = "resuelto_en")
    private Instant resueltoEn;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn;

    @Column(name = "actualizado_en", nullable = false)
    private Instant actualizadoEn;

    @Version
    private long version;

    protected SolicitudAmpliacionCurso() {}

    public SolicitudAmpliacionCurso(
            UUID inscripcionId,
            UUID cursoId,
            UUID estudianteId,
            String motivo,
            Instant fechaLimiteAnterior,
            Instant ahora) {
        this.id = UUID.randomUUID();
        this.inscripcionId = inscripcionId;
        this.cursoId = cursoId;
        this.estudianteId = estudianteId;
        this.motivo = motivo.trim();
        this.estado = PENDIENTE;
        this.fechaLimiteAnterior = fechaLimiteAnterior;
        this.creadoEn = ahora;
        this.actualizadoEn = ahora;
    }

    public UUID getId() { return id; }
    public UUID getInscripcionId() { return inscripcionId; }
    public UUID getCursoId() { return cursoId; }
    public UUID getEstudianteId() { return estudianteId; }
    public String getMotivo() { return motivo; }
    public String getEstado() { return estado; }
    public Instant getFechaLimiteAnterior() { return fechaLimiteAnterior; }
    public Instant getFechaLimiteOtorgada() { return fechaLimiteOtorgada; }
    public String getComentarioDocente() { return comentarioDocente; }
    public UUID getResueltoPor() { return resueltoPor; }
    public Instant getResueltoEn() { return resueltoEn; }
    public Instant getCreadoEn() { return creadoEn; }
    public Instant getActualizadoEn() { return actualizadoEn; }
    public long getVersion() { return version; }

    public boolean estaPendiente() { return PENDIENTE.equals(estado); }

    public void aprobar(UUID docenteId, Instant limiteAnterior, Instant nuevaFechaLimite, String comentario, Instant ahora) {
        this.estado = APROBADA;
        this.fechaLimiteAnterior = limiteAnterior;
        this.fechaLimiteOtorgada = nuevaFechaLimite;
        this.comentarioDocente = limpiarComentario(comentario);
        this.resueltoPor = docenteId;
        this.resueltoEn = ahora;
        this.actualizadoEn = ahora;
    }

    public void rechazar(UUID docenteId, String comentario, Instant ahora) {
        this.estado = RECHAZADA;
        this.fechaLimiteOtorgada = null;
        this.comentarioDocente = limpiarComentario(comentario);
        this.resueltoPor = docenteId;
        this.resueltoEn = ahora;
        this.actualizadoEn = ahora;
    }

    private String limpiarComentario(String comentario) {
        return comentario != null && !comentario.isBlank() ? comentario.trim() : null;
    }
}
