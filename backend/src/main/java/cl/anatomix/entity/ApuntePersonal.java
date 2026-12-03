package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.CreatedBy;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedBy;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

@Entity
@Table(name = "apunte_personal")
@EntityListeners(AuditingEntityListener.class)
public class ApuntePersonal {
    @Id private UUID id;
    @Column(name = "estudiante_usuario_id", nullable = false, updatable = false) private UUID estudianteUsuarioId;
    @Column(nullable = false, length = 200) private String titulo;
    @Column(nullable = false, columnDefinition = "text") private String contenido;
    @Column(name = "categoria_anatomica", length = 80) private String categoriaAnatomica;
    @Column(name = "estructura_id") private UUID estructuraId;
    @CreatedDate @Column(name = "creado_en", nullable = false, updatable = false) private Instant creadoEn;
    @CreatedBy @Column(name = "creado_por", nullable = false, updatable = false) private UUID creadoPor;
    @LastModifiedDate @Column(name = "actualizado_en", nullable = false) private Instant actualizadoEn;
    @LastModifiedBy @Column(name = "actualizado_por", nullable = false) private UUID actualizadoPor;
    @Column(name = "eliminado_en") private Instant eliminadoEn;
    @Column(name = "eliminado_por") private UUID eliminadoPor;
    @Version private long version;

    protected ApuntePersonal() {}

    public ApuntePersonal(UUID estudianteUsuarioId, String titulo, String contenido,
            String categoriaAnatomica, UUID estructuraId) {
        this.id = UUID.randomUUID();
        this.estudianteUsuarioId = estudianteUsuarioId;
        this.creadoEn = Instant.now();
        this.creadoPor = estudianteUsuarioId;
        editar(estudianteUsuarioId, titulo, contenido, categoriaAnatomica, estructuraId);
    }

    public void editar(UUID actor, String titulo, String contenido,
            String categoriaAnatomica, UUID estructuraId) {
        this.titulo = titulo.trim();
        this.contenido = contenido.trim();
        this.categoriaAnatomica = categoriaAnatomica == null || categoriaAnatomica.isBlank()
                ? null : categoriaAnatomica.trim();
        this.estructuraId = estructuraId;
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }

    public void eliminar(UUID actor) {
        Instant ahora = Instant.now();
        this.eliminadoEn = ahora;
        this.eliminadoPor = actor;
        this.actualizadoEn = ahora;
        this.actualizadoPor = actor;
    }

    public void restaurar(UUID actor) {
        this.eliminadoEn = null;
        this.eliminadoPor = null;
        this.actualizadoEn = Instant.now();
        this.actualizadoPor = actor;
    }

    public boolean estaEliminado() { return eliminadoEn != null; }

    public UUID getId() { return id; }
    public UUID getEstudianteUsuarioId() { return estudianteUsuarioId; }
    public String getTitulo() { return titulo; }
    public String getContenido() { return contenido; }
    public String getCategoriaAnatomica() { return categoriaAnatomica; }
    public UUID getEstructuraId() { return estructuraId; }
    public Instant getCreadoEn() { return creadoEn; }
    public UUID getCreadoPor() { return creadoPor; }
    public Instant getActualizadoEn() { return actualizadoEn; }
    public UUID getActualizadoPor() { return actualizadoPor; }
    public Instant getEliminadoEn() { return eliminadoEn; }
    public UUID getEliminadoPor() { return eliminadoPor; }
    public long getVersion() { return version; }
}
