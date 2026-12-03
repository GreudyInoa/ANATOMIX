package cl.anatomix.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Resultado calificado en servidor de una entrega directa sobre una actividad educativa publicada.
 *
 * @param id identificador del intento registrado.
 * @param puntaje puntaje obtenido por el usuario.
 * @param maximo puntaje máximo posible de la actividad.
 * @param respuestas detalle corregido y retroalimentación por pregunta.
 */
public record IntentoActividadOut(UUID id, BigDecimal puntaje, BigDecimal maximo, List<RespuestaOut> respuestas) {

    /**
     * Resultado individual de una pregunta tras la entrega de la actividad.
     *
     * @param preguntaId identificador de la pregunta.
     * @param correcta indica si la selección coincidió exactamente con las alternativas correctas.
     * @param puntos puntaje obtenido en la pregunta.
     * @param opcionCorrectaId identificador de la primera alternativa correcta (compatibilidad con selección única).
     * @param opcionesCorrectasIds lista ordenada de todas las alternativas correctas de la pregunta.
     * @param explicacion retroalimentación educativa configurada para la pregunta.
     */
    public record RespuestaOut(
            UUID preguntaId,
            boolean correcta,
            BigDecimal puntos,
            UUID opcionCorrectaId,
            List<UUID> opcionesCorrectasIds,
            String explicacion) {}
}
