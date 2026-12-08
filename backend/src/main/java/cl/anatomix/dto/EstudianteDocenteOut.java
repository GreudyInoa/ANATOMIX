package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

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
        Integer examenFinalPorcentaje,
        Instant fechaLimiteGeneral,
        Instant fechaLimiteIndividual,
        Instant fechaLimiteEfectiva,
        boolean tieneAmpliacionActiva,
        boolean tieneSolicitudPendiente) {}
