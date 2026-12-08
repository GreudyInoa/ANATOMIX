package cl.anatomix.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record AmpliacionDirectaIn(
        @NotNull(message = "Indica la nueva fecha límite individual.")
        Instant nuevaFechaLimite,
        @Size(max = 500, message = "El comentario no puede superar los 500 caracteres.")
        String comentario,
        @NotNull(message = "Falta la versión de la inscripción.")
        Long version) {}
