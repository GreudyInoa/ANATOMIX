package cl.anatomix.entity;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

@Entity
public class PerfilDocente {
    @Id
    private UUID usuarioId;
    private String institucion;
    private Instant aprobadoEn;
    private UUID solicitudAprobadaId;

    protected PerfilDocente() {}

    public PerfilDocente(SolicitudDocente aprobada) {
        usuarioId = aprobada.getSolicitanteId();
        institucion = aprobada.getInstitucion();
        aprobadoEn = aprobada.getDecididoEn();
        solicitudAprobadaId = aprobada.getId();
    }
}
