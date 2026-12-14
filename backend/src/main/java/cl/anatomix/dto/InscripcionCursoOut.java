package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

public record InscripcionCursoOut(
        UUID inscripcionId,
        UUID cursoId,
        String cursoNombre,
        String estado,
        Instant inscritoEn,
        boolean yaExistia) {}
