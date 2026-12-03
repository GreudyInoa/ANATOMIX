package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * Resumen de una inscripción estudiantil dentro de un curso propio del docente.
 *
 * @param inscripcionId identificador de la inscripción.
 * @param estudianteId identificador del estudiante inscrito.
 * @param nombre nombre visible del estudiante.
 * @param email correo electrónico normalizado del estudiante.
 * @param cursoId identificador del curso.
 * @param cursoNombre nombre del curso.
 * @param cursoEstado estado actual del curso.
 * @param estadoInscripcion estado vigente de la inscripción.
 * @param inscritoEn instante de inscripción.
 * @param version versión optimista de la inscripción.
 * @param practicasTotal cantidad total de bloques de práctica evaluables.
 * @param practicasCompletadas cantidad de bloques de práctica completados.
 * @param progresoPorcentaje porcentaje global de progreso del estudiante.
 * @param progresoEstado estado descriptivo del progreso.
 * @param examenFinalEstado estado de rendición del examen final.
 * @param examenFinalPorcentaje mejor porcentaje obtenido en el examen final.
 */
public record EstudianteDocenteOut(
        UUID inscripcionId,
        UUID estudianteId,
        String nombre,
        String email,
        UUID cursoId,
        String cursoNombre,
        String cursoEstado,
        String estadoInscripcion,
        Instant inscritoEn,
        long version,
        int practicasTotal,
        int practicasCompletadas,
        Integer progresoPorcentaje,
        String progresoEstado,
        String examenFinalEstado,
        Integer examenFinalPorcentaje) {}
