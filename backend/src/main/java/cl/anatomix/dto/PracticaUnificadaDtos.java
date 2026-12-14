package cl.anatomix.dto;

import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class PracticaUnificadaDtos {
    private PracticaUnificadaDtos() {}

    public record ActividadFuente(UUID actividadId, String titulo, String tipoPractica, int cantidadPreguntas) {}

    public record HistorialUnificadoItem(
            UUID intentoId,
            int numeroIntento,
            String estado,
            BigDecimal puntajeObtenido,
            BigDecimal puntajeMaximo,
            Integer porcentajeObtenido,
            int totalPreguntas,
            int correctas,
            Instant iniciadoEn,
            Instant entregadoEn) {}

    public record HistorialIndividualPrevio(
            UUID actividadId,
            String actividadTitulo,
            int cantidadIntentos,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximo,
            Instant ultimoIntentoEn) {}

    public record ResumenOut(
            UUID cursoId,
            String cursoNombre,
            int totalPreguntas,
            BigDecimal puntajeMaximo,
            List<String> modalidades,
            List<ActividadFuente> actividadesIncluidas,
            String estado,
            int cantidadIntentos,
            boolean tieneIntentoActivo,
            UUID intentoActivoId,
            int preguntasRespondidasActivo,
            UUID ultimoIntentoEntregadoId,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximoMejor,
            Integer mejorPorcentaje,
            boolean puedeIniciar,
            List<HistorialUnificadoItem> historial,
            List<HistorialIndividualPrevio> historialPrevio) {}

    public record PreguntaUnificadaOut(
            UUID preguntaId,
            UUID actividadId,
            String actividadTitulo,
            int ordenGlobal,
            String tipo,
            String enunciado,
            BigDecimal puntos,
            boolean seleccionMultiple,
            int cantidadRespuestasCorrectas,
            List<PreguntaMotorOut.OpcionOut> opciones) {}

    public record ComprobarPreguntaIn(long version, @NotNull List<UUID> opcionIds) {}

    public record ComprobarPreguntaOut(
            UUID intentoId,
            long version,
            UUID preguntaId,
            boolean correcta,
            boolean parcialmenteCorrecta,
            BigDecimal puntosObtenidos,
            BigDecimal puntosMaximos,
            List<UUID> opcionesSeleccionadasIds,
            List<UUID> opcionesCorrectasIds,
            List<String> opcionesCorrectasTextos,
            String explicacion) {}

    public record ActivoOut(
            UUID intentoId,
            UUID cursoId,
            String cursoNombre,
            int numeroIntento,
            Instant iniciadoEn,
            BigDecimal puntajeMaximo,
            int totalPreguntas,
            long version,
            List<PreguntaUnificadaOut> preguntas,
            Map<UUID, List<UUID>> respuestasGuardadas,
            Map<UUID, ComprobarPreguntaOut> comprobadas) {}

    public record ResultadoPreguntaOut(
            UUID preguntaId,
            UUID actividadId,
            String actividadTitulo,
            int ordenGlobal,
            String enunciado,
            boolean correcta,
            BigDecimal puntosObtenidos,
            BigDecimal puntosMaximos,
            List<UUID> opcionesSeleccionadasIds,
            List<UUID> opcionesCorrectasIds,
            List<String> opcionesSeleccionadasTextos,
            List<String> opcionesCorrectasTextos,
            String explicacion) {}

    public record ResultadoOut(
            UUID intentoId,
            UUID cursoId,
            String cursoNombre,
            int numeroIntento,
            int totalPreguntas,
            int correctas,
            int incorrectas,
            BigDecimal puntajeObtenido,
            BigDecimal puntajeMaximo,
            BigDecimal porcentajeGlobal,
            Instant entregadoEn,
            List<ResultadoPreguntaOut> preguntas) {}
}
