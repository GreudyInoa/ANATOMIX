package cl.anatomix.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "respuesta_intento")
public class RespuestaIntento {
    @Id private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "intento_id") private IntentoActividad intento;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "pregunta_id") private Pregunta pregunta;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "opcion_id") private OpcionRespuesta opcion;
    @Column(nullable = false) private boolean correcta;
    @Column(nullable = false) private BigDecimal puntos;
    protected RespuestaIntento() {}
    public RespuestaIntento(Pregunta pregunta, OpcionRespuesta opcion) {
        id = UUID.randomUUID(); this.pregunta = pregunta; this.opcion = opcion;
        correcta = opcion.isCorrecta(); puntos = correcta ? pregunta.getPuntos() : BigDecimal.ZERO;
    }
    public void asignar(IntentoActividad intento) { this.intento = intento; }
    public Pregunta getPregunta() { return pregunta; }
    public OpcionRespuesta getOpcion() { return opcion; }
    public boolean isCorrecta() { return correcta; }
    public BigDecimal getPuntos() { return puntos; }
}
