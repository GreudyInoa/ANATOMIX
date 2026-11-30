package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/** Proyección interna de inscripción, estudiante y curso para evitar consultas N+1. */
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
