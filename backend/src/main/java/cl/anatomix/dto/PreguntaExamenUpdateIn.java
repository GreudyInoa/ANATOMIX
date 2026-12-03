package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

/**
 * Entrada para editar una pregunta existente del examen final con control de versión optimista.
 *
 * @param version versión optimista vigente del examen.
 * @param pregunta nuevos datos validados de la pregunta.
 */
public record PreguntaExamenUpdateIn(
        @NotNull(message = "Indica la versión del examen.")
        Long version,
        @NotNull(message = "Indica los datos de la pregunta.")
        @Valid
        PreguntaMotorIn pregunta) {}
