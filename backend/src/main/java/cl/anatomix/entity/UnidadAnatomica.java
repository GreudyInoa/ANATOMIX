package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** Unidad anatómica del catálogo (lectura). */
@Entity
@Table(name = "unidad_anatomica")
public class UnidadAnatomica {
    public static final String DISPONIBLE = "DISPONIBLE";

    @Id private UUID id;
    @Column(nullable = false) private String nombre;
    @Column(nullable = false) private String slug;
    @Column(nullable = false) private String estado;

    protected UnidadAnatomica() {}

    public UUID getId() { return id; }
    public String getNombre() { return nombre; }
    public String getSlug() { return slug; }
    public String getEstado() { return estado; }
}
