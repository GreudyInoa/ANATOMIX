package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CodigoInvitacionIn(
        @NotBlank(message = "Ingresa un código de invitación.")
        @Size(max = 64, message = "El código de invitación es demasiado largo.")
        String codigo) {

    @Override
    public String toString() {
        return "CodigoInvitacionIn[codigo privado]";
    }
}
