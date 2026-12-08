package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CursoEstudianteOut(
        UUID cursoId,
        String nombre,
        String descripcion,
        Integer duracionSemanas,
        String docenteNombre,
        UUID inscripcionId,
        String estadoInscripcion,
        Instant inscritoEn,
        ProgresoResumen progreso,
        List<ModeloResumen> modelosAnatomicos,
        List<MaterialResumen> materiales,
        PracticaCursoResumen practicaCurso,
        List<PracticaResumen> practicas,
        ExamenResumen examenFinal,
        PlazoEducativoOut plazoEducativo,
        List<SolicitudAmpliacionOut> solicitudesAmpliacion) {

    public record PlazoEducativoOut(
            String estadoEducativo,
            Instant primeraPublicacionEn,
            Instant fechaLimiteGeneral,
            Instant fechaLimiteIndividual,
            Instant fechaLimiteEfectiva,
            boolean tieneAmpliacionActiva,
            boolean puedeIniciarEvaluaciones,
            boolean puedeSolicitarAmpliacion,
            boolean tieneSolicitudPendiente,
            String comentarioAmpliacion) {}

    public record ProgresoResumen(
            int practicasTotal,
            int practicasCompletadas,
            Integer porcentaje,
            String estado,
            String examenFinalEstado) {}

    public record ModeloResumen(UUID modeloId, String unidadNombre, String unidadSlug, String versionActivo,
            List<EstructuraResumen> estructuras) {}

    public record EstructuraResumen(UUID id, String nombre) {}

    public record MaterialResumen(UUID id, String subtipo, String titulo, String descripcion,
            String urlExterna, String youtubeVideoId, String nombreOriginal, String mimeType, Long tamanoBytes,
            String modeloNombre, String estructuraNombre) {}

    public record PracticaCursoResumen(
            boolean disponible,
            int totalPreguntas,
            BigDecimal puntajeMaximo,
            List<String> modalidades,
            int cantidadActividadesOrigen,
            String estado,
            int cantidadIntentos,
            boolean tieneIntentoActivo,
            UUID intentoActivoId,
            UUID ultimoIntentoEntregadoId,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximoMejor,
            Integer mejorPorcentaje,
            boolean tieneHistorialPrevio) {}

    public record PracticaResumen(UUID id, String titulo, String descripcion, String tipoPractica,
            int cantidadPreguntas, String estadoRealizacion, int cantidadIntentos,
            BigDecimal mejorPuntaje, BigDecimal puntajeMaximo,
            boolean tieneIntentoActivo, UUID intentoActivoId, UUID ultimoIntentoEntregadoId,
            Integer intentosPermitidos) {}

    public record ExamenResumen(boolean configurado, UUID actividadId, String titulo, String instrucciones,
            Integer tiempoLimiteMinutos, Integer intentosPermitidos, Integer porcentajeAprobacion,
            int cantidadPreguntas, BigDecimal puntajeMaximo, String estadoReal,
            int cantidadIntentos, int intentosRestantes, Integer mejorPorcentaje,
            boolean tieneIntentoActivo, UUID intentoActivoId, UUID ultimoIntentoEntregadoId) {}
}
