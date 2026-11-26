package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record IntentoActividadIn(@NotNull @Size(min = 3, max = 3) @Valid List<@Valid RespuestaIn> respuestas) {
    public record RespuestaIn(@NotNull UUID preguntaId, @NotNull UUID opcionId) {}
}
