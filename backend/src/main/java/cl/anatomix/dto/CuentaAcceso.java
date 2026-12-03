package cl.anatomix.dto;

import java.util.Set;
import java.util.UUID;
import com.fasterxml.jackson.annotation.JsonIgnore;

/**
 * Credencial interna de autenticación. El perfil HTTP utiliza su propio DTO.
 *
 * @param id identificador único de la cuenta de usuario.
 * @param nombre nombre visible de la persona usuaria.
 * @param passwordHash hash BCrypt de la contraseña (excluido de serialización JSON).
 * @param activa indica si la cuenta se encuentra en estado activo.
 * @param capacidades conjunto inmutable de roles vigentes.
 * @param epocaSesion época de sesión para invalidación inmediata tras recuperación.
 */
public record CuentaAcceso(UUID id, String nombre, @JsonIgnore String passwordHash, boolean activa,
        Set<String> capacidades, long epocaSesion) {
    public CuentaAcceso {
        capacidades = Set.copyOf(capacidades);
    }

    public CuentaAcceso(UUID id, String nombre, String passwordHash, boolean activa, Set<String> capacidades) {
        this(id, nombre, passwordHash, activa, capacidades, 0L);
    }

    @Override
    public String toString() {
        return "CuentaAcceso[protegida]";
    }
}
