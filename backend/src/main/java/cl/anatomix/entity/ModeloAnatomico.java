package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** Modelo 3D de una unidad. La ruta privada no se mapea para que nunca llegue a un DTO. */
@Entity
@Table(name = "modelo_anatomico")
public class ModeloAnatomico {
    public static final String EN_REVISION = "EN_REVISION";
    public static final String DISPONIBLE = "DISPONIBLE";

    @Id private UUID id;
    @Column(name = "unidad_id", nullable = false) private UUID unidadId;
    @Column(nullable = false) private String autor;
    @Column(nullable = false) private String licencia;
    @Column(name = "version_activo", nullable = false) private String versionActivo;
    @Column(nullable = false) private String estado;

    protected ModeloAnatomico() {}

    public UUID getId() { return id; }
    public UUID getUnidadId() { return unidadId; }
    public String getAutor() { return autor; }
    public String getLicencia() { return licencia; }
    public String getVersionActivo() { return versionActivo; }
    public String getEstado() { return estado; }

    public boolean estaUtilizable() { return EN_REVISION.equals(estado) || DISPONIBLE.equals(estado); }
}
