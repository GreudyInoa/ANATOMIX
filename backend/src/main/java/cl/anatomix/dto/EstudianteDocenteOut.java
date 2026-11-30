package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/** Resumen de una inscripción estudiantil dentro de un curso propio del docente. */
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
