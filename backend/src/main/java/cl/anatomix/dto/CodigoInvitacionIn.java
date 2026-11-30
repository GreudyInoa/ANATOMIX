package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Código de invitación enviado por un estudiante autenticado al confirmar su inscripción. */
public record CodigoInvitacionIn(
        @NotBlank(message = "Ingresa un código de invitación.")
        @Size(max = 64, message = "El código de invitación es demasiado largo.")
        String codigo) {

    @Override
    public String toString() {
        return "CodigoInvitacionIn[codigo privado]";
    }
}
