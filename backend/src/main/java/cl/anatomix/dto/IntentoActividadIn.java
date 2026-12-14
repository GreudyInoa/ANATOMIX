package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record IntentoActividadIn(
        @NotNull(message = "Envía las respuestas de la actividad.")
        @Size(min = 1, max = 20, message = "Envía entre 1 y 20 respuestas.")
        @Valid List<@Valid RespuestaIn> respuestas) {

    /** Admite {@code opcionId} (selección única) u {@code opcionIds} (selección múltiple). */
    public record RespuestaIn(
            @NotNull(message = "Indica la pregunta respondida.") UUID preguntaId,
            UUID opcionId,
            List<@NotNull UUID> opcionIds) {

        public RespuestaIn(UUID preguntaId, UUID opcionId) {
            this(preguntaId, opcionId, null);
        }
    }
}
