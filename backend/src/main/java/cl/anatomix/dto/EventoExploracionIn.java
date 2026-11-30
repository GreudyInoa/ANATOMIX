package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.UUID;

public record EventoExploracionIn(
        @NotNull(message = "El identificador del evento es obligatorio.")
        UUID eventoId,

        @NotNull(message = "El identificador de la sesión de exploración es obligatorio.")
        UUID sesionExploracionId,

        @NotNull(message = "La unidad anatómica es obligatoria.")
        UUID unidadId,

        @NotBlank(message = "El identificador del órgano es obligatorio.")
        @Size(max = 80, message = "El identificador del órgano supera el largo permitido.")
        @Pattern(regexp = "^[a-z0-9-]+$", message = "El identificador del órgano tiene un formato inválido.")
        String organoSlug,

        @Size(max = 80, message = "La versión del modelo supera el largo permitido.")
        @Pattern(regexp = "^[A-Za-z0-9._-]+$", message = "La versión del modelo tiene un formato inválido.")
        String modeloVersion,

        @Size(max = 80, message = "El identificador de estructura supera el largo permitido.")
        @Pattern(regexp = "^[a-z0-9_]+$", message = "El identificador de estructura tiene un formato inválido.")
        String estructuraMeshKey,

        UUID cursoId,

        @NotBlank(message = "El tipo de evento es obligatorio.")
        @Size(max = 40, message = "El tipo de evento supera el largo permitido.")
        String tipoEvento,

        @Size(max = 6, message = "Se admiten como máximo 6 metadatos técnicos por evento.")
        Map<String, Object> metadatos
) {}
