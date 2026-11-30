package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/** Participante inscrito en un curso privado para la vista docente. */
public record ParticipanteCursoOut(
        UUID inscripcionId,
        UUID estudianteId,
        String nombre,
        String email,
        String estado,
        Instant inscritoEn) {}
