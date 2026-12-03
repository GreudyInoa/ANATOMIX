package cl.anatomix.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * Respuesta enviada por un estudiante para una pregunta dentro del motor común (sin puntaje del cliente).
 *
 * @param preguntaId identificador de la pregunta respondida.
 * @param opcionIds identificadores de las alternativas seleccionadas (hasta 6).
 */
public record RespuestaEvaluacionIn(
        @NotNull(message = "Indica la pregunta respondida.")
        UUID preguntaId,
        @NotNull(message = "Indica las opciones seleccionadas.")
        @Size(max = 6, message = "No puedes seleccionar más de 6 opciones.")
        List<@NotNull(message = "La opción seleccionada no puede ser nula.") UUID> opcionIds) {}
