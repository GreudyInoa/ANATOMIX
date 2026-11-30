package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Vista docente completa del examen final de un curso privado. */
public record ExamenCursoOut(
        UUID id,
        UUID cursoId,
        boolean configurado,
        String titulo,
        String instrucciones,
        String estado,
        Integer tiempoLimiteMinutos,
        int intentosPermitidos,
        int porcentajeAprobacion,
        int cantidadPreguntas,
        BigDecimal puntajeTotal,
        boolean tieneIntentos,
        boolean puedeEditar,
        long version,
        Instant creadoEn,
        Instant actualizadoEn,
        List<PreguntaMotorOut> preguntas) {}
