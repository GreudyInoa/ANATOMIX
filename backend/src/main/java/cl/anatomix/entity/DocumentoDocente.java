package cl.anatomix.entity;

import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

@Entity
public class DocumentoDocente {
    @Id
    private UUID solicitudId;
    @Column(nullable = false, columnDefinition = "bytea")
    private byte[] contenido;

    protected DocumentoDocente() {}

    public DocumentoDocente(UUID solicitudId, byte[] contenido) {
        this.solicitudId = solicitudId;
        this.contenido = contenido;
    }

    public byte[] getContenido() { return contenido.clone(); }
}
