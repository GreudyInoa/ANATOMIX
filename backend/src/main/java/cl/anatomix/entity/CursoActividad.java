package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.util.UUID;

/**
 * Asociación ordenada entre un curso privado y una {@link Actividad} educativa.
 * Permite compartir una misma actividad propia entre múltiples cursos sin duplicarla
 * y protege actividades compartidas frente a la purga futura de un curso (D18).
 */
@Entity
@Table(name = "curso_actividad", uniqueConstraints = @UniqueConstraint(
        name = "ux_curso_actividad_curso_actividad",
        columnNames = { "curso_id", "actividad_id" }))
public class CursoActividad {
    public static final String ORIGEN_CREADA = "CREADA";
    public static final String ORIGEN_VINCULADA = "VINCULADA";
    public static final String ORIGEN_COPIA = "COPIA";

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "curso_id", nullable = false, updatable = false)
    private Curso curso;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "actividad_id", nullable = false, updatable = false)
    private Actividad actividad;

    @Column(nullable = false)
    private int orden;

    @Column(name = "origen_incorporacion", nullable = false, length = 20, updatable = false)
    private String origenIncorporacion = ORIGEN_CREADA;

    @Column(name = "agregado_en", nullable = false, updatable = false)
    private Instant agregadoEn;

    @Column(name = "agregado_por", nullable = false, updatable = false)
    private UUID agregadoPor;

    protected CursoActividad() {}

    public CursoActividad(Curso curso, Actividad actividad, int orden, UUID agregadoPor) {
        this(curso, actividad, orden, agregadoPor, ORIGEN_CREADA);
    }

    public CursoActividad(Curso curso, Actividad actividad, int orden, UUID agregadoPor, String origenIncorporacion) {
        this.id = UUID.randomUUID();
        this.curso = curso;
        this.actividad = actividad;
        this.orden = Math.max(0, orden);
        this.origenIncorporacion = origenIncorporacion == null ? ORIGEN_CREADA : origenIncorporacion;
        this.agregadoEn = Instant.now();
        this.agregadoPor = agregadoPor;
    }

    public UUID getId() { return id; }
    public Curso getCurso() { return curso; }
    public Actividad getActividad() { return actividad; }
    public int getOrden() { return orden; }
    public String getOrigenIncorporacion() { return origenIncorporacion; }
    public boolean esVinculada() { return ORIGEN_VINCULADA.equals(origenIncorporacion); }
    public Instant getAgregadoEn() { return agregadoEn; }
    public UUID getAgregadoPor() { return agregadoPor; }

    public void actualizarOrden(int nuevoOrden) {
        this.orden = Math.max(0, nuevoOrden);
    }
}
