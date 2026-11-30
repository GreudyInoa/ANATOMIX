package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record GuardarRespuestasIn(
        @NotNull(message = "Indica la versión actual del intento.")
        Long version,
        @NotNull(message = "Envía las respuestas a guardar.")
        List<@Valid RespuestaEvaluacionIn> respuestas) {}
