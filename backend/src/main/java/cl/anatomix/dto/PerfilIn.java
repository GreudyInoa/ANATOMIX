package cl.anatomix.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Datos personales editables de la cuenta autenticada.
 *
 * @param nombre nombre visible actualizado del usuario.
 * @param email correo electrónico actualizado (normalizado en minúsculas ASCII).
 */
public record PerfilIn(
        @NotBlank(message = "Ingresa tu nombre.")
        @Size(max = 160, message = "El nombre admite hasta 160 caracteres.") String nombre,
        @NotBlank(message = "Ingresa tu correo.")
        @Email(message = "Ingresa un correo válido.")
        @Pattern(regexp = "[!-~]+", message = "Usa un correo ASCII sin espacios.")
        @Size(max = 254, message = "El correo admite hasta 254 caracteres.") String email) {
    public PerfilIn {
        nombre = nombre == null ? null : nombre.strip();
        email = RegistroIn.normalizarCorreo(email);
    }
}
