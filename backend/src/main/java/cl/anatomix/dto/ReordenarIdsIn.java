package cl.anatomix.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record ReordenarIdsIn(
        @NotNull(message = "Indica el orden de los elementos.")
        @Size(min = 1, max = 100, message = "Indica entre 1 y 100 elementos para reordenar.")
        List<@NotNull(message = "El identificador no puede ser nulo.") UUID> ids) {}
