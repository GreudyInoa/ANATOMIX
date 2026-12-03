package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * Proyección interna de inscripción, estudiante y curso para evitar consultas N+1.
 *
 * @param inscripcionId identificador de la inscripción.
 * @param estudianteId identificador del estudiante inscrito.
 * @param nombre nombre del estudiante.
 * @param email correo normalizado del estudiante.
 * @param cursoId identificador del curso.
 * @param cursoNombre nombre del curso.
 * @param cursoEstado estado del curso.
 * @param estadoInscripcion estado de la inscripción.
 * @param inscritoEn fecha de inscripción.
 * @param actualizadoEn fecha de última actualización de la inscripción.
 * @param version versión optimista de la inscripción.
 */
public record InscripcionDocenteFila(
        UUID inscripcionId,
        UUID estudianteId,
        String nombre,
        String email,
        UUID cursoId,
        String cursoNombre,
        String cursoEstado,
        String estadoInscripcion,
        Instant inscritoEn,
        Instant actualizadoEn,
        long version) {}
