package cl.anatomix.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "opcion_respuesta")
public class OpcionRespuesta {
    @Id private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "pregunta_id") private Pregunta pregunta;
    @Column(nullable = false) private String texto;
    @Column(nullable = false) private int orden;
    @Column(nullable = false) private boolean correcta;
    protected OpcionRespuesta() {}
    public OpcionRespuesta(String texto, int orden, boolean correcta) {
        id = UUID.randomUUID(); this.texto = texto.trim(); this.orden = orden; this.correcta = correcta;
    }
    public void asignar(Pregunta pregunta) { this.pregunta = pregunta; }
    public UUID getId() { return id; }
    public String getTexto() { return texto; }
    public int getOrden() { return orden; }
    public boolean isCorrecta() { return correcta; }
}
