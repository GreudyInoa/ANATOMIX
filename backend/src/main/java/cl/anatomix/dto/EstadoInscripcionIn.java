package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Cambio de estado de una inscripción dentro de un curso propio del docente.
 *
 * @param version versión optimista actual de la inscripción.
 * @param estado nuevo estado solicitado ({@code ACTIVA} o {@code CANCELADA}).
 */
public record EstadoInscripcionIn(
        @NotNull(message = "Indica la versión actual de la inscripción.") Long version,
        @NotBlank(message = "Indica el estado de la inscripción.") String estado) {}
