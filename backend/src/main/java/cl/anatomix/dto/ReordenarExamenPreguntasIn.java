package cl.anatomix.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * Entrada para reordenar preguntas del examen final con control de versión optimista.
 *
 * @param version versión optimista vigente del examen.
 * @param preguntaIds lista completa y sin duplicados de identificadores de pregunta en el nuevo orden.
 */
public record ReordenarExamenPreguntasIn(
        @NotNull(message = "Indica la versión del examen.")
        Long version,
        @NotNull(message = "Indica el orden de las preguntas.")
        @Size(min = 1, max = 50, message = "Indica entre 1 y 50 preguntas para reordenar.")
        List<@NotNull(message = "El identificador de pregunta no puede ser nulo.") UUID> preguntaIds) {}
