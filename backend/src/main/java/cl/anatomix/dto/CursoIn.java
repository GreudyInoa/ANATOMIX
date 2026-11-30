package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * Datos editables de un curso. La versión inicial al crear es cero.
 * Nombre, descripción y duración son obligatorios en toda escritura.
 * Anatomía: {@code seleccionesAnatomicas} admite cero o más modelos independientes con sus estructuras reales;
 * si se envía nula o vacía, el curso queda sin modelos seleccionados.
 */
public record CursoIn(
        @NotBlank(message = "Ingresa el nombre del curso.") @Size(max = 120) String nombre,
        @NotBlank(message = "Ingresa la descripción del curso.") @Size(max = 1000) String descripcion,
        @NotNull(message = "Ingresa la duración en semanas.") @Min(value = 1, message = "La duración mínima es 1 semana.")
        @Max(value = 104, message = "La duración máxima es 104 semanas.") Integer duracionSemanas,
        @Size(max = 50, message = "Se admite un máximo de 50 modelos por curso.")
        List<@NotNull(message = "La selección anatómica no puede ser nula.") @Valid SeleccionAnatomica> seleccionesAnatomicas,
        @NotNull Long version) {

    public record SeleccionAnatomica(
            @NotNull(message = "Indica el modelo anatómico.") UUID modeloId,
            @NotNull(message = "Indica la lista de estructuras del modelo.")
            @Size(max = 200, message = "Se admite un máximo de 200 estructuras por modelo.")
            List<@NotNull(message = "El identificador de estructura no puede ser nulo.") UUID> estructuraIds) {}
}
