package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

public record ParticipanteCursoOut(
        UUID inscripcionId,
        UUID estudianteId,
        String nombre,
        String email,
        String estado,
        Instant inscritoEn) {}
