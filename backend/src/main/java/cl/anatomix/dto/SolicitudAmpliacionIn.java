package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SolicitudAmpliacionIn(
        @NotBlank(message = "Indica el motivo de tu solicitud de ampliación.")
        @Size(min = 5, max = 1000, message = "El motivo debe tener entre 5 y 1000 caracteres.")
        String motivo) {}
