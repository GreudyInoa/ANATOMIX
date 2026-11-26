package cl.anatomix.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "pregunta")
public class Pregunta {
    @Id private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "actividad_id") private Actividad actividad;
    @Column(nullable = false) private String enunciado;
    @Column(nullable = false) private String explicacion;
    @Column(nullable = false) private BigDecimal puntos;
    @Column(nullable = false) private int orden;
    @OneToMany(mappedBy = "pregunta", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 32)
    @OrderBy("orden ASC") private List<OpcionRespuesta> opciones = new ArrayList<>();

    protected Pregunta() {}
    public Pregunta(String enunciado, String explicacion, BigDecimal puntos, int orden) {
        id = UUID.randomUUID(); this.enunciado = enunciado.trim(); this.explicacion = explicacion.trim();
        this.puntos = puntos; this.orden = orden;
    }
    public void asignar(Actividad actividad) { this.actividad = actividad; }
    public void agregar(OpcionRespuesta opcion) { opcion.asignar(this); opciones.add(opcion); }
    public UUID getId() { return id; }
    public String getEnunciado() { return enunciado; }
    public String getExplicacion() { return explicacion; }
    public BigDecimal getPuntos() { return puntos; }
    public int getOrden() { return orden; }
    public List<OpcionRespuesta> getOpciones() { return opciones; }
}
