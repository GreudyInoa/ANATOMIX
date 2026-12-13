package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.UUID;

@Entity
@Table(name = "contenido_estructura")
public class ContenidoEstructura {
    @Id private UUID estructuraId;
    @Column(nullable = false, columnDefinition = "text") private String contenido;
    @Version private long version;

    protected ContenidoEstructura() {}
    public UUID getEstructuraId() { return estructuraId; }
    public String getContenido() { return contenido; }
    public long getVersion() { return version; }
    public void actualizar(String nuevoContenido) { contenido = nuevoContenido; }
}
