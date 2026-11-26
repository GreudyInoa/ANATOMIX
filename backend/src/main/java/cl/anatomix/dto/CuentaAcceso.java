package cl.anatomix.dto;

import java.util.Set;
import java.util.UUID;
import com.fasterxml.jackson.annotation.JsonIgnore;

/** Credencial interna de autenticación. El perfil HTTP utiliza su propio DTO. */
public record CuentaAcceso(UUID id, String nombre, @JsonIgnore String passwordHash, boolean activa,
        Set<String> capacidades) {
    public CuentaAcceso {
        capacidades = Set.copyOf(capacidades);
    }

    @Override
    public String toString() {
        return "CuentaAcceso[protegida]";
    }
}
