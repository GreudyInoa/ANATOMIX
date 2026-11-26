package cl.anatomix.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SolicitudDocenteIn(
        @NotBlank(message = "Indica la institución.")
        @Size(max = 180, message = "La institución admite hasta 180 caracteres.") String institucion,
        @NotBlank(message = "Indica el motivo de la solicitud.")
        @Size(max = 2000, message = "El motivo admite hasta 2000 caracteres.") String motivo,
        @NotBlank(message = "Indica el correo institucional.")
        @Email(message = "Ingresa un correo válido.")
        @Pattern(regexp = "[!-~]+", message = "Usa un correo con caracteres ASCII.")
        @Size(max = 254, message = "El correo admite hasta 254 caracteres.") String correoInstitucional) {

    public SolicitudDocenteIn {
        institucion = institucion == null ? null : institucion.strip();
        motivo = motivo == null ? null : motivo.strip();
        correoInstitucional = RegistroIn.normalizarCorreo(correoInstitucional);
    }
}
