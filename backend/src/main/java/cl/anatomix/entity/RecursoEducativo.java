package cl.anatomix.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedBy;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

/**
 * Entidad raíz abstracta de la jerarquía de herencia JPA {@link InheritanceType#JOINED} sobre la
 * tabla {@code recurso_educativo}.
 *
 * <p>Centraliza identidad, tipo, metadatos editoriales, pertenencia opcional a curso
 * ({@code curso_id}), auditoría de modificación/baja lógica y control de concurrencia optimista
 * {@link Version} compartidos por las subclases {@link Actividad}, {@link RecursoCurso},
 * {@link VideoEducativo} y {@link FichaAsignada}.
 */
@Entity
@Inheritance(strategy = InheritanceType.JOINED)
@Table(name = "recurso_educativo")
@EntityListeners(AuditingEntityListener.class)
public abstract class RecursoEducativo {
    public static final String ESTADO_BORRADOR = "BORRADOR";
    public static final String ESTADO_PUBLICADA = "PUBLICADA";
    public static final String ESTADO_ARCHIVADA = "ARCHIVADA";
    public static final String ESTADO_ELIMINADA = "ELIMINADA";

    @Id protected UUID id;
    @Column(nullable = false) protected String tipo;
    @Column(nullable = false) protected String titulo;
    @Column(nullable = false) protected String descripcion;
    @Column(nullable = false) protected String estado;
    @Column(name = "docente_usuario_id", nullable = false, updatable = false) protected UUID docenteId;
    @Column(name = "curso_id") protected UUID cursoId;
    @CreatedDate @Column(name = "creado_en", nullable = false, updatable = false) protected Instant creadoEn;
    @LastModifiedDate @Column(name = "actualizado_en", nullable = false) protected Instant actualizadoEn;
    @LastModifiedBy @Column(name = "actualizado_por") protected UUID actualizadoPor;
    @Column(name = "eliminado_en") protected Instant eliminadoEn;
    @Column(name = "eliminado_por") protected UUID eliminadoPor;
    @Version protected long version;

    protected RecursoEducativo() {}
    public UUID getId() { return id; }
    public String getTipo() { return tipo; }
    public String getTitulo() { return titulo; }
    public String getDescripcion() { return descripcion; }
    public String getEstado() { return estado; }
    public UUID getDocenteId() { return docenteId; }
    public UUID getCursoId() { return cursoId; }
    public Instant getCreadoEn() { return creadoEn; }
    public Instant getActualizadoEn() { return actualizadoEn; }
    public UUID getActualizadoPor() { return actualizadoPor; }
    public Instant getEliminadoEn() { return eliminadoEn; }
    public UUID getEliminadoPor() { return eliminadoPor; }
    public long getVersion() { return version; }

    /**
     * Identificador opcional de la unidad anatómica asociada al recurso educativo.
     *
     * @return identificador de la unidad o {@code null} si el subtipo no se vincula a una unidad específica.
     */
    public UUID getUnidadId() {
        return null;
    }

    /**
     * Restaura un recurso eliminado lógicamente al estado {@link #ESTADO_BORRADOR}, limpiando sus
     * marcas de baja lógica y registrando el actor responsable.
     *
     * @param actor identificador del usuario que restaura el recurso.
     */
    public void restaurarABorrador(UUID actor) {
        this.estado = ESTADO_BORRADOR;
        this.eliminadoEn = null;
        this.eliminadoPor = null;
        tocar(actor);
    }

    protected void marcarEliminado(UUID actor) {
        Instant ahora = Instant.now();
        this.estado = ESTADO_ELIMINADA;
        this.eliminadoEn = ahora;
        this.eliminadoPor = actor;
        this.actualizadoEn = ahora;
        this.actualizadoPor = actor;
    }

    protected void tocar(UUID actor) {
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }
}
