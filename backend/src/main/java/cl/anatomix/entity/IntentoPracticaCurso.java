package cl.anatomix.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "intento_practica_curso")
public class IntentoPracticaCurso {
    public static final String ESTADO_INICIADO = "INICIADO";
    public static final String ESTADO_ENTREGADO = "ENTREGADO";

    @Id private UUID id;
    @Column(name = "curso_id", nullable = false, updatable = false) private UUID cursoId;
    @Column(name = "usuario_id", nullable = false, updatable = false) private UUID usuarioId;
    @Column(name = "numero_intento", nullable = false) private int numeroIntento;
    @Column(nullable = false) private String estado;
    @Column(name = "iniciado_en", nullable = false, updatable = false) private Instant iniciadoEn;
    @Column(name = "entregado_en") private Instant entregadoEn;
    @Column(nullable = false) private BigDecimal puntaje;
    @Column(name = "puntaje_maximo", nullable = false) private BigDecimal puntajeMaximo;
    @Column(name = "total_preguntas", nullable = false) private int totalPreguntas;
    @Column(nullable = false) private int correctas;
    @Version private long version;
    @Column(name = "politica_puntuacion", nullable = false, updatable = false) private short politicaPuntuacion = 2;
    @OneToMany(mappedBy = "intento", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("ordenGlobal ASC")
    private Set<RespuestaPracticaCurso> respuestas = new LinkedHashSet<>();

    protected IntentoPracticaCurso() {}

    public static IntentoPracticaCurso iniciar(UUID cursoId, UUID usuarioId, int numeroIntento,
            BigDecimal puntajeMaximo, int totalPreguntas) {
        IntentoPracticaCurso intento = new IntentoPracticaCurso();
        intento.id = UUID.randomUUID();
        intento.cursoId = cursoId;
        intento.usuarioId = usuarioId;
        intento.numeroIntento = Math.max(1, numeroIntento);
        intento.estado = ESTADO_INICIADO;
        intento.iniciadoEn = Instant.now();
        intento.entregadoEn = null;
        intento.puntaje = BigDecimal.ZERO;
        intento.puntajeMaximo = puntajeMaximo;
        intento.totalPreguntas = totalPreguntas;
        intento.correctas = 0;
        return intento;
    }

    public void agregarRespuesta(RespuestaPracticaCurso r) {
        r.asignar(this);
        this.respuestas.add(r);
    }

    public void entregar(BigDecimal puntajeObtenido, BigDecimal puntajeMax, int totalCorrectas) {
        this.estado = ESTADO_ENTREGADO;
        this.entregadoEn = Instant.now();
        this.puntaje = puntajeObtenido;
        this.puntajeMaximo = puntajeMax;
        this.correctas = totalCorrectas;
    }

    public UUID getId() { return id; }
    public short getPoliticaPuntuacion() { return politicaPuntuacion; }
    public UUID getCursoId() { return cursoId; }
    public UUID getUsuarioId() { return usuarioId; }
    public int getNumeroIntento() { return numeroIntento; }
    public String getEstado() { return estado; }
    public Instant getIniciadoEn() { return iniciadoEn; }
    public Instant getEntregadoEn() { return entregadoEn; }
    public BigDecimal getPuntaje() { return puntaje; }
    public BigDecimal getPuntajeMaximo() { return puntajeMaximo; }
    public int getTotalPreguntas() { return totalPreguntas; }
    public int getCorrectas() { return correctas; }
    public long getVersion() { return version; }
    public Set<RespuestaPracticaCurso> getRespuestas() { return respuestas; }
}
