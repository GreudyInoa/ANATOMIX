package cl.anatomix.dto;

import jakarta.validation.constraints.Size;

public record GuardarEnBibliotecaIn(
        @Size(max = 200, message = "El nombre puede tener hasta 200 caracteres.")
        String titulo) {}
