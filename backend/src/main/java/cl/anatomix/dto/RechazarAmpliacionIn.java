package cl.anatomix.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RechazarAmpliacionIn(
        @Size(max = 500, message = "El comentario no puede superar los 500 caracteres.")
        String comentario,
        @NotNull(message = "Falta la versión de la solicitud.")
        Long version) {}
