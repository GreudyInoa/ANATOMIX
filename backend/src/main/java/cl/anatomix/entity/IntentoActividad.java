package cl.anatomix.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "intento_actividad")
public class IntentoActividad {
    public static final String ESTADO_INICIADO = "INICIADO";
    public static final String ESTADO_ENTREGADO = "ENTREGADO";

    @Id private UUID id;
    @Column(name = "usuario_id", nullable = false) private UUID usuarioId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "actividad_id") private Actividad actividad;
    @Column(name = "curso_id") private UUID cursoId;
    @Column(nullable = false) private String estado;
    @Column(name = "iniciado_en", nullable = false) private Instant iniciadoEn;
    @Column(name = "entregado_en") private Instant entregadoEn;
    @Column(nullable = false) private BigDecimal puntaje;
    @Column(name = "numero_intento", nullable = false) private int numeroIntento = 1;
    @Column(name = "expira_en") private Instant expiraEn;
    @Column(name = "puntaje_maximo") private BigDecimal puntajeMaximo;
    @Column(name = "aprobado") private Boolean aprobado;
    @Column(name = "politica_puntuacion", nullable = false, updatable = false) private short politicaPuntuacion = 2;
    @Version private long version;
    @OneToMany(mappedBy = "intento", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<RespuestaIntento> respuestas = new ArrayList<>();

    protected IntentoActividad() {}

    public IntentoActividad(UUID usuarioId, Actividad actividad, BigDecimal puntaje) {
        id = UUID.randomUUID();
        this.usuarioId = usuarioId;
        this.actividad = actividad;
        this.cursoId = actividad.getCursoId();
        this.puntaje = puntaje;
        this.estado = ESTADO_ENTREGADO;
        this.iniciadoEn = Instant.now();
        this.entregadoEn = this.iniciadoEn;
        this.numeroIntento = 1;
    }

    public static IntentoActividad iniciar(UUID usuarioId, Actividad actividad, int numeroIntento,
            Instant expiraEn, BigDecimal puntajeMaximo) {
        return iniciar(usuarioId, actividad, actividad.getCursoId(), numeroIntento, expiraEn, puntajeMaximo);
    }

    public static IntentoActividad iniciar(UUID usuarioId, Actividad actividad, UUID cursoId, int numeroIntento,
            Instant expiraEn, BigDecimal puntajeMaximo) {
        IntentoActividad intento = new IntentoActividad();
        intento.id = UUID.randomUUID();
        intento.usuarioId = usuarioId;
        intento.actividad = actividad;
        intento.cursoId = cursoId;
        intento.estado = ESTADO_INICIADO;
        intento.iniciadoEn = Instant.now();
        intento.entregadoEn = null;
        intento.puntaje = BigDecimal.ZERO;
        intento.numeroIntento = Math.max(1, numeroIntento);
        intento.expiraEn = expiraEn;
        intento.puntajeMaximo = puntajeMaximo;
        intento.aprobado = null;
        return intento;
    }

    public void agregar(RespuestaIntento respuesta) { respuesta.asignar(this); respuestas.add(respuesta); }

    public void guardarBorrador(List<RespuestaIntento> borrador) {
        reconciliarRespuestas(borrador);
    }

    public void entregar(BigDecimal puntajeObtenido, BigDecimal puntajeMaximo, Boolean aprobado,
            List<RespuestaIntento> nuevasRespuestas) {
        this.estado = ESTADO_ENTREGADO;
        this.entregadoEn = Instant.now();
        this.puntaje = puntajeObtenido;
        this.puntajeMaximo = puntajeMaximo;
        this.aprobado = aprobado;
        reconciliarRespuestas(nuevasRespuestas);
    }

    // Reconcilia por pregunta_id en lugar de clear()+insert para no violar UNIQUE(intento_id, pregunta_id).
    private void reconciliarRespuestas(List<RespuestaIntento> destino) {
        java.util.Map<UUID, RespuestaIntento> actuales = new java.util.HashMap<>();
        for (RespuestaIntento r : this.respuestas) {
            actuales.put(r.getPregunta().getId(), r);
        }
        java.util.Set<UUID> conservadas = new java.util.HashSet<>();
        for (RespuestaIntento nueva : destino) {
            conservadas.add(nueva.getPregunta().getId());
        }
        this.respuestas.removeIf(r -> !conservadas.contains(r.getPregunta().getId()));
        for (RespuestaIntento nueva : destino) {
            RespuestaIntento existente = actuales.get(nueva.getPregunta().getId());
            if (existente != null) {
                existente.actualizar(nueva.getOpcionesSeleccionadas(), nueva.isCorrecta(), nueva.getPuntos());
            } else {
                agregar(nueva);
            }
        }
    }

    public UUID getId() { return id; }
    public UUID getUsuarioId() { return usuarioId; }
    public Actividad getActividad() { return actividad; }
    public short getPoliticaPuntuacion() { return politicaPuntuacion; }
    public UUID getCursoId() { return cursoId; }
    public String getEstado() { return estado; }
    public Instant getIniciadoEn() { return iniciadoEn; }
    public Instant getEntregadoEn() { return entregadoEn; }
    public BigDecimal getPuntaje() { return puntaje; }
    public int getNumeroIntento() { return numeroIntento; }
    public Instant getExpiraEn() { return expiraEn; }
    public BigDecimal getPuntajeMaximo() { return puntajeMaximo; }
    public Boolean getAprobado() { return aprobado; }
    public long getVersion() { return version; }
    public List<RespuestaIntento> getRespuestas() { return respuestas; }
}
