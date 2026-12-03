package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * Participante inscrito en un curso privado para la vista docente.
 *
 * @param inscripcionId identificador de la inscripción.
 * @param estudianteId identificador del estudiante.
 * @param nombre nombre visible del estudiante.
 * @param email correo normalizado del estudiante.
 * @param estado estado de la inscripción.
 * @param inscritoEn instante de inscripción.
 */
public record ParticipanteCursoOut(
        UUID inscripcionId,
        UUID estudianteId,
        String nombre,
        String email,
        String estado,
        Instant inscritoEn) {}
