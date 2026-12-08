package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record EstudianteDetalleOut(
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
        long version,
        int practicasTotal,
        int practicasCompletadas,
        Integer progresoPorcentaje,
        String progresoEstado,
        PracticaUnificadaResultadoOut practicaUnificada,
        List<PracticaResultadoOut> practicas,
        ExamenResultadoOut examenFinal,
        Instant fechaLimiteGeneral,
        Instant fechaLimiteIndividual,
        Instant fechaLimiteEfectiva,
        boolean tieneAmpliacionActiva,
        String ampliacionComentario,
        List<SolicitudAmpliacionOut> solicitudesAmpliacion) {

    public record PracticaUnificadaResultadoOut(
            boolean disponible,
            int totalPreguntas,
            int cantidadIntentos,
            String estado,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximo,
            Integer mejorPorcentaje,
            Instant ultimoIntentoEn) {}

    public record PracticaResultadoOut(
            UUID actividadId,
            String titulo,
            String tipoPractica,
            int cantidadPreguntas,
            UUID modeloId,
            String modeloNombre,
            String unidadSlug,
            int cantidadIntentos,
            String estado,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximo,
            Integer mejorPorcentaje,
            Instant ultimoIntentoEn) {}

    public record ExamenResultadoOut(
            boolean configurado,
            String titulo,
            Integer porcentajeAprobacion,
            Integer intentosPermitidos,
            int cantidadIntentos,
            String estado,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximo,
            Integer mejorPorcentaje,
            Instant ultimoIntentoEn) {}
}
