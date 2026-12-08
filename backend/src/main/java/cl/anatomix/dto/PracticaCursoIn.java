package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Entrada validada para crear o editar una práctica educativa dentro de un curso privado.
 * Reutiliza el motor común de preguntas ({@code ALTERNATIVAS} y {@code VERDADERO_FALSO}).
 *
 * @param titulo nombre de la práctica.
 * @param descripcion descripción o instrucciones.
 * @param tipoPractica modalidad opcional de la práctica.
 * @param modeloId identificador opcional del modelo anatómico asociado.
 * @param estructuraIds lista de estructuras anatómicas asociadas.
 * @param orden posición opcional de la práctica dentro del curso.
 * @param version versión optimista esperada (cero al crear).
 * @param preguntas lista de preguntas de la práctica (entre 1 y 20).
 */
public record PracticaCursoIn(
        @NotBlank(message = "Ingresa el nombre de la práctica.")
        @Size(max = 200, message = "El nombre no puede superar 200 caracteres.")
        String titulo,
        @NotBlank(message = "Ingresa la descripción o instrucciones de la práctica.")
        @Size(max = 2000, message = "La descripción no puede superar 2000 caracteres.")
        String descripcion,
        @Size(max = 30, message = "Tipo de práctica inválido.")
        String tipoPractica,
        UUID modeloId,
        @NotNull(message = "Indica la lista de estructuras anatómicas.")
        @Size(max = 200, message = "Se admite un máximo de 200 estructuras por práctica.")
        List<@NotNull(message = "El identificador de estructura no puede ser nulo.") UUID> estructuraIds,
        @Min(value = 0, message = "El orden no puede ser negativo.")
        @Max(value = 1000, message = "El orden máximo permitido es 1000.")
        Integer orden,
        @NotNull(message = "Indica la versión de la práctica.")
        Long version,
        @NotNull(message = "Agrega al menos una pregunta o ejercicio.")
        @Size(max = 20, message = "Una práctica admite hasta 20 preguntas.")
        @Valid
        List<@NotNull(message = "La pregunta no puede ser nula.") @Valid PreguntaPracticaIn> preguntas,
        @Min(value = 1, message = "La cantidad objetivo mínima es una pregunta.")
        @Max(value = 20, message = "La cantidad objetivo máxima es 20 preguntas.")
        Integer preguntasObjetivo) {

    public record PreguntaPracticaIn(
            @Size(max = 30, message = "Modalidad de pregunta inválida.")
            String tipo,
            @NotBlank(message = "Ingresa el enunciado de la pregunta.")
            @Size(max = 1000, message = "El enunciado no puede superar 1000 caracteres.")
            String enunciado,
            @Size(max = 2000, message = "La retroalimentación no puede superar 2000 caracteres.")
            String explicacion,
            @NotNull(message = "Indica el puntaje de la pregunta.")
            @DecimalMin(value = "0.01", message = "El puntaje debe ser mayor que cero.")
            @Digits(integer = 6, fraction = 2, message = "Usa hasta 6 dígitos enteros y 2 decimales.")
            BigDecimal puntos,
            Boolean seleccionMultiple,
            @NotNull(message = "Indica las alternativas de la pregunta.")
            @Size(min = 2, max = 6, message = "Cada pregunta requiere entre 2 y 6 opciones.")
            @Valid
            List<@NotNull(message = "La alternativa no puede ser nula.") @Valid OpcionPracticaIn> opciones) {}

    public record OpcionPracticaIn(
            @NotBlank(message = "Ingresa el texto de la alternativa.")
            @Size(max = 500, message = "La alternativa no puede superar 500 caracteres.")
            String texto,
            boolean correcta) {}
}
