package cl.anatomix.dto;

import cl.anatomix.validation.ClaveValida;
import jakarta.validation.constraints.NotBlank;

/** Confirmación de la credencial vigente y reemplazo solicitado. */
public record PasswordIn(
        @NotBlank(message = "Ingresa tu contraseña actual.") @ClaveValida String passwordActual,
        @NotBlank(message = "Ingresa tu nueva contraseña.")
        @ClaveValida(minimo = 12) String passwordNueva) {
}
