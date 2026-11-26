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
    @Id private UUID id;
    @Column(name = "usuario_id", nullable = false) private UUID usuarioId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "actividad_id") private Actividad actividad;
    @Column(nullable = false) private String estado;
    @Column(name = "iniciado_en", nullable = false) private Instant iniciadoEn;
    @Column(name = "entregado_en", nullable = false) private Instant entregadoEn;
    @Column(nullable = false) private BigDecimal puntaje;
    @OneToMany(mappedBy = "intento", cascade = CascadeType.ALL) private List<RespuestaIntento> respuestas = new ArrayList<>();
    protected IntentoActividad() {}
    public IntentoActividad(UUID usuarioId, Actividad actividad, BigDecimal puntaje) {
        id = UUID.randomUUID(); this.usuarioId = usuarioId; this.actividad = actividad;
        this.puntaje = puntaje; estado = "ENTREGADO"; iniciadoEn = Instant.now(); entregadoEn = iniciadoEn;
    }
    public void agregar(RespuestaIntento respuesta) { respuesta.asignar(this); respuestas.add(respuesta); }
    public UUID getId() { return id; }
    public BigDecimal getPuntaje() { return puntaje; }
    public List<RespuestaIntento> getRespuestas() { return respuestas; }
}
