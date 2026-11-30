package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** Estructura identificada por meshKey estable dentro de un modelo. */
@Entity
@Table(name = "estructura_anatomica")
public class EstructuraAnatomica {
    @Id private UUID id;
    @Column(name = "modelo_id", nullable = false) private UUID modeloId;
    @Column(name = "mesh_key", nullable = false) private String meshKey;
    @Column(nullable = false) private String nombre;
    @Column(nullable = false) private int orden;

    protected EstructuraAnatomica() {}

    public UUID getId() { return id; }
    public UUID getModeloId() { return modeloId; }
    public String getMeshKey() { return meshKey; }
    public String getNombre() { return nombre; }
    public int getOrden() { return orden; }
}
