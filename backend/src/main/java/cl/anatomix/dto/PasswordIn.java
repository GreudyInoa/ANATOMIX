package cl.anatomix.dto;

import cl.anatomix.validation.ClaveValida;
import jakarta.validation.constraints.NotBlank;

/**
 * Confirmación de la credencial vigente y reemplazo solicitado.
 *
 * @param passwordActual contraseña vigente de la cuenta.
 * @param passwordNueva nueva contraseña validada con política de longitud mínima y tope UTF-8 de BCrypt.
 */
public record PasswordIn(
        @NotBlank(message = "Ingresa tu contraseña actual.") @ClaveValida String passwordActual,
        @NotBlank(message = "Ingresa tu nueva contraseña.")
        @ClaveValida(minimo = 12) String passwordNueva) {
}
