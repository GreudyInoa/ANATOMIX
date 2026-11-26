package cl.anatomix.entity;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

@Entity
public class ProvisionAdminInicial {
    @Id
    private Integer id;
    private UUID usuarioId;
    private Instant creadoEn;

    protected ProvisionAdminInicial() {}

    public boolean completada() { return usuarioId != null; }

    public void registrar(UUID idAdministrador) {
        usuarioId = idAdministrador;
        creadoEn = Instant.now();
    }
}
