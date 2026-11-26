package cl.anatomix.dto;

import cl.anatomix.validation.ClaveValida;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Locale;

public record RegistroIn(
        @NotBlank(message = "Ingresa tu nombre.") @Size(max = 160, message = "Usa hasta 160 caracteres.") String nombre,
        @NotBlank(message = "Ingresa tu correo.") @Email(message = "Ingresa un correo válido.")
        @Pattern(regexp = "[!-~]+", message = "Usa un correo ASCII sin espacios.")
        @Size(max = 254, message = "Usa hasta 254 caracteres.") String email,
        @NotBlank(message = "Ingresa una contraseña.") @ClaveValida(minimo = 12) String password) {
    public RegistroIn {
        nombre = nombre == null ? null : nombre.strip();
        email = normalizarCorreo(email);
    }

    public static String normalizarCorreo(String correo) {
        if (correo == null) {
            return null;
        }
        String limpio = correo.strip();
        return limpio.chars().allMatch(c -> c < 128) ? limpio.toLowerCase(Locale.ROOT) : limpio;
    }

    @Override
    public String toString() {
        return "RegistroIn[datos privados]";
    }
}
