package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

public record InscripcionEstudianteFila(
        UUID inscripcionId,
        UUID cursoId,
        String cursoNombre,
        String cursoDescripcion,
        String docenteNombre,
        Integer duracionSemanas,
        String estadoInscripcion,
        Instant inscritoEn,
        Instant fechaFinGeneral,
        Instant fechaLimiteIndividual) {}
