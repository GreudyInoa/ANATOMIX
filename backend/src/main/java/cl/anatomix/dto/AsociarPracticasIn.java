package cl.anatomix.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * Lista de actividades propias a asociar al curso sin duplicados.
 *
 * @param actividadIds identificadores únicos de las actividades a vincular (1 a 50).
 */
public record AsociarPracticasIn(
        @NotEmpty(message = "Selecciona al menos una actividad existente.")
        @Size(max = 50, message = "Puedes asociar hasta 50 actividades a la vez.")
        List<@NotNull(message = "El identificador de actividad no puede ser nulo.") UUID> actividadIds) {}
