package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record EvaluacionResumenEstudianteOut(
        UUID actividadId,
        UUID cursoId,
        String cursoNombre,
        String titulo,
        String instrucciones,
        String modo,
        String tipoPractica,
        int cantidadPreguntas,
        BigDecimal puntajeMaximo,
        Integer tiempoLimiteMinutos,
        Integer intentosPermitidos,
        Integer porcentajeAprobacion,
        int intentosUtilizados,
        Integer intentosRestantes,
        boolean tieneIntentoActivo,
        UUID intentoActivoId,
        Instant intentoActivoExpiraEn,
        Instant ahoraServidor,
        String estadoReal,
        Integer mejorPorcentaje,
        boolean puedeIniciar,
        List<IntentoHistorialItem> historial) {

    public record IntentoHistorialItem(
            UUID intentoId,
            int numeroIntento,
            String estado,
            BigDecimal puntajeObtenido,
            BigDecimal puntajeMaximo,
            Integer porcentajeObtenido,
            Boolean aprobado,
            Instant iniciadoEn,
            Instant entregadoEn) {}
}
