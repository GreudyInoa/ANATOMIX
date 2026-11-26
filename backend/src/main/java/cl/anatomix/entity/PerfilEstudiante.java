package cl.anatomix.entity;

import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

@Entity
public class PerfilEstudiante {
    @Id
    @Column(name = "usuario_id")
    private UUID usuarioId;

    protected PerfilEstudiante() {}

    public PerfilEstudiante(UUID usuarioId) {
        this.usuarioId = usuarioId;
    }
}
