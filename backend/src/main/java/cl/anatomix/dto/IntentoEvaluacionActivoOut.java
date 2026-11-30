package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record IntentoEvaluacionActivoOut(
        UUID intentoId,
        UUID actividadId,
        UUID cursoId,
        String titulo,
        String instrucciones,
        String modo,
        int numeroIntento,
        Integer intentosPermitidos,
        Integer tiempoLimiteMinutos,
        Instant iniciadoEn,
        Instant expiraEn,
        Instant ahoraServidor,
        BigDecimal puntajeMaximo,
        long version,
        List<PreguntaMotorOut> preguntas,
        Map<UUID, List<UUID>> respuestasGuardadas) {}
