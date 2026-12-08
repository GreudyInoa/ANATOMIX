package cl.anatomix.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.BatchSize;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedBy;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

/** Curso privado de un docente. La eliminación es lógica y la restauración devuelve a BORRADOR. */
@Entity
@Table(name = "curso")
@EntityListeners(AuditingEntityListener.class)
public class Curso {
    public static final String BORRADOR = "BORRADOR";
    public static final String PUBLICADO = "PUBLICADO";
    public static final String FINALIZADO = "FINALIZADO";
    public static final String ELIMINADO = "ELIMINADO";

    @Id private UUID id;
    @Column(name = "docente_usuario_id", nullable = false, updatable = false) private UUID docenteId;
    @Column(nullable = false) private String nombre;
    @Column(nullable = false) private String descripcion;
    @Column(nullable = false) private String estado;
    @CreatedDate @Column(name = "creado_en", nullable = false, updatable = false) private Instant creadoEn;
    @LastModifiedDate @Column(name = "actualizado_en", nullable = false) private Instant actualizadoEn;
    @LastModifiedBy @Column(name = "actualizado_por", nullable = false) private UUID actualizadoPor;
    @Column(name = "eliminado_en") private Instant eliminadoEn;
    @Column(name = "eliminado_por") private UUID eliminadoPor;
    @Column(name = "restaurado_en") private Instant restauradoEn;
    @Column(name = "restaurado_por") private UUID restauradoPor;
    @Column(name = "duracion_semanas") private Integer duracionSemanas;
    @Column(name = "primera_publicacion_en") private Instant primeraPublicacionEn;
    @Column(name = "fecha_fin_general") private Instant fechaFinGeneral;
    @OneToMany(mappedBy = "curso", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @BatchSize(size = 50)
    private Set<CursoModelo> modelos = new LinkedHashSet<>();
    @Version private long version;
    @Column(name = "version_regla_educativa", nullable = false, updatable = false)
    private short versionReglaEducativa = 1;

    /**
     * Selección anatómica ya validada por el servicio para aplicar sobre el curso.
     *
     * @param modeloId identificador del modelo anatómico asociado.
     * @param orden posición de presentación del modelo dentro del curso.
     * @param estructuras conjunto de estructuras anatómicas seleccionadas del modelo.
     */
    public record SeleccionConfigurada(UUID modeloId, int orden, Set<EstructuraAnatomica> estructuras) {}

    protected Curso() {}

    public Curso(UUID docenteId, String nombre, String descripcion, Integer duracionSemanas) {
        this.id = UUID.randomUUID();
        this.docenteId = docenteId;
        this.estado = BORRADOR;
        this.versionReglaEducativa = 3;
        this.creadoEn = Instant.now();
        editar(docenteId, nombre, descripcion, duracionSemanas);
    }

    public Integer getDuracionSemanas() { return duracionSemanas; }
    public Instant getPrimeraPublicacionEn() { return primeraPublicacionEn; }
    public Instant getFechaFinGeneral() { return fechaFinGeneral; }
    public Set<CursoModelo> getModelos() { return modelos; }

    /** Reconcilia las selecciones anatómicas del curso sin violar la unicidad (curso_id, modelo_id). */
    public void configurarAnatomia(UUID actor, List<SeleccionConfigurada> nuevas) {
        if (nuevas == null || nuevas.isEmpty()) {
            this.modelos.clear();
            tocar(actor);
            return;
        }
        Map<UUID, CursoModelo> existentes = new HashMap<>();
        for (CursoModelo actual : this.modelos) {
            existentes.put(actual.getModeloId(), actual);
        }
        Set<UUID> conservados = new HashSet<>();
        for (SeleccionConfigurada sel : nuevas) {
            conservados.add(sel.modeloId());
        }
        this.modelos.removeIf(actual -> !conservados.contains(actual.getModeloId()));
        for (SeleccionConfigurada sel : nuevas) {
            CursoModelo existente = existentes.get(sel.modeloId());
            if (existente != null) {
                existente.actualizar(sel.orden(), sel.estructuras());
            } else {
                this.modelos.add(new CursoModelo(this, sel.modeloId(), sel.orden(), sel.estructuras()));
            }
        }
        tocar(actor);
    }

    public UUID getId() { return id; }
    public UUID getDocenteId() { return docenteId; }
    public String getNombre() { return nombre; }
    public String getDescripcion() { return descripcion; }
    public String getEstado() { return estado; }
    public Instant getCreadoEn() { return creadoEn; }
    public Instant getActualizadoEn() { return actualizadoEn; }
    public Instant getEliminadoEn() { return eliminadoEn; }
    public Instant getRestauradoEn() { return restauradoEn; }
    public long getVersion() { return version; }
    public short getVersionReglaEducativa() { return versionReglaEducativa; }
    public boolean usaReglaEducativaNueva() { return versionReglaEducativa >= 2; }
    public boolean usaPracticasPorModelo() { return versionReglaEducativa >= 3; }

    public void editar(UUID actor, String nombre, String descripcion, Integer duracionSemanas) {
        this.nombre = nombre.trim();
        this.descripcion = descripcion.trim();
        this.duracionSemanas = duracionSemanas;
        tocar(actor);
    }

    public void cambiarEstado(UUID actor, String nuevoEstado) {
        this.estado = nuevoEstado;
        tocar(actor);
    }

    /** Registra la primera publicación efectiva y fija el vencimiento general una sola vez. */
    public void registrarPrimeraPublicacionSiAusente(Instant momento) {
        if (this.primeraPublicacionEn != null) {
            return;
        }
        this.primeraPublicacionEn = momento;
        if (this.duracionSemanas != null && this.duracionSemanas > 0) {
            this.fechaFinGeneral = momento.plus(this.duracionSemanas.longValue() * 7L, java.time.temporal.ChronoUnit.DAYS);
        }
    }

    public void actualizarFechaFinGeneral(Instant nuevaFechaFinGeneral) {
        this.fechaFinGeneral = nuevaFechaFinGeneral;
    }

    public void eliminar(UUID actor) {
        this.estado = ELIMINADO;
        this.eliminadoEn = Instant.now();
        this.eliminadoPor = actor;
        tocar(actor);
    }

    public void restaurar(UUID actor) {
        this.estado = BORRADOR;
        this.eliminadoEn = null;
        this.eliminadoPor = null;
        this.restauradoEn = Instant.now();
        this.restauradoPor = actor;
        tocar(actor);
    }

    private void tocar(UUID actor) {
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }
}
