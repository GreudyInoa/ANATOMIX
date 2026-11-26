package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

/** El borrador puede carecer de preguntas; publicar exige tres completas. */
public record ActividadIn(
        @NotBlank @Size(max = 200) String titulo,
        @NotBlank @Size(max = 2000) String descripcion,
        @NotNull Long version,
        @NotNull @Valid List<@Valid PreguntaIn> preguntas) {
    public record PreguntaIn(@NotBlank String enunciado, @NotBlank String explicacion,
            @NotNull @DecimalMin("0.01") @Digits(integer = 6, fraction = 2) BigDecimal puntos,
            @NotNull @Size(min = 4, max = 4) @Valid List<@Valid OpcionIn> opciones) {}
    public record OpcionIn(@NotBlank String texto, boolean correcta) {}
}
