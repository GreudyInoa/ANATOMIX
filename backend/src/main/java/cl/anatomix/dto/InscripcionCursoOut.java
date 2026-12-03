package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * Resultado de confirmar una inscripción privada en un curso.
 *
 * @param inscripcionId identificador de la inscripción.
 * @param cursoId identificador del curso.
 * @param cursoNombre nombre del curso.
 * @param estado estado vigente de la inscripción.
 * @param inscritoEn instante de inscripción.
 * @param yaExistia indica si el estudiante ya contaba con inscripción activa previa.
 */
public record InscripcionCursoOut(
        UUID inscripcionId,
        UUID cursoId,
        String cursoNombre,
        String estado,
        Instant inscritoEn,
        boolean yaExistia) {}
