package cl.anatomix.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Contrato común extensible de salida para preguntas interactivas.
 * En contextos de estudiante con intento activo, {@code explicacion} y {@code correcta} se envían como {@code null}.
 *
 * @param id identificador de la pregunta.
 * @param tipo modalidad de la pregunta.
 * @param enunciado enunciado de la pregunta.
 * @param explicacion retroalimentación educativa (nula cuando el estudiante aún no entrega).
 * @param puntos puntaje asignado a la pregunta.
 * @param orden orden de presentación dentro de la evaluación.
 * @param seleccionMultiple indica si admite selección múltiple.
 * @param opciones lista ordenada de alternativas de respuesta.
 */
public record PreguntaMotorOut(
        UUID id,
        String tipo,
        String enunciado,
        String explicacion,
        BigDecimal puntos,
        int orden,
        boolean seleccionMultiple,
        int cantidadRespuestasCorrectas,
        List<OpcionOut> opciones) {

    public record OpcionOut(
            UUID id,
            String texto,
            int orden,
            Boolean correcta) {}
}
