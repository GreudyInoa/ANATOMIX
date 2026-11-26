package cl.anatomix.dto;

import jakarta.validation.constraints.Size;

public record DecisionDocenteIn(
        @Size(max = 2000, message = "El motivo admite hasta 2000 caracteres.") String motivo) {
    public DecisionDocenteIn {
        motivo = motivo == null ? null : motivo.strip();
    }
}
