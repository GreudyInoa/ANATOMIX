package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record ApunteIn(
        @NotBlank(message = "Ingresa un título para el apunte.")
        @Size(max = 200, message = "El título puede tener hasta 200 caracteres.")
        String titulo,
        @NotBlank(message = "Escribe el contenido del apunte.")
        @Size(max = 16000, message = "El contenido excede el límite permitido.")
        String contenido,
        @Size(max = 80, message = "La categoría puede tener hasta 80 caracteres.")
        String categoriaAnatomica,
        UUID estructuraId,
        Long version) {}
