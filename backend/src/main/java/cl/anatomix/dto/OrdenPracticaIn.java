package cl.anatomix.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Orden de presentación de una práctica dentro de un curso.
 *
 * @param orden posición entera no negativa (entre 0 y 1000).
 */
public record OrdenPracticaIn(
        @NotNull(message = "Indica el orden de la práctica.")
        @Min(value = 0, message = "El orden no puede ser negativo.")
        @Max(value = 1000, message = "El orden máximo permitido es 1000.")
        Integer orden) {}
