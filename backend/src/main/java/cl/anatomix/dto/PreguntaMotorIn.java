package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

/**
 * Contrato común extensible de entrada para preguntas del motor compartido de ANATOMIX.
 * En el alcance EVA2 admite exclusivamente {@code ALTERNATIVAS} (una o varias respuestas correctas)
 * y {@code VERDADERO_FALSO}.
 *
 * @param tipo modalidad de la pregunta ({@code ALTERNATIVAS} o {@code VERDADERO_FALSO}).
 * @param enunciado enunciado de la pregunta.
 * @param explicacion retroalimentación educativa opcional.
 * @param puntos puntaje asignado a la pregunta (mayor que cero).
 * @param seleccionMultiple indica si admite múltiples alternativas correctas.
 * @param opciones lista de alternativas de respuesta (entre 2 y 6).
 */
public record PreguntaMotorIn(
        @NotBlank(message = "Selecciona la modalidad de la pregunta.")
        String tipo,
        @NotBlank(message = "Ingresa el enunciado de la pregunta.")
        @Size(max = 1000, message = "El enunciado no puede superar 1000 caracteres.")
        String enunciado,
        @Size(max = 2000, message = "La retroalimentación no puede superar 2000 caracteres.")
        String explicacion,
        @NotNull(message = "Indica el puntaje de la pregunta.")
        @DecimalMin(value = "0.01", message = "El puntaje debe ser mayor que cero.")
        @Digits(integer = 6, fraction = 2, message = "Usa hasta 6 dígitos enteros y 2 decimales.")
        BigDecimal puntos,
        boolean seleccionMultiple,
        @NotNull(message = "Indica las opciones de respuesta.")
        @Size(min = 2, max = 6, message = "Cada pregunta requiere entre 2 y 6 opciones.")
        @Valid
        List<@NotNull(message = "La opción no puede ser nula.") @Valid OpcionIn> opciones) {

    public record OpcionIn(
            @NotBlank(message = "Ingresa el texto de la opción.")
            @Size(max = 500, message = "La opción no puede superar 500 caracteres.")
            String texto,
            boolean correcta) {}
}
