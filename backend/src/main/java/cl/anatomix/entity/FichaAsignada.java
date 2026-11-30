package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.PrimaryKeyJoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.CreatedBy;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

/**
 * Ficha educativa asignada por un docente propietario de curso a nombre de un estudiante inscrito.
 * Especializa {@link RecursoEducativo} mediante herencia JOINED y separa docente responsable de estudiante titular.
 */
@Entity
@Table(name = "ficha_asignada")
@PrimaryKeyJoinColumn(name = "id")
@EntityListeners(AuditingEntityListener.class)
public class FichaAsignada extends RecursoEducativo {
    public static final String TIPO_RECURSO = "FICHA_ASIGNADA";
    public static final String ESTADO_BORRADOR = "BORRADOR";
    public static final String ESTADO_PUBLICADA = "PUBLICADA";
    public static final String ESTADO_ELIMINADA = "ELIMINADA";

    @Column(name = "inscripcion_id", nullable = false, updatable = false)
    private UUID inscripcionId;

    @Column(name = "titular_usuario_id", nullable = false, updatable = false)
    private UUID titularUsuarioId;

    @CreatedBy
    @Column(name = "creado_por", nullable = false, updatable = false)
    private UUID creadoPor;

    @Column(nullable = false)
    private String contenido;

    @Column(name = "unidad_id")
    private UUID unidadId;

    @Column(name = "modelo_id")
    private UUID modeloId;

    @Column(name = "estructura_id")
    private UUID estructuraId;

    protected FichaAsignada() {}

    public static FichaAsignada crear(
            UUID docenteId,
            UUID cursoId,
            UUID inscripcionId,
            UUID titularUsuarioId,
            String titulo,
            String resumenPlano,
            String contenidoSanitizado,
            UUID unidadId,
            UUID modeloId,
            UUID estructuraId,
            boolean publicar) {
        Instant ahora = Instant.now();
        FichaAsignada ficha = new FichaAsignada();
        ficha.id = UUID.randomUUID();
        ficha.tipo = TIPO_RECURSO;
        ficha.docenteId = docenteId;
        ficha.cursoId = cursoId;
        ficha.inscripcionId = inscripcionId;
        ficha.titularUsuarioId = titularUsuarioId;
        ficha.creadoPor = docenteId;
        ficha.estado = publicar ? ESTADO_PUBLICADA : ESTADO_BORRADOR;
        ficha.creadoEn = ahora;
        ficha.actualizadoEn = ahora;
        ficha.actualizadoPor = docenteId;
        ficha.aplicarContenido(docenteId, titulo, resumenPlano, contenidoSanitizado, unidadId, modeloId, estructuraId);
        return ficha;
    }

    public UUID getInscripcionId() { return inscripcionId; }
    public UUID getTitularUsuarioId() { return titularUsuarioId; }
    public UUID getCreadoPor() { return creadoPor; }
    public String getContenido() { return contenido; }
    public UUID getUnidadId() { return unidadId; }
    public UUID getModeloId() { return modeloId; }
    public UUID getEstructuraId() { return estructuraId; }

    public void aplicarContenido(
            UUID actor,
            String nuevoTitulo,
            String resumenPlano,
            String contenidoSanitizado,
            UUID nuevaUnidadId,
            UUID nuevoModeloId,
            UUID nuevaEstructuraId) {
        this.titulo = nuevoTitulo.trim();
        this.descripcion = resumenPlano;
        this.contenido = contenidoSanitizado;
        this.unidadId = nuevaUnidadId;
        this.modeloId = nuevaEstructuraId != null ? nuevoModeloId : null;
        this.estructuraId = nuevaEstructuraId;
        tocar(actor);
    }

    public void cambiarPublicacion(UUID actor, boolean publicar) {
        this.estado = publicar ? ESTADO_PUBLICADA : ESTADO_BORRADOR;
        tocar(actor);
    }

    public void eliminarLogicamente(UUID actor) {
        Instant ahora = Instant.now();
        this.estado = ESTADO_ELIMINADA;
        this.eliminadoEn = ahora;
        this.eliminadoPor = actor;
        this.actualizadoEn = ahora;
        this.actualizadoPor = actor;
    }

    public void restaurarABorrador(UUID actor) {
        this.estado = ESTADO_BORRADOR;
        this.eliminadoEn = null;
        this.eliminadoPor = null;
        tocar(actor);
    }

    private void tocar(UUID actor) {
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }
}
