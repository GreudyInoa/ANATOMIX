package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/**
 * Datos para crear o actualizar un video de YouTube dentro de un curso docente.
 *
 * @param titulo título del video educativo.
 * @param descripcion descripción opcional del video.
 * @param urlYoutube enlace HTTPS válido de YouTube.
 * @param modeloId identificador opcional del modelo anatómico asociado.
 * @param estructuraId identificador opcional de la estructura anatómica asociada.
 * @param version versión optimista esperada (cero al crear).
 */
public record VideoCursoIn(
        @NotBlank(message = "Ingresa el título del video.")
        @Size(max = 200, message = "Usa hasta 200 caracteres para el título.")
        String titulo,
        @Size(max = 1000, message = "Usa hasta 1000 caracteres para la descripción.")
        String descripcion,
        @NotBlank(message = "Ingresa el enlace HTTPS de YouTube.")
        @Size(max = 500, message = "El enlace no puede superar 500 caracteres.")
        String urlYoutube,
        UUID modeloId,
        UUID estructuraId,
        @NotNull(message = "Indica la versión del recurso.")
        Long version) {}
