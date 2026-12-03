package cl.anatomix.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * Solicitud de reordenamiento atómico sin duplicados por lista ordenada de identificadores.
 *
 * @param ids lista ordenada de identificadores únicos (1 a 100).
 */
public record ReordenarIdsIn(
        @NotNull(message = "Indica el orden de los elementos.")
        @Size(min = 1, max = 100, message = "Indica entre 1 y 100 elementos para reordenar.")
        List<@NotNull(message = "El identificador no puede ser nulo.") UUID> ids) {}
