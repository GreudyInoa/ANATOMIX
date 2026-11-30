package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.BatchSize;

/** Asociación entre un curso y un modelo anatómico con sus estructuras seleccionadas. */
@Entity
@Table(name = "curso_modelo", uniqueConstraints = @UniqueConstraint(name = "ux_curso_modelo_curso_modelo",
        columnNames = { "curso_id", "modelo_id" }))
public class CursoModelo {
    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "curso_id", nullable = false, updatable = false)
    private Curso curso;

    @Column(name = "modelo_id", nullable = false, updatable = false)
    private UUID modeloId;

    @Column(nullable = false)
    private int orden;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "curso_modelo_estructura",
            joinColumns = @JoinColumn(name = "curso_modelo_id"),
            inverseJoinColumns = @JoinColumn(name = "estructura_id"))
    @BatchSize(size = 50)
    private Set<EstructuraAnatomica> estructuras = new HashSet<>();

    protected CursoModelo() {}

    public CursoModelo(Curso curso, UUID modeloId, int orden, Set<EstructuraAnatomica> estructuras) {
        this.id = UUID.randomUUID();
        this.curso = curso;
        this.modeloId = modeloId;
        this.orden = orden;
        if (estructuras != null) this.estructuras.addAll(estructuras);
    }

    public UUID getId() { return id; }
    public Curso getCurso() { return curso; }
    public UUID getModeloId() { return modeloId; }
    public int getOrden() { return orden; }
    public Set<EstructuraAnatomica> getEstructuras() { return estructuras; }

    /** Actualiza el orden y reconcilia las estructuras seleccionadas sin recrear la asociación padre. */
    public void actualizar(int orden, Set<EstructuraAnatomica> nuevas) {
        this.orden = orden;
        if (nuevas == null || nuevas.isEmpty()) {
            this.estructuras.clear();
            return;
        }
        this.estructuras.retainAll(nuevas);
        this.estructuras.addAll(nuevas);
    }
}
