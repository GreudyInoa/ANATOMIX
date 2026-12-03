package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * Carga útil de entrega directa para una actividad educativa publicada.
 *
 * @param respuestas respuestas enviadas para todas las preguntas de la actividad (entre 1 y 20).
 */
public record IntentoActividadIn(
        @NotNull(message = "Envía las respuestas de la actividad.")
        @Size(min = 1, max = 20, message = "Envía entre 1 y 20 respuestas.")
        @Valid List<@Valid RespuestaIn> respuestas) {

    /**
     * Respuesta enviada para una pregunta individual. Admite {@code opcionId} para compatibilidad
     * con selección única y {@code opcionIds} para selección múltiple o formato unificado.
     *
     * @param preguntaId identificador de la pregunta respondida.
     * @param opcionId identificador de la alternativa elegida en selección única.
     * @param opcionIds lista de alternativas elegidas en selección múltiple o formato unificado.
     */
    public record RespuestaIn(
            @NotNull(message = "Indica la pregunta respondida.") UUID preguntaId,
            UUID opcionId,
            List<@NotNull UUID> opcionIds) {

        public RespuestaIn(UUID preguntaId, UUID opcionId) {
            this(preguntaId, opcionId, null);
        }
    }
}
