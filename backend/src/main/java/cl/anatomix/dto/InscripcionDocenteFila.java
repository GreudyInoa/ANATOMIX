package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

public record InscripcionDocenteFila(
        UUID inscripcionId,
        UUID estudianteId,
        String nombre,
        String email,
        UUID cursoId,
        String cursoNombre,
        String cursoEstado,
        Instant cursoFechaFinGeneral,
        String estadoInscripcion,
        Instant inscritoEn,
        Instant actualizadoEn,
        Instant fechaLimiteIndividual,
        String ampliacionComentario,
        long version) {}
