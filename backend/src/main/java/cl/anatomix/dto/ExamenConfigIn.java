package cl.anatomix.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Configuración del examen final de un curso privado (sin publicación automática).
 *
 * @param titulo título del examen final.
 * @param instrucciones instrucciones opcionales para el estudiante.
 * @param tiempoLimiteMinutos duración máxima en minutos (entre 5 y 180, o nulo sin límite).
 * @param intentosPermitidos cantidad máxima de intentos permitidos (entre 1 y 10).
 * @param porcentajeAprobacion porcentaje mínimo requerido para aprobar (entre 1 y 100).
 * @param version versión optimista esperada (cero si aún no está configurado).
 */
public record ExamenConfigIn(
        @NotBlank(message = "Ingresa el título del examen final.")
        @Size(max = 200, message = "El título no puede superar 200 caracteres.")
        String titulo,
        @Size(max = 2000, message = "Las instrucciones no pueden superar 2000 caracteres.")
        String instrucciones,
        @Min(value = 5, message = "El límite de tiempo debe ser de al menos 5 minutos.")
        @Max(value = 180, message = "El límite de tiempo no puede superar 180 minutos.")
        Integer tiempoLimiteMinutos,
        @NotNull(message = "Indica los intentos permitidos.")
        @Min(value = 1, message = "Debe permitirse al menos 1 intento.")
        @Max(value = 10, message = "El máximo permitido es 10 intentos.")
        Integer intentosPermitidos,
        @NotNull(message = "Indica el porcentaje mínimo de aprobación.")
        @Min(value = 1, message = "El porcentaje mínimo debe estar entre 1 y 100.")
        @Max(value = 100, message = "El porcentaje mínimo debe estar entre 1 y 100.")
        Integer porcentajeAprobacion,
        @NotNull(message = "Indica la versión del examen.")
        Long version) {}
