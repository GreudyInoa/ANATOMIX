package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

public record SolicitudAmpliacionOut(
        UUID id,
        UUID inscripcionId,
        UUID cursoId,
        String cursoNombre,
        UUID estudianteId,
        String estudianteNombre,
        String estudianteEmail,
        String motivo,
        String estado,
        Instant fechaLimiteAnterior,
        Instant fechaLimiteActual,
        Instant fechaLimiteOtorgada,
        String comentarioDocente,
        Instant creadoEn,
        Instant resueltoEn,
        long version) {}
