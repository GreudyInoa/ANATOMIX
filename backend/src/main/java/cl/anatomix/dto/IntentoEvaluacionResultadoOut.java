package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record IntentoEvaluacionResultadoOut(
        UUID intentoId,
        UUID actividadId,
        UUID cursoId,
        String titulo,
        String modo,
        int numeroIntento,
        Integer intentosPermitidos,
        Integer intentosRestantes,
        BigDecimal puntajeObtenido,
        BigDecimal puntajeMaximo,
        BigDecimal porcentajeObtenido,
        Integer porcentajeAprobacion,
        Boolean aprobado,
        boolean mostrarSoluciones,
        boolean cerradoPorTiempo,
        Instant entregadoEn,
        List<ResultadoPreguntaOut> preguntas) {

    public record ResultadoPreguntaOut(
            UUID preguntaId,
            String enunciado,
            boolean correcta,
            BigDecimal puntosObtenidos,
            BigDecimal puntosMaximos,
            List<UUID> opcionesSeleccionadasIds,
            List<UUID> opcionesCorrectasIds,
            List<String> opcionesSeleccionadasTextos,
            List<String> opcionesCorrectasTextos,
            String explicacion) {}
}
