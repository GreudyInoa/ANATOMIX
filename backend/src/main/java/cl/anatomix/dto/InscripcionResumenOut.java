package cl.anatomix.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record InscripcionResumenOut(
        UUID inscripcionId,
        UUID cursoId,
        String cursoNombre,
        String cursoDescripcion,
        String docenteNombre,
        Integer duracionSemanas,
        String estadoInscripcion,
        Instant inscritoEn,
        List<PresentacionInvitacionOut.ModeloBasico> modelosAnatomicos,
        int cantidadMateriales,
        int practicasTotal,
        int practicasCompletadas,
        boolean tieneExamenFinal,
        Integer progresoPorcentaje,
        String progresoEstado,
        String examenFinalEstado,
        String estadoEducativo,
        Instant fechaLimiteGeneral,
        Instant fechaLimiteIndividual,
        Instant fechaLimiteEfectiva,
        boolean tieneAmpliacionActiva,
        boolean puedeIniciarEvaluaciones) {}
