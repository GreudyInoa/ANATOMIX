package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Entrega de un intento activo de evaluación o examen (nunca acepta puntaje del cliente).
 *
 * @param version versión optimista vigente del intento activo.
 * @param respuestas lista de respuestas enviadas por el estudiante.
 */
public record EntregarEvaluacionIn(
        @NotNull(message = "Indica la versión del intento.")
        Long version,
        @NotNull(message = "Indica las respuestas de la evaluación.")
        @Size(max = 50, message = "Se superó el máximo de respuestas permitido.")
        @Valid
        List<@NotNull(message = "La respuesta no puede ser nula.") @Valid RespuestaEvaluacionIn> respuestas) {}
