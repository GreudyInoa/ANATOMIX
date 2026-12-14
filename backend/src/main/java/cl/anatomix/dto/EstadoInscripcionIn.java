package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record EstadoInscripcionIn(
        @NotNull(message = "Indica la versión actual de la inscripción.") Long version,
        @NotBlank(message = "Indica el estado de la inscripción.") String estado) {}
