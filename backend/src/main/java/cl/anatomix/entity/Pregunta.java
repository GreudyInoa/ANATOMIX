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
    @Column(name = "tipo", nullable = false, length = 30) private String tipo = TipoPregunta.ALTERNATIVAS.name();
    @Column(name = "seleccion_multiple", nullable = false) private boolean seleccionMultiple;
    @OneToMany(mappedBy = "pregunta", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 32)
    @OrderBy("orden ASC") private List<OpcionRespuesta> opciones = new ArrayList<>();

    protected Pregunta() {}
    public Pregunta(String enunciado, String explicacion, BigDecimal puntos, int orden) {
        this(TipoPregunta.ALTERNATIVAS.name(), enunciado, explicacion, puntos, orden, false);
    }
    public Pregunta(String tipo, String enunciado, String explicacion, BigDecimal puntos, int orden,
            boolean seleccionMultiple) {
        id = UUID.randomUUID();
        this.tipo = tipo;
        this.enunciado = enunciado.trim();
        this.explicacion = explicacion == null ? "" : explicacion.trim();
        this.puntos = puntos;
        this.orden = orden;
        this.seleccionMultiple = TipoPregunta.ALTERNATIVAS.name().equals(tipo) && seleccionMultiple;
    }
    public void asignar(Actividad actividad) { this.actividad = actividad; }
    public void agregar(OpcionRespuesta opcion) { opcion.asignar(this); opciones.add(opcion); }
    public void actualizarContenido(String tipo, String enunciado, String explicacion, BigDecimal puntos,
            boolean seleccionMultiple) {
        this.tipo = tipo;
        this.enunciado = enunciado.trim();
        this.explicacion = explicacion == null ? "" : explicacion.trim();
        this.puntos = puntos;
        this.seleccionMultiple = TipoPregunta.ALTERNATIVAS.name().equals(tipo) && seleccionMultiple;
    }
    public void actualizarOrden(int nuevoOrden) { this.orden = nuevoOrden; }
    public void limpiarOpciones() { this.opciones.clear(); }
    public UUID getId() { return id; }
    public String getTipo() { return tipo; }
    public boolean isSeleccionMultiple() { return seleccionMultiple; }
    public String getEnunciado() { return enunciado; }
    public String getExplicacion() { return explicacion; }
    public BigDecimal getPuntos() { return puntos; }
    public int getOrden() { return orden; }
    public List<OpcionRespuesta> getOpciones() { return opciones; }
}
