package cl.anatomix.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "respuesta_practica_curso")
public class RespuestaPracticaCurso {
    @Id private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "intento_id") private IntentoPracticaCurso intento;
    @Column(name = "actividad_id", nullable = false) private UUID actividadId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "pregunta_id") private Pregunta pregunta;
    @Column(name = "orden_global", nullable = false) private int ordenGlobal;
    @Column(nullable = false) private boolean respondida;
    @Column(nullable = false) private boolean comprobada;
    @Column(nullable = false) private boolean correcta;
    @Column(nullable = false) private BigDecimal puntos;
    @Column(name = "puntos_maximos", nullable = false) private BigDecimal puntosMaximos;
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "respuesta_practica_curso_opcion",
            joinColumns = @JoinColumn(name = "respuesta_id"),
            inverseJoinColumns = @JoinColumn(name = "opcion_id"))
    private Set<OpcionRespuesta> opcionesSeleccionadas = new LinkedHashSet<>();

    protected RespuestaPracticaCurso() {}

    public RespuestaPracticaCurso(UUID actividadId, Pregunta pregunta, int ordenGlobal) {
        this.id = UUID.randomUUID();
        this.actividadId = actividadId;
        this.pregunta = pregunta;
        this.ordenGlobal = ordenGlobal;
        this.respondida = false;
        this.comprobada = false;
        this.correcta = false;
        this.puntos = BigDecimal.ZERO;
        this.puntosMaximos = pregunta.getPuntos();
    }

    public void asignar(IntentoPracticaCurso intento) { this.intento = intento; }

    public void guardarSeleccion(Collection<OpcionRespuesta> seleccionadas) {
        this.opcionesSeleccionadas.clear();
        if (seleccionadas != null) {
            this.opcionesSeleccionadas.addAll(seleccionadas);
        }
        this.respondida = !this.opcionesSeleccionadas.isEmpty();
        this.correcta = false;
        this.puntos = BigDecimal.ZERO;
    }

    public void comprobar(Collection<OpcionRespuesta> seleccionadas, boolean correcta, BigDecimal puntosObtenidos) {
        this.opcionesSeleccionadas.clear();
        if (seleccionadas != null) {
            this.opcionesSeleccionadas.addAll(seleccionadas);
        }
        this.respondida = !this.opcionesSeleccionadas.isEmpty();
        this.comprobada = true;
        this.correcta = correcta;
        this.puntos = puntosObtenidos;
    }

    public void calificar(Collection<OpcionRespuesta> seleccionadas, boolean correcta, BigDecimal puntosObtenidos) {
        this.opcionesSeleccionadas.clear();
        if (seleccionadas != null) {
            this.opcionesSeleccionadas.addAll(seleccionadas);
        }
        this.respondida = !this.opcionesSeleccionadas.isEmpty();
        this.correcta = correcta;
        this.puntos = puntosObtenidos;
    }

    public UUID getId() { return id; }
    public IntentoPracticaCurso getIntento() { return intento; }
    public UUID getActividadId() { return actividadId; }
    public Pregunta getPregunta() { return pregunta; }
    public int getOrdenGlobal() { return ordenGlobal; }
    public boolean isRespondida() { return respondida; }
    public boolean isComprobada() { return comprobada; }
    public boolean isCorrecta() { return correcta; }
    public BigDecimal getPuntos() { return puntos; }
    public BigDecimal getPuntosMaximos() { return puntosMaximos; }
    public Set<OpcionRespuesta> getOpcionesSeleccionadas() { return opcionesSeleccionadas; }
}
