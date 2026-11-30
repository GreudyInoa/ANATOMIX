package cl.anatomix.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.entity.SolicitudDocente;

public record SolicitudDocenteOut(
        UUID id,
        UUID solicitanteId,
        String solicitanteNombre,
        String solicitanteEmail,
        String institucion,
        String motivo,
        String correoInstitucional,
        EstadoSolicitud estado,
        Instant creadoEn,
        UUID decididoPor,
        String decididoPorNombre,
        Instant decididoEn,
        String motivoDecision,
        List<HistorialSolicitudOut> historialPrevio) {

    public record HistorialSolicitudOut(
            UUID id,
            String institucion,
            EstadoSolicitud estado,
            Instant creadoEn,
            Instant decididoEn,
            String motivoDecision) {}

    public static SolicitudDocenteOut de(SolicitudDocente solicitud) {
        return de(solicitud, null, null, null, List.of());
    }

    public static SolicitudDocenteOut de(SolicitudDocente solicitud, String solicitanteNombre,
            String solicitanteEmail, String decididoPorNombre, List<HistorialSolicitudOut> historialPrevio) {
        return new SolicitudDocenteOut(
                solicitud.getId(),
                solicitud.getSolicitanteId(),
                solicitanteNombre,
                solicitanteEmail,
                solicitud.getInstitucion(),
                solicitud.getMotivo(),
                solicitud.getCorreoInstitucional(),
                solicitud.getEstado(),
                solicitud.getCreadoEn(),
                solicitud.getDecididoPor(),
                decididoPorNombre,
                solicitud.getDecididoEn(),
                solicitud.getMotivoDecision(),
                historialPrevio == null ? List.of() : historialPrevio);
    }
}
