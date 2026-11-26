package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.entity.SolicitudDocente;

public record SolicitudDocenteOut(UUID id, UUID solicitanteId, String institucion, String motivo,
        String correoInstitucional, EstadoSolicitud estado, Instant creadoEn, UUID decididoPor,
        Instant decididoEn, String motivoDecision) {
    public static SolicitudDocenteOut de(SolicitudDocente solicitud) {
        return new SolicitudDocenteOut(solicitud.getId(), solicitud.getSolicitanteId(),
                solicitud.getInstitucion(), solicitud.getMotivo(), solicitud.getCorreoInstitucional(),
                solicitud.getEstado(), solicitud.getCreadoEn(), solicitud.getDecididoPor(),
                solicitud.getDecididoEn(), solicitud.getMotivoDecision());
    }
}
