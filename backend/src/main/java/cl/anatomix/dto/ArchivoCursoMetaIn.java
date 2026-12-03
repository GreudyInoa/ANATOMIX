package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/**
 * Metadatos JSON enviados junto al archivo multipart al crear o editar un material del curso.
 *
 * @param titulo título visible del material.
 * @param descripcion descripción opcional del material.
 * @param modeloId identificador opcional del modelo anatómico asociado.
 * @param estructuraId identificador opcional de la estructura anatómica asociada.
 * @param version versión optimista esperada (cero al crear).
 */
public record ArchivoCursoMetaIn(
        @NotBlank(message = "Ingresa el título del material.")
        @Size(max = 200, message = "Usa hasta 200 caracteres para el título.")
        String titulo,
        @Size(max = 1000, message = "Usa hasta 1000 caracteres para la descripción.")
        String descripcion,
        UUID modeloId,
        UUID estructuraId,
        @NotNull(message = "Indica la versión del recurso.")
        Long version) {}
