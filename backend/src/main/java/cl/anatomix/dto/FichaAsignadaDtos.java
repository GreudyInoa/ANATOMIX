package cl.anatomix.dto;

import cl.anatomix.validation.ContenidoEducativoValido;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class FichaAsignadaDtos {
    private FichaAsignadaDtos() {}

    public record FichaAsignadaCrearIn(
            @NotBlank(message = "El título de la ficha es obligatorio.")
            @Size(min = 3, max = 200, message = "El título debe tener entre 3 y 200 caracteres.")
            String titulo,

            @NotBlank(message = "El contenido educativo es obligatorio.")
            @ContenidoEducativoValido(minVisible = 5, maxVisible = 12000, maxBruto = 25000)
            String contenido,

            UUID unidadId,
            UUID estructuraId,
            boolean publicar
    ) {}

    public record FichaAsignadaEditarIn(
            @NotBlank(message = "El título de la ficha es obligatorio.")
            @Size(min = 3, max = 200, message = "El título debe tener entre 3 y 200 caracteres.")
            String titulo,

            @NotBlank(message = "El contenido educativo es obligatorio.")
            @ContenidoEducativoValido(minVisible = 5, maxVisible = 12000, maxBruto = 25000)
            String contenido,

            UUID unidadId,
            UUID estructuraId,

            @NotNull(message = "La versión del recurso es obligatoria.")
            @Min(value = 0, message = "La versión debe ser mayor o igual a cero.")
            Long version
    ) {}

    public record FichaAsignadaPublicarIn(
            @NotNull(message = "Indica si deseas publicar o retirar la publicación.")
            Boolean publicar,

            @NotNull(message = "La versión del recurso es obligatoria.")
            @Min(value = 0, message = "La versión debe ser mayor o igual a cero.")
            Long version
    ) {}

    public record FichaAsignadaVersionIn(
            @NotNull(message = "La versión del recurso es obligatoria.")
            @Min(value = 0, message = "La versión debe ser mayor o igual a cero.")
            Long version
    ) {}

    public record CambioFichaOut(
            UUID id,
            String accion,
            String estadoAnterior,
            String estadoNuevo,
            String actorNombre,
            String detalleCambio,
            Instant ocurridoEn
    ) {}

    public record FichaDocenteResumenOut(
            UUID id,
            UUID inscripcionId,
            UUID cursoId,
            String cursoNombre,
            UUID titularUsuarioId,
            String titularNombre,
            UUID docenteId,
            String titulo,
            String resumen,
            String estado,
            UUID unidadId,
            String unidadNombre,
            UUID estructuraId,
            String estructuraNombre,
            long version,
            Instant creadoEn,
            Instant actualizadoEn,
            Instant eliminadoEn
    ) {}

    public record FichaDocenteDetalleOut(
            UUID id,
            UUID inscripcionId,
            UUID cursoId,
            String cursoNombre,
            UUID titularUsuarioId,
            String titularNombre,
            String titularEmail,
            UUID docenteId,
            String docenteNombre,
            String titulo,
            String resumen,
            String contenido,
            String estado,
            UUID unidadId,
            String unidadNombre,
            UUID estructuraId,
            String estructuraNombre,
            long version,
            Instant creadoEn,
            Instant actualizadoEn,
            Instant eliminadoEn,
            List<CambioFichaOut> historial
    ) {}

    public record FichaEstudianteResumenOut(
            UUID id,
            UUID cursoId,
            String titulo,
            String resumen,
            String docenteNombre,
            UUID unidadId,
            String unidadNombre,
            UUID estructuraId,
            String estructuraNombre,
            Instant creadoEn,
            Instant actualizadoEn
    ) {}

    public record FichaEstudianteDetalleOut(
            UUID id,
            UUID cursoId,
            String cursoNombre,
            String titulo,
            String contenido,
            String docenteNombre,
            UUID unidadId,
            String unidadNombre,
            UUID estructuraId,
            String estructuraNombre,
            Instant creadoEn,
            Instant actualizadoEn
    ) {}
}
