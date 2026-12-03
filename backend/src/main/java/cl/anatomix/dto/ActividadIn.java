package cl.anatomix.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Entrada validada para crear o editar una actividad en la biblioteca docente.
 * Soporta las modalidades funcionales del motor común ({@code ALTERNATIVAS} y {@code VERDADERO_FALSO}),
 * vinculación anatómica opcional por modelo/estructuras y compatibilidad retroactiva con clientes previos.
 *
 * @param titulo título de la actividad (máximo 200 caracteres).
 * @param descripcion descripción o instrucciones de la actividad.
 * @param tipoPractica modalidad opcional ({@code QUIZ}, {@code VERDADERO_FALSO} o {@code MIXTA}).
 * @param modeloId identificador opcional del modelo anatómico asociado.
 * @param estructuraIds lista opcional de estructuras anatómicas vinculadas al modelo.
 * @param version versión optimista esperada (cero al crear).
 * @param preguntas lista de preguntas de la actividad (hasta 20).
 */
public record ActividadIn(
        @NotBlank(message = "Ingresa el título de la actividad.")
        @Size(max = 200, message = "El título no puede superar 200 caracteres.")
        String titulo,
        @NotBlank(message = "Ingresa la descripción o instrucciones de la actividad.")
        @Size(max = 2000, message = "La descripción no puede superar 2000 caracteres.")
        String descripcion,
        @Size(max = 30, message = "Tipo de actividad inválido.")
        String tipoPractica,
        UUID modeloId,
        @Size(max = 200, message = "Se admite un máximo de 200 estructuras por actividad.")
        List<@NotNull(message = "El identificador de estructura no puede ser nulo.") UUID> estructuraIds,
        @NotNull(message = "Indica la versión de la actividad.")
        Long version,
        @NotNull(message = "Indica las preguntas de la actividad.")
        @Size(max = 20, message = "Una actividad admite hasta 20 preguntas.")
        @Valid
        List<@NotNull(message = "La pregunta no puede ser nula.") @Valid PreguntaIn> preguntas) {

    public ActividadIn(String titulo, String descripcion, Long version, List<PreguntaIn> preguntas) {
        this(titulo, descripcion, null, null, List.of(), version, preguntas);
    }

    public record PreguntaIn(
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
            @NotNull(message = "Indica las opciones de la pregunta.")
            @Size(min = 2, max = 6, message = "Cada pregunta requiere entre 2 y 6 opciones.")
            @Valid
            List<@NotNull(message = "La alternativa no puede ser nula.") @Valid OpcionIn> opciones) {

        public PreguntaIn(String enunciado, String explicacion, BigDecimal puntos, List<OpcionIn> opciones) {
            this(null, enunciado, explicacion, puntos, Boolean.FALSE, opciones);
        }
    }

    public record OpcionIn(
            @NotBlank(message = "Ingresa el texto de la alternativa.")
            @Size(max = 500, message = "La alternativa no puede superar 500 caracteres.")
            String texto,
            boolean correcta) {}
}
