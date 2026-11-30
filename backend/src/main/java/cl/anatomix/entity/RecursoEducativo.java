package cl.anatomix.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** Identidad editorial y versión compartida por los recursos educativos. */
@Entity
@Inheritance(strategy = InheritanceType.JOINED)
@Table(name = "recurso_educativo")
public abstract class RecursoEducativo {
    @Id protected UUID id;
    @Column(nullable = false) protected String tipo;
    @Column(nullable = false) protected String titulo;
    @Column(nullable = false) protected String descripcion;
    @Column(nullable = false) protected String estado;
    @Column(name = "docente_usuario_id", nullable = false) protected UUID docenteId;
    @Column(name = "curso_id") protected UUID cursoId;
    @Column(name = "creado_en", nullable = false) protected Instant creadoEn;
    @Column(name = "actualizado_en", nullable = false) protected Instant actualizadoEn;
    @Column(name = "actualizado_por") protected UUID actualizadoPor;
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
}
