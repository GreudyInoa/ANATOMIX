package cl.anatomix.dto;

import cl.anatomix.validation.ClaveValida;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record LoginIn(
        @NotBlank(message = "Ingresa tu correo.") @Email(message = "Ingresa un correo válido.")
        @Pattern(regexp = "[!-~]+", message = "Usa un correo ASCII sin espacios.")
        @Size(max = 254, message = "Usa hasta 254 caracteres.") String email,
        @NotBlank(message = "Ingresa una contraseña.") @ClaveValida String password,
        @Pattern(regexp = "/(?:catalogo|perfil|explorador/ojo|mis-cursos|apuntes|unirse(?:/[A-Za-z0-9-]{4,32})?|cursos/[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}(?:/(?:practica|examen))?|actividades/[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12})",
                message = "El destino solicitado no está permitido.") String retorno) {
    public LoginIn {
        email = RegistroIn.normalizarCorreo(email);
    }

    @Override
    public String toString() {
        return "LoginIn[datos privados]";
    }
}
