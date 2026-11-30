package cl.anatomix.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "respuesta_intento")
public class RespuestaIntento {
    @Id private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "intento_id") private IntentoActividad intento;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "pregunta_id") private Pregunta pregunta;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "opcion_id") private OpcionRespuesta opcion;
    @Column(nullable = false) private boolean correcta;
    @Column(nullable = false) private BigDecimal puntos;
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "respuesta_intento_opcion",
            joinColumns = @JoinColumn(name = "respuesta_intento_id"),
            inverseJoinColumns = @JoinColumn(name = "opcion_id"))
    private Set<OpcionRespuesta> opcionesSeleccionadas = new LinkedHashSet<>();

    protected RespuestaIntento() {}

    public RespuestaIntento(Pregunta pregunta, OpcionRespuesta opcion) {
        id = UUID.randomUUID();
        this.pregunta = pregunta;
        this.opcion = opcion;
        if (opcion != null) {
            this.opcionesSeleccionadas.add(opcion);
        }
        correcta = opcion != null && opcion.isCorrecta();
        puntos = correcta ? pregunta.getPuntos() : BigDecimal.ZERO;
    }

    public RespuestaIntento(Pregunta pregunta, Collection<OpcionRespuesta> seleccionadas,
            boolean correcta, BigDecimal puntos) {
        id = UUID.randomUUID();
        this.pregunta = pregunta;
        if (seleccionadas != null) {
            this.opcionesSeleccionadas.addAll(seleccionadas);
            if (this.opcionesSeleccionadas.size() == 1) {
                this.opcion = this.opcionesSeleccionadas.iterator().next();
            }
        }
        this.correcta = correcta;
        this.puntos = puntos;
    }

    public void asignar(IntentoActividad intento) { this.intento = intento; }

    public void actualizar(Collection<OpcionRespuesta> seleccionadas, boolean correcta, BigDecimal puntos) {
        this.opcionesSeleccionadas.clear();
        this.opcion = null;
        if (seleccionadas != null) {
            this.opcionesSeleccionadas.addAll(seleccionadas);
            if (this.opcionesSeleccionadas.size() == 1) {
                this.opcion = this.opcionesSeleccionadas.iterator().next();
            }
        }
        this.correcta = correcta;
        this.puntos = puntos;
    }

    public Pregunta getPregunta() { return pregunta; }
    public OpcionRespuesta getOpcion() { return opcion; }
    public Set<OpcionRespuesta> getOpcionesSeleccionadas() { return opcionesSeleccionadas; }
    public boolean isCorrecta() { return correcta; }
    public BigDecimal getPuntos() { return puntos; }
}
